import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BadgeCheck } from "lucide-react";

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return reduced;
}

function Ornament({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 20" className={className} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="reveal-ornament" x1="0" x2="1">
          <stop offset="0" stopColor="#c8952f" stopOpacity="0" />
          <stop offset=".5" stopColor="#f7dc8e" />
          <stop offset="1" stopColor="#c8952f" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" y1="10" x2="170" y2="10" stroke="url(#reveal-ornament)" strokeWidth="1.5" />
      <line x1="230" y1="10" x2="400" y2="10" stroke="url(#reveal-ornament)" strokeWidth="1.5" />
      <path d="M200 2 L208 10 L200 18 L192 10 Z" fill="#f3d27a" />
      <circle cx="180" cy="10" r="2.5" fill="#f3d27a" />
      <circle cx="220" cy="10" r="2.5" fill="#f3d27a" />
    </svg>
  );
}

export function ResultReveal({
  patti,
  ank,
  compact = false,
  active = true,
  onFinalReveal,
  onStageChange,
}: {
  patti: string;
  ank: string;
  compact?: boolean;
  active?: boolean;
  onFinalReveal?: (() => void) | undefined;
  onStageChange?: ((stage: number) => void) | undefined;
}) {
  const [stage, setStage] = useState(active ? 0 : 4);
  const reducedMotion = useReducedMotion();
  const finalCallbackRef = useRef(onFinalReveal);
  const stageCallbackRef = useRef(onStageChange);

  useEffect(() => {
    finalCallbackRef.current = onFinalReveal;
    stageCallbackRef.current = onStageChange;
  }, [onFinalReveal, onStageChange]);

  useEffect(() => {
    if (!active || reducedMotion) {
      setStage(4);
      if (active) {
        stageCallbackRef.current?.(4);
        finalCallbackRef.current?.();
      }
      return;
    }

    setStage(0);
    stageCallbackRef.current?.(0);
    const timers = [
      setTimeout(() => {
        setStage(1);
        stageCallbackRef.current?.(1);
      }, 850),
      setTimeout(() => {
        setStage(2);
        stageCallbackRef.current?.(2);
      }, 1700),
      setTimeout(() => {
        setStage(3);
        stageCallbackRef.current?.(3);
      }, 2600),
      setTimeout(() => {
        setStage(4);
        stageCallbackRef.current?.(4);
        finalCallbackRef.current?.();
      }, 3500),
    ];

    return () => timers.forEach(clearTimeout);
  }, [active, patti, ank, reducedMotion]);

  const visiblePatti = patti.slice(0, Math.min(stage + 1, patti.length));
  const combined = stage === 4;
  const status = stage < 3
    ? `Revealing Patti ${visiblePatti}`
    : stage === 3
      ? `Revealing Ank ${ank}`
      : `Open result ${patti}-${ank}`;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={status}
      className={`relative flex flex-col items-center justify-center overflow-hidden px-4 ${compact ? "h-[310px] py-5" : "h-[306px] py-5"}`}
    >
      <div className="rz-result-shimmer pointer-events-none absolute inset-0" aria-hidden="true" />
      <div aria-hidden="true" className="relative flex h-full w-full flex-col items-center justify-center">
        {!combined ? (
          <>
            <div className="text-[14px] tracking-[0.35em] text-champagne/80">PATTI</div>
            <div className="flex h-[96px] items-center justify-center font-serif text-[78px] font-black leading-none tracking-[0.08em]">
              {visiblePatti.split("").map((digit, index) => (
                <span key={`${index}-${digit}`} className="rz-result-digit gold-text inline-block">
                  {digit}
                </span>
              ))}
            </div>
            <Ornament className="my-2 h-4 w-full" />
            <div className="text-[14px] tracking-[0.35em] text-champagne/80">ANK</div>
            <div className="relative mt-2 grid h-[104px] w-[104px] place-items-center">
              {stage >= 3 ? (
                <>
                  <span className="rz-ank-aura absolute inset-[-18px] rounded-full" />
                  <span
                    className="rz-ank-reveal relative grid h-[96px] w-[96px] place-items-center rounded-full shadow-[0_0_35px_rgba(255,215,120,.7)]"
                    style={{ background: "radial-gradient(circle at 35% 30%,#fff6d6,#e7b752 45%,#9a6417)" }}
                  >
                    <span className="font-serif text-[62px] font-black leading-none text-burgundy">{ank}</span>
                  </span>
                  {Array.from({ length: 8 }).map((_, index) => (
                    <span key={index} className="pointer-events-none absolute inset-0" style={{ transform: `rotate(${index * 45}deg)` }}>
                      <span className="rz-ank-spark absolute left-1/2 top-[-8px] h-2 w-2 rounded-full" />
                    </span>
                  ))}
                </>
              ) : (
                <span className="rz-ank-waiting grid h-[88px] w-[88px] place-items-center rounded-full border border-gold/40 bg-burgundy/30">
                  <span className="flex gap-1.5">
                    {[0, 1, 2].map((dot) => (
                      <span key={dot} className="h-1.5 w-1.5 rounded-full bg-gold/60" style={{ animationDelay: `${dot * 0.2}s` }} />
                    ))}
                  </span>
                </span>
              )}
            </div>
          </>
        ) : (
          <div className="rz-combined-reveal relative flex h-full w-full flex-col items-center justify-center">
            <span className="rz-confirmation-border pointer-events-none absolute inset-0 rounded-[14px]" />
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {Array.from({ length: 24 }).map((_, index) => (
                <span
                  key={index}
                  className="rz-burst-particle absolute left-1/2 top-1/2 rounded-full"
                  style={{
                    "--burst-angle": `${index * 15}deg`,
                    "--burst-distance": `${105 + (index % 5) * 24}px`,
                    "--burst-size": `${3 + (index % 3) * 2}px`,
                    animationDelay: `${(index % 6) * 35}ms`,
                  } as CSSProperties}
                />
              ))}
            </div>
            <div className="relative text-[13px] tracking-[0.32em] text-champagne/80">COMPLETE RESULT</div>
            <div className="rz-combined-glow relative mt-5 flex items-center justify-center gap-2">
              <span className="gold-text font-serif text-[56px] font-black leading-none tracking-[0.04em]">{patti}</span>
              <span className="gold-text pb-1 font-serif text-[38px] font-black">—</span>
              <span
                className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-full shadow-[0_0_30px_rgba(255,215,120,.8)]"
                style={{ background: "radial-gradient(circle at 35% 30%,#fff6d6,#e7b752 45%,#9a6417)" }}
              >
                <span className="font-serif text-[44px] font-black leading-none text-burgundy">{ank}</span>
              </span>
            </div>
            <Ornament className="relative my-4 h-4 w-full" />
            <div className="rz-result-confirmed relative flex items-center gap-2 text-[12px] tracking-[0.28em] text-champagne">
              <BadgeCheck className="h-4 w-4 text-gold" /> RESULT DECLARED
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
