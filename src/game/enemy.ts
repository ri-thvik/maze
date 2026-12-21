import { D4 } from "./maze";

export type EnemyMode = "patrol" | "chase" | "stunned";

export interface EnemyWorld {
  cols: number;
  open: (tx: number, ty: number) => boolean;
  /** path distance from every tile to the player (-1 = unreachable) */
  dist: Int32Array;
  detect: number;
  lose: number;
  patrolSpeed: number;
  chaseSpeed: number;
  restless: number;
  onDetect: (e: Enemy) => void;
}

const EPS = 1e-6;

/**
 * Patrol drone. Moves tile-to-tile; at each tile centre it either wanders
 * (changing direction at intersections), or – when the player is within
 * path-distance range – follows the shortest route to the player.
 */
export class Enemy {
  x: number;
  y: number;
  dx = 0;
  dy = 0;
  mode: EnemyMode = "patrol";
  /** brief freeze when it spots the player */
  alert = 0;
  stun = 0;
  /** no detection while > 0 */
  calm = 0;
  spin = 0;
  t = Math.random() * 20;

  constructor(tx: number, ty: number) {
    this.x = tx + 0.5;
    this.y = ty + 0.5;
  }

  get chasing() {
    return this.mode === "chase";
  }

  private distToNextCenter(): number {
    if (this.dx !== 0) {
      const p = this.x - 0.5;
      const next = this.dx > 0 ? Math.floor(p + EPS) + 1 : Math.ceil(p - EPS) - 1;
      return Math.abs(next - p);
    }
    const p = this.y - 0.5;
    const next = this.dy > 0 ? Math.floor(p + EPS) + 1 : Math.ceil(p - EPS) - 1;
    return Math.abs(next - p);
  }

  private decide(w: EnemyWorld) {
    const tx = Math.floor(this.x);
    const ty = Math.floor(this.y);
    const opts: { dx: number; dy: number }[] = [];
    for (const d of D4) if (w.open(tx + d.dx, ty + d.dy)) opts.push({ dx: d.dx, dy: d.dy });
    if (!opts.length) {
      this.dx = 0;
      this.dy = 0;
      return;
    }
    const pd = w.dist[ty * w.cols + tx];

    if (this.mode === "patrol" && this.calm <= 0 && pd >= 0 && pd <= w.detect) {
      this.mode = "chase";
      this.alert = 0.45;
      this.dx = 0;
      this.dy = 0;
      w.onDetect(this);
      return;
    }
    if (this.mode === "chase" && (pd < 0 || pd > w.lose)) this.mode = "patrol";

    if (this.mode === "chase") {
      let best: { dx: number; dy: number } | null = null;
      let bd = Infinity;
      for (const o of opts) {
        const nd = w.dist[(ty + o.dy) * w.cols + tx + o.dx];
        if (nd < 0) continue;
        const v = nd + Math.random() * 0.01;
        if (v < bd) {
          bd = v;
          best = o;
        }
      }
      if (best) {
        this.dx = best.dx;
        this.dy = best.dy;
        return;
      }
      this.mode = "patrol";
    }

    // Patrol: keep going straight along corridors, pick a new heading at intersections.
    const forward = opts.filter((o) => !(o.dx === -this.dx && o.dy === -this.dy));
    const pool = forward.length ? forward : opts;
    const straight = pool.find((o) => o.dx === this.dx && o.dy === this.dy);
    const pick =
      straight && (pool.length === 1 || Math.random() > w.restless)
        ? straight
        : pool[Math.floor(Math.random() * pool.length)];
    this.dx = pick.dx;
    this.dy = pick.dy;
  }

  update(dt: number, w: EnemyWorld) {
    this.t += dt;
    this.spin += dt * (this.mode === "chase" ? 7 : 2.2);
    if (this.calm > 0) this.calm -= dt;
    if (this.stun > 0) {
      this.stun -= dt;
      this.mode = "stunned";
      if (this.stun <= 0) this.mode = "patrol";
      return;
    }
    if (this.alert > 0) {
      this.alert -= dt;
      return;
    }
    let remaining = (this.mode === "chase" ? w.chaseSpeed : w.patrolSpeed) * dt;
    let guard = 0;
    while (remaining > EPS && guard++ < 8) {
      const cx = this.x - 0.5;
      const cy = this.y - 0.5;
      const atCenter = Math.abs(cx - Math.round(cx)) < 1e-5 && Math.abs(cy - Math.round(cy)) < 1e-5;
      if (atCenter) {
        this.x = Math.round(cx) + 0.5;
        this.y = Math.round(cy) + 0.5;
        this.decide(w);
        if (this.alert > 0 || (this.dx === 0 && this.dy === 0)) return;
      }
      const d = this.distToNextCenter();
      const step = Math.min(d, remaining);
      if (step >= d - EPS) {
        this.x = Math.round(this.x + this.dx * d - 0.5) + 0.5;
        this.y = Math.round(this.y + this.dy * d - 0.5) + 0.5;
      } else {
        this.x += this.dx * step;
        this.y += this.dy * step;
      }
      remaining -= step;
    }
  }
}
