import { useEffect, useMemo, useState } from "react";
import { LEVELS } from "../game/levels";
import type { GameOverInfo, LevelResult } from "../game/types";
import { NeonButton, Panel } from "./Buttons";
import { fmtScore, fmtTime } from "./format";
import { KeyIcon, SoundIcon } from "./Icons";

function useCountUp(target: number, ms = 1100, delay = 0) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    let start = 0;
    const t0 = performance.now() + delay;
    const step = (now: number) => {
      if (now < t0) {
        raf = requestAnimationFrame(step);
        return;
      }
      if (!start) start = now;
      const k = Math.min(1, (now - start) / ms);
      setV(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, delay]);
  return v;
}

function Backdrop({ children, tone = "dark" }: { children: React.ReactNode; tone?: "dark" | "red" | "green" }) {
  const bg = tone === "red" ? "bg-[#1a0208]/75" : tone === "green" ? "bg-[#021a10]/70" : "bg-[#04020d]/70";
  return (
    <div className={`anim-fade absolute inset-0 z-30 flex items-center justify-center p-3 backdrop-blur-[3px] ${bg}`}>
      {children}
    </div>
  );
}

/** Big level title shown while the maze boots up. */
export function IntroBanner({ level }: { level: number }) {
  const cfg = LEVELS[level - 1];
  if (!cfg) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center px-4 text-center">
      <div className="absolute inset-x-0 top-1/2 h-40 -translate-y-1/2 bg-gradient-to-r from-transparent via-[#04020d]/80 to-transparent" />
      <div className="relative">
        <div className="font-display text-xs font-bold tracking-[0.6em] text-fuchsia-300 [animation:introSub_1.9s_ease_both] sm:text-sm">
          SECTOR {String(cfg.id).padStart(2, "0")}
        </div>
        <h2
          className="neon-cyan mt-2 font-display text-[clamp(1.8rem,8vw,4.5rem)] font-black [animation:introBanner_1.9s_ease_both]"
          style={{ color: "#e6fdff" }}
        >
          {cfg.name}
        </h2>
        <p className="mx-auto mt-3 max-w-md text-base text-slate-200 [animation:introSub_1.9s_ease_both] sm:text-lg">{cfg.briefing}</p>
        <div className="mt-3 flex items-center justify-center gap-4 font-display text-xs tracking-widest text-amber-200 [animation:introSub_1.9s_ease_both]">
          <span className="flex items-center gap-1">
            <KeyIcon className="h-4 w-4" /> {cfg.keys} KEY{cfg.keys > 1 ? "S" : ""}
          </span>
          <span>{fmtTime(cfg.time)}</span>
        </div>
      </div>
    </div>
  );
}

interface PauseProps {
  sound: boolean;
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
  onToggleSound: () => void;
}

export function PauseMenu({ sound, onResume, onRestart, onMenu, onToggleSound }: PauseProps) {
  return (
    <Backdrop>
      <Panel className="anim-pop w-full max-w-sm p-6 text-center sm:p-8">
        <h2 className="neon-cyan font-display text-3xl font-black tracking-[0.3em]">PAUSED</h2>
        <p className="mt-1 text-sm tracking-widest text-slate-400">THE TIMER IS FROZEN</p>
        <div className="mt-6 flex flex-col gap-3">
          <NeonButton size="lg" onClick={onResume}>
            ▶ RESUME
          </NeonButton>
          <NeonButton variant="magenta" onClick={onRestart}>
            ↻ RESTART LEVEL
          </NeonButton>
          <NeonButton variant="ghost" onClick={onMenu}>
            MAIN MENU
          </NeonButton>
          <NeonButton variant="ghost" size="sm" onClick={onToggleSound}>
            <SoundIcon on={sound} className="h-4 w-4" /> SOUND {sound ? "ON" : "OFF"}
          </NeonButton>
        </div>
        <p className="mt-5 text-xs tracking-widest text-slate-500">PRESS ESC TO RESUME</p>
      </Panel>
    </Backdrop>
  );
}

function Row({ label, value, bonus, delay, accent }: { label: string; value?: string; bonus: number; delay: number; accent?: boolean }) {
  const n = useCountUp(bonus, 700, delay);
  return (
    <div
      className={`anim-row flex items-center justify-between border-b border-white/10 py-2 text-base sm:text-lg ${accent ? "text-amber-200" : "text-slate-200"}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className="tracking-wide">
        {label}
        {value ? <span className="ml-2 text-sm text-slate-400">{value}</span> : null}
      </span>
      <span className="font-display font-bold tabular-nums">+{fmtScore(n)}</span>
    </div>
  );
}

interface CompleteProps {
  result: LevelResult;
  onContinue: () => void;
  onMenu: () => void;
}

export function LevelComplete({ result: r, onContinue, onMenu }: CompleteProps) {
  const total = useCountUp(r.totalScore, 1400, 900);
  return (
    <Backdrop tone="green">
      <Panel tone="green" className="anim-pop nm-scroll max-h-full w-full max-w-md overflow-y-auto p-6 sm:p-8">
        <div className="text-center">
          <div className="font-display text-xs font-bold tracking-[0.5em] text-emerald-300/80">SECTOR {String(r.level).padStart(2, "0")}</div>
          <h2 className="neon-green mt-1 font-display text-3xl font-black tracking-[0.12em] sm:text-4xl">LEVEL COMPLETE</h2>
          <p className="mt-1 font-display text-sm tracking-[0.3em] text-slate-300">{r.name}</p>
          {r.newBest && (
            <span className="mt-3 inline-block rounded border border-amber-300/60 bg-amber-300/10 px-3 py-1 font-display text-[11px] font-bold tracking-[0.3em] text-amber-200">
              ★ NEW BEST
            </span>
          )}
        </div>

        <div className="mt-5">
          <Row label="Keys collected" value={`${r.keys}`} bonus={r.keyScore} delay={150} />
          <Row label="Time remaining" value={fmtTime(r.timeLeft)} bonus={r.timeBonus} delay={300} />
          <Row label="Lives left" value={`×${r.lives}`} bonus={r.livesBonus} delay={450} />
          <Row label="Sector clear" bonus={r.clearBonus} delay={600} />
          {r.flawlessBonus > 0 && <Row label="Flawless run" bonus={r.flawlessBonus} delay={750} accent />}
        </div>

        <div className="mt-5 flex items-end justify-between">
          <div>
            <div className="font-display text-[10px] font-bold tracking-[0.3em] text-slate-400">LEVEL SCORE</div>
            <div className="neon-gold font-display text-2xl font-black tabular-nums">{fmtScore(r.levelScore)}</div>
          </div>
          <div className="text-right">
            <div className="font-display text-[10px] font-bold tracking-[0.3em] text-slate-400">TOTAL</div>
            <div className="neon-green font-display text-3xl font-black tabular-nums">{fmtScore(total)}</div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <NeonButton size="lg" onClick={onContinue} className="!border-emerald-300/80 !bg-emerald-400/10 hover:!bg-emerald-300/25">
            CONTINUE →
          </NeonButton>
          <NeonButton variant="ghost" size="sm" onClick={onMenu}>
            MAIN MENU
          </NeonButton>
        </div>
      </Panel>
    </Backdrop>
  );
}

interface OverProps {
  info: GameOverInfo;
  onRetry: () => void;
  onMenu: () => void;
}

export function GameOver({ info, onRetry, onMenu }: OverProps) {
  const score = useCountUp(info.score, 1000, 400);
  return (
    <Backdrop tone="red">
      <Panel tone="red" className="anim-pop w-full max-w-lg p-6 text-center sm:p-8">
        <div className="relative inline-block">
          <h2 className="anim-glitch neon-red font-display whitespace-nowrap text-[clamp(1.6rem,8.5vw,3rem)] font-black tracking-[0.1em]">GAME OVER</h2>
          <h2
            aria-hidden="true"
            className="absolute inset-0 font-display whitespace-nowrap text-[clamp(1.6rem,8.5vw,3rem)] font-black tracking-[0.1em] text-cyan-300 [animation:glitchSlice_2.4s_infinite]"
          >
            GAME OVER
          </h2>
        </div>
        <p className="mt-2 font-display text-sm font-bold tracking-[0.3em] text-rose-200">
          {info.reason === "time" ? "TIME RAN OUT" : "ALL LIVES LOST"}
        </p>
        <p className="mt-1 text-sm tracking-widest text-slate-400">
          SECTOR {String(info.level).padStart(2, "0")} · {info.name}
        </p>

        <div className="mt-6 rounded-lg border border-white/10 bg-black/30 p-4">
          <div className="font-display text-[10px] font-bold tracking-[0.3em] text-slate-400">FINAL SCORE</div>
          <div className="neon-gold font-display text-4xl font-black tabular-nums">{fmtScore(score)}</div>
          <div className="mt-2 flex items-center justify-center gap-1 text-sm text-amber-200/90">
            <KeyIcon className="h-4 w-4" /> {info.keys} / {info.totalKeys} keys
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <NeonButton size="lg" variant="magenta" onClick={onRetry}>
            ↻ RETRY
          </NeonButton>
          <NeonButton variant="ghost" onClick={onMenu}>
            MAIN MENU
          </NeonButton>
        </div>
      </Panel>
    </Backdrop>
  );
}

interface VictoryProps {
  result: LevelResult;
  onRestart: () => void;
  onMenu: () => void;
}

export function Victory({ result: r, onRestart, onMenu }: VictoryProps) {
  const score = useCountUp(r.totalScore, 1800, 500);
  const confetti = useMemo(
    () =>
      Array.from({ length: 48 }, (_, i) => ({
        left: `${(i * 37) % 100}%`,
        delay: `${((i * 13) % 50) / 10}s`,
        dur: `${3.5 + ((i * 7) % 30) / 10}s`,
        color: ["#19e8ff", "#ff3df0", "#ffd447", "#3dff9a", "#9b7bff"][i % 5],
        size: 4 + (i % 4) * 2,
      })),
    [],
  );
  return (
    <Backdrop tone="green">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {confetti.map((c, i) => (
          <span
            key={i}
            className="absolute top-0 block rounded-[1px]"
            style={{
              left: c.left,
              width: c.size,
              height: c.size * 2,
              background: c.color,
              boxShadow: `0 0 10px ${c.color}`,
              animation: `fall ${c.dur} linear ${c.delay} infinite`,
            }}
          />
        ))}
      </div>
      <Panel tone="gold" className="anim-pop nm-scroll relative max-h-full w-full max-w-2xl overflow-y-auto p-5 text-center sm:p-9">
        <div className="font-display text-xs font-bold tracking-[0.5em] text-fuchsia-300">ALL SECTORS CLEARED</div>
        <h2 className="neon-gold mt-2 break-words font-display text-[clamp(1.1rem,4.6vw,2.2rem)] font-black leading-tight tracking-[0.06em]">CONGRATULATIONS!</h2>
        <p className="mx-auto mt-3 max-w-sm text-lg text-slate-200">
          You fought through the grid, shut down the Final Core and <b className="text-emerald-300">escaped the NEON MAZE</b>.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-amber-300/30 bg-black/30 p-4">
            <div className="font-display text-[10px] font-bold tracking-[0.3em] text-slate-400">TOTAL SCORE</div>
            <div className="neon-gold font-display text-2xl font-black tabular-nums sm:text-3xl">{fmtScore(score)}</div>
          </div>
          <div className="rounded-lg border border-cyan-300/30 bg-black/30 p-4">
            <div className="font-display text-[10px] font-bold tracking-[0.3em] text-slate-400">TOTAL TIME</div>
            <div className="neon-cyan font-display text-2xl font-black tabular-nums sm:text-3xl">{fmtTime(r.runTime)}</div>
          </div>
        </div>
        {r.newBest && <div className="mt-3 font-display text-[11px] font-bold tracking-[0.3em] text-amber-200">★ NEW BEST ON THE FINAL SECTOR</div>}

        <div className="mt-7 flex flex-col gap-3">
          <NeonButton size="lg" variant="gold" onClick={onRestart}>
            ↻ RESTART GAME
          </NeonButton>
          <NeonButton variant="ghost" onClick={onMenu}>
            MAIN MENU
          </NeonButton>
        </div>
      </Panel>
    </Backdrop>
  );
}
