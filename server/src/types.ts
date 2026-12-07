export type AnnouncementPriority = 'normal' | 'important' | 'urgent';
export type TextDirection = 'auto' | 'rtl' | 'ltr';
export type TargetMode = 'all' | 'selected';

export interface StudentRecord {
  clientId: string;
  machineName: string;
  username: string;
  displayName: string;
  ip: string;
  osVersion?: string;
  appVersion?: string;
  online: boolean;
  connectedAt: string;
  lastSeenAt: string;
}

export interface StudentAck {
  clientId: string;
  machineName: string;
  username: string;
  displayName: string;
  deliveredAt?: string;
  confirmedAt?: string;
}

export interface AnnouncementPayload {
  id: string;
  title: string;
  message: string;
  priority: AnnouncementPriority;
  direction: TextDirection;
  requireConfirm: boolean;
  createdAt: string;
}

export interface AnnouncementRecord extends AnnouncementPayload {
  active: boolean;
  targetMode: TargetMode;
  targetClientIds?: string[];
  deliverToLateJoiners: boolean;
  dismissedAt?: string;
  targetCount: number;
  recipients: Record<string, StudentAck>;
}

export interface ServerInfo {
  hostname: string;
  ips: string[];
  port: number;
  discoveryPort: number;
  teacherPassword?: string;
}

export interface TeacherStateMessage {
  type: 'state';
  students: StudentRecord[];
  announcements: AnnouncementRecord[];
  activeAnnouncementId: string | null;
  serverInfo: ServerInfo;
}

// Student -> Server WebSocket messages
export type StudentInboundMessage =
  | {
      type: 'register';
      clientId?: string;
      machineName: string;
      username: string;
      osVersion?: string;
      appVersion?: string;
    }
  | {
      type: 'delivered';
      announcementId: string;
    }
  | {
      type: 'confirm';
      announcementId: string;
    }
  | {
      type: 'ping';
    };

// Server -> Student WebSocket messages
export type StudentOutboundMessage =
  | {
      type: 'registered';
      clientId: string;
      serverTime: string;
    }
  | {
      type: 'announcement';
      announcement: AnnouncementPayload;
    }
  | {
      type: 'dismiss';
      announcementId: string;
    }
  | {
      type: 'pong';
    };
