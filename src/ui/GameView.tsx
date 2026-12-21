import { useCallback, useEffect, useRef, useState } from "react";
import { audio } from "../game/audio";
import { Game } from "../game/game";
import type { DirName, GameOverInfo, HudState, LevelResult, Phase, ToastTone } from "../game/types";
import { cn } from "../utils/cn";
import { isTouchDevice } from "./format";
import { Hud } from "./Hud";
import { GameOver, IntroBanner, LevelComplete, PauseMenu, Victory } from "./Overlays";
import { TouchControls } from "./TouchControls";

interface Props {
  startLevel: number;
  sound: boolean;
  onToggleSound: () => void;
  onExit: () => void;
}

const TOAST_STYLE: Record<ToastTone, string> = {
  info: "border-cyan-300/60 text-cyan-50 shadow-[0_0_24px_rgba(25,232,255,0.45)]",
  good: "border-emerald-300/70 text-emerald-50 shadow-[0_0_26px_rgba(61,255,154,0.5)]",
  bad: "border-rose-400/80 text-rose-50 shadow-[0_0_26px_rgba(255,47,91,0.6)]",
  warn: "border-amber-300/70 text-amber-50 shadow-[0_0_24px_rgba(255,200,60,0.5)]",
};

export function GameView({ startLevel, sound, onToggleSound, onExit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const toastId = useRef(0);
  const [hud, setHud] = useState<HudState | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [introKey, setIntroKey] = useState(0);
  const [toast, setToast] = useState<{ id: number; msg: string; tone: ToastTone } | null>(null);
  const [result, setResult] = useState<LevelResult | null>(null);
  const [over, setOver] = useState<GameOverInfo | null>(null);
  const [curtain, setCurtain] = useState(true);
  const [touch] = useState(isTouchDevice);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = new Game(canvas, audio, {
      onHud: setHud,
      onPhase: (p) => {
        setPhase(p);
        if (p === "intro") {
          setIntroKey((k) => k + 1);
          setResult(null);
          setOver(null);
          setToast(null);
        }
      },
      onToast: (msg, tone) => setToast({ id: ++toastId.current, msg, tone }),
      onLevelComplete: setResult,
      onGameOver: setOver,
    });
    gameRef.current = game;
    game.start(startLevel);
    const t = window.setTimeout(() => setCurtain(false), 80);
    return () => {
      window.clearTimeout(t);
      game.destroy();
      gameRef.current = null;
    };
  }, [startLevel]);

  useEffect(() => {
    if (!toast) return;
    const id = toast.id;
    const t = window.setTimeout(() => setToast((cur) => (cur && cur.id === id ? null : cur)), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  /** Fades to black, runs the action, fades back in. */
  const transition = useCallback((fn: () => void) => {
    setCurtain(true);
    window.setTimeout(() => {
      fn();
      window.setTimeout(() => setCurtain(false), 140);
    }, 340);
  }, []);

  const press = useCallback((d: DirName) => gameRef.current?.pressDir(d), []);
  const release = useCallback((d: DirName) => gameRef.current?.releaseDir(d), []);

  const showComplete = phase === "complete" && result;
  const showOver = phase === "over" && over;

  return (
    <div className="game-root fixed inset-0 flex flex-col bg-[#04020d]">
      <Hud hud={hud} sound={sound} onToggleSound={onToggleSound} onPause={() => gameRef.current?.togglePause()} />

      <main className="crt relative min-h-0 flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />

        {toast && (
          <div
            key={toast.id}
            className={cn(
              "pointer-events-none absolute left-1/2 top-3 z-20 max-w-[92%] rounded-md border bg-[#07041a]/85 px-4 py-2 text-center font-display text-[11px] font-bold tracking-[0.18em] backdrop-blur sm:text-sm",
              TOAST_STYLE[toast.tone],
            )}
            style={{ animation: "toastIn 2.4s ease both" }}
          >
            {toast.msg}
          </div>
        )}

        {hud?.chasing && phase === "playing" && (
          <div className="pointer-events-none absolute right-3 top-3 z-10 flex items-center gap-2 rounded border border-rose-400/60 bg-rose-500/15 px-3 py-1 font-display text-[10px] font-bold tracking-[0.25em] text-rose-200 shadow-[0_0_16px_rgba(255,47,91,0.5)] sm:text-xs">
            <span className="h-2 w-2 animate-ping rounded-full bg-rose-400" />
            DRONE ALERT
          </div>
        )}

        {phase === "intro" && <IntroBanner key={introKey} level={hud?.level ?? startLevel + 1} />}

        {touch && (phase === "playing" || phase === "intro") && <TouchControls onPress={press} onRelease={release} />}

        {phase === "paused" && (
          <PauseMenu
            sound={sound}
            onResume={() => gameRef.current?.resume()}
            onRestart={() => transition(() => gameRef.current?.restartLevel())}
            onMenu={() => transition(onExit)}
            onToggleSound={onToggleSound}
          />
        )}

        {showComplete &&
          (result.isFinal ? (
            <Victory
              result={result}
              onRestart={() => transition(() => gameRef.current?.start(0))}
              onMenu={() => transition(onExit)}
            />
          ) : (
            <LevelComplete
              result={result}
              onContinue={() => transition(() => gameRef.current?.nextLevel())}
              onMenu={() => transition(onExit)}
            />
          ))}

        {showOver && (
          <GameOver
            info={over}
            onRetry={() => transition(() => gameRef.current?.restartLevel())}
            onMenu={() => transition(onExit)}
          />
        )}
      </main>

      {/* level transition curtain */}
      <div
        className={cn(
          "absolute inset-0 z-50 bg-[#04020d] transition-opacity duration-300",
          curtain ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <div className="absolute inset-x-0 top-1/2 h-px bg-cyan-300 shadow-[0_0_24px_6px_rgba(25,232,255,0.8)]" />
      </div>
    </div>
  );
}
