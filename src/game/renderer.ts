import type { Enemy } from "./enemy";
import type { FloatText, Particles } from "./effects";
import type { LevelConfig } from "./levels";
import { Rng, type MazeData } from "./maze";
import type { Player } from "./player";
import type { Phase } from "./types";

const TAU = Math.PI * 2;
const MIN_TILE = 28;
const MAX_TILE = 62;
const PAD = 10;
const FONT = '"Orbitron", "Segoe UI", system-ui, sans-serif';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export interface KeyItem {
  x: number;
  y: number;
  taken: boolean;
  seed: number;
}

export interface DoorState {
  x: number;
  y: number;
  requires: number;
  horizontal: boolean;
  open: boolean;
  openT: number;
}

/** Everything the renderer needs – owned and mutated by Game. */
export interface Scene {
  cfg: LevelConfig;
  maze: MazeData;
  phase: Phase;
  player: Player;
  enemies: Enemy[];
  keys: KeyItem[];
  doors: DoorState[];
  exitUnlocked: boolean;
  exitT: number;
  fx: Particles;
  texts: FloatText[];
  time: number;
  shake: number;
  flash: number;
  worldAlpha: number;
  playerVisible: boolean;
  playerScale: number;
  timeLeft: number;
  keysCollected: number;
}

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private vw = 0;
  private vh = 0;
  private scale = 32;
  private camX = 0;
  private camY = 0;
  private snap = true;
  private shX = 0;
  private shY = 0;
  private wa = 1;
  private layer: HTMLCanvasElement | null = null;
  private layerPpt = 0;
  private maze: MazeData | null = null;
  private cfg: LevelConfig | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.vw = w;
    this.vh = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.layout();
  }

  setLevel(maze: MazeData, cfg: LevelConfig) {
    this.maze = maze;
    this.cfg = cfg;
    this.layer = null;
    this.snap = true;
    this.layout();
  }

  private layout() {
    if (!this.maze) return;
    const fit = Math.min((this.vw - PAD * 2) / this.maze.cols, (this.vh - PAD * 2) / this.maze.rows);
    this.scale = fit >= MIN_TILE ? Math.min(fit, MAX_TILE) : MIN_TILE;
  }

  // ───────────────────────────── layer cache ─────────────────────────────

  private ensureLayer() {
    const want = clamp(Math.round((this.scale * this.dpr) / 4) * 4, 16, 96);
    if (this.layer && this.layerPpt === want) return;
    this.layerPpt = want;
    this.layer = this.buildLayer(want);
  }

  private buildLayer(ppt: number): HTMLCanvasElement {
    const maze = this.maze!;
    const theme = this.cfg!.theme;
    const { cols, rows, grid } = maze;
    const c = document.createElement("canvas");
    c.width = cols * ppt;
    c.height = rows * ppt;
    const g = c.getContext("2d")!;
    g.scale(ppt, ppt);

    const isWall = (x: number, y: number) => x < 0 || y < 0 || x >= cols || y >= rows || grid[y * cols + x] === 1;

    // solid walls
    g.fillStyle = "#05030f";
    g.fillRect(0, 0, cols, rows);

    // floor
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (isWall(x, y)) continue;
        const grad = g.createLinearGradient(x, y, x + 1, y + 1);
        grad.addColorStop(0, "#0d1440");
        grad.addColorStop(1, "#0a0f33");
        g.fillStyle = grad;
        g.fillRect(x, y, 1, 1);
        g.fillStyle = rgba(theme.wall, 0.035);
        g.fillRect(x + 0.06, y + 0.06, 0.88, 0.88);
      }
    }
    // floor grid
    g.strokeStyle = rgba(theme.wall, 0.07);
    g.lineWidth = 0.02;
    g.beginPath();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (isWall(x, y)) continue;
        g.rect(x, y, 1, 1);
      }
    }
    g.stroke();

    // circuit traces carved into the walls
    const rng = new Rng(cols * 131 + rows * 17 + 5);
    g.lineCap = "round";
    g.lineWidth = 0.035;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (!isWall(x, y) || rng.next() > 0.3) continue;
        const col = rng.next() < 0.5 ? theme.accent : theme.ambientA;
        g.strokeStyle = rgba(col, 0.22);
        g.fillStyle = rgba(col, 0.3);
        const ox = x + 0.3 + rng.next() * 0.1;
        const oy = y + 0.3 + rng.next() * 0.1;
        const len = 0.2 + rng.next() * 0.25;
        g.beginPath();
        g.moveTo(ox, oy);
        if (rng.next() < 0.5) {
          g.lineTo(ox + len, oy);
          g.lineTo(ox + len, oy + len * 0.8);
        } else {
          g.lineTo(ox, oy + len);
          g.lineTo(ox + len * 0.8, oy + len);
        }
        g.stroke();
        g.beginPath();
        g.arc(ox, oy, 0.035, 0, TAU);
        g.fill();
      }
    }

    // spawn pad
    g.strokeStyle = rgba(theme.wall, 0.4);
    g.lineWidth = 0.035;
    g.beginPath();
    g.arc(maze.start.x + 0.5, maze.start.y + 0.5, 0.36, 0, TAU);
    g.stroke();
    g.setLineDash([0.06, 0.1]);
    g.beginPath();
    g.arc(maze.start.x + 0.5, maze.start.y + 0.5, 0.26, 0, TAU);
    g.stroke();
    g.setLineDash([]);

    // neon edges: every wall side that faces a corridor (or the outside)
    const edges = new Path2D();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (!isWall(x, y)) continue;
        const faces = (nx: number, ny: number) => nx < 0 || ny < 0 || nx >= cols || ny >= rows || !isWall(nx, ny);
        if (faces(x, y - 1)) {
          edges.moveTo(x, y);
          edges.lineTo(x + 1, y);
        }
        if (faces(x, y + 1)) {
          edges.moveTo(x, y + 1);
          edges.lineTo(x + 1, y + 1);
        }
        if (faces(x - 1, y)) {
          edges.moveTo(x, y);
          edges.lineTo(x, y + 1);
        }
        if (faces(x + 1, y)) {
          edges.moveTo(x + 1, y);
          edges.lineTo(x + 1, y + 1);
        }
      }
    }
    g.lineCap = "round";
    g.lineJoin = "round";
    g.globalCompositeOperation = "lighter";
    // ambient light spill
    g.strokeStyle = rgba(theme.wall, 0.07);
    g.lineWidth = 0.7;
    g.stroke(edges);
    g.strokeStyle = rgba(theme.wall, 0.11);
    g.lineWidth = 0.36;
    g.stroke(edges);
    // glow
    g.shadowColor = theme.wall;
    g.shadowBlur = ppt * 0.38;
    g.strokeStyle = rgba(theme.wall, 0.55);
    g.lineWidth = 0.11;
    g.stroke(edges);
    g.shadowBlur = ppt * 0.16;
    g.strokeStyle = theme.wall;
    g.lineWidth = 0.065;
    g.stroke(edges);
    g.shadowBlur = 0;
    // hot core
    g.strokeStyle = "rgba(235,255,255,0.9)";
    g.lineWidth = 0.025;
    g.stroke(edges);
    g.globalCompositeOperation = "source-over";
    return c;
  }

  // ───────────────────────────── helpers ─────────────────────────────

  private glow(color: string, tiles: number) {
    this.ctx.shadowColor = color;
    this.ctx.shadowBlur = tiles * this.scale * this.dpr;
  }
  private noGlow() {
    this.ctx.shadowBlur = 0;
    this.ctx.shadowColor = "transparent";
  }
  private alpha(a: number) {
    this.ctx.globalAlpha = clamp(a, 0, 1) * this.wa;
  }
  private toScreen(wx: number, wy: number) {
    return { x: wx * this.scale - this.camX + this.shX, y: wy * this.scale - this.camY + this.shY };
  }

  // ───────────────────────────── frame ─────────────────────────────

  render(s: Scene, dt: number) {
    if (!this.maze || !this.cfg) return;
    const ctx = this.ctx;
    this.wa = s.worldAlpha;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    this.noGlow();
    this.drawBackground(s);
    this.updateCamera(s, dt);
    this.shX = s.shake > 0.1 ? (Math.random() - 0.5) * 2 * s.shake : 0;
    this.shY = s.shake > 0.1 ? (Math.random() - 0.5) * 2 * s.shake : 0;

    ctx.save();
    ctx.translate(this.shX - this.camX, this.shY - this.camY);
    ctx.scale(this.scale, this.scale);
    this.ensureLayer();
    this.alpha(1);
    ctx.drawImage(this.layer!, 0, 0, this.maze.cols, this.maze.rows);
    for (const d of s.doors) this.drawDoor(s, d);
    this.drawExit(s);
    for (const k of s.keys) if (!k.taken) this.drawKey(s, k);
    for (const e of s.enemies) this.drawEnemy(s, e);
    if (s.playerVisible) this.drawPlayer(s);
    s.fx.draw(ctx, this.wa);
    ctx.restore();

    this.drawLabels(s);
    if (this.cfg.fog) {
      this.drawFog(s);
      this.drawBeacons(s);
    }
    this.drawScreenFx(s);
  }

  private updateCamera(s: Scene, dt: number) {
    const m = this.maze!;
    const mw = m.cols * this.scale;
    const mh = m.rows * this.scale;
    const tx = mw + PAD * 2 <= this.vw ? -(this.vw - mw) / 2 : clamp(s.player.x * this.scale - this.vw / 2, -PAD, mw - this.vw + PAD);
    const ty = mh + PAD * 2 <= this.vh ? -(this.vh - mh) / 2 : clamp(s.player.y * this.scale - this.vh / 2, -PAD, mh - this.vh + PAD);
    if (this.snap) {
      this.camX = tx;
      this.camY = ty;
      this.snap = false;
    } else {
      const k = 1 - Math.exp(-dt * 9);
      this.camX += (tx - this.camX) * k;
      this.camY += (ty - this.camY) * k;
    }
  }

  private drawBackground(s: Scene) {
    const ctx = this.ctx;
    const { vw, vh } = this;
    const t = s.time;
    const th = this.cfg!.theme;
    ctx.fillStyle = "#04020d";
    ctx.fillRect(0, 0, vw, vh);
    const R = Math.max(vw, vh);
    const blob = (x: number, y: number, r: number, color: string, a: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(color, a));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, vw, vh);
    };
    blob(vw * (0.2 + 0.08 * Math.sin(t * 0.17)), vh * (0.25 + 0.08 * Math.cos(t * 0.13)), R * 0.7, th.ambientA, 0.3);
    blob(vw * (0.82 + 0.06 * Math.cos(t * 0.11)), vh * (0.78 + 0.08 * Math.sin(t * 0.15)), R * 0.7, th.ambientB, 0.27);
    blob(vw * 0.5, vh * (0.5 + 0.05 * Math.sin(t * 0.2)), R * 0.4, th.accent, 0.05);
    // subtle moving grid
    const gsz = 46;
    const ox = (t * 7) % gsz;
    const oy = (t * 4) % gsz;
    ctx.strokeStyle = rgba(th.wall, 0.055);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -ox; x < vw; x += gsz) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, vh);
    }
    for (let y = -oy; y < vh; y += gsz) {
      ctx.moveTo(0, y);
      ctx.lineTo(vw, y);
    }
    ctx.stroke();
  }

  // ───────────────────────────── world objects ─────────────────────────────

  private drawDoor(s: Scene, d: DoorState) {
    if (d.openT >= 1) return;
    const ctx = this.ctx;
    const t = s.time;
    const o = ease(d.openT);
    const h = 0.94 * (1 - o);
    const col = "#ff3df0";
    ctx.save();
    ctx.translate(d.x + 0.5, d.y + 0.5);
    if (!d.horizontal) ctx.rotate(Math.PI / 2);
    this.alpha(1 - o * 0.6);
    // glow plate
    const g = ctx.createLinearGradient(-0.2, 0, 0.2, 0);
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(0.5, rgba(col, 0.5));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-0.22, -h / 2, 0.44, h);
    // barrier core
    this.glow(col, 0.3);
    ctx.fillStyle = rgba("#ffd0fb", 0.9);
    ctx.fillRect(-0.035, -h / 2, 0.07, h);
    ctx.strokeStyle = rgba(col, 0.9);
    ctx.lineWidth = 0.04;
    ctx.strokeRect(-0.14, -h / 2, 0.28, h);
    this.noGlow();
    // energy scanning lines
    ctx.strokeStyle = rgba("#ffffff", 0.55);
    ctx.lineWidth = 0.018;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const yy = ((t * 0.7 + i / 6) % 1) - 0.5;
      if (Math.abs(yy) < h / 2) {
        ctx.moveTo(-0.14, yy);
        ctx.lineTo(0.14, yy);
      }
    }
    ctx.stroke();
    // emitter posts
    ctx.fillStyle = col;
    this.glow(col, 0.25);
    ctx.beginPath();
    ctx.arc(0, -0.47, 0.07, 0, TAU);
    ctx.arc(0, 0.47, 0.07, 0, TAU);
    ctx.fill();
    this.noGlow();
    ctx.restore();
  }

  private drawExit(s: Scene) {
    const ctx = this.ctx;
    const { x, y } = this.maze!.exit;
    const cx = x + 0.5;
    const cy = y + 0.5;
    const t = s.time;
    ctx.save();
    ctx.translate(cx, cy);
    if (!s.exitUnlocked) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3);
      const col = "#ff4d7a";
      this.alpha(0.5 + 0.2 * pulse);
      ctx.fillStyle = "rgba(10,2,12,0.7)";
      ctx.beginPath();
      ctx.arc(0, 0, 0.34, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.05;
      ctx.setLineDash([0.12, 0.09]);
      ctx.rotate(t * 0.4);
      this.glow(col, 0.2);
      ctx.beginPath();
      ctx.arc(0, 0, 0.36, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.rotate(-t * 0.4);
      // padlock
      this.alpha(0.85);
      ctx.fillStyle = col;
      ctx.fillRect(-0.09, -0.01, 0.18, 0.14);
      ctx.lineWidth = 0.04;
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.arc(0, -0.02, 0.06, Math.PI, 0);
      ctx.stroke();
      this.noGlow();
    } else {
      const u = ease(s.exitT);
      const sc = 0.6 + 0.4 * u + Math.sin(clamp(s.exitT, 0, 1) * Math.PI) * 0.15;
      ctx.scale(sc, sc);
      const green = "#3dff9a";
      this.alpha(1);
      // halo
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.95);
      halo.addColorStop(0, "rgba(90,255,170,0.65)");
      halo.addColorStop(0.5, "rgba(40,220,120,0.22)");
      halo.addColorStop(1, "rgba(40,220,120,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 0.95 + 0.04 * Math.sin(t * 4), 0, TAU);
      ctx.fill();
      ctx.restore();
      // swirl
      ctx.lineCap = "round";
      this.glow(green, 0.22);
      for (let i = 0; i < 5; i++) {
        const r = 0.1 + i * 0.075;
        const dir = i % 2 ? -1 : 1;
        const a0 = t * (1.6 + i * 0.5) * dir + i;
        ctx.strokeStyle = rgba(i % 2 ? "#b8ffe0" : green, 0.95 - i * 0.12);
        ctx.lineWidth = 0.035;
        ctx.beginPath();
        ctx.arc(0, 0, r, a0, a0 + 3.8);
        ctx.stroke();
      }
      ctx.fillStyle = "#eafff4";
      ctx.beginPath();
      ctx.arc(0, 0, 0.06 + 0.015 * Math.sin(t * 7), 0, TAU);
      ctx.fill();
      this.noGlow();
    }
    ctx.restore();
    if (s.exitUnlocked && Math.random() < 0.35) {
      const a = Math.random() * TAU;
      const r = 0.55;
      s.fx.add({
        x: cx + Math.cos(a) * r,
        y: cy + Math.sin(a) * r,
        vx: -Math.cos(a) * 0.5,
        vy: -Math.sin(a) * 0.5,
        life: 0.9,
        max: 0.9,
        size: 0.05,
        color: "#5dffb0",
        drag: 0,
        shrink: true,
      });
    }
  }

  private drawKey(s: Scene, k: KeyItem) {
    const ctx = this.ctx;
    const t = s.time + k.seed * 3;
    const bob = Math.sin(t * 2.6) * 0.05;
    const cx = k.x + 0.5;
    const cy = k.y + 0.5 + bob;
    ctx.save();
    ctx.translate(cx, cy);
    // halo
    ctx.globalCompositeOperation = "lighter";
    this.alpha(0.8 + 0.2 * Math.sin(t * 4));
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.62);
    halo.addColorStop(0, "rgba(255,205,70,0.5)");
    halo.addColorStop(1, "rgba(255,160,30,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 0.62, 0, TAU);
    ctx.fill();
    // orbiting sparkles
    for (let i = 0; i < 3; i++) {
      const a = t * 1.6 + i * 2.09;
      const r = 0.36 + 0.04 * Math.sin(t * 3 + i);
      ctx.fillStyle = "rgba(255,235,150,0.9)";
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.8, 0.018 + 0.012 * Math.sin(t * 6 + i), 0, TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    // key
    this.alpha(1);
    ctx.rotate(-Math.PI / 4 + Math.sin(t * 2) * 0.12);
    const sc = 1.0 + 0.04 * Math.sin(t * 5);
    ctx.scale(sc, sc);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    this.glow("#ffb81f", 0.32);
    ctx.strokeStyle = "#ffd447";
    ctx.fillStyle = "rgba(255,200,60,0.28)";
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.arc(-0.17, 0, 0.13, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.04, 0);
    ctx.lineTo(0.27, 0);
    ctx.moveTo(0.27, 0);
    ctx.lineTo(0.27, 0.11);
    ctx.moveTo(0.17, 0);
    ctx.lineTo(0.17, 0.08);
    ctx.stroke();
    this.noGlow();
    ctx.strokeStyle = "rgba(255,250,220,0.9)";
    ctx.lineWidth = 0.022;
    ctx.beginPath();
    ctx.arc(-0.17, 0, 0.13, 0, TAU);
    ctx.moveTo(-0.04, 0);
    ctx.lineTo(0.27, 0);
    ctx.stroke();
    // shine sweep
    const sh = ((t * 0.5) % 1.6) - 0.3;
    if (sh > -0.2 && sh < 0.4) {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath();
      ctx.arc(sh - 0.1, -0.03, 0.025, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawEnemy(s: Scene, e: Enemy) {
    const ctx = this.ctx;
    const t = s.time + e.t * 0.3;
    const stunned = e.stun > 0;
    const hot = e.mode === "chase";
    const col = stunned ? "#8590c8" : hot ? "#ff7a2f" : "#ff2f5b";
    const cx = e.x;
    const cy = e.y + Math.sin(t * 4) * 0.03;
    ctx.save();
    // ground shadow
    this.alpha(0.4);
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(cx, e.y + 0.24, 0.22, 0.07, 0, 0, TAU);
    ctx.fill();
    // aura
    ctx.globalCompositeOperation = "lighter";
    this.alpha(stunned ? 0.2 : 0.7);
    const aura = ctx.createRadialGradient(cx, cy, 0, cx, cy, hot ? 0.8 : 0.62);
    aura.addColorStop(0, rgba(col, 0.42));
    aura.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, hot ? 0.8 : 0.62, 0, TAU);
    ctx.fill();
    if (hot) {
      const p = (t * 1.6) % 1;
      this.alpha((1 - p) * 0.6);
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      ctx.arc(cx, cy, 0.3 + p * 0.4, 0, TAU);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    const flicker = stunned ? (Math.sin(t * 50) > 0 ? 1 : 0.4) : 1;
    this.alpha(flicker);
    // spinning blades
    ctx.translate(cx, cy);
    ctx.save();
    ctx.rotate(e.spin);
    ctx.strokeStyle = col;
    ctx.lineCap = "round";
    ctx.lineWidth = 0.05;
    this.glow(col, 0.22);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 0.35, (i * Math.PI) / 2 + 0.15, (i * Math.PI) / 2 + 0.95);
      ctx.stroke();
    }
    ctx.restore();
    // hex body
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      const px = Math.cos(a) * 0.25;
      const py = Math.sin(a) * 0.25;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.closePath();
    const body = ctx.createRadialGradient(0, -0.05, 0.02, 0, 0, 0.28);
    body.addColorStop(0, hot ? "#5a1d0a" : "#4a0a1c");
    body.addColorStop(1, "#14030a");
    ctx.fillStyle = body;
    ctx.fill();
    ctx.lineJoin = "round";
    ctx.lineWidth = 0.055;
    ctx.strokeStyle = col;
    ctx.stroke();
    this.noGlow();
    // eye looks where it is heading (or at the player)
    let lx = e.dx;
    let ly = e.dy;
    if (!lx && !ly) {
      lx = s.player.x - e.x;
      ly = s.player.y - e.y;
      const l = Math.hypot(lx, ly) || 1;
      lx /= l;
      ly /= l;
    }
    this.glow(col, 0.2);
    ctx.fillStyle = stunned ? "#b9c2f5" : hot ? "#ffd9a8" : "#ff9db3";
    ctx.beginPath();
    ctx.arc(lx * 0.03, ly * 0.03, 0.105, 0, TAU);
    ctx.fill();
    this.noGlow();
    ctx.fillStyle = "#16020a";
    ctx.beginPath();
    ctx.arc(lx * 0.07, ly * 0.07, 0.048, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  private drawPlayer(s: Scene) {
    const ctx = this.ctx;
    const p = s.player;
    const t = s.time;
    const blink = p.invuln > 0 ? (Math.floor(t * 14) % 2 ? 0.35 : 1) : 1;
    const pulse = p.moving ? 1 + Math.sin(p.anim * 18) * 0.06 : 1 + Math.sin(t * 3) * 0.03;
    const sc = s.playerScale * pulse;
    const cx = p.x;
    const cy = p.y;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sc, sc);
    // halo
    ctx.globalCompositeOperation = "lighter";
    this.alpha(blink);
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.85);
    halo.addColorStop(0, "rgba(70,240,255,0.5)");
    halo.addColorStop(0.5, "rgba(40,160,255,0.18)");
    halo.addColorStop(1, "rgba(40,120,255,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 0.85, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    // rotating ring
    ctx.save();
    ctx.rotate(t * (p.moving ? 5 : 1.8));
    ctx.strokeStyle = "#7ff6ff";
    ctx.lineCap = "round";
    ctx.lineWidth = 0.045;
    this.glow("#19e8ff", 0.25);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 0.33, i * 2.094, i * 2.094 + 1.15);
      ctx.stroke();
    }
    ctx.restore();
    // core
    const core = ctx.createRadialGradient(-0.05, -0.06, 0.01, 0, 0, 0.24);
    core.addColorStop(0, "#ffffff");
    core.addColorStop(0.45, "#8ff8ff");
    core.addColorStop(1, "#19b8ff");
    ctx.fillStyle = core;
    this.glow("#19e8ff", 0.35);
    ctx.beginPath();
    ctx.arc(0, 0, 0.22, 0, TAU);
    ctx.fill();
    this.noGlow();
    // visor with two eyes, facing the travel direction
    const fx = p.facing.dx;
    const fy = p.facing.dy;
    const px = -fy;
    const py = fx;
    ctx.fillStyle = "#04162c";
    ctx.beginPath();
    ctx.ellipse(fx * 0.07, fy * 0.07, fx ? 0.1 : 0.15, fy ? 0.1 : 0.15, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#19f0ff";
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(fx * 0.1 + px * 0.065 * sgn, fy * 0.1 + py * 0.065 * sgn, 0.026, 0, TAU);
      ctx.fill();
    }
    // invulnerability shield
    if (p.invuln > 0) {
      this.alpha(0.55 + 0.25 * Math.sin(t * 12));
      ctx.strokeStyle = "#b6fbff";
      ctx.lineWidth = 0.035;
      this.glow("#19e8ff", 0.2);
      ctx.beginPath();
      ctx.arc(0, 0, 0.44, 0, TAU);
      ctx.stroke();
      this.noGlow();
    }
    ctx.restore();
  }

  // ───────────────────────────── screen space ─────────────────────────────

  private text(text: string, sx: number, sy: number, px: number, color: string, alpha: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1) * this.wa;
    ctx.font = `800 ${px}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = color;
    ctx.shadowBlur = 10 * this.dpr;
    ctx.fillStyle = color;
    ctx.fillText(text, sx, sy);
    ctx.restore();
  }

  private drawLabels(s: Scene) {
    const px = Math.max(10, this.scale * 0.3);
    for (const d of s.doors) {
      if (d.openT > 0.2) continue;
      const p = this.toScreen(d.x + 0.5, d.y + 0.5);
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = this.wa;
      ctx.fillStyle = "rgba(20,4,26,0.92)";
      ctx.strokeStyle = "#ff3df0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, this.scale * 0.2, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      this.text(String(d.requires), p.x, p.y + 1, px, "#ffd0fb", 1);
    }
    for (const e of s.enemies) {
      if (e.alert > 0) {
        const p = this.toScreen(e.x, e.y - 0.52 - (0.45 - e.alert) * 0.2);
        this.text("!", p.x, p.y, this.scale * 0.55, "#ffcf3d", 1);
      }
    }
    for (const t of s.texts) {
      const p = this.toScreen(t.x, t.y);
      this.text(t.text, p.x, p.y, t.size, t.color, Math.min(1, (t.life / t.max) * 1.6));
    }
  }

  private drawFog(s: Scene) {
    const ctx = this.ctx;
    const p = this.toScreen(s.player.x, s.player.y);
    const sc = this.scale;
    const R = (6.6 + 0.15 * Math.sin(s.time * 2.1)) * sc;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
    g.addColorStop(0, "rgba(2,1,10,0)");
    g.addColorStop(0.36, "rgba(2,1,10,0.04)");
    g.addColorStop(0.66, "rgba(2,1,10,0.6)");
    g.addColorStop(0.97, "rgba(2,1,10,1)");
    g.addColorStop(1, "rgba(2,1,10,1)");
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.vw, this.vh);
    ctx.restore();
  }

  /** Faint signals that survive the darkness: keys, the portal and nearby drone eyes. */
  private drawBeacons(s: Scene) {
    const ctx = this.ctx;
    const t = s.time;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const dot = (wx: number, wy: number, color: string, r: number, a: number) => {
      const p = this.toScreen(wx, wy);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3);
      g.addColorStop(0, rgba(color, a));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 3, 0, TAU);
      ctx.fill();
    };
    for (const k of s.keys) {
      if (!k.taken) dot(k.x + 0.5, k.y + 0.5, "#ffc93d", this.scale * 0.09, (0.45 + 0.35 * Math.sin(t * 3 + k.seed * 5)) * this.wa);
    }
    const ex = this.maze!.exit;
    dot(ex.x + 0.5, ex.y + 0.5, s.exitUnlocked ? "#3dff9a" : "#ff4d7a", this.scale * 0.1, (0.4 + 0.3 * Math.sin(t * 2.5)) * this.wa);
    for (const e of s.enemies) {
      const d = Math.hypot(e.x - s.player.x, e.y - s.player.y);
      if (d < 9.5 && d > 2.4) {
        const col = e.mode === "chase" ? "#ff7a2f" : "#ff2f5b";
        dot(e.x, e.y, col, this.scale * 0.08, (1 - d / 9.5) * 0.9 * (0.7 + 0.3 * Math.sin(t * 6 + e.t)) * this.wa);
      }
    }
    ctx.restore();
  }

  private drawScreenFx(s: Scene) {
    const ctx = this.ctx;
    const { vw, vh } = this;
    if (s.phase === "playing" && s.timeLeft <= 10) {
      const a = 0.16 + 0.1 * Math.sin(s.time * 8);
      const g = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.35, vw / 2, vh / 2, Math.max(vw, vh) * 0.75);
      g.addColorStop(0, "rgba(255,30,70,0)");
      g.addColorStop(1, `rgba(255,30,70,${a * 2})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, vw, vh);
    }
    if (s.flash > 0.01) {
      ctx.fillStyle = `rgba(255,40,70,${s.flash * 0.38})`;
      ctx.fillRect(0, 0, vw, vh);
    }
    // level boot-up scan line
    if (s.phase === "intro" && s.worldAlpha < 1) {
      const y = s.worldAlpha * vh;
      const g = ctx.createLinearGradient(0, y - 30, 0, y + 2);
      g.addColorStop(0, "rgba(25,232,255,0)");
      g.addColorStop(1, "rgba(25,232,255,0.45)");
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 30, vw, 32);
    }
  }
}
