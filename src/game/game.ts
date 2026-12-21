import type { AudioEngine } from "./audio";
import { Particles, updateTexts, type FloatText } from "./effects";
import { Enemy, type EnemyWorld } from "./enemy";
import { LEVELS, MAX_LIVES } from "./levels";
import { bfs, generateMaze } from "./maze";
import { Player } from "./player";
import { Renderer, type DoorState, type KeyItem, type Scene } from "./renderer";
import { updateSave } from "./storage";
import type { DirName, GameEvents, HudState, Phase, ToastTone } from "./types";

const INTRO_TIME = 1.9;
const EXIT_TIME = 0.95;
const DYING_TIME = 1.3;
const KEY_RADIUS = 0.5;
const HIT_RADIUS = 0.5;
const EXIT_RADIUS = 0.4;
const INVULN_TIME = 2.2;

const KEY_CODES: Record<string, DirName> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};
const KEY_NAMES: Record<string, DirName> = { w: "up", s: "down", a: "left", d: "right" };

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export class Game {
  phase: Phase = "idle";

  private renderer: Renderer;
  private fx = new Particles();
  private texts: FloatText[] = [];
  private s!: Scene;
  private world!: EnemyWorld;
  private walk = new Uint8Array(0);

  private levelIdx = 0;
  private seed = 0;
  private held: DirName[] = [];
  private raf = 0;
  private last = 0;
  private phaseT = 0;
  private destroyed = false;
  private ro: ResizeObserver | null = null;

  private lives = MAX_LIVES;
  private keyScore = 0;
  private hits = 0;
  private levelTime = 0;
  private runScore = 0;
  private runTime = 0;

  private lastTick = -1;
  private stepAcc = 0;
  private trailAcc = 0;
  private pTx = -999;
  private pTy = -999;
  private deathReason: "time" | "lives" = "lives";
  private deniedCd = 0;
  private hudKey = "";
  private chasing = false;

  constructor(
    canvas: HTMLCanvasElement,
    private audio: AudioEngine,
    private ev: GameEvents,
  ) {
    this.renderer = new Renderer(canvas);
    this.renderer.resize();
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("visibilitychange", this.onVisibility);
    const parent = canvas.parentElement;
    if (parent && typeof ResizeObserver !== "undefined") {
      this.ro = new ResizeObserver(() => this.renderer.resize());
      this.ro.observe(parent);
    }
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  // ───────────────────────────── public API ─────────────────────────────

  /** Starts a fresh run at the given level (0-based). */
  start(levelIdx: number) {
    this.runScore = 0;
    this.runTime = 0;
    this.loadLevel(levelIdx, true);
  }

  restartLevel() {
    if (this.phase === "idle" || this.phase === "complete" || this.phase === "exiting") return;
    this.loadLevel(this.levelIdx, false);
  }

  nextLevel() {
    if (this.levelIdx >= LEVELS.length - 1) return;
    this.loadLevel(this.levelIdx + 1, true);
  }

  togglePause() {
    if (this.phase === "playing") this.setPhase("paused");
    else if (this.phase === "paused") this.setPhase("playing");
  }

  pause() {
    if (this.phase === "playing") this.setPhase("paused");
  }

  resume() {
    if (this.phase === "paused") this.setPhase("playing");
  }

  pressDir(d: DirName) {
    this.audio.unlock();
    if (!this.held.includes(d)) this.held.push(d);
  }

  releaseDir(d: DirName) {
    this.held = this.held.filter((x) => x !== d);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.ro?.disconnect();
    this.audio.setTension(0);
    this.audio.setPaused(false);
  }

  // ───────────────────────────── input ─────────────────────────────

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    this.audio.unlock();
    const dir = KEY_CODES[e.code] ?? KEY_NAMES[e.key.toLowerCase()];
    if (dir) {
      e.preventDefault();
      this.pressDir(dir);
      return;
    }
    if (e.code === "Escape" || e.code === "KeyP") {
      e.preventDefault();
      if (!e.repeat) this.togglePause();
    } else if (e.code === "KeyR") {
      if (!e.repeat) this.restartLevel();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const dir = KEY_CODES[e.code] ?? KEY_NAMES[e.key.toLowerCase()];
    if (dir) this.releaseDir(dir);
  };

  private onBlur = () => {
    this.held = [];
    this.pause();
  };

  private onVisibility = () => {
    if (document.hidden) {
      this.held = [];
      this.pause();
    }
  };

  // ───────────────────────────── level setup ─────────────────────────────

  private setPhase(p: Phase) {
    this.phase = p;
    if (this.s) this.s.phase = p;
    this.audio.setPaused(p === "paused");
    this.ev.onPhase(p);
  }

  private loadLevel(idx: number, newSeed: boolean) {
    const cfg = LEVELS[idx];
    this.levelIdx = idx;
    if (newSeed) this.seed = Math.floor(Math.random() * 1e9);
    const maze = generateMaze(cfg, this.seed);
    const { cols, rows } = maze;

    this.walk = maze.grid.slice();
    const doors: DoorState[] = maze.doors.map((d) => ({ ...d, open: false, openT: 0 }));
    for (const d of doors) this.walk[d.y * cols + d.x] = 1;

    this.fx.clear();
    this.texts.length = 0;
    this.held = [];
    this.lives = MAX_LIVES;
    this.keyScore = 0;
    this.hits = 0;
    this.levelTime = 0;
    this.lastTick = -1;
    this.stepAcc = 0;
    this.trailAcc = 0;
    this.deniedCd = 0;
    this.chasing = false;
    this.hudKey = "";
    this.pTx = -999;
    this.pTy = -999;

    const player = new Player(maze.start.x, maze.start.y);
    const keys: KeyItem[] = maze.keys.map((k, i) => ({ x: k.x, y: k.y, taken: false, seed: i * 1.7 + 0.3 }));
    const enemies = maze.enemies.map((e) => new Enemy(e.x, e.y));

    this.s = {
      cfg,
      maze,
      phase: "intro",
      player,
      enemies,
      keys,
      doors,
      exitUnlocked: false,
      exitT: 0,
      fx: this.fx,
      texts: this.texts,
      time: this.s ? this.s.time : 0,
      shake: 0,
      flash: 0,
      worldAlpha: 0,
      playerVisible: true,
      playerScale: 1,
      timeLeft: cfg.time,
      keysCollected: 0,
    };

    this.world = {
      cols,
      open: (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && this.walk[y * cols + x] === 0,
      dist: bfs(this.walk, cols, rows, maze.start),
      detect: cfg.detect,
      lose: cfg.detect + 4,
      patrolSpeed: cfg.patrolSpeed,
      chaseSpeed: cfg.chaseSpeed,
      restless: cfg.restless,
      onDetect: (e) => {
        this.audio.detect();
        this.fx.burst(e.x, e.y, 12, "#ffcf3d", 3.2, 0.5, 0.07);
      },
    };

    this.renderer.setLevel(maze, cfg);
    this.audio.setMood(idx);
    this.audio.setTension(0);
    this.phaseT = 0;
    this.setPhase("intro");
    this.emitHud(true);
  }

  // ───────────────────────────── loop ─────────────────────────────

  private frame = (now: number) => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.frame);
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt <= 0 || !this.s || this.phase === "idle") return;
    this.tick(dt);
    this.renderer.render(this.s, dt);
  };

  private tick(dt: number) {
    if (this.phase === "paused") return;
    const s = this.s;
    this.updateEffects(dt);
    switch (this.phase) {
      case "intro": {
        this.phaseT += dt;
        s.worldAlpha = clamp01(this.phaseT / 1.0);
        if (this.phaseT >= INTRO_TIME) {
          s.worldAlpha = 1;
          this.setPhase("playing");
        }
        break;
      }
      case "playing":
        this.updatePlaying(dt);
        break;
      case "exiting": {
        this.phaseT += dt;
        const k = clamp01(this.phaseT / EXIT_TIME);
        const ex = s.maze.exit;
        const f = Math.min(1, dt * 9);
        s.player.x += (ex.x + 0.5 - s.player.x) * f;
        s.player.y += (ex.y + 0.5 - s.player.y) * f;
        s.playerScale = Math.max(0.05, 1 - k * k * 0.95);
        if (Math.random() < 0.8) {
          const a = Math.random() * Math.PI * 2;
          this.fx.add({
            x: ex.x + 0.5 + Math.cos(a) * 0.7,
            y: ex.y + 0.5 + Math.sin(a) * 0.7,
            vx: -Math.cos(a) * 1.6,
            vy: -Math.sin(a) * 1.6,
            life: 0.45,
            max: 0.45,
            size: 0.07,
            color: "#5dffb0",
            drag: 0,
            shrink: true,
          });
        }
        if (k >= 1) this.finishLevel();
        break;
      }
      case "dying":
        this.phaseT += dt;
        if (this.phaseT >= DYING_TIME) {
          this.setPhase("over");
          this.ev.onGameOver({
            level: s.cfg.id,
            name: s.cfg.name,
            reason: this.deathReason,
            score: this.runScore + this.keyScore,
            keys: s.keysCollected,
            totalKeys: s.keys.length,
          });
        }
        break;
      default:
        break;
    }
    if (this.phase === "playing" || this.phase === "intro") this.emitHud();
  }

  private updateEffects(dt: number) {
    const s = this.s;
    s.time += dt;
    this.fx.update(dt);
    updateTexts(this.texts, dt);
    s.shake *= Math.exp(-dt * 8);
    s.flash = Math.max(0, s.flash - dt * 2.2);
    if (this.deniedCd > 0) this.deniedCd -= dt;
    for (const d of s.doors) if (d.open && d.openT < 1) d.openT = Math.min(1, d.openT + dt * 1.6);
    if (s.exitUnlocked && s.exitT < 1) s.exitT = Math.min(1, s.exitT + dt * 1.5);
  }

  private updatePlaying(dt: number) {
    const s = this.s;
    const p = s.player;

    s.timeLeft -= dt;
    this.levelTime += dt;
    if (s.timeLeft <= 0) {
      s.timeLeft = 0;
      this.die("time");
      return;
    }
    const sec = Math.ceil(s.timeLeft);
    if (sec <= 10 && sec !== this.lastTick) {
      this.lastTick = sec;
      this.audio.tick(sec);
    }

    // player
    const moved = p.update(dt, this.held, this.world.open);
    p.invuln = Math.max(0, p.invuln - dt);
    if (moved > 0) {
      this.stepAcc += moved;
      if (this.stepAcc >= 0.9) {
        this.stepAcc = 0;
        this.audio.step();
      }
      this.trailAcc += dt;
      while (this.trailAcc > 0.03) {
        this.trailAcc -= 0.03;
        this.fx.spark(p.x - p.facing.dx * 0.18, p.y - p.facing.dy * 0.18, Math.random() < 0.7 ? "#19e8ff" : "#6a7bff", 0.075, 0.5, 0.35);
      }
    }
    const tx = p.tx;
    const ty = p.ty;
    if (tx !== this.pTx || ty !== this.pTy) {
      this.pTx = tx;
      this.pTy = ty;
      this.recomputeDist();
    }

    // enemies
    let chasing = false;
    for (const e of s.enemies) {
      e.update(dt, this.world);
      if (e.mode === "chase") chasing = true;
    }
    if (chasing !== this.chasing) {
      this.chasing = chasing;
      this.audio.setTension(chasing ? 1 : 0);
    }

    // keys
    for (const k of s.keys) {
      if (k.taken) continue;
      if (Math.hypot(p.x - (k.x + 0.5), p.y - (k.y + 0.5)) < KEY_RADIUS) this.collectKey(k);
    }

    // enemy contact
    if (p.invuln <= 0) {
      for (const e of s.enemies) {
        if (e.stun > 0) continue;
        if (Math.hypot(p.x - e.x, p.y - e.y) < HIT_RADIUS) {
          this.hit(e);
          break;
        }
      }
    }

    // exit portal
    if (this.phase === "playing") {
      const ex = s.maze.exit;
      if (Math.hypot(p.x - (ex.x + 0.5), p.y - (ex.y + 0.5)) < EXIT_RADIUS) {
        if (s.exitUnlocked) this.enterExit();
        else if (this.deniedCd <= 0) {
          this.deniedCd = 1.6;
          const left = s.keys.length - s.keysCollected;
          this.audio.denied();
          this.toast(`PORTAL LOCKED · ${left} KEY${left === 1 ? "" : "S"} MISSING`, "warn");
        }
      }
    }
  }

  private recomputeDist() {
    const { cols, rows } = this.s.maze;
    this.world.dist = bfs(this.walk, cols, rows, { x: this.pTx, y: this.pTy });
  }

  private toast(msg: string, tone: ToastTone) {
    this.ev.onToast(msg, tone);
  }

  private collectKey(k: KeyItem) {
    const s = this.s;
    k.taken = true;
    s.keysCollected++;
    this.keyScore += 500;
    this.audio.key();
    const cx = k.x + 0.5;
    const cy = k.y + 0.5;
    this.fx.burst(cx, cy, 34, "#ffcf3d", 5.5, 0.9, 0.09);
    this.fx.burst(cx, cy, 14, "#ffffff", 3, 0.6, 0.05);
    this.texts.push({ x: cx, y: cy - 0.3, text: "+500", life: 1.1, max: 1.1, color: "#ffd447", size: 18 });
    s.shake = Math.max(s.shake, 2);

    const total = s.keys.length;
    // doors
    let opened = 0;
    for (const d of s.doors) {
      if (!d.open && s.keysCollected >= d.requires) {
        d.open = true;
        this.walk[d.y * s.maze.cols + d.x] = 0;
        this.fx.burst(d.x + 0.5, d.y + 0.5, 40, "#ff3df0", 6, 0.9, 0.09);
        this.audio.doorOpen();
        opened++;
      }
    }
    if (opened) this.recomputeDist();

    if (s.keysCollected >= total) {
      s.exitUnlocked = true;
      s.exitT = 0;
      const ex = s.maze.exit;
      this.fx.burst(ex.x + 0.5, ex.y + 0.5, 60, "#3dff9a", 7, 1.1, 0.1);
      this.audio.exitUnlock();
      s.shake = Math.max(s.shake, 5);
      this.toast("EXIT UNLOCKED · REACH THE PORTAL", "good");
    } else if (opened) {
      this.toast(`KEY ${s.keysCollected}/${total} · DOOR UNLOCKED`, "good");
    } else {
      this.toast(`KEY ${s.keysCollected}/${total} COLLECTED`, "good");
    }
  }

  private hit(e: Enemy) {
    const s = this.s;
    const p = s.player;
    this.lives--;
    this.hits++;
    p.invuln = INVULN_TIME;
    s.shake = 16;
    s.flash = 1;
    this.audio.damage();
    this.fx.burst(p.x, p.y, 30, "#ff3b5c", 6, 0.8, 0.1);
    this.fx.burst(p.x, p.y, 16, "#19e8ff", 4, 0.7, 0.08);
    e.stun = 1.4;
    e.calm = 2.6;
    e.dx = -e.dx;
    e.dy = -e.dy;
    e.mode = "stunned";
    if (this.lives <= 0) this.die("lives");
    else this.toast(`HIT! ${this.lives} ${this.lives === 1 ? "LIFE" : "LIVES"} LEFT`, "bad");
  }

  private die(reason: "time" | "lives") {
    const s = this.s;
    this.deathReason = reason;
    s.playerVisible = false;
    const p = s.player;
    this.fx.burst(p.x, p.y, 60, "#19e8ff", 8, 1.2, 0.11);
    this.fx.burst(p.x, p.y, 36, "#ff3b5c", 6, 1.0, 0.1);
    this.fx.burst(p.x, p.y, 16, "#ffffff", 4, 0.8, 0.06);
    s.shake = 22;
    s.flash = 1;
    this.audio.gameOver();
    this.audio.setTension(0);
    this.phaseT = 0;
    this.held = [];
    this.setPhase("dying");
    this.emitHud(true);
  }

  private enterExit() {
    const s = this.s;
    const ex = s.maze.exit;
    this.held = [];
    this.fx.burst(ex.x + 0.5, ex.y + 0.5, 50, "#3dff9a", 6, 1.0, 0.1);
    s.shake = Math.max(s.shake, 4);
    if (this.levelIdx === LEVELS.length - 1) this.audio.victory();
    else this.audio.levelComplete();
    this.audio.setTension(0);
    this.phaseT = 0;
    this.setPhase("exiting");
  }

  private finishLevel() {
    const s = this.s;
    const timeLeft = Math.max(0, s.timeLeft);
    const timeBonus = Math.floor(timeLeft) * 20;
    const livesBonus = this.lives * 300;
    const clearBonus = 1000 + this.levelIdx * 250;
    const flawlessBonus = this.hits === 0 ? 500 : 0;
    const levelScore = this.keyScore + timeBonus + livesBonus + clearBonus + flawlessBonus;
    this.runScore += levelScore;
    this.runTime += this.levelTime;
    const isFinal = this.levelIdx === LEVELS.length - 1;

    const flag = { best: false };
    updateSave((sv) => {
      const key = String(s.cfg.id);
      const prev = sv.best[key];
      const best = { ...sv.best };
      if (!prev || levelScore > prev.score) {
        flag.best = true;
        best[key] = { score: levelScore, time: Math.round(this.levelTime) };
      }
      return { ...sv, best, unlocked: Math.max(sv.unlocked, Math.min(LEVELS.length, this.levelIdx + 2)) };
    });

    this.setPhase("complete");
    this.ev.onLevelComplete({
      level: s.cfg.id,
      name: s.cfg.name,
      keys: s.keysCollected,
      keyScore: this.keyScore,
      timeLeft,
      timeBonus,
      lives: this.lives,
      livesBonus,
      clearBonus,
      flawlessBonus,
      levelScore,
      totalScore: this.runScore,
      levelTime: this.levelTime,
      runTime: this.runTime,
      isFinal,
      newBest: flag.best,
    });
  }

  private emitHud(force = false) {
    const s = this.s;
    if (!s) return;
    const t = Math.ceil(s.timeLeft);
    const score = this.runScore + this.keyScore;
    const key = `${t}|${s.keysCollected}|${this.lives}|${score}|${this.chasing ? 1 : 0}|${s.exitUnlocked ? 1 : 0}`;
    if (!force && key === this.hudKey) return;
    this.hudKey = key;
    const hud: HudState = {
      level: s.cfg.id,
      levelName: s.cfg.name,
      time: t,
      keys: s.keysCollected,
      totalKeys: s.keys.length,
      lives: this.lives,
      maxLives: MAX_LIVES,
      score,
      chasing: this.chasing,
      exitOpen: s.exitUnlocked,
    };
    this.ev.onHud(hud);
  }
}
