import os from 'node:os';
import type { IncomingMessage } from 'node:http';
import { WebSocket } from 'ws';
import { getLocalIPv4Addresses, isLocalhostIp, type ServerConfig } from './config.js';
import type { AnnouncementStore } from './store.js';
import type {
  AnnouncementPayload,
  AnnouncementPriority,
  AnnouncementRecord,
  ServerInfo,
  StudentInboundMessage,
  StudentOutboundMessage,
  StudentRecord,
  TargetMode,
  TeacherStateMessage,
  TextDirection,
} from './types.js';

interface ConnectedStudent {
  ws: WebSocket;
  record: StudentRecord;
  isAlive: boolean;
}

interface ConnectedTeacher {
  ws: WebSocket;
  isLocal: boolean;
  isAlive: boolean;
}

function normalizeClientId(rawId: string | undefined, machineName: string, username: string): string {
  if (rawId && rawId.trim().length > 0) {
    return rawId.trim().slice(0, 120);
  }
  return `${machineName.trim().toLowerCase()}::${username.trim().toLowerCase()}`;
}

function extractClientIp(req: IncomingMessage): string {
  const remote = req.socket.remoteAddress ?? 'unknown';
  return remote.startsWith('::ffff:') ? remote.slice(7) : remote;
}

function toPayload(record: AnnouncementRecord): AnnouncementPayload {
  return {
    id: record.id,
    title: record.title,
    message: record.message,
    priority: record.priority,
    direction: record.direction,
    requireConfirm: record.requireConfirm,
    createdAt: record.createdAt,
  };
}

export class ClassroomHub {
  private readonly students = new Map<string, ConnectedStudent>();
  private readonly knownStudents = new Map<string, StudentRecord>();
  private readonly teachers = new Set<ConnectedTeacher>();
  private readonly heartbeatTimer: NodeJS.Timeout;

  constructor(
    private readonly store: AnnouncementStore,
    private readonly config: ServerConfig
  ) {
    this.heartbeatTimer = setInterval(() => this.runHeartbeat(), 20_000);
    this.heartbeatTimer.unref();
  }

  private runHeartbeat(): void {
    for (const [clientId, entry] of this.students.entries()) {
      if (!entry.isAlive) {
        entry.ws.terminate();
        this.markStudentOffline(clientId, entry.ws);
        continue;
      }
      entry.isAlive = false;
      try {
        entry.ws.ping();
      } catch {
        // terminate next cycle
      }
    }

    for (const teacher of this.teachers) {
      if (!teacher.isAlive) {
        teacher.ws.terminate();
        this.teachers.delete(teacher);
        continue;
      }
      teacher.isAlive = false;
      try {
        teacher.ws.ping();
      } catch {
        // ignore
      }
    }
  }

  close(): void {
    clearInterval(this.heartbeatTimer);
    for (const entry of this.students.values()) {
      entry.ws.close();
    }
    for (const teacher of this.teachers) {
      teacher.ws.close();
    }
    this.students.clear();
    this.teachers.clear();
  }

  handleStudentConnection(ws: WebSocket, req: IncomingMessage): void {
    const ip = extractClientIp(req);
    let registeredId: string | null = null;

    ws.on('pong', () => {
      if (registeredId) {
        const entry = this.students.get(registeredId);
        if (entry && entry.ws === ws) {
          entry.isAlive = true;
          entry.record.lastSeenAt = new Date().toISOString();
        }
      }
    });

    ws.on('message', (rawData) => {
      let msg: StudentInboundMessage;
      try {
        msg = JSON.parse(rawData.toString('utf8')) as StudentInboundMessage;
      } catch {
        return;
      }

      if (msg.type === 'ping') {
        if (registeredId) {
          const entry = this.students.get(registeredId);
          if (entry && entry.ws === ws) {
            entry.isAlive = true;
            entry.record.lastSeenAt = new Date().toISOString();
          }
        }
        this.sendToStudent(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'register') {
        const machineName = (msg.machineName || 'Unknown-PC').trim().slice(0, 80);
        const username = (msg.username || 'student').trim().slice(0, 80);
        const clientId = normalizeClientId(msg.clientId, machineName, username);
        const now = new Date().toISOString();

        // Replace stale connection if same client reconnects
        const previous = this.students.get(clientId);
        if (previous && previous.ws !== ws) {
          try {
            previous.ws.close(1000, 'Replaced by newer connection');
          } catch {
            // ignore
          }
        }

        const displayName = `${machineName} (${username})`;
        const record: StudentRecord = {
          clientId,
          machineName,
          username,
          displayName,
          ip,
          osVersion: msg.osVersion,
          appVersion: msg.appVersion,
          online: true,
          connectedAt: now,
          lastSeenAt: now,
        };

        registeredId = clientId;
        this.students.set(clientId, { ws, record, isAlive: true });
        this.knownStudents.set(clientId, record);

        this.sendToStudent(ws, {
          type: 'registered',
          clientId,
          serverTime: now,
        });

        // Deliver active announcement if student is targeted and hasn't confirmed it yet
        const active = this.store.getActiveAnnouncement();
        if (active) {
          const ack = active.recipients[clientId];
          const isTargetedLateJoiner =
            active.targetMode !== 'selected' && active.deliverToLateJoiners;
          const shouldDeliver =
            (ack && !ack.confirmedAt) || (!ack && isTargetedLateJoiner);
          if (shouldDeliver) {
            this.store.recordRecipientJoined(active.id, record);
            this.sendToStudent(ws, {
              type: 'announcement',
              announcement: toPayload(active),
            });
          }
        }

        this.broadcastTeacherState();
        return;
      }

      if (!registeredId) return;
      const entry = this.students.get(registeredId);
      if (!entry) return;
      entry.isAlive = true;
      entry.record.lastSeenAt = new Date().toISOString();

      if (msg.type === 'delivered' && typeof msg.announcementId === 'string') {
        if (this.store.recordDelivered(msg.announcementId, entry.record)) {
          this.broadcastTeacherState();
        }
      } else if (msg.type === 'confirm' && typeof msg.announcementId === 'string') {
        if (this.store.recordConfirmed(msg.announcementId, entry.record)) {
          this.broadcastTeacherState();
        }
      }
    });

    ws.on('close', () => {
      if (registeredId) {
        this.markStudentOffline(registeredId, ws);
      }
    });

    ws.on('error', () => {
      if (registeredId) {
        this.markStudentOffline(registeredId, ws);
      }
    });
  }

  private markStudentOffline(clientId: string, ws: WebSocket): void {
    const current = this.students.get(clientId);
    if (!current || current.ws !== ws) return;

    this.students.delete(clientId);
    const known = this.knownStudents.get(clientId);
    if (known) {
      known.online = false;
      known.lastSeenAt = new Date().toISOString();
    }
    this.broadcastTeacherState();
  }

  handleTeacherConnection(ws: WebSocket, req: IncomingMessage): void {
    const isLocal = isLocalhostIp(req.socket.remoteAddress);
    const entry: ConnectedTeacher = { ws, isLocal, isAlive: true };
    this.teachers.add(entry);

    ws.on('pong', () => {
      entry.isAlive = true;
    });

    ws.on('close', () => {
      this.teachers.delete(entry);
    });

    ws.on('error', () => {
      this.teachers.delete(entry);
    });

    this.sendTeacherState(entry);
  }

  getStudentsSnapshot(): StudentRecord[] {
    return Array.from(this.knownStudents.values()).sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      return a.displayName.localeCompare(b.displayName);
    });
  }

  getOnlineStudents(): StudentRecord[] {
    return Array.from(this.students.values()).map((s) => s.record);
  }

  broadcastAnnouncement(params: {
    title: string;
    message: string;
    priority: AnnouncementPriority;
    direction: TextDirection;
    requireConfirm: boolean;
    deliverToLateJoiners: boolean;
    targetMode: TargetMode;
    targetClientIds?: string[];
  }): AnnouncementRecord {
    const previousActive = this.store.getActiveAnnouncement();
    const targetSet =
      params.targetMode === 'selected' && Array.isArray(params.targetClientIds)
        ? new Set(params.targetClientIds)
        : null;

    const targetStudents: StudentRecord[] = targetSet
      ? Array.from(targetSet)
          .map((id) => this.students.get(id)?.record ?? this.knownStudents.get(id))
          .filter((s): s is StudentRecord => Boolean(s))
      : this.getOnlineStudents();

    const record = this.store.createAnnouncement({
      title: params.title,
      message: params.message,
      priority: params.priority,
      direction: params.direction,
      requireConfirm: params.requireConfirm,
      deliverToLateJoiners: params.deliverToLateJoiners,
      targetMode: params.targetMode,
      targetStudents,
    });

    // Dismiss any prior active announcement on connected clients
    if (previousActive) {
      for (const student of this.students.values()) {
        this.sendToStudent(student.ws, {
          type: 'dismiss',
          announcementId: previousActive.id,
        });
      }
    }

    const payload = toPayload(record);
    for (const [clientId, student] of this.students.entries()) {
      if (targetSet && !targetSet.has(clientId)) continue;
      this.sendToStudent(student.ws, {
        type: 'announcement',
        announcement: payload,
      });
    }

    this.broadcastTeacherState();
    return record;
  }

  resendPendingAnnouncement(announcementId: string): { resentCount: number } | null {
    const record = this.store.getById(announcementId);
    if (!record || !record.active) return null;

    const payload = toPayload(record);
    let resentCount = 0;

    for (const [clientId, student] of this.students.entries()) {
      const ack = record.recipients[clientId];
      if (record.targetMode === 'selected' && !ack) continue;
      if (!ack || !ack.confirmedAt) {
        this.store.recordRecipientJoined(record.id, student.record);
        this.sendToStudent(student.ws, {
          type: 'announcement',
          announcement: payload,
        });
        resentCount++;
      }
    }

    this.broadcastTeacherState();
    return { resentCount };
  }

  dismissAnnouncement(announcementId: string): AnnouncementRecord | null {
    const dismissed = this.store.dismissAnnouncement(announcementId);
    if (!dismissed) return null;

    for (const student of this.students.values()) {
      this.sendToStudent(student.ws, {
        type: 'dismiss',
        announcementId,
      });
    }

    this.broadcastTeacherState();
    return dismissed;
  }

  clearHistory(): void {
    this.store.clearHistory();
    this.broadcastTeacherState();
  }

  getServerInfo(includePassword: boolean): ServerInfo {
    return {
      hostname: os.hostname(),
      ips: getLocalIPv4Addresses(),
      port: this.config.port,
      discoveryPort: this.config.discoveryPort,
      ...(includePassword ? { teacherPassword: this.config.teacherPassword } : {}),
    };
  }

  private buildTeacherState(includePin: boolean): TeacherStateMessage {
    return {
      type: 'state',
      students: this.getStudentsSnapshot(),
      announcements: this.store.getAllAnnouncements(),
      activeAnnouncementId: this.store.getActiveAnnouncementId(),
      serverInfo: this.getServerInfo(includePin),
    };
  }

  private sendTeacherState(teacher: ConnectedTeacher): void {
    if (teacher.ws.readyState !== WebSocket.OPEN) return;
    const msg = this.buildTeacherState(teacher.isLocal);
    teacher.ws.send(JSON.stringify(msg));
  }

  broadcastTeacherState(): void {
    for (const teacher of this.teachers) {
      this.sendTeacherState(teacher);
    }
  }

  private sendToStudent(ws: WebSocket, message: StudentOutboundMessage): void {
    if (ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(message));
  }
}
