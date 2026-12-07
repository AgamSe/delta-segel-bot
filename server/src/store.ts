import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AnnouncementPriority,
  AnnouncementRecord,
  StudentRecord,
  TargetMode,
  TextDirection,
} from './types.js';

interface PersistedData {
  announcements: AnnouncementRecord[];
  activeAnnouncementId: string | null;
}

const MAX_HISTORY = 100;

export class AnnouncementStore {
  private readonly filePath: string;
  private announcements: AnnouncementRecord[] = [];
  private activeAnnouncementId: string | null = null;

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.filePath = path.join(dataDir, 'announcements.json');
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      return;
    }

    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      if (Array.isArray(parsed.announcements)) {
        this.announcements = parsed.announcements;
      }
      if (typeof parsed.activeAnnouncementId === 'string' || parsed.activeAnnouncementId === null) {
        this.activeAnnouncementId = parsed.activeAnnouncementId;
      }
    } catch (err) {
      console.warn('[store] Failed to read announcements.json, starting fresh:', err);
    }
  }

  private save(): void {
    const payload: PersistedData = {
      announcements: this.announcements.slice(0, MAX_HISTORY),
      activeAnnouncementId: this.activeAnnouncementId,
    };
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  getAllAnnouncements(): AnnouncementRecord[] {
    return this.announcements;
  }

  getActiveAnnouncement(): AnnouncementRecord | null {
    if (!this.activeAnnouncementId) return null;
    const found = this.announcements.find((a) => a.id === this.activeAnnouncementId);
    return found && found.active ? found : null;
  }

  getActiveAnnouncementId(): string | null {
    return this.getActiveAnnouncement()?.id ?? null;
  }

  getById(id: string): AnnouncementRecord | undefined {
    return this.announcements.find((a) => a.id === id);
  }

  createAnnouncement(params: {
    title: string;
    message: string;
    priority: AnnouncementPriority;
    direction: TextDirection;
    requireConfirm: boolean;
    deliverToLateJoiners: boolean;
    targetMode: TargetMode;
    targetStudents: StudentRecord[];
  }): AnnouncementRecord {
    const now = new Date().toISOString();

    // Mark any previous active announcement as inactive
    for (const item of this.announcements) {
      if (item.active) {
        item.active = false;
        item.dismissedAt = item.dismissedAt ?? now;
      }
    }

    const recipients: AnnouncementRecord['recipients'] = {};
    for (const student of params.targetStudents) {
      recipients[student.clientId] = {
        clientId: student.clientId,
        machineName: student.machineName,
        username: student.username,
        displayName: student.displayName,
      };
    }

    const targetClientIds =
      params.targetMode === 'selected'
        ? params.targetStudents.map((s) => s.clientId)
        : undefined;

    const record: AnnouncementRecord = {
      id: crypto.randomUUID(),
      title: params.title.trim(),
      message: params.message.trim(),
      priority: params.priority,
      direction: params.direction,
      requireConfirm: params.requireConfirm,
      targetMode: params.targetMode,
      ...(targetClientIds ? { targetClientIds } : {}),
      deliverToLateJoiners: params.targetMode === 'all' && params.deliverToLateJoiners,
      createdAt: now,
      active: true,
      targetCount: params.targetStudents.length,
      recipients,
    };

    this.announcements.unshift(record);
    if (this.announcements.length > MAX_HISTORY) {
      this.announcements = this.announcements.slice(0, MAX_HISTORY);
    }
    this.activeAnnouncementId = record.id;
    this.save();
    return record;
  }

  recordRecipientJoined(announcementId: string, student: StudentRecord): boolean {
    const record = this.getById(announcementId);
    if (!record || !record.active) return false;

    if (!record.recipients[student.clientId]) {
      record.recipients[student.clientId] = {
        clientId: student.clientId,
        machineName: student.machineName,
        username: student.username,
        displayName: student.displayName,
      };
      record.targetCount = Object.keys(record.recipients).length;
      this.save();
      return true;
    }
    return false;
  }

  recordDelivered(announcementId: string, student: StudentRecord): boolean {
    const record = this.getById(announcementId);
    if (!record) return false;

    const now = new Date().toISOString();
    const existing = record.recipients[student.clientId];
    if (existing) {
      if (existing.deliveredAt) return false;
      existing.deliveredAt = now;
    } else {
      record.recipients[student.clientId] = {
        clientId: student.clientId,
        machineName: student.machineName,
        username: student.username,
        displayName: student.displayName,
        deliveredAt: now,
      };
      record.targetCount = Object.keys(record.recipients).length;
    }

    this.save();
    return true;
  }

  recordConfirmed(announcementId: string, student: StudentRecord): boolean {
    const record = this.getById(announcementId);
    if (!record) return false;

    const now = new Date().toISOString();
    const existing = record.recipients[student.clientId];
    if (existing) {
      if (existing.confirmedAt) return false;
      existing.deliveredAt = existing.deliveredAt ?? now;
      existing.confirmedAt = now;
    } else {
      record.recipients[student.clientId] = {
        clientId: student.clientId,
        machineName: student.machineName,
        username: student.username,
        displayName: student.displayName,
        deliveredAt: now,
        confirmedAt: now,
      };
      record.targetCount = Object.keys(record.recipients).length;
    }

    this.save();
    return true;
  }

  dismissAnnouncement(announcementId: string): AnnouncementRecord | null {
    const record = this.getById(announcementId);
    if (!record) return null;

    if (record.active) {
      record.active = false;
      record.dismissedAt = new Date().toISOString();
    }
    if (this.activeAnnouncementId === announcementId) {
      this.activeAnnouncementId = null;
    }

    this.save();
    return record;
  }

  clearHistory(): void {
    const active = this.getActiveAnnouncement();
    this.announcements = active ? [active] : [];
    this.save();
  }
}
