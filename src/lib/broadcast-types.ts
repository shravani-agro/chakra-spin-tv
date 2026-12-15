export type SessionStatus = "pending" | "published";

export interface BroadcastSession {
  id: string;
  sessionDate: string;
  startsAt: string;
  status: SessionStatus;
  officialPatti: string | null;
  officialAnk: string | null;
  publishedAt: string | null;
}

export interface DisplaySettings {
  brandName: string;
  logoUrl: string | null;
  chakraUrl: string | null;
  animationSpeed: number;
  soundEnabled: boolean;
  theme: "royal-crimson" | "champagne-ivory" | "deep-burgundy";
  countdownSeconds: number;
  youtubeUrl: string | null;
  videoEnabled: boolean;
  videoDurationSeconds: number;
  demoEnabled: boolean;
  demoRunning: boolean;
  demoStartedAt: string | null;
  demoRemainingSeconds: number;
}

export interface AuditLogEntry {
  id: string;
  sessionId: string;
  action: "publish" | "correct";
  previousPatti: string | null;
  previousAnk: string | null;
  newPatti: string;
  newAnk: string;
  reason: string;
  createdAt: string;
}

export interface BroadcastState {
  sessions: BroadcastSession[];
  settings: DisplaySettings;
  serverTime: string;
}

export interface ResultActivity {
  id: string;
  sessionId: string;
  patti: string;
  ank: string;
  publishedAt: string;
}

export interface AdminDashboardData {
  sessions: BroadcastSession[];
  settings: DisplaySettings;
  activity: ResultActivity[];
  auditLogs: AuditLogEntry[];
  totalPublished: number;
  serverTime: string;
}
