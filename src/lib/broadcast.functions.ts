// The whole broadcast runs on this browser's cache memory (localStorage).
// No Supabase, no server, no account: the administrator writes here and the TV reads here.
import type {
  AdminDashboardData,
  AuditLogEntry,
  BroadcastSession,
  BroadcastState,
  DisplaySettings,
  ResultActivity,
} from "@/lib/broadcast-types";
import { getIndiaSessionDate, getUpcomingIndiaHours } from "@/lib/india-time";
import { calculateAnk, getYouTubeVideoId, isValidPatti } from "@/lib/patti";

const STORAGE_KEY = "rz-broadcast-cache-v1";
const BROADCAST_CHANNEL_NAME = "rz-broadcast-channel";
export const BROADCAST_STORE_EVENT = "rz-broadcast-updated";

// Pending sessions more than a few hours old are dropped so the cache stays small.
const PENDING_RETENTION_MS = 6 * 60 * 60 * 1000;
const MAX_ARTWORK_CHARS = 2_500_000;

export const DEFAULT_SETTINGS: DisplaySettings = {
  brandName: "राशि आधारित स्टारलाइन",
  logoUrl: null,
  chakraUrl: null,
  animationSpeed: 3,
  soundEnabled: true,
  theme: "royal-crimson",
  countdownSeconds: 300,
  youtubeUrl: null,
  videoEnabled: false,
  videoDurationSeconds: 60,
  demoEnabled: false,
  demoRunning: false,
  demoStartedAt: null,
  demoRemainingSeconds: 300,
};

interface Store {
  sessions: BroadcastSession[];
  settings: DisplaySettings;
  activity: ResultActivity[];
  auditLogs: AuditLogEntry[];
}

// Server-side fallback: one store per server instance so the first render has data.
let memoryStore: Store | null = null;

function newId() {
  const cryptoApi = typeof crypto !== "undefined" ? crypto : undefined;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") return cryptoApi.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);
    return (char === "x" ? value : (value & 0x3) | 0x8).toString(16);
  });
}

function safeStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function ensureHourlySessions(store: Store, now: Date) {
  let changed = false;
  const existingTimes = new Set(store.sessions.map((session) => session.startsAt));

  for (const start of getUpcomingIndiaHours(now, 4)) {
    const startsAt = start.toISOString();
    if (existingTimes.has(startsAt)) continue;
    store.sessions.push({
      id: newId(),
      sessionDate: getIndiaSessionDate(start),
      startsAt,
      status: "pending",
      officialPatti: null,
      officialAnk: null,
      publishedAt: null,
    });
    existingTimes.add(startsAt);
    changed = true;
  }

  const oldest = now.getTime() - PENDING_RETENTION_MS;
  const before = store.sessions.length;
  store.sessions = store.sessions.filter(
    (session) => session.status === "published" || new Date(session.startsAt).getTime() >= oldest,
  );
  return changed || store.sessions.length !== before;
}

function createStore(now: Date): Store {
  const store: Store = { sessions: [], settings: { ...DEFAULT_SETTINGS }, activity: [], auditLogs: [] };
  ensureHourlySessions(store, now);
  return store;
}

function normalize(raw: unknown, now: Date): Store {
  const fallback = createStore(now);
  if (!raw || typeof raw !== "object") return fallback;
  const value = raw as Partial<Store>;
  const sessions = Array.isArray(value.sessions)
    ? value.sessions
        .filter((session): session is BroadcastSession => Boolean(session && typeof session.id === "string"))
        .map((session) => ({
          id: session.id,
          sessionDate: session.sessionDate,
          startsAt: session.startsAt,
          status: session.status === "published" ? ("published" as const) : ("pending" as const),
          officialPatti: session.officialPatti ?? null,
          officialAnk: session.officialAnk ?? null,
          publishedAt: session.publishedAt ?? null,
        }))
    : fallback.sessions;
  const activity = Array.isArray(value.activity)
    ? value.activity.filter((item): item is ResultActivity => Boolean(item && typeof item.id === "string"))
    : [];
  const auditLogs = Array.isArray(value.auditLogs)
    ? value.auditLogs.filter((item): item is AuditLogEntry => Boolean(item && typeof item.id === "string"))
    : [];
  return {
    sessions,
    settings: { ...DEFAULT_SETTINGS, ...(value.settings ?? {}) },
    activity,
    auditLogs,
  };
}

function persist(store: Store) {
  const storage = safeStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    throw new Error("The browser cache is full. Use a smaller artwork image.");
  }
}

function readStore(): Store {
  const now = new Date();
  const storage = safeStorage();
  if (!storage) {
    if (!memoryStore) memoryStore = createStore(now);
    ensureHourlySessions(memoryStore, now);
    return memoryStore;
  }

  let store: Store;
  let changed = false;
  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (rawText) {
      store = normalize(JSON.parse(rawText), now);
    } else {
      store = createStore(now);
      changed = true;
    }
  } catch {
    store = createStore(now);
    changed = true;
  }
  if (ensureHourlySessions(store, now)) changed = true;
  if (changed) persist(store);
  return store;
}

function writeStore(store: Store) {
  persist(store);
  memoryStore = store;
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(BROADCAST_STORE_EVENT));
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channel.postMessage({ type: "store-updated", at: Date.now() });
      channel.close();
    } catch {
      // Ignore BroadcastChannel errors in restricted contexts.
    }
  }
}

function byStartDesc(a: BroadcastSession, b: BroadcastSession) {
  return new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime();
}

function findSession(store: Store, sessionId: string) {
  return store.sessions.find((session) => session.id === sessionId) ?? null;
}

function validArtwork(value: string | null) {
  if (!value) return true;
  return value.startsWith("https://") || value.startsWith("data:image/");
}

export function subscribeToBroadcastStore(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const onLocal = () => listener();
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channel.onmessage = () => listener();
    } catch {
      channel = null;
    }
  }
  window.addEventListener(BROADCAST_STORE_EVENT, onLocal);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(BROADCAST_STORE_EVENT, onLocal);
    window.removeEventListener("storage", onStorage);
    channel?.close();
  };
}

export function getBroadcastState(): BroadcastState {
  const store = readStore();
  return {
    sessions: [...store.sessions].sort(byStartDesc),
    settings: store.settings,
    serverTime: new Date().toISOString(),
  };
}

export function getAdminDashboard(): AdminDashboardData {
  const store = readStore();
  return {
    sessions: [...store.sessions].sort(byStartDesc),
    settings: store.settings,
    activity: [...store.activity]
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .slice(0, 20),
    auditLogs: [...store.auditLogs]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 50),
    totalPublished: store.sessions.filter((session) => session.status === "published").length,
    serverTime: new Date().toISOString(),
  };
}

export function publishOpenResult(input: { data: { sessionId: string; patti: string } }): BroadcastSession {
  const { sessionId, patti } = input.data;
  if (!isValidPatti(patti)) throw new Error("Select an official Patti from the 220-Patti list");
  const ank = calculateAnk(patti);
  if (!ank) throw new Error("Invalid Patti");

  const store = readStore();
  const session = findSession(store, sessionId);
  if (!session) throw new Error("That session is no longer in the cache. Refresh the page.");
  if (session.status === "published") throw new Error("This session already has a published result");

  const publishedAt = new Date().toISOString();
  session.status = "published";
  session.officialPatti = patti;
  session.officialAnk = ank;
  session.publishedAt = publishedAt;
  store.activity.push({ id: newId(), sessionId, patti, ank, publishedAt });
  store.auditLogs.push({
    id: newId(),
    sessionId,
    action: "publish",
    previousPatti: null,
    previousAnk: null,
    newPatti: patti,
    newAnk: ank,
    reason: "Official Open Result published",
    createdAt: publishedAt,
  });

  writeStore(store);
  return { ...session };
}

export function correctPublishedResult(input: {
  data: { sessionId: string; patti: string; reason: string };
}): BroadcastSession {
  const { sessionId, patti } = input.data;
  const reason = input.data.reason.trim();
  if (!isValidPatti(patti)) throw new Error("Select an official Patti from the 220-Patti list");
  const ank = calculateAnk(patti);
  if (!ank) throw new Error("Invalid Patti");
  if (reason.length < 3) throw new Error("Enter an audit reason (at least 3 characters) for the correction");

  const store = readStore();
  const session = findSession(store, sessionId);
  if (!session) throw new Error("That session is no longer in the cache. Refresh the page.");
  if (session.status !== "published") throw new Error("Only published sessions can be corrected");

  const previousPatti = session.officialPatti;
  const previousAnk = session.officialAnk;
  const correctedAt = new Date().toISOString();

  session.officialPatti = patti;
  session.officialAnk = ank;
  store.activity.push({ id: newId(), sessionId, patti, ank, publishedAt: correctedAt });
  store.auditLogs.push({
    id: newId(),
    sessionId,
    action: "correct",
    previousPatti,
    previousAnk,
    newPatti: patti,
    newAnk: ank,
    reason,
    createdAt: correctedAt,
  });

  writeStore(store);
  return { ...session };
}

export function createHourlySession(input: { data: { startsAt: string } }): BroadcastSession {
  const start = new Date(input.data.startsAt);
  if (Number.isNaN(start.getTime())) throw new Error("Enter a valid session time");

  const store = readStore();
  const startsAt = start.toISOString();
  if (store.sessions.some((session) => session.startsAt === startsAt)) {
    throw new Error("A session already exists at that time");
  }

  const session: BroadcastSession = {
    id: newId(),
    sessionDate: getIndiaSessionDate(start),
    startsAt,
    status: "pending",
    officialPatti: null,
    officialAnk: null,
    publishedAt: null,
  };
  store.sessions.push(session);
  writeStore(store);
  return { ...session };
}

export function updatePendingSession(input: { data: { sessionId: string; startsAt: string } }): BroadcastSession {
  const start = new Date(input.data.startsAt);
  if (Number.isNaN(start.getTime())) throw new Error("Enter a valid session time");

  const store = readStore();
  const session = findSession(store, input.data.sessionId);
  if (!session) throw new Error("That session is no longer in the cache. Refresh the page.");
  if (session.status === "published") throw new Error("Published sessions cannot be changed");

  const startsAt = start.toISOString();
  const clash = store.sessions.some((item) => item.id !== session.id && item.startsAt === startsAt);
  if (clash) throw new Error("That session time is already in use");

  session.startsAt = startsAt;
  session.sessionDate = getIndiaSessionDate(start);
  writeStore(store);
  return { ...session };
}

export function saveDisplaySettings(input: {
  data: {
    brandName: string;
    logoUrl?: string | null;
    chakraUrl: string | null;
    animationSpeed: number;
    soundEnabled: boolean;
    theme: DisplaySettings["theme"];
    countdownSeconds: number;
    youtubeUrl: string | null;
    videoEnabled: boolean;
    videoDurationSeconds: number;
  };
}) {
  const data = input.data;
  const brandName = data.brandName.trim();
  if (brandName.length < 2 || brandName.length > 40) throw new Error("Brand name must be 2 to 40 characters");
  if (data.youtubeUrl && !getYouTubeVideoId(data.youtubeUrl)) throw new Error("Enter a valid YouTube URL");
  if (data.logoUrl !== undefined && !validArtwork(data.logoUrl)) {
    throw new Error("Logo must be an uploaded image or a secure image URL");
  }
  if (data.logoUrl && data.logoUrl.length > MAX_ARTWORK_CHARS) {
    throw new Error("Logo image is too large. Use an image under 2 MB.");
  }
  if (!validArtwork(data.chakraUrl)) throw new Error("Artwork must be an uploaded image or a secure image URL");
  if (data.chakraUrl && data.chakraUrl.length > MAX_ARTWORK_CHARS) {
    throw new Error("Artwork image is too large. Use an image under 2 MB.");
  }
  if (data.countdownSeconds < 60 || data.countdownSeconds > 900) throw new Error("Countdown must be 1 to 15 minutes");
  if (data.videoDurationSeconds < 10 || data.videoDurationSeconds > 3600) {
    throw new Error("Video duration must be 10 to 3600 seconds");
  }

  const store = readStore();
  store.settings = {
    ...store.settings,
    brandName,
    logoUrl: data.logoUrl !== undefined ? data.logoUrl : store.settings.logoUrl,
    chakraUrl: data.chakraUrl,
    animationSpeed: Math.min(5, Math.max(1, Math.round(data.animationSpeed))),
    soundEnabled: data.soundEnabled,
    theme: data.theme,
    countdownSeconds: data.countdownSeconds,
    youtubeUrl: data.youtubeUrl,
    videoEnabled: data.videoEnabled,
    videoDurationSeconds: data.videoDurationSeconds,
    demoRemainingSeconds: Math.min(store.settings.demoRemainingSeconds, data.countdownSeconds),
  };
  writeStore(store);
  return { success: true };
}

export function setDemoCountdown(input: {
  data: { action: "start" | "pause" | "reset"; remaining?: number };
}) {
  const store = readStore();
  const settings = store.settings;

  let remaining = input.data.remaining ?? settings.demoRemainingSeconds;
  if (input.data.action === "pause" && settings.demoRunning && settings.demoStartedAt) {
    const elapsed = Math.floor((Date.now() - new Date(settings.demoStartedAt).getTime()) / 1000);
    remaining = Math.max(0, settings.demoRemainingSeconds - elapsed);
  }
  if (input.data.action === "reset") remaining = settings.countdownSeconds;

  store.settings = {
    ...settings,
    demoEnabled: input.data.action !== "reset",
    demoRunning: input.data.action === "start",
    demoStartedAt: input.data.action === "start" ? new Date().toISOString() : null,
    demoRemainingSeconds: Math.max(0, Math.min(900, Math.round(remaining))),
  };
  writeStore(store);
  return { success: true, remaining: store.settings.demoRemainingSeconds };
}
