import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FocusContext,
  init as initSpatialNavigation,
  useFocusable,
} from "@noriginmedia/norigin-spatial-navigation";
import { useEffect, useRef, useState } from "react";
import {
  Calendar,
  Clock,
  Maximize,
  Play,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";

import { ResultReveal } from "@/components/broadcast/ResultReveal";
import {
  formatCountdown,
  useOfficialBroadcast,
  type BroadcastPhase,
} from "@/hooks/use-broadcast";
import { useBroadcastSound } from "@/hooks/use-broadcast-sound";
import { getBroadcastState, subscribeToBroadcastStore } from "@/lib/broadcast.functions";
import type { BroadcastSession, BroadcastState } from "@/lib/broadcast-types";
import { formatIndiaDate, formatIndiaTime } from "@/lib/india-time";
import { SUGGESTED_VIDEOS, getSuggestedVideoUrl } from "@/lib/movie-videos";
import { getYouTubeEmbedUrl, getYouTubeVideoId } from "@/lib/patti";

const CHAKRA_SRC = "/chakra-spin.png";

const RESULTS = [
  "123-6",
  "245-1",
  "347-4",
  "128-1",
  "560-1",
  "234-9",
  "456-5",
  "789-4",
  "345-2",
  "678-1",
  "111-3",
  "000-0",
];

const TIMES = [
  "10:30",
  "10:25",
  "10:20",
  "10:15",
  "10:10",
  "10:05",
  "10:00",
  "09:55",
  "09:50",
  "09:45",
  "09:40",
  "09:35",
];

export const broadcastLoader = async () => {
  try {
    return await getBroadcastState();
  } catch {
    return null;
  }
};

export const broadcastHead = () => ({
  meta: [
    { title: "Royal Zodiac — Live Open Result" },
    {
      name: "description",
      content:
        "Watch Royal Zodiac's premium live open-result broadcast with animated Patti and Ank reveals.",
    },
    { property: "og:title", content: "Royal Zodiac — Live Open Result" },
    {
      property: "og:description",
      content:
        "A cinematic Royal Zodiac live broadcast with a golden digit-by-digit result reveal.",
    },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
  links: [
    { rel: "preconnect", href: "https://fonts.googleapis.com" },
    {
      rel: "stylesheet",
      href: "https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@700;900&family=Cinzel:wght@500;700;900&family=Marcellus&display=swap",
    },
  ],
});

function toggleFullscreen() {
  if (typeof document === "undefined") return;
  if (document.fullscreenElement) {
    void document.exitFullscreen?.();
  } else {
    void document.documentElement.requestFullscreen?.();
  }
}

function useScale() {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const fitScreen = () => {
      const viewport = window.visualViewport;
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      setScale(Math.min(width / 1920, height / 1080));
    };

    fitScreen();
    window.addEventListener("resize", fitScreen);
    window.visualViewport?.addEventListener("resize", fitScreen);
    return () => {
      window.removeEventListener("resize", fitScreen);
      window.visualViewport?.removeEventListener("resize", fitScreen);
    };
  }, []);

  return scale;
}

function usePortraitLayout() {
  const [portrait, setPortrait] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 900px) and (orientation: portrait)");
    const update = () => setPortrait(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return portrait;
}

function useClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return {
    now: now ?? new Date(),
    clock: now ? formatIndiaTime(now, true) : "10:33:00",
    date: now ? formatIndiaDate(now) : "Mon, 14 Dec 2026",
  };
}

/**
 * Auto-hides TV corner controls after 3.5s of inactivity so the TV stays 100% clean.
 */
function useIdleControls() {
  const [visible, setVisible] = useState(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const wake = () => {
      setVisible(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setVisible(false), 3500);
    };
    wake();
    window.addEventListener("pointermove", wake, { passive: true });
    window.addEventListener("pointerdown", wake, { passive: true });
    window.addEventListener("keydown", wake, { passive: true });
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);

  return visible;
}

/**
 * Unhurried continuous test animation loop triggered by TEST ANIMATION button.
 */
function useTestBroadcastLoop(enabled: boolean, resultCount: number) {
  const [phase, setPhase] = useState<BroadcastPhase>("reveal");
  const [resultIndex, setResultIndex] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setPhase("reveal");
      return;
    }
    if (phase === "complete") {
      const timer = setTimeout(() => {
        setResultIndex((value) => (value + 1) % resultCount);
        setPhase("reveal");
      }, 6_000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [enabled, phase, resultCount]);

  return {
    phase,
    resultIndex,
    completeRevealNow: () => setPhase("complete"),
  };
}

/**
 * Realistic clockwise spin-stop-reveal choreography:
 * "BE READY FOR RESULT" (2.8s) ->
 * Spin 1 -> Slow Stop -> Digit 1
 * Spin 2 -> Slow Stop -> Digit 12
 * Spin 3 -> Slow Stop -> Full Panna 123
 * Fly & Stack Panna into Recent Open History FIRST (Ank still hidden as ?)
 * Spin 4 -> Slow Stop -> Ank shown in middle of spinner + revealed in History + Coin Shower
 */
type RevealStep =
  | "ready"
  | "spin-1"
  | "slow-1"
  | "show-1"
  | "spin-2"
  | "slow-2"
  | "show-2"
  | "spin-3"
  | "slow-3"
  | "show-3"
  | "fly-history"
  | "spin-ank"
  | "slow-ank"
  | "show-ank"
  | "done";

function useSpinRevealChoreography(
  active: boolean,
  runKey: string,
  callbacks: {
    onSpinStart: () => void;
    onWheelStop: () => void;
    onDigitOpen: () => void;
    onCoinShower: () => void;
    onComplete: () => void;
  },
) {
  const [step, setStep] = useState<RevealStep>(active ? "ready" : "done");
  const cbRef = useRef(callbacks);

  useEffect(() => {
    cbRef.current = callbacks;
  }, [callbacks]);

  useEffect(() => {
    if (!active) {
      setStep("done");
      return;
    }

    setStep("ready");

    const timeline: [number, RevealStep, (() => void) | undefined][] = [
      // Show "BE READY FOR RESULT" first, then start clockwise spin
      [2_800, "spin-1", () => cbRef.current.onSpinStart()],
      [4_900, "slow-1", undefined],
      [6_200, "show-1", () => { cbRef.current.onWheelStop(); cbRef.current.onDigitOpen(); }],
      // Spin 2 -> slow down -> stop + Digit 12 + win.wav
      [7_600, "spin-2", () => cbRef.current.onSpinStart()],
      [9_600, "slow-2", undefined],
      [10_900, "show-2", () => { cbRef.current.onWheelStop(); cbRef.current.onDigitOpen(); }],
      // Spin 3 -> slow down -> stop + Full Panna 123 + win.wav
      [12_300, "spin-3", () => cbRef.current.onSpinStart()],
      [14_300, "slow-3", undefined],
      [15_600, "show-3", () => { cbRef.current.onWheelStop(); cbRef.current.onDigitOpen(); }],
      // BEFORE Ank: Wheel glides left & Panna stacks up into Recent Open History (Ank not shown yet!)
      [17_000, "fly-history", undefined],
      // THEN Spin 4 -> slow down -> stop + Ank shown in middle + Ank added to History + Coin Shower
      [18_400, "spin-ank", () => cbRef.current.onSpinStart()],
      [20_600, "slow-ank", undefined],
      [22_000, "show-ank", () => { cbRef.current.onWheelStop(); cbRef.current.onCoinShower(); }],
      [23_400, "done", () => cbRef.current.onComplete()],
    ];

    const timers = timeline.map(([delay, nextStep, fn]) =>
      setTimeout(() => {
        setStep(nextStep);
        fn?.();
      }, delay),
    );

    return () => timers.forEach(clearTimeout);
  }, [active, runKey]);

  const isReadyBanner = step === "ready";
  const isSpinning =
    step === "spin-1" || step === "spin-2" || step === "spin-3" || step === "spin-ank";

  const visibleDigitsCount =
    step === "show-1" || step === "spin-2" || step === "slow-2"
      ? 1
      : step === "show-2" || step === "spin-3" || step === "slow-3"
        ? 2
        : step === "show-3" ||
            step === "fly-history" ||
            step === "spin-ank" ||
            step === "slow-ank" ||
            step === "show-ank" ||
            step === "done"
          ? 3
          : 0;

  const showHistoryNow =
    step === "fly-history" ||
    step === "spin-ank" ||
    step === "slow-ank" ||
    step === "show-ank" ||
    step === "done";

  const showAnk = step === "show-ank" || step === "done";
  const isFlying = step === "fly-history";

  return { step, isReadyBanner, isSpinning, visibleDigitsCount, showHistoryNow, showAnk, isFlying };
}

/**
 * Smooth, centered casino-grade rotation physics with exponential deceleration to a stop.
 */
function useChakraRotation(
  artworkRef: React.RefObject<HTMLImageElement | null>,
  phase: BroadcastPhase,
  wheelSpinning: boolean,
  countdownProgress: number,
  speedFactor: number,
) {
  const phaseRef = useRef(phase);
  const spinningRef = useRef(wheelSpinning);
  const progressRef = useRef(countdownProgress);
  const speedFactorRef = useRef(speedFactor);
  const angleRef = useRef(0);
  const speedRef = useRef(0);

  useEffect(() => {
    phaseRef.current = phase;
    spinningRef.current = wheelSpinning;
    progressRef.current = countdownProgress;
    speedFactorRef.current = speedFactor;
  }, [phase, wheelSpinning, countdownProgress, speedFactor]);

  useEffect(() => {
    let frame = 0;
    let previous = performance.now();

    const rotate = (time: number) => {
      const delta = Math.min((time - previous) / 1000, 0.05);
      previous = time;
      const currentPhase = phaseRef.current;

      let targetSpeed = 0;
      if (currentPhase === "reveal") {
        targetSpeed = spinningRef.current ? 460 : 0;
      } else if (currentPhase === "spinning") {
        targetSpeed = 420;
      } else if (currentPhase === "countdown") {
        targetSpeed = 110 + progressRef.current * 240;
      } else if (currentPhase === "awaiting") {
        targetSpeed = 45;
      } else {
        targetSpeed = 0;
      }

      const scaledTarget = Math.max(0, targetSpeed * speedFactorRef.current);
      // Strictly clockwise (speed >= 0), smooth ramp-up and silky-smooth deceleration
      const smoothing = scaledTarget > speedRef.current ? 3.8 : 2.3;
      speedRef.current = Math.max(0, speedRef.current + (scaledTarget - speedRef.current) * (1 - Math.exp(-delta * smoothing)));
      if (scaledTarget === 0 && speedRef.current < 0.35) {
        speedRef.current = 0;
      }

      angleRef.current = (angleRef.current + speedRef.current * delta) % 360;

      if (artworkRef.current) {
        artworkRef.current.style.transform = `rotate(${angleRef.current}deg)`;
      }
      frame = requestAnimationFrame(rotate);
    };

    frame = requestAnimationFrame(rotate);
    return () => cancelAnimationFrame(frame);
  }, [artworkRef]);
}

function Ornament({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 20" className={className} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="og-screen" x1="0" x2="1">
          <stop offset="0" stopColor="#c8952f" stopOpacity="0" />
          <stop offset=".5" stopColor="#f7dc8e" />
          <stop offset="1" stopColor="#c8952f" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" y1="10" x2="170" y2="10" stroke="url(#og-screen)" strokeWidth="1.5" />
      <line x1="230" y1="10" x2="400" y2="10" stroke="url(#og-screen)" strokeWidth="1.5" />
      <path d="M200 2 L208 10 L200 18 L192 10 Z" fill="#f3d27a" />
      <circle cx="180" cy="10" r="2.5" fill="#f3d27a" />
      <circle cx="220" cy="10" r="2.5" fill="#f3d27a" />
    </svg>
  );
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`relative rounded-2xl p-[2px] shadow-[0_20px_50px_-10px_rgba(60,0,0,.7),0_0_30px_rgba(243,210,122,.22)] ${className}`}
      style={{
        background: "linear-gradient(135deg,#fff1c2,#c8952f 30%,#f7dc8e 55%,#8a5a14 80%,#f3d27a)",
      }}
    >
      <div
        className="relative h-full w-full overflow-hidden rounded-[14px]"
        style={{
          background:
            "linear-gradient(160deg, oklch(0.42 0.17 25 / 0.9) 0%, oklch(0.28 0.12 20 / 0.92) 55%, oklch(0.22 0.09 15 / 0.95) 100%)",
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[.1]"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, #f7dc8e 1px, transparent 0)",
            backgroundSize: "18px 18px",
          }}
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-linear-to-b from-white/10 to-transparent" />
        <div className="relative h-full">{children}</div>
      </div>
    </div>
  );
}

function CoinShower({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 64 }).map((_, index) => {
        const size = 26 + (index % 4) * 8;
        const left = (index * 16.3 + (index % 5) * 3.5) % 97;
        const duration = 2.2 + (index % 6) * 0.38;
        const delay = (index % 12) * 0.19;
        const sway = (index % 2 === 0 ? 1 : -1) * (18 + (index % 4) * 12);
        return (
          <div
            key={index}
            className="rz-coin absolute -top-[90px] flex items-center justify-center rounded-full border-2 border-[#fff7d6] font-serif font-black text-[#633906] shadow-[0_0_20px_rgba(255,215,120,0.9)]"
            style={
              {
                left: `${left}%`,
                width: `${size}px`,
                height: `${size}px`,
                fontSize: `${Math.round(size * 0.48)}px`,
                background: "radial-gradient(circle at 35% 30%, #fff9e2, #f7dc8e 42%, #b87e1b 90%)",
                animationDuration: `${duration}s`,
                animationDelay: `${delay}s`,
                "--coin-sway": `${sway}px`,
              } as React.CSSProperties
            }
          >
            ₹
          </div>
        );
      })}
    </div>
  );
}

function GoldenWheel({
  compact = false,
  phase,
  wheelSpinning,
  countdownProgress,
  artworkSrc = CHAKRA_SRC,
  speedFactor = 1,
  remaining = 0,
  shiftedLeft = false,
  patti = "",
  ank = "",
  visibleDigitsCount = 0,
  showAnk = false,
  isFlying = false,
  isReadyBanner = false,
}: {
  compact?: boolean;
  phase: BroadcastPhase;
  wheelSpinning: boolean;
  countdownProgress: number;
  artworkSrc?: string;
  speedFactor?: number;
  remaining?: number;
  shiftedLeft?: boolean;
  patti?: string;
  ank?: string;
  visibleDigitsCount?: number;
  showAnk?: boolean;
  isFlying?: boolean;
  isReadyBanner?: boolean;
}) {
  const artworkRef = useRef<HTMLImageElement>(null);
  useChakraRotation(artworkRef, phase, wheelSpinning, countdownProgress, speedFactor);
  const auraOpacity =
    phase === "countdown"
      ? 0.35 + countdownProgress * 0.55
      : wheelSpinning
        ? 0.92
        : phase === "reveal"
          ? 0.65
          : 0.32;

  const visiblePatti = patti.slice(0, visibleDigitsCount);
  const showCenterDigits =
    !compact && phase === "reveal" && !showAnk && !isFlying && visibleDigitsCount > 0;
  const showCenterAnk = !compact && (phase === "complete" || (phase === "reveal" && showAnk)) && Boolean(ank);

  return (
    <div
      data-phase={phase}
      className={
        compact
          ? "relative mx-auto h-[320px] w-[320px]"
          : "absolute left-1/2 top-1/2 h-[780px] w-[780px] transition-transform duration-900 ease-[cubic-bezier(0.22,1,0.36,1)]"
      }
      style={
        compact
          ? undefined
          : {
              transform: shiftedLeft
                ? "translate(calc(-50% - 315px), -50%)"
                : "translate(-50%, -50%)",
            }
      }
    >
      <div
        className="rz-chakra-aura pointer-events-none absolute -inset-12 rounded-full"
        style={{
          opacity: auraOpacity,
          transform: `scale(${0.95 + auraOpacity * 0.08})`,
        }}
      />

      {/* Pure centered PNG Zodiac Chakra */}
      <img
        ref={artworkRef}
        src={artworkSrc}
        alt="Zodiac Chakra"
        className="h-full w-full object-contain drop-shadow-[0_24px_60px_rgba(0,0,0,0.78)] will-change-transform"
      />

      {/* "BE READY FOR RESULT" big broadcast message before wheel rotates */}
      {isReadyBanner && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <div
            className="rz-combined-glow flex flex-col items-center justify-center rounded-3xl border-2 border-gold/80 px-12 py-8 text-center shadow-[0_0_70px_rgba(0,0,0,0.92),0_0_40px_rgba(243,210,122,0.5)]"
            style={{
              background:
                "radial-gradient(circle, rgba(56, 8, 12, 0.96) 0%, rgba(28, 4, 8, 0.98) 100%)",
            }}
          >
            <div className="rz-hero-number font-display text-[68px] font-black leading-tight tracking-[0.12em]">
              BE READY FOR RESULT
            </div>
          </div>
        </div>
      )}

      {/* Attractive 3D metallic gold number reveal (soft spotlight backdrop, no circle, no text) */}
      {showCenterDigits && (
        <div
          role="status"
          aria-live="polite"
          aria-label={`Revealing Patti ${visiblePatti}`}
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        >
          <div
            className="flex h-[380px] w-[520px] items-center justify-center gap-4 rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(38, 4, 8, 0.88) 0%, rgba(38, 4, 8, 0.52) 48%, transparent 74%)",
            }}
          >
            <div className="flex items-center justify-center gap-3 font-display text-[204px] font-black leading-none tracking-[0.06em]">
              {visiblePatti.split("").map((digit, index) => (
                <span key={`${index}-${digit}`} className="rz-result-digit rz-hero-number inline-block">
                  {digit}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Ank shown perfectly in the middle of the spinner */}
      {showCenterAnk && (
        <div
          role="status"
          aria-live="polite"
          aria-label={`Open result ${patti}-${ank}`}
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        >
          <div
            className="flex h-[380px] w-[380px] items-center justify-center rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(38, 4, 8, 0.92) 0%, rgba(38, 4, 8, 0.55) 50%, transparent 74%)",
            }}
          >
            <div className="rz-combined-glow rz-hero-ank font-display text-[264px] font-black leading-none">
              {ank}
            </div>
          </div>
        </div>
      )}

      {/* Flying Panna from spinner into Recent Open History */}
      {isFlying && patti && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <div className="rz-panna-fly rz-hero-number font-display text-[156px] font-black tracking-[0.1em]">
            {patti}
          </div>
        </div>
      )}

      {phase === "countdown" && remaining > 0 && (
        <div
          className={`absolute left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-gold/60 bg-burgundy/90 px-5 py-2 shadow-[0_0_24px_rgba(255,215,120,.45)] ${compact ? "-bottom-6 text-[11px]" : "-bottom-10 text-[18px]"}`}
        >
          <span className="rz-live-dot h-2.5 w-2.5 rounded-full bg-gold" />
          <span className="gold-text font-serif font-black tabular-nums">
            {formatCountdown(remaining).formatted}
          </span>
        </div>
      )}

      {phase === "awaiting" && (
        <div className="absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-2xl border border-gold/70 bg-burgundy/90 px-6 py-4 text-center shadow-[0_0_40px_rgba(0,0,0,.75)]">
          <Clock className="rz-pulse mb-2 h-8 w-8 text-gold" />
          <div className="gold-text font-serif text-[22px] font-black tracking-[0.12em]">AWAITING RESULT</div>
        </div>
      )}
    </div>
  );
}

function LiveBadge({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`rz-live-badge flex items-center gap-2.5 rounded-full border-gold bg-destructive font-serif font-bold tracking-widest text-ivory ${compact ? "border px-3 py-1.5 text-[11px]" : "border-2 px-5 py-2 text-[16px]"}`}
    >
      <span className={`rz-live-dot rounded-full bg-ivory ${compact ? "h-2 w-2" : "h-3 w-3"}`} />
      LIVE OPEN RESULT
    </div>
  );
}

function HistoryPanel({
  compact = false,
  resultIndex,
  items = [],
  live = false,
  animateTopKey = "",
  revealTopAnk = true,
}: {
  compact?: boolean;
  resultIndex: number;
  items?: BroadcastSession[];
  live?: boolean;
  animateTopKey?: string;
  revealTopAnk?: boolean;
}) {
  const rows = items.length
    ? items.slice(0, 10).map((item) => ({
        key: item.id,
        time: formatIndiaTime(item.startsAt),
        patti: item.officialPatti ?? "000",
        ank: item.officialAnk ?? "0",
      }))
    : live
      ? []
      : RESULTS.slice(0, 10).map((_, index) => {
          const result = RESULTS[(resultIndex + index) % RESULTS.length] ?? "000-0";
          const [demoPatti, demoAnk] = result.split("-");
          return {
            key: `demo-${index}-${result}`,
            time: TIMES[index] ?? "",
            patti: demoPatti ?? "000",
            ank: demoAnk ?? "0",
          };
        });

  return (
    <Panel className={compact ? "" : "h-full"}>
      <div className={`flex h-full flex-col ${compact ? "px-4 py-4" : "px-7 py-6"}`}>
        <div
          className={`gold-text text-center font-serif font-black tracking-[0.18em] ${compact ? "text-[20px]" : "text-[30px]"}`}
        >
          RECENT OPEN HISTORY
        </div>
        <Ornament className="my-2.5 h-4 w-full" />
        <div
          className={`mb-2.5 grid grid-cols-[100px_1fr_110px] px-5 tracking-[0.28em] text-champagne/75 ${compact ? "text-[10px]" : "text-[14px]"}`}
        >
          <span>TIME</span>
          <span className="text-center">PATTI</span>
          <span className="text-center">ANK</span>
        </div>
        <div className={`flex flex-1 flex-col ${compact ? "gap-2" : "gap-2.5"}`}>
          {rows.length === 0 && (
            <div className="grid flex-1 place-items-center px-4 text-center text-[15px] tracking-[0.12em] text-champagne/70">
              NO PUBLISHED RESULTS YET
            </div>
          )}
          {rows.map((row, index) => {
            const latest = index === 0;
            return (
              <div
                key={latest ? `${row.key}-${animateTopKey}` : row.key}
                className={`grid grid-cols-[100px_1fr_110px] items-center rounded-xl px-5 transition-all duration-500 ${compact ? "min-h-11" : "flex-1"} ${latest ? "rz-stack-in shadow-[0_0_28px_rgba(255,215,120,.7)]" : ""}`}
                style={{
                  background: latest
                    ? "linear-gradient(90deg,#f7dc8e,#c8952f,#f7dc8e)"
                    : index % 2
                      ? "rgba(255,230,170,.07)"
                      : "rgba(255,230,170,.14)",
                  border: latest
                    ? "2px solid #fff4cf"
                    : "1px solid rgba(243,210,122,.38)",
                }}
              >
                <span
                  className={`tabular-nums ${compact ? "text-[13px]" : "text-[19px]"} ${latest ? "font-bold text-burgundy" : "text-champagne/80"}`}
                >
                  {row.time}
                </span>
                <span
                  className={`text-center font-serif font-black leading-none tracking-[0.24em] ${compact ? "text-[23px]" : "text-[38px]"} ${latest ? "text-burgundy" : "gold-text"}`}
                >
                  {row.patti}
                </span>
                <span className="flex items-center justify-center gap-2.5">
                  <span className={`${compact ? "text-[18px]" : "text-[24px]"} ${latest ? "text-burgundy" : "text-gold/65"}`}>
                    —
                  </span>
                  <span
                    className={`grid place-items-center rounded-full font-serif font-black ${compact ? "h-8 w-8 text-[18px]" : "h-12 w-12 text-[28px]"} ${latest ? "bg-burgundy text-champagne shadow-[0_0_12px_rgba(0,0,0,0.45)]" : "text-burgundy"}`}
                    style={
                      latest
                        ? {}
                        : {
                            background: "radial-gradient(circle at 35% 30%,#fff6d6,#e7b752 50%,#9a6417)",
                          }
                    }
                  >
                    {latest && !revealTopAnk ? "?" : row.ank}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </Panel>
  );
}

let spatialNavInitialized = false;

function ensureSpatialNav() {
  if (typeof window === "undefined" || spatialNavInitialized) return;
  initSpatialNavigation({ debug: false, visualDebug: false });
  spatialNavInitialized = true;
}

function TvFocusableButton({
  focusKey,
  onPress,
  className = "",
  ariaLabel,
  children,
}: {
  focusKey: string;
  onPress: () => void;
  className?: string;
  ariaLabel?: string;
  children: React.ReactNode;
}) {
  const { ref, focused } = useFocusable({
    focusKey,
    onEnterPress: () => onPress(),
  });

  return (
    <button
      ref={ref}
      type="button"
      aria-label={ariaLabel}
      onClick={onPress}
      data-tv-focused={focused ? "true" : "false"}
      className={`${className} transition-all ${
        focused ? "scale-105 ring-3 ring-[#fff4cf] shadow-[0_0_22px_rgba(255,215,120,0.9)]" : ""
      }`}
    >
      {children}
    </button>
  );
}

function TvControlsBar({
  visible,
  testingAnimation,
  onToggleTest,
  onFullscreen,
  muted,
  onToggleSound,
  volume,
  onVolumeChange,
  showAudio = false,
  className = "",
}: {
  visible: boolean;
  testingAnimation: boolean;
  onToggleTest: () => void;
  onFullscreen: () => void;
  muted?: boolean;
  onToggleSound?: () => void;
  volume?: number;
  onVolumeChange?: (val: number) => void;
  showAudio?: boolean;
  className?: string;
}) {
  const { ref, focusKey, focusSelf } = useFocusable({
    focusKey: "TV_CONTROLS",
    trackChildren: true,
    preferredChildFocusKey: "TV_TEST_BTN",
  });

  useEffect(() => {
    focusSelf();
  }, [focusSelf, showAudio, testingAnimation]);

  return (
    <FocusContext.Provider value={focusKey}>
      <div
        ref={ref}
        className={`flex items-center gap-2 rounded-full border border-gold/60 bg-burgundy/90 px-3 py-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.7)] backdrop-blur-md transition-opacity duration-500 ${
          visible ? "opacity-100" : "pointer-events-none opacity-0"
        } ${className}`}
      >
        <TvFocusableButton
          focusKey="TV_TEST_BTN"
          onPress={onToggleTest}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold tracking-[0.16em] ${
            testingAnimation ? "bg-destructive text-ivory" : "gold-border text-gold hover:brightness-125"
          }`}
        >
          {testingAnimation ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" /> EXIT TEST
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" /> TEST ANIMATION
            </>
          )}
        </TvFocusableButton>
        {showAudio && onToggleSound && (
          <TvFocusableButton
            focusKey="TV_SOUND_BTN"
            ariaLabel={muted ? "Enable sound" : "Mute sound"}
            onPress={onToggleSound}
            className="grid h-9 w-9 place-items-center rounded-full gold-border text-gold hover:brightness-125"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </TvFocusableButton>
        )}
        {showAudio && onVolumeChange && (
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : (volume ?? 0.85)}
            aria-label="Broadcast volume"
            onChange={(event) => onVolumeChange(Number(event.target.value))}
            className="w-24 accent-[#f3d27a]"
          />
        )}
        <TvFocusableButton
          focusKey="TV_FULLSCREEN_BTN"
          ariaLabel="Fullscreen"
          onPress={onFullscreen}
          className="grid h-9 w-9 place-items-center rounded-full gold-border text-gold hover:brightness-125"
        >
          <Maximize className="h-4 w-4" />
        </TvFocusableButton>
      </div>
    </FocusContext.Provider>
  );
}

export function BroadcastScreen() {
  ensureSpatialNav();
  const scale = useScale();
  const portrait = usePortraitLayout();
  const controlsVisible = useIdleControls();
  const { clock, date, now } = useClock();
  const queryClient = useQueryClient();
  const { data: liveState } = useQuery<BroadcastState | null>({
    queryKey: ["broadcast-state"],
    queryFn: () => getBroadcastState(),
    staleTime: 2_000,
    refetchOnMount: "always",
    refetchInterval: 20_000,
    retry: 1,
  });

  useEffect(
    () =>
      subscribeToBroadcastStore(() => {
        void queryClient.invalidateQueries({ queryKey: ["broadcast-state"] });
      }),
    [queryClient],
  );

  const official = useOfficialBroadcast(liveState ?? undefined, now);
  const [testingAnimation, setTestingAnimation] = useState(false);
  const testLoop = useTestBroadcastLoop(testingAnimation, RESULTS.length);

  const live = !testingAnimation && Boolean(liveState);
  const phase = testingAnimation ? testLoop.phase : official.phase;
  const countdownProgress = testingAnimation ? 0 : official.countdownProgress;
  const remaining = testingAnimation ? 0 : official.remaining;
  const resultIndex = testingAnimation ? testLoop.resultIndex : official.resultRunId;

  const {
    muted,
    volume,
    setVolume,
    toggleSound,
    playSpinStart,
    playWheelStop,
    playDigitOpen,
    playCoinShower,
    playRevealStage,
  } = useBroadcastSound(phase, remaining);

  const [demoPatti, demoAnk] = (RESULTS[testLoop.resultIndex] ?? "000-0").split("-");
  const activeSession = live ? (official.displayResult ?? official.history[0] ?? null) : null;
  const patti = activeSession?.officialPatti ?? demoPatti ?? "000";
  const ank = activeSession?.officialAnk ?? demoAnk ?? "0";
  const history = live ? official.history : [];
  const upcomingSession = live ? (official.nextSession ?? official.upcomingSession) : null;

  const chakraSrc =
    liveState?.settings.chakraUrl && /^(https?:|data:image\/)/.test(liveState.settings.chakraUrl)
      ? liveState.settings.chakraUrl
      : CHAKRA_SRC;
  const logoSrc =
    liveState?.settings.logoUrl && /^(https?:|data:image\/)/.test(liveState.settings.logoUrl)
      ? liveState.settings.logoUrl
      : null;
  const brandName = liveState?.settings.brandName?.trim() || "ROYAL ZODIAC";
  const speedFactor = Math.min(2, Math.max(0.4, (liveState?.settings.animationSpeed ?? 3) / 3));

  const customVideo = liveState?.settings.youtubeUrl ?? null;
  const hasCustomVideo = Boolean(customVideo && getYouTubeVideoId(customVideo));
  const [randomVideoIndex, setRandomVideoIndex] = useState(() =>
    Math.floor(Math.random() * SUGGESTED_VIDEOS.length),
  );
  const clipDurationMs = Math.max(15, liveState?.settings.videoDurationSeconds ?? 60) * 1000;

  useEffect(() => {
    if (hasCustomVideo || testingAnimation) return;
    const timer = setInterval(() => {
      setRandomVideoIndex((current) => {
        if (SUGGESTED_VIDEOS.length <= 1) return 0;
        let next = Math.floor(Math.random() * SUGGESTED_VIDEOS.length);
        if (next === current) next = (current + 1) % SUGGESTED_VIDEOS.length;
        return next;
      });
    }, clipDurationMs);
    return () => clearInterval(timer);
  }, [clipDurationMs, hasCustomVideo, testingAnimation]);

  const videoSource = hasCustomVideo ? customVideo! : getSuggestedVideoUrl(randomVideoIndex);
  const showFullScreenYouTube = !testingAnimation && phase === "idle" && Boolean(videoSource);

  const currentSession = activeSession ?? (live ? official.upcomingSession : null);
  const sessionLabel = currentSession ? `#${currentSession.id.slice(0, 4).toUpperCase()}` : "#0248";
  const nextDrawSeconds =
    phase === "awaiting" && upcomingSession
      ? Math.max(0, Math.ceil((new Date(upcomingSession.startsAt).getTime() - now.getTime()) / 1000))
      : remaining;
  const nextDrawCountdown = formatCountdown(nextDrawSeconds);

  const revealRunKey = `${activeSession?.id ?? "test"}-${resultIndex}`;
  const choreography = useSpinRevealChoreography(phase === "reveal", revealRunKey, {
    onSpinStart: playSpinStart,
    onWheelStop: playWheelStop,
    onDigitOpen: playDigitOpen,
    onCoinShower: playCoinShower,
    onComplete: () => {
      if (testingAnimation) testLoop.completeRevealNow();
      else if (live) official.handleFinalReveal();
    },
  });

  const wheelSpinning =
    phase === "spinning" ||
    phase === "countdown" ||
    (phase === "reveal" && choreography.isSpinning);

  const showHistory =
    phase === "complete" ||
    (phase === "reveal" && choreography.showHistoryNow);

  const showAnkInHistory = phase === "complete" || (phase === "reveal" && choreography.showAnk);

  const showCoins =
    phase === "complete" ||
    (phase === "reveal" && choreography.showAnk);

  const playlistIds = hasCustomVideo
    ? undefined
    : SUGGESTED_VIDEOS.map((item) => item.id);
  const embedUrl = videoSource
    ? getYouTubeEmbedUrl(videoSource, {
        muted: true,
        autoplay: true,
        controls: false,
        ...(playlistIds ? { playlistIds } : {}),
      })
    : null;
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (!showFullScreenYouTube) return;
    const unmuteOnGesture = () => {
      ytIframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func: "unMute", args: [] }),
        "*",
      );
      window.removeEventListener("pointerdown", unmuteOnGesture);
      window.removeEventListener("keydown", unmuteOnGesture);
    };
    window.addEventListener("pointerdown", unmuteOnGesture, { passive: true });
    window.addEventListener("keydown", unmuteOnGesture, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", unmuteOnGesture);
      window.removeEventListener("keydown", unmuteOnGesture);
    };
  }, [showFullScreenYouTube, embedUrl]);

  // PURE FULL-SCREEN YOUTUBE MODE (no controls, auto-starts immediately, just video on TV)
  if (showFullScreenYouTube && embedUrl) {
    return (
      <div className="fixed inset-0 overflow-hidden bg-black">
        <iframe
          ref={ytIframeRef}
          key={embedUrl}
          src={embedUrl}
          title="Royal Zodiac TV"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="pointer-events-none h-full w-full scale-[1.01] border-0"
        />
        {/* Subtle auto-hiding corner controls with TV D-pad spatial navigation */}
        <TvControlsBar
          visible={controlsVisible}
          testingAnimation={testingAnimation}
          onToggleTest={() => setTestingAnimation((v) => !v)}
          onFullscreen={toggleFullscreen}
          className="fixed right-4 top-4 z-50"
        />
      </div>
    );
  }

  if (portrait) {
    return (
      <div
        data-broadcast-phase={phase}
        className="relative min-h-dvh overflow-x-hidden bg-[#1a0406] font-sans text-ivory"
      >
        <video
          src="/bg.mp4"
          autoPlay
          muted
          loop
          playsInline
          className="pointer-events-none fixed inset-0 h-full w-full object-cover"
        />
        <div className="pointer-events-none fixed inset-0 bg-[#1a0406]/55" />
        <CoinShower active={showCoins} />
        <main className="relative mx-auto flex w-full max-w-[720px] flex-col gap-4 p-3 pb-8">
          <Panel>
            <div className="px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img src={logoSrc ?? chakraSrc} alt="" className="h-10 w-10 rounded-full object-cover" />
                  <div>
                    <div className="gold-text font-display text-[20px] font-black leading-none">{brandName}</div>
                    <div className="mt-1 text-[10px] tracking-[0.2em] text-champagne/80">{clock}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTestingAnimation((v) => !v)}
                    className="rounded-lg gold-border px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-gold"
                  >
                    {testingAnimation ? "EXIT TEST" : "TEST"}
                  </button>
                  <button
                    type="button"
                    aria-label={muted ? "Enable sound" : "Mute sound"}
                    onClick={() => void toggleSound()}
                    className="grid h-9 w-9 place-items-center rounded-lg gold-border text-gold"
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                  <button
                    aria-label="Fullscreen"
                    onClick={toggleFullscreen}
                    className="grid h-9 w-9 place-items-center rounded-lg gold-border text-gold"
                  >
                    <Maximize className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </Panel>

          <div className="py-4">
            <GoldenWheel
              compact
              phase={phase}
              wheelSpinning={wheelSpinning}
              countdownProgress={countdownProgress}
              artworkSrc={chakraSrc}
              speedFactor={speedFactor}
              remaining={remaining}
            />
          </div>

          {(phase === "reveal" || phase === "complete") && (
            <Panel>
              <ResultReveal
                key={revealRunKey}
                patti={patti}
                ank={ank}
                compact
                active={phase === "reveal"}
                onStageChange={playRevealStage}
              />
            </Panel>
          )}

          {showHistory && (
            <HistoryPanel
              compact
              resultIndex={resultIndex}
              items={history}
              live={live}
              animateTopKey={revealRunKey}
            />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 flex h-dvh items-center justify-center overflow-hidden bg-[#1a0406]">
      <div
        data-broadcast-phase={phase}
        className="relative shrink-0 overflow-hidden font-sans text-ivory"
        style={{
          width: 1920,
          height: 1080,
          transform: `scale(${scale})`,
          transformOrigin: "center center",
        }}
      >
        {/* FULL-SCREEN BACKGROUND VIDEO: bg.mp4 */}
        <video
          src="/bg.mp4"
          autoPlay
          muted
          loop
          playsInline
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 50% 50%, rgba(25, 4, 6, 0.28) 0%, rgba(25, 4, 6, 0.62) 100%)",
          }}
        />
        <CoinShower active={showCoins} />
        <div className="pointer-events-none absolute inset-3 rounded-3xl border-2 border-gold/60 shadow-[inset_0_0_60px_rgba(243,210,122,.2)]" />

        {/* SLEEK BROADCAST HEADER (no settings/clutter) */}
        <header className="absolute left-8 right-8 top-6 z-30 h-[92px]">
          <Panel className="h-full">
            <div className="flex h-full items-center justify-between px-8">
              <div className="flex items-center gap-5">
                <div className="relative grid h-[68px] w-[68px] place-items-center overflow-hidden rounded-full gold-border">
                  <img
                    src={logoSrc ?? chakraSrc}
                    alt=""
                    className={`h-[58px] w-[58px] rounded-full object-cover ${logoSrc ? "" : "rz-spin-slow"}`}
                  />
                </div>
                <div>
                  <div className="gold-text font-display text-[38px] font-black leading-none tracking-wider drop-shadow-[0_2px_0_rgba(0,0,0,.4)]">
                    {brandName}
                  </div>
                  <div className="mt-1 font-serif text-[13px] tracking-[0.4em] text-champagne/80">
                    SESSION {sessionLabel}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-5">
                <LiveBadge />
                <div className="h-11 w-px bg-gold/40" />
                <div className="text-right">
                  <div className="flex items-center justify-end gap-2 text-[14px] tracking-wider text-champagne/80">
                    <Calendar className="h-4 w-4" />
                    {date}
                  </div>
                  <div className="gold-text font-serif text-[28px] font-bold leading-tight tabular-nums">{clock}</div>
                </div>
                {!testingAnimation && (
                  <>
                    <div className="h-11 w-px bg-gold/40" />
                    <div
                      className={`rounded-xl px-4 py-1.5 text-center gold-border ${phase === "countdown" ? "rz-countdown-active" : ""}`}
                    >
                      <div className="text-[10px] tracking-[0.26em] text-champagne/80">NEXT DRAW</div>
                      <div className="gold-text font-serif text-[28px] font-black leading-none tabular-nums">
                        {nextDrawCountdown.formatted}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </Panel>
        </header>

        {/* AUTO-HIDING CORNER CONTROLS WITH TV D-PAD SPATIAL NAVIGATION */}
        <TvControlsBar
          visible={controlsVisible}
          testingAnimation={testingAnimation}
          onToggleTest={() => setTestingAnimation((v) => !v)}
          onFullscreen={toggleFullscreen}
          showAudio
          muted={muted}
          onToggleSound={() => void toggleSound()}
          volume={volume}
          onVolumeChange={(next) => {
            setVolume(next);
            if (muted && next > 0) void toggleSound();
          }}
          className="fixed right-10 bottom-8 z-50"
        />

        {/* FULL-HEIGHT MAIN STAGE */}
        <main className="absolute left-8 right-8 top-[136px] bottom-8">
          <GoldenWheel
            phase={phase}
            wheelSpinning={wheelSpinning}
            countdownProgress={countdownProgress}
            artworkSrc={chakraSrc}
            speedFactor={speedFactor}
            remaining={remaining}
            shiftedLeft={showHistory}
            patti={patti}
            ank={ank}
            visibleDigitsCount={choreography.visibleDigitsCount}
            showAnk={choreography.showAnk}
            isFlying={choreography.isFlying}
            isReadyBanner={choreography.isReadyBanner}
          />

          {/* RECENT OPEN HISTORY: Appears when Panna flies into history */}
          <aside
            className={`absolute right-0 top-4 bottom-4 w-[580px] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              showHistory
                ? "translate-x-0 opacity-100"
                : "pointer-events-none translate-x-16 opacity-0"
            }`}
          >
            <HistoryPanel
              resultIndex={resultIndex}
              items={history}
              live={live}
              animateTopKey={revealRunKey}
              revealTopAnk={showAnkInHistory}
            />
          </aside>
        </main>
      </div>
    </div>
  );
}
