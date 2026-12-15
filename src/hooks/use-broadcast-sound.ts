import { useCallback, useEffect, useRef, useState } from "react";

import type { BroadcastPhase } from "@/hooks/use-broadcast";

export type SoundName =
  | "spinning"
  | "end"
  | "win"
  | "coins"
  | "tick"
  | "loading";

const SOURCES: Record<SoundName, string> = {
  spinning: "/sounds/spinning.mp3",
  end: "/sounds/wheel-end.wav",
  win: "/sounds/win.wav",
  coins: "/sounds/coinspill.mp3",
  tick: "/sounds/take.wav",
  loading: "/sounds/loading.wav",
};

const BASE_VOLUMES: Record<SoundName, number> = {
  spinning: 0.65,
  end: 0.45,
  win: 0.85,
  coins: 0.72,
  tick: 0.22,
  loading: 0.25,
};

/**
 * Plays Royal Zodiac wheel spinning (/sounds/spinning.mp3), number reveal (/sounds/win.wav),
 * and coin shower (/sounds/coinspill.mp3) audio. Unlocks on first user interaction.
 */
export function useBroadcastSound(phase: BroadcastPhase, remaining: number) {
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(0.85);
  const poolRef = useRef<Partial<Record<SoundName, HTMLAudioElement>>>({});
  const enabledRef = useRef(false);
  const volumeRef = useRef(0.85);
  const phaseRef = useRef(phase);
  const tickRef = useRef<number | null>(null);

  useEffect(() => {
    volumeRef.current = volume;
    (Object.keys(poolRef.current) as SoundName[]).forEach((name) => {
      const audio = poolRef.current[name];
      if (audio) {
        audio.volume = Math.min(1, BASE_VOLUMES[name] * volume);
      }
    });
  }, [volume]);

  const ensurePool = useCallback(() => {
    if (poolRef.current.spinning) return;
    (Object.keys(SOURCES) as SoundName[]).forEach((name) => {
      const audio = new Audio(SOURCES[name]);
      audio.preload = "auto";
      if (name === "spinning") audio.loop = true;
      audio.volume = Math.min(1, BASE_VOLUMES[name] * volumeRef.current);
      poolRef.current[name] = audio;
    });
  }, []);

  const play = useCallback((name: SoundName) => {
    if (!enabledRef.current) return;
    const audio = poolRef.current[name];
    if (!audio) return;
    try {
      audio.volume = Math.min(1, BASE_VOLUMES[name] * volumeRef.current);
      audio.currentTime = 0;
      void audio.play().catch(() => {
        // Keep silent if browser refuses playback.
      });
    } catch {
      // Ignore audio element errors.
    }
  }, []);

  const stop = useCallback((name: SoundName) => {
    const audio = poolRef.current[name];
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
  }, []);

  const unlockSound = useCallback(() => {
    if (enabledRef.current) return;
    ensurePool();
    enabledRef.current = true;
    setMuted(false);
  }, [ensurePool]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onFirstGesture = () => {
      unlockSound();
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
    };
    window.addEventListener("pointerdown", onFirstGesture, { passive: true });
    window.addEventListener("keydown", onFirstGesture, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
    };
  }, [unlockSound]);

  const toggleSound = useCallback(async () => {
    if (muted) {
      ensurePool();
      enabledRef.current = true;
      setMuted(false);
      play("win");
    } else {
      enabledRef.current = false;
      setMuted(true);
      Object.values(poolRef.current).forEach((audio) => audio?.pause());
    }
  }, [ensurePool, muted, play]);

  const playSpinStart = useCallback(() => {
    play("spinning");
  }, [play]);

  const playWheelStop = useCallback(() => {
    stop("spinning");
  }, [stop]);

  const playDigitOpen = useCallback(() => {
    stop("spinning");
    play("win");
  }, [play, stop]);

  const playCoinShower = useCallback(() => {
    stop("spinning");
    play("win");
    play("coins");
  }, [play, stop]);

  const playRevealStage = useCallback(
    (stage: number) => {
      if (stage >= 4) {
        playCoinShower();
      } else {
        playDigitOpen();
      }
    },
    [playCoinShower, playDigitOpen],
  );

  const playReveal = useCallback(() => playCoinShower(), [playCoinShower]);

  useEffect(() => {
    if (!enabledRef.current) return;
    if (phase === "idle") {
      stop("spinning");
    }
    if (phase === phaseRef.current) return;

    if (phase === "spinning") {
      play("spinning");
    } else if (phase === "complete") {
      stop("spinning");
      play("coins");
    } else if (phase === "countdown") {
      play("loading");
    }
    phaseRef.current = phase;
  }, [phase, play, stop]);

  useEffect(() => {
    if (!enabledRef.current || phase !== "countdown") return;
    if (tickRef.current) window.clearInterval(tickRef.current);
    if (remaining <= 0) return;
    tickRef.current = window.setInterval(() => {
      play("tick");
    }, 1000);
    return () => {
      if (tickRef.current) window.clearInterval(tickRef.current);
      tickRef.current = null;
    };
  }, [muted, phase, play, remaining]);

  useEffect(
    () => () => {
      Object.values(poolRef.current).forEach((audio) => {
        if (!audio) return;
        audio.pause();
        audio.src = "";
      });
    },
    [],
  );

  return {
    muted,
    volume,
    setVolume,
    toggleSound,
    playSpinStart,
    playWheelStop,
    playDigitOpen,
    playCoinShower,
    playRevealStage,
    playReveal,
  };
}
