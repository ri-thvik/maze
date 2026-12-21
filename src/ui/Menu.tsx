import { useState } from "react";
import { LEVELS } from "../game/levels";
import type { SaveData } from "../game/storage";
import { Kbd, NeonButton, Panel } from "./Buttons";
import { fmtScore, fmtTime } from "./format";
import { DoorIcon, DroneIcon, KeyIcon, LockIcon, PlayerIcon, PortalIcon, SoundIcon } from "./Icons";
import { NeonBackground } from "./NeonBackground";

function FlickerWord({ text, className }: { text: string; className: string }) {
  return (
    <span className={className}>
      {text.split("").map((c, i) => (
        <span
          key={i}
          className="inline-block"
          style={{ animation: `flicker ${4 + ((i * 1.7) % 3.5)}s infinite`, animationDelay: `${i * 0.43}s` }}
        >
          {c}
        </span>
      ))}
    </span>
  );
}

interface MainMenuProps {
  unlocked: number;
  sound: boolean;
  onPlay: () => void;
  onLevels: () => void;
  onHow: () => void;
  onToggleSound: () => void;
}

export function MainMenu({ unlocked, sound, onPlay, onLevels, onHow, onToggleSound }: MainMenuProps) {
  return (
    <div className="anim-fade relative h-full w-full overflow-hidden">
      <NeonBackground />
      <div className="nm-scroll relative z-10 flex h-full flex-col items-center overflow-y-auto px-4 py-8">
        <div className="my-auto flex w-full flex-col items-center text-center">
          <div className="mb-3 flex items-center gap-3 text-[10px] font-display tracking-[0.5em] text-cyan-200/70 sm:text-xs">
            <span className="h-px w-8 bg-cyan-300/50 sm:w-16" />
            SYSTEM ONLINE
            <span className="h-px w-8 bg-cyan-300/50 sm:w-16" />
          </div>

          <h1 className="font-display text-[clamp(2.7rem,12vw,8.5rem)] font-black leading-none tracking-[0.08em]">
            <FlickerWord text="NEON" className="neon-cyan" />
            <span className="inline-block w-[0.3em]" />
            <FlickerWord text="MAZE" className="neon-magenta" />
          </h1>
          <p className="mt-4 font-display text-[10px] font-bold tracking-[0.35em] text-amber-200/90 sm:text-sm sm:tracking-[0.5em]">
            2D ARCADE <span className="text-fuchsia-400">•</span> PUZZLE <span className="text-fuchsia-400">•</span> SURVIVAL
          </p>

          <div className="anim-floaty mt-7 flex items-end gap-5 sm:gap-8">
            {[
              { I: PlayerIcon, c: "text-cyan-300", d: "drop-shadow-[0_0_8px_#19e8ff]" },
              { I: KeyIcon, c: "text-amber-300", d: "drop-shadow-[0_0_8px_#ffb81f]" },
              { I: DroneIcon, c: "text-rose-500", d: "drop-shadow-[0_0_8px_#ff2f5b]" },
              { I: DoorIcon, c: "text-fuchsia-400", d: "drop-shadow-[0_0_8px_#ff3df0]" },
              { I: PortalIcon, c: "text-emerald-300", d: "drop-shadow-[0_0_8px_#3dff9a]" },
            ].map(({ I, c, d }, i) => (
              <I key={i} className={`h-8 w-8 sm:h-10 sm:w-10 ${c} ${d}`} />
            ))}
          </div>

          <div className="mt-9 flex w-full max-w-xs flex-col gap-3 sm:max-w-sm">
            <NeonButton size="lg" onClick={onPlay} className="[animation:pulseGlow_2.4s_ease-in-out_infinite]">
              ▶ PLAY{unlocked > 1 ? <span className="text-xs opacity-70">· LVL {unlocked}</span> : null}
            </NeonButton>
            <NeonButton variant="magenta" onClick={onLevels}>
              LEVEL SELECT
            </NeonButton>
            <div className="grid grid-cols-2 gap-3">
              <NeonButton variant="ghost" size="sm" onClick={onHow}>
                HOW TO PLAY
              </NeonButton>
              <NeonButton variant="ghost" size="sm" onClick={onToggleSound}>
                <SoundIcon on={sound} className="h-4 w-4" />
                SOUND {sound ? "ON" : "OFF"}
              </NeonButton>
            </div>
          </div>

          <p className="mt-8 flex flex-wrap items-center justify-center gap-x-2 gap-y-2 text-xs text-cyan-100/70 sm:text-sm">
            <Kbd>W</Kbd>
            <Kbd>A</Kbd>
            <Kbd>S</Kbd>
            <Kbd>D</Kbd>
            <span>or</span>
            <Kbd>↑</Kbd>
            <Kbd>←</Kbd>
            <Kbd>↓</Kbd>
            <Kbd>→</Kbd>
            <span>to move ·</span>
            <Kbd>ESC</Kbd>
            <span>pause ·</span>
            <Kbd>R</Kbd>
            <span>restart</span>
          </p>
        </div>
      </div>
    </div>
  );
}

interface LevelSelectProps {
  save: SaveData;
  onPick: (levelIndex: number) => void;
  onBack: () => void;
  onReset: () => void;
}

export function LevelSelect({ save, onPick, onBack, onReset }: LevelSelectProps) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="anim-fade relative h-full w-full overflow-hidden">
      <NeonBackground />
      <div className="absolute inset-0 bg-[#04020d]/55" />
      <div className="nm-scroll relative z-10 h-full overflow-y-auto px-4 py-8 sm:px-8">
        <div className="mx-auto flex min-h-full max-w-6xl flex-col">
          <div className="mb-8 text-center">
            <h2 className="neon-cyan font-display text-3xl font-black tracking-[0.2em] sm:text-5xl">LEVEL SELECT</h2>
            <p className="mt-2 text-sm tracking-widest text-fuchsia-200/80 sm:text-base">
              {save.unlocked} / {LEVELS.length} SECTORS UNLOCKED
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {LEVELS.map((cfg, i) => {
              const locked = i >= save.unlocked;
              const best = save.best[String(cfg.id)];
              const c = cfg.theme.wall;
              return (
                <button
                  key={cfg.id}
                  type="button"
                  disabled={locked}
                  onClick={() => onPick(i)}
                  className="anim-slide group relative overflow-hidden rounded-xl border bg-[#070418]/85 p-5 text-left backdrop-blur-md transition-all duration-200 enabled:hover:-translate-y-1 disabled:cursor-not-allowed disabled:opacity-55"
                  style={{
                    borderColor: locked ? "rgba(255,255,255,0.15)" : `${c}99`,
                    boxShadow: locked ? "none" : `0 0 24px ${c}33, inset 0 0 24px ${c}12`,
                    animationDelay: `${i * 70}ms`,
                  }}
                >
                  <div className="flex items-start justify-between">
                    <span className="font-display text-5xl font-black" style={{ color: locked ? "#556" : c, textShadow: locked ? "none" : `0 0 18px ${c}` }}>
                      {String(cfg.id).padStart(2, "0")}
                    </span>
                    {locked ? (
                      <LockIcon className="h-6 w-6 text-slate-400" />
                    ) : best ? (
                      <span className="rounded border border-amber-300/50 bg-amber-300/10 px-2 py-1 font-display text-[10px] font-bold tracking-widest text-amber-200">
                        BEST {fmtScore(best.score)}
                      </span>
                    ) : (
                      <span className="rounded border border-cyan-300/40 px-2 py-1 font-display text-[10px] font-bold tracking-widest text-cyan-200">
                        NEW
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold tracking-[0.18em] text-white">{cfg.name}</h3>
                  <p className="mt-1 text-base text-slate-300/90">{cfg.tagline}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300">
                    <span className="flex items-center gap-1">
                      <KeyIcon className="h-4 w-4 text-amber-300" />×{cfg.keys}
                    </span>
                    <span className="flex items-center gap-1">
                      <DroneIcon className="h-4 w-4 text-rose-400" />×{cfg.enemies}
                    </span>
                    {cfg.doors > 0 && (
                      <span className="flex items-center gap-1">
                        <DoorIcon className="h-4 w-4 text-fuchsia-400" />×{cfg.doors}
                      </span>
                    )}
                    <span className="ml-auto font-display text-xs tracking-widest text-cyan-200/80">{fmtTime(cfg.time)}</span>
                  </div>
                  {cfg.fog && <div className="mt-2 text-xs tracking-widest text-indigo-300/90">◉ LIMITED VISIBILITY</div>}
                  {locked && <div className="mt-2 text-xs tracking-widest text-slate-400">COMPLETE SECTOR {cfg.id - 1} TO UNLOCK</div>}
                </button>
              );
            })}
          </div>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-8">
            <NeonButton variant="ghost" onClick={onBack}>
              ← BACK
            </NeonButton>
            <NeonButton
              variant="ghost"
              size="sm"
              onClick={() => {
                if (confirm) {
                  onReset();
                  setConfirm(false);
                } else setConfirm(true);
              }}
              className={confirm ? "!border-red-400/70 !text-red-200" : ""}
            >
              {confirm ? "CLICK AGAIN TO ERASE PROGRESS" : "RESET PROGRESS"}
            </NeonButton>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
  const legend = [
    { I: PlayerIcon, c: "text-cyan-300", t: "YOU", d: "A glowing probe. Walls block you; corners are forgiving." },
    { I: KeyIcon, c: "text-amber-300", t: "KEYS", d: "Collect every key to unlock the exit portal." },
    { I: DroneIcon, c: "text-rose-500", t: "DRONES", d: "They patrol, then hunt you if you get close. A hit costs a life." },
    { I: DoorIcon, c: "text-fuchsia-400", t: "DOORS", d: "Security doors open once you hold the number of keys shown on them." },
    { I: PortalIcon, c: "text-emerald-300", t: "PORTAL", d: "Red = locked. Green = open. Step in to escape before time runs out." },
  ];
  return (
    <div className="anim-fade fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm" onClick={onClose}>
      <Panel className="anim-pop nm-scroll max-h-full w-full max-w-2xl overflow-y-auto p-5 sm:p-8">
        <div onClick={(e) => e.stopPropagation()}>
          <h2 className="neon-cyan text-center font-display text-2xl font-black tracking-[0.25em] sm:text-3xl">HOW TO PLAY</h2>
          <ol className="mt-5 space-y-1 text-base text-slate-200 sm:text-lg">
            <li><span className="font-display text-cyan-300">1.</span> Explore the maze and collect all the <b className="text-amber-300">keys</b>.</li>
            <li><span className="font-display text-cyan-300">2.</span> Avoid the <b className="text-rose-400">enemy drones</b>. You have 3 lives per level.</li>
            <li><span className="font-display text-cyan-300">3.</span> Reach the <b className="text-emerald-300">exit portal</b> before the countdown hits zero.</li>
          </ol>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {legend.map(({ I, c, t, d }) => (
              <div key={t} className="flex items-start gap-3 rounded-lg border border-white/10 bg-white/[0.03] p-3">
                <I className={`mt-0.5 h-7 w-7 shrink-0 ${c}`} />
                <div>
                  <div className={`font-display text-xs font-bold tracking-[0.25em] ${c}`}>{t}</div>
                  <div className="text-[15px] leading-snug text-slate-300">{d}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-lg border border-cyan-300/25 bg-cyan-400/[0.04] p-4">
            <div className="font-display text-xs font-bold tracking-[0.25em] text-cyan-200">CONTROLS</div>
            <div className="mt-3 grid gap-2 text-sm text-slate-200 sm:grid-cols-2">
              <div className="flex flex-wrap items-center gap-1.5"><Kbd>W</Kbd><Kbd>A</Kbd><Kbd>S</Kbd><Kbd>D</Kbd> / <Kbd>↑</Kbd><Kbd>←</Kbd><Kbd>↓</Kbd><Kbd>→</Kbd> Move</div>
              <div className="flex items-center gap-1.5"><Kbd>ESC</Kbd> Pause / resume</div>
              <div className="flex items-center gap-1.5"><Kbd>R</Kbd> Restart level</div>
              <div className="flex items-center gap-1.5"><Kbd>TOUCH</Kbd> On-screen D-pad</div>
            </div>
            <p className="mt-3 text-sm text-slate-400">
              Tip: after a hit you are shielded for a moment and the drone is stunned – use it to get away. Drones lose track of you if you break their path range.
            </p>
          </div>

          <div className="mt-6 flex justify-center">
            <NeonButton onClick={onClose}>GOT IT</NeonButton>
          </div>
        </div>
      </Panel>
    </div>
  );
}
