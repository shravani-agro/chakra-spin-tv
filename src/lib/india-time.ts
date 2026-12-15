export const INDIA_TIME_ZONE = "Asia/Kolkata";

const indiaParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: INDIA_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function partsFor(date: Date) {
  const parts = indiaParts.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "00";
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

export function getIndiaHourStart(value: Date) {
  const parts = partsFor(value);
  return new Date(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:00:00+05:30`);
}

export function getUpcomingIndiaHours(value: Date, count = 3) {
  const first = getIndiaHourStart(value);
  return Array.from({ length: count }, (_, index) => new Date(first.getTime() + index * 3_600_000));
}

export function getIndiaSessionDate(value: string | Date) {
  const parts = partsFor(typeof value === "string" ? new Date(value) : value);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function formatIndiaTime(value: string | Date, includeSeconds = false) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: INDIA_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: includeSeconds ? "2-digit" : undefined,
    hour12: true,
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function formatIndiaDate(value: string | Date, weekday = true) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: INDIA_TIME_ZONE,
    weekday: weekday ? "short" : undefined,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function getSessionTiming(startsAt: string | Date, now: Date, countdownSeconds = 300) {
  const start = typeof startsAt === "string" ? new Date(startsAt) : startsAt;
  const secondsToStart = Math.ceil((start.getTime() - now.getTime()) / 1000);
  const inFinalCountdown = secondsToStart > 0 && secondsToStart <= countdownSeconds;

  return {
    secondsToStart,
    remaining: inFinalCountdown ? secondsToStart : secondsToStart <= 0 ? 0 : countdownSeconds,
    inFinalCountdown,
    awaitingResult: secondsToStart <= 0,
  };
}

export function getDemoRemaining(settings: {
  demo_enabled: boolean;
  demo_running: boolean;
  demo_started_at: string | null;
  demo_remaining_seconds: number;
}, now: Date) {
  if (!settings.demo_enabled) return null;
  if (!settings.demo_running || !settings.demo_started_at) return settings.demo_remaining_seconds;
  const elapsed = Math.floor((now.getTime() - new Date(settings.demo_started_at).getTime()) / 1000);
  return Math.max(0, settings.demo_remaining_seconds - elapsed);
}
