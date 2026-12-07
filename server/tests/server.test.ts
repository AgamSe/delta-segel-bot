import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { WebSocket } from 'ws';
import { DISCOVERY_REQUEST } from '../src/discovery.js';
import { startServer, type RunningServer } from '../src/index.js';
import type { TeacherStateMessage } from '../src/types.js';

const activeServers: RunningServer[] = [];
const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'segel-bot-test-'));
  tempDirs.push(dir);
  return dir;
}

function waitForMessage<T>(ws: WebSocket, predicate?: (msg: T) => boolean, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out waiting for WebSocket message'));
    }, timeoutMs);

    const onMessage = (raw: WebSocket.RawData) => {
      const parsed = JSON.parse(raw.toString('utf8')) as T;
      if (!predicate || predicate(parsed)) {
        cleanup();
        resolve(parsed);
      }
    };

    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };

    const cleanup = () => {
      clearTimeout(timer);
      ws.off('message', onMessage);
      ws.off('error', onError);
    };

    ws.on('message', onMessage);
    ws.on('error', onError);
  });
}

function openWs(url: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

afterEach(async () => {
  while (activeServers.length > 0) {
    const srv = activeServers.pop();
    if (srv) await srv.close();
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('Segel-Bot Server', () => {
  it('broadcasts Hebrew announcements and tracks student confirmations in real time', async () => {
    const dataDir = createTempDir();
    const server = await startServer({
      port: 0,
      enableDiscovery: false,
      dataDir,
      teacherPassword: 'Segel!2026@#',
      allowLocalhostNoAuth: true,
    });
    activeServers.push(server);

    const baseHttp = `http://127.0.0.1:${server.port}`;
    const baseWs = `ws://127.0.0.1:${server.port}`;

    const teacherWs = new WebSocket(`${baseWs}/ws/teacher`);
    const initialTeacherStatePromise = waitForMessage<TeacherStateMessage>(teacherWs);
    await new Promise<void>((resolve, reject) => {
      teacherWs.once('open', () => resolve());
      teacherWs.once('error', reject);
    });
    const initialTeacherState = await initialTeacherStatePromise;
    assert.equal(initialTeacherState.students.length, 0);

    // Connect two simulated Windows student PCs
    const student1 = await openWs(`${baseWs}/ws/student`);
    const student2 = await openWs(`${baseWs}/ws/student`);

    const reg1Promise = waitForMessage<{ type: string; clientId: string }>(student1);
    student1.send(
      JSON.stringify({
        type: 'register',
        machineName: 'LAB-PC-01',
        username: 'נועה',
      })
    );
    await reg1Promise;

    const reg2Promise = waitForMessage<{ type: string; clientId: string }>(student2);
    student2.send(
      JSON.stringify({
        type: 'register',
        machineName: 'LAB-PC-02',
        username: 'daniel',
      })
    );
    await reg2Promise;

    // Broadcast a Hebrew announcement
    const hebrewTitle = 'הודעה חשובה לכיתה';
    const hebrewBody = 'שלום תלמידים! נא לשמור את העבודה לפני ההפסקה.';

    const s1AnnPromise = waitForMessage<{ type: string; announcement: { id: string; title: string; message: string } }>(
      student1,
      (m) => m.type === 'announcement'
    );
    const s2AnnPromise = waitForMessage<{ type: string; announcement: { id: string; title: string; message: string } }>(
      student2,
      (m) => m.type === 'announcement'
    );

    const createRes = await fetch(`${baseHttp}/api/announcements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        title: hebrewTitle,
        message: hebrewBody,
        priority: 'important',
        direction: 'auto',
      }),
    });
    assert.equal(createRes.status, 201);
    const { announcement } = (await createRes.json()) as { announcement: { id: string; targetCount: number } };
    assert.equal(announcement.targetCount, 2);

    const [s1Msg, s2Msg] = await Promise.all([s1AnnPromise, s2AnnPromise]);
    assert.equal(s1Msg.announcement.title, hebrewTitle);
    assert.equal(s1Msg.announcement.message, hebrewBody);
    assert.equal(s2Msg.announcement.id, announcement.id);

    // Student 1 confirms; teacher dashboard receives live confirmation update
    const teacherConfirmUpdate = waitForMessage<TeacherStateMessage>(
      teacherWs,
      (state) => {
        const ann = state.announcements.find((a) => a.id === announcement.id);
        if (!ann) return false;
        const confirmedCount = Object.values(ann.recipients).filter((r) => Boolean(r.confirmedAt)).length;
        return confirmedCount === 1;
      }
    );

    student1.send(JSON.stringify({ type: 'delivered', announcementId: announcement.id }));
    student1.send(JSON.stringify({ type: 'confirm', announcementId: announcement.id }));

    const updatedState = await teacherConfirmUpdate;
    const tracked = updatedState.announcements.find((a) => a.id === announcement.id);
    assert.ok(tracked);
    assert.equal(Object.values(tracked.recipients).filter((r) => r.confirmedAt).length, 1);

    // Late-joining student should receive active announcement automatically
    const student3 = await openWs(`${baseWs}/ws/student`);
    const s3AnnPromise = waitForMessage<{ type: string; announcement: { id: string; message: string } }>(
      student3,
      (m) => m.type === 'announcement'
    );
    student3.send(
      JSON.stringify({
        type: 'register',
        machineName: 'LAB-PC-03',
        username: 'אורי',
      })
    );
    const s3Ann = await s3AnnPromise;
    assert.equal(s3Ann.announcement.id, announcement.id);
    assert.equal(s3Ann.announcement.message, hebrewBody);

    // Dismissing announcement sends dismiss to students
    const s2DismissPromise = waitForMessage<{ type: string; announcementId: string }>(
      student2,
      (m) => m.type === 'dismiss'
    );
    const dismissRes = await fetch(`${baseHttp}/api/announcements/${announcement.id}/dismiss`, {
      method: 'POST',
    });
    assert.equal(dismissRes.status, 200);
    const dismissed = await s2DismissPromise;
    assert.equal(dismissed.announcementId, announcement.id);

    student1.close();
    student2.close();
    student3.close();
    teacherWs.close();
  });

  it('enforces teacher password with letters, numbers, and symbols', async () => {
    const dataDir = createTempDir();
    const complexPassword = 'Segel!2026@#&$+%';
    const server = await startServer({
      port: 0,
      enableDiscovery: false,
      dataDir,
      teacherPassword: complexPassword,
      allowLocalhostNoAuth: false,
    });
    activeServers.push(server);

    const baseHttp = `http://127.0.0.1:${server.port}`;

    const unauth = await fetch(`${baseHttp}/api/state`);
    assert.equal(unauth.status, 401);

    const wrongVerify = await fetch(`${baseHttp}/api/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong' }),
    });
    assert.equal(wrongVerify.status, 401);

    const verify = await fetch(`${baseHttp}/api/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: complexPassword }),
    });
    assert.equal(verify.status, 200);

    const b64 = Buffer.from(complexPassword, 'utf8').toString('base64');
    const auth = await fetch(`${baseHttp}/api/state`, {
      headers: { 'x-teacher-password-b64': b64 },
    });
    assert.equal(auth.status, 200);

    // WebSocket with URL-encoded symbols in password
    const ws = new WebSocket(`ws://127.0.0.1:${server.port}/ws/teacher?password=${encodeURIComponent(complexPassword)}`);
    const stateP = waitForMessage<TeacherStateMessage>(ws);
    await new Promise<void>((resolve, reject) => {
      ws.once('open', () => resolve());
      ws.once('error', reject);
    });
    await stateP;
    ws.close();
  });

  it('responds to UDP LAN discovery packets with the HTTP port', async () => {
    const dataDir = createTempDir();
    const discoveryPort = 43848;
    const server = await startServer({
      port: 0,
      enableDiscovery: true,
      discoveryPort,
      dataDir,
      teacherPassword: 'Segel!2026@#',
    });
    activeServers.push(server);

    const reply = await new Promise<{ service: string; port: number }>((resolve, reject) => {
      const client = dgram.createSocket('udp4');
      const timer = setTimeout(() => {
        client.close();
        reject(new Error('UDP discovery timed out'));
      }, 3000);

      client.on('message', (msg) => {
        clearTimeout(timer);
        client.close();
        resolve(JSON.parse(msg.toString('utf8')));
      });

      const payload = Buffer.from(DISCOVERY_REQUEST, 'utf8');
      client.send(payload, 0, payload.length, discoveryPort, '127.0.0.1');
    });

    assert.equal(reply.service, 'segel-bot');
    assert.equal(reply.port, server.port);
  });

  it('sends targeted announcements only to selected students and excludes others', async () => {
    const dataDir = createTempDir();
    const server = await startServer({
      port: 0,
      enableDiscovery: false,
      dataDir,
      teacherPassword: 'Segel!2026@#',
      allowLocalhostNoAuth: true,
    });
    activeServers.push(server);

    const baseHttp = `http://127.0.0.1:${server.port}`;
    const baseWs = `ws://127.0.0.1:${server.port}`;

    const studentA = await openWs(`${baseWs}/ws/student`);
    const studentB = await openWs(`${baseWs}/ws/student`);

    const regAP = waitForMessage<{ type: string; clientId: string }>(studentA);
    studentA.send(JSON.stringify({ type: 'register', machineName: 'PC-A', username: 'אלי' }));
    const regA = await regAP;

    const regBP = waitForMessage<{ type: string; clientId: string }>(studentB);
    studentB.send(JSON.stringify({ type: 'register', machineName: 'PC-B', username: 'גיא' }));
    await regBP;

    let studentBReceivedAnnouncement = false;
    studentB.on('message', (raw) => {
      const m = JSON.parse(raw.toString('utf8')) as { type: string };
      if (m.type === 'announcement') studentBReceivedAnnouncement = true;
    });

    // Reject empty selected list
    const badRes = await fetch(`${baseHttp}/api/announcements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        message: 'הודעה פרטית',
        targetMode: 'selected',
        targetClientIds: [],
      }),
    });
    assert.equal(badRes.status, 400);

    // Send only to studentA
    const annAP = waitForMessage<{ type: string; announcement: { id: string; message: string } }>(
      studentA,
      (m) => m.type === 'announcement'
    );

    const createRes = await fetch(`${baseHttp}/api/announcements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        title: 'הודעה אישית',
        message: 'אלי, נא לגשת לשולחן המורה.',
        targetMode: 'selected',
        targetClientIds: [regA.clientId],
      }),
    });
    assert.equal(createRes.status, 201);
    const { announcement } = (await createRes.json()) as {
      announcement: { id: string; targetMode: string; targetCount: number; recipients: Record<string, unknown> };
    };
    assert.equal(announcement.targetMode, 'selected');
    assert.equal(announcement.targetCount, 1);
    assert.ok(announcement.recipients[regA.clientId]);

    const annA = await annAP;
    assert.equal(annA.announcement.message, 'אלי, נא לגשת לשולחן המורה.');

    // Late joiner must NOT receive a targeted announcement
    const studentC = await openWs(`${baseWs}/ws/student`);
    let studentCReceivedAnnouncement = false;
    studentC.on('message', (raw) => {
      const m = JSON.parse(raw.toString('utf8')) as { type: string };
      if (m.type === 'announcement') studentCReceivedAnnouncement = true;
    });
    const regCP = waitForMessage<{ type: string }>(studentC, (m) => m.type === 'registered');
    studentC.send(JSON.stringify({ type: 'register', machineName: 'PC-C', username: 'דנה' }));
    await regCP;

    // Remind must also only target studentA (1), not studentB or studentC
    const remindRes = await fetch(`${baseHttp}/api/announcements/${announcement.id}/remind`, {
      method: 'POST',
    });
    assert.equal(remindRes.status, 200);
    const remindData = (await remindRes.json()) as { resentCount: number };
    assert.equal(remindData.resentCount, 1);

    await new Promise((r) => setTimeout(r, 150));
    assert.equal(studentBReceivedAnnouncement, false);
    assert.equal(studentCReceivedAnnouncement, false);

    studentA.close();
    studentB.close();
    studentC.close();
  });
});
