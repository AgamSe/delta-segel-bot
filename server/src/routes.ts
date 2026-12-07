import type { NextFunction, Request, Response, Router } from 'express';
import express from 'express';
import { isLocalhostIp, type ServerConfig } from './config.js';
import type { ClassroomHub } from './hub.js';
import type { AnnouncementStore } from './store.js';
import type { AnnouncementPriority, TextDirection } from './types.js';

const VALID_PRIORITIES = new Set<AnnouncementPriority>(['normal', 'important', 'urgent']);
const VALID_DIRECTIONS = new Set<TextDirection>(['auto', 'rtl', 'ltr']);

export function isTeacherAuthorized(
  req: { socket: { remoteAddress?: string }; headers: Record<string, string | string[] | undefined>; query?: Record<string, unknown> },
  config: ServerConfig
): boolean {
  if (config.allowLocalhostNoAuth && isLocalhostIp(req.socket.remoteAddress)) {
    return true;
  }

  const headerPin = req.headers['x-teacher-pin'];
  const pinFromHeader = Array.isArray(headerPin) ? headerPin[0] : headerPin;
  const pinFromQuery = typeof req.query?.pin === 'string' ? req.query.pin : undefined;
  const supplied = (pinFromHeader ?? pinFromQuery ?? '').trim();

  return supplied.length > 0 && supplied === config.teacherPin;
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
      requiresPin: !(config.allowLocalhostNoAuth && isLocal),
      isLocal,
    });
  });

  router.post('/auth/verify', (req, res) => {
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (pin === config.teacherPin) {
      res.json({ authorized: true });
    } else {
      res.status(401).json({ authorized: false, error: 'Invalid teacher PIN' });
    }
  });

  const requireTeacherAuth = (req: Request, res: Response, next: NextFunction) => {
    if (!isTeacherAuthorized(req, config)) {
      res.status(401).json({ error: 'Unauthorized: valid teacher PIN required' });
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

    const created = hub.broadcastAnnouncement({
      title: rawTitle.slice(0, 160),
      message: rawMessage,
      priority,
      direction,
      requireConfirm,
      deliverToLateJoiners,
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
