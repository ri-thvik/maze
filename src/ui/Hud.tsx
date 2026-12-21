import type { HudState } from "../game/types";
import { cn } from "../utils/cn";
import { fmtScore, fmtTime } from "./format";
import { HeartIcon, KeyIcon, PauseIcon, SoundIcon } from "./Icons";

interface HudProps {
  hud: HudState | null;
  sound: boolean;
  onToggleSound: () => void;
  onPause: () => void;
}

function Stat({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center leading-none", className)}>
      <span className="mb-1 font-display text-[9px] font-bold tracking-[0.3em] text-cyan-200/60">{label}</span>
      {children}
    </div>
  );
}

export function Hud({ hud, sound, onToggleSound, onPause }: HudProps) {
  const low = !!hud && hud.time <= 10;
  return (
    <header className="relative z-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-cyan-400/25 bg-gradient-to-b from-[#0b0624] to-[#07041a]/90 px-3 py-2 shadow-[0_6px_30px_rgba(25,232,255,0.1)] sm:px-5">
      <div className="order-1 flex min-w-0 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-fuchsia-400/60 bg-fuchsia-500/10 font-display text-lg font-black text-fuchsia-100 shadow-[0_0_14px_rgba(255,61,240,0.4)]">
          {hud ? String(hud.level).padStart(2, "0") : "--"}
        </div>
        <div className="min-w-0">
          <div className="font-display text-[9px] font-bold tracking-[0.3em] text-fuchsia-200/70">LEVEL</div>
          <div className="truncate font-display text-sm font-bold tracking-[0.14em] text-white sm:text-base">{hud?.levelName ?? ""}</div>
        </div>
      </div>

      <div className="order-3 flex w-full items-center justify-around gap-3 sm:order-2 sm:w-auto sm:justify-center sm:gap-8">
        <Stat label="TIME">
          <span
            className={cn(
              "font-display text-2xl font-black tabular-nums sm:text-3xl",
              low ? "anim-low-time" : "neon-cyan",
            )}
          >
            {fmtTime(hud?.time ?? 0)}
          </span>
        </Stat>
        <Stat label={hud?.exitOpen ? "EXIT OPEN" : "KEYS"}>
          <div className="flex h-7 items-center gap-1.5 sm:h-8">
            {Array.from({ length: hud?.totalKeys ?? 0 }).map((_, i) => {
              const got = i < (hud?.keys ?? 0);
              return (
                <KeyIcon
                  key={i}
                  className={cn(
                    "h-6 w-6 transition-all duration-300 sm:h-7 sm:w-7",
                    got ? "scale-110 text-amber-300 drop-shadow-[0_0_8px_#ffb81f]" : "text-slate-600",
                  )}
                />
              );
            })}
          </div>
        </Stat>
        <Stat label="LIVES">
          <div className="flex h-7 items-center gap-1 sm:h-8">
            {Array.from({ length: hud?.maxLives ?? 3 }).map((_, i) => (
              <HeartIcon
                key={i}
                className={cn(
                  "h-5 w-5 transition-all duration-300 sm:h-6 sm:w-6",
                  i < (hud?.lives ?? 0) ? "text-rose-500 drop-shadow-[0_0_7px_#ff2f5b]" : "text-slate-700",
                )}
              />
            ))}
          </div>
        </Stat>
        <Stat label="SCORE" className="hidden min-[420px]:flex">
          <span className="neon-gold font-display text-lg font-bold tabular-nums sm:text-xl">{fmtScore(hud?.score ?? 0)}</span>
        </Stat>
      </div>

      <div className="order-2 flex items-center gap-2 sm:order-3">
        <button
          type="button"
          aria-label={sound ? "Mute sound" : "Unmute sound"}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleSound();
          }}
          className="flex h-10 w-10 items-center justify-center rounded border border-cyan-300/40 bg-cyan-400/10 text-cyan-100 transition hover:bg-cyan-300/25"
        >
          <SoundIcon on={sound} className="h-5 w-5" />
        </button>
        <button
          type="button"
          aria-label="Pause"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="flex h-10 items-center gap-2 rounded border border-cyan-300/60 bg-cyan-400/10 px-3 font-display text-xs font-bold tracking-widest text-cyan-50 shadow-[0_0_14px_rgba(25,232,255,0.25)] transition hover:bg-cyan-300/25"
        >
          <PauseIcon className="h-4 w-4" />
          <span className="hidden sm:inline">PAUSE</span>
        </button>
      </div>
    </header>
  );
}
