import crypto from 'node:crypto';
import type { NextFunction, Request, Response, Router } from 'express';
import express from 'express';
import { isLocalhostIp, type ServerConfig } from './config.js';
import type { ClassroomHub } from './hub.js';
import type { AnnouncementStore } from './store.js';
import type { AnnouncementPriority, TargetMode, TextDirection } from './types.js';

const VALID_PRIORITIES = new Set<AnnouncementPriority>(['normal', 'important', 'urgent']);
const VALID_DIRECTIONS = new Set<TextDirection>(['auto', 'rtl', 'ltr']);

function secureEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function readHeader(headers: Record<string, string | string[] | undefined>, name: string): string | undefined {
  const val = headers[name];
  return Array.isArray(val) ? val[0] : val;
}

export function isTeacherAuthorized(
  req: { socket: { remoteAddress?: string }; headers: Record<string, string | string[] | undefined>; query?: Record<string, unknown> },
  config: ServerConfig
): boolean {
  if (config.allowLocalhostNoAuth && isLocalhostIp(req.socket.remoteAddress)) {
    return true;
  }

  let supplied: string | undefined;
  const b64Header = readHeader(req.headers, 'x-teacher-password-b64');
  if (b64Header) {
    try {
      supplied = Buffer.from(b64Header, 'base64').toString('utf8');
    } catch {
      supplied = undefined;
    }
  }

  if (!supplied) {
    supplied =
      readHeader(req.headers, 'x-teacher-password') ??
      readHeader(req.headers, 'x-teacher-pin') ??
      (typeof req.query?.password === 'string' ? req.query.password : undefined) ??
      (typeof req.query?.pin === 'string' ? req.query.pin : undefined);
  }

  const trimmed = (supplied ?? '').trim();
  return trimmed.length > 0 && secureEqual(trimmed, config.teacherPassword);
}

export function createApiRouter(
  hub: ClassroomHub,
  store: AnnouncementStore,
  config: ServerConfig
): Router {
  const router = express.Router();

  // Always enforce UTF-8 JSON for Hebrew & multilingual payloads
  router.use((_req, res, next) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    next();
  });

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      onlineStudents: hub.getOnlineStudents().length,
      activeAnnouncementId: store.getActiveAnnouncementId(),
    });
  });

  router.get('/auth/status', (req, res) => {
    const isLocal = isLocalhostIp(req.socket.remoteAddress);
    const authorized = isTeacherAuthorized(req, config);
    res.json({
      authorized,
      requiresPassword: !(config.allowLocalhostNoAuth && isLocal),
      isLocal,
    });
  });

  router.post('/auth/verify', (req, res) => {
    const candidate =
      typeof req.body?.password === 'string'
        ? req.body.password.trim()
        : typeof req.body?.pin === 'string'
          ? req.body.pin.trim()
          : '';
    if (candidate.length > 0 && secureEqual(candidate, config.teacherPassword)) {
      res.json({ authorized: true });
    } else {
      res.status(401).json({ authorized: false, error: 'Invalid teacher password' });
    }
  });

  const requireTeacherAuth = (req: Request, res: Response, next: NextFunction) => {
    if (!isTeacherAuthorized(req, config)) {
      res.status(401).json({ error: 'Unauthorized: valid teacher password required' });
      return;
    }
    next();
  };

  router.get('/state', requireTeacherAuth, (req, res) => {
    const isLocal = isLocalhostIp(req.socket.remoteAddress);
    res.json({
      students: hub.getStudentsSnapshot(),
      announcements: store.getAllAnnouncements(),
      activeAnnouncementId: store.getActiveAnnouncementId(),
      serverInfo: hub.getServerInfo(isLocal),
    });
  });

  router.post('/announcements', requireTeacherAuth, (req, res) => {
    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const rawPriority = req.body?.priority as AnnouncementPriority | undefined;
    const rawDirection = req.body?.direction as TextDirection | undefined;

    if (!rawMessage) {
      res.status(400).json({ error: 'Message text is required' });
      return;
    }

    if (rawMessage.length > 4000) {
      res.status(400).json({ error: 'Message is too long (max 4000 characters)' });
      return;
    }

    const priority: AnnouncementPriority =
      rawPriority && VALID_PRIORITIES.has(rawPriority) ? rawPriority : 'normal';
    const direction: TextDirection =
      rawDirection && VALID_DIRECTIONS.has(rawDirection) ? rawDirection : 'auto';
    const requireConfirm = req.body?.requireConfirm !== false;
    const deliverToLateJoiners = req.body?.deliverToLateJoiners !== false;

    const rawTargetIds = Array.isArray(req.body?.targetClientIds)
      ? (req.body.targetClientIds as unknown[])
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x) => x.trim())
      : undefined;
    const requestedMode = req.body?.targetMode === 'selected' ? 'selected' : 'all';
    const targetMode: TargetMode =
      requestedMode === 'selected' || (rawTargetIds && rawTargetIds.length > 0)
        ? 'selected'
        : 'all';

    if (targetMode === 'selected' && (!rawTargetIds || rawTargetIds.length === 0)) {
      res.status(400).json({ error: 'Select at least one student when sending to selected students' });
      return;
    }

    const created = hub.broadcastAnnouncement({
      title: rawTitle.slice(0, 160),
      message: rawMessage,
      priority,
      direction,
      requireConfirm,
      deliverToLateJoiners,
      targetMode,
      targetClientIds: targetMode === 'selected' ? rawTargetIds : undefined,
    });

    res.status(201).json({ announcement: created });
  });

  router.post('/announcements/:id/dismiss', requireTeacherAuth, (req, res) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const dismissed = hub.dismissAnnouncement(id);
    if (!dismissed) {
      res.status(404).json({ error: 'Announcement not found' });
      return;
    }
    res.json({ announcement: dismissed });
  });

  router.post('/announcements/:id/remind', requireTeacherAuth, (req, res) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const result = hub.resendPendingAnnouncement(id);
    if (!result) {
      res.status(404).json({ error: 'Active announcement not found' });
      return;
    }
    res.json(result);
  });

  router.delete('/announcements/history', requireTeacherAuth, (_req, res) => {
    hub.clearHistory();
    res.json({ ok: true });
  });

  return router;
}
