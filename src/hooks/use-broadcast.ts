import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { BroadcastSession, BroadcastState } from "@/lib/broadcast-types";
import { getDemoRemaining, getIndiaHourStart, getIndiaSessionDate, getSessionTiming } from "@/lib/india-time";

export type BroadcastPhase = "idle" | "countdown" | "spinning" | "reveal" | "complete" | "awaiting";

export const BROADCAST_TIMING = {
  spinDown: 2_600,
  completedHold: 60_000,
} as const;

// Kept for the existing demonstration screen while the official-result screen is connected.
export function useBroadcastCycle(resultCount: number) {
  const [phase, setPhase] = useState<BroadcastPhase>("reveal");
  const [resultIndex, setResultIndex] = useState(0);
  const [remaining, setRemaining] = useState(300);

  useEffect(() => {
    if (phase === "countdown") {
      setRemaining(300);
      const interval = setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
      const timeout = setTimeout(() => {
        setRemaining(0);
        setPhase("spinning");
      }, 300_000);
      return () => {
        clearInterval(interval);
        clearTimeout(timeout);
      };
    }

    const duration = phase === "reveal" ? 7_600 : phase === "complete" ? 4_500 : 5_500;
    const timeout = setTimeout(() => {
      if (phase === "reveal") setPhase("complete");
      else if (phase === "complete") setPhase("countdown");
      else {
        setResultIndex((value) => (value + 1) % resultCount);
        setPhase("reveal");
      }
    }, duration);
    return () => clearTimeout(timeout);
  }, [phase, resultCount]);

  return {
    phase,
    resultIndex,
    remaining,
    countdownProgress: phase === "countdown" ? (300 - remaining) / 300 : 0,
  };
}

function byPublicationDesc(a: BroadcastSession, b: BroadcastSession) {
  return new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime();
}

export function useOfficialBroadcast(state: BroadcastState | undefined, now: Date) {
  const [phase, setPhase] = useState<BroadcastPhase>("idle");
  const [displayResult, setDisplayResult] = useState<BroadcastSession | null>(null);
  const [resultRunId, setResultRunId] = useState(0);
  const publicationRef = useRef<string | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const holdUntilRef = useRef(0);

  const published = useMemo(
    () => state?.sessions.filter((session) => session.status === "published" && session.officialPatti && session.officialAnk).sort(byPublicationDesc) ?? [],
    [state?.sessions],
  );
  const latestPublished = published[0] ?? null;
  const publicationKey = latestPublished ? `${latestPublished.id}:${latestPublished.publishedAt}` : null;

  const targetSession = useMemo(() => {
    const pending = state?.sessions.filter((session) => session.status === "pending") ?? [];
    const upcoming = pending
      .filter((session) => new Date(session.startsAt).getTime() >= now.getTime())
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())[0];
    if (upcoming) return upcoming;
    return pending.sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime())[0] ?? null;
  }, [now, state?.sessions]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  const beginReveal = useCallback((session: BroadcastSession) => {
    clearTimers();
    holdUntilRef.current = Number.POSITIVE_INFINITY;
    setDisplayResult(session);
    setResultRunId((value) => value + 1);
    setPhase("spinning");
    timersRef.current.push(setTimeout(() => setPhase("reveal"), BROADCAST_TIMING.spinDown));
  }, [clearTimers]);

  useEffect(() => {
    if (!latestPublished || !publicationKey) return;
    if (publicationRef.current === null) {
      publicationRef.current = publicationKey;
      setDisplayResult(latestPublished);
      return;
    }
    if (publicationRef.current === publicationKey) return;
    publicationRef.current = publicationKey;
    beginReveal(latestPublished);
  }, [beginReveal, latestPublished, publicationKey]);

  useEffect(() => clearTimers, [clearTimers]);

  const demoRemaining = state ? getDemoRemaining({
    demo_enabled: state.settings.demoEnabled,
    demo_running: state.settings.demoRunning,
    demo_started_at: state.settings.demoStartedAt,
    demo_remaining_seconds: state.settings.demoRemainingSeconds,
  }, now) : null;
  const countdownSeconds = state?.settings.countdownSeconds ?? 300;
  const timing = targetSession ? getSessionTiming(targetSession.startsAt, now, countdownSeconds) : null;

  useEffect(() => {
    if (phase === "spinning" || phase === "reveal") return;
    if (phase === "complete" && Date.now() < holdUntilRef.current) return;

    if (demoRemaining !== null) {
      setPhase(demoRemaining > 0 ? "countdown" : "awaiting");
    } else if (timing?.inFinalCountdown) {
      setPhase("countdown");
    } else if (timing?.awaitingResult && targetSession?.status === "pending") {
      setPhase("awaiting");
    } else {
      setPhase("idle");
    }
  }, [demoRemaining, now, phase, targetSession?.status, timing?.awaitingResult, timing?.inFinalCountdown]);

  const handleFinalReveal = useCallback(() => {
    holdUntilRef.current = Date.now() + BROADCAST_TIMING.completedHold;
    setPhase("complete");
  }, []);

  const replay = useCallback(() => {
    if (displayResult) beginReveal(displayResult);
  }, [beginReveal, displayResult]);

  const remaining = demoRemaining ?? Math.max(0, timing?.secondsToStart ?? countdownSeconds);
  const countdownProgress = phase === "countdown" ? Math.min(1, Math.max(0, (countdownSeconds - remaining) / countdownSeconds)) : 0;
  const upcomingSession = targetSession ?? null;
  const currentHour = getIndiaHourStart(now).getTime();
  const scheduledNext = state?.sessions
    .filter((session) => session.status === "pending" && new Date(session.startsAt).getTime() > Math.max(now.getTime(), currentHour))
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())[0] ?? null;
  // Always show the next hourly session, even before its row is created.
  const nextHour = new Date(currentHour + 3_600_000);
  const nextSession: BroadcastSession | null = scheduledNext ?? {
    id: "next-hour",
    sessionDate: getIndiaSessionDate(nextHour),
    startsAt: nextHour.toISOString(),
    status: "pending",
    officialPatti: null,
    officialAnk: null,
    publishedAt: null,
  };

  return {
    phase,
    displayResult,
    resultRunId,
    remaining,
    countdownProgress,
    upcomingSession,
    nextSession,
    history: published.slice(0, 12),
    replay,
    handleFinalReveal,
  };
}

export function formatCountdown(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60).toString().padStart(2, "0");
  const remainder = (safeSeconds % 60).toString().padStart(2, "0");
  return { minutes, remainder, formatted: `${minutes}:${remainder}` };
}
