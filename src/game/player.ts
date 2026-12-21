import { PLAYER_SPEED } from "./levels";
import type { DirName } from "./types";

export const DIRS: Record<DirName, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

const EPS = 1e-5;
/** How far (in tiles) from a junction the player can still press a turn and be pulled into it. */
const TURN_TOL = 0.5 + 1e-4;

export type OpenFn = (tx: number, ty: number) => boolean;

/**
 * Grid-lane movement: the player always sits on a corridor centre-line, so it can never
 * clip a wall, while turns at intersections are forgiving and smooth.
 * Coordinates are in tile units; a tile centre is at integer + 0.5.
 */
export class Player {
  x: number;
  y: number;
  facing = { dx: 1, dy: 0 };
  moving = false;
  speed = PLAYER_SPEED;
  anim = 0;
  invuln = 0;

  constructor(tx: number, ty: number) {
    this.x = tx + 0.5;
    this.y = ty + 0.5;
  }

  get tx() {
    return Math.round(this.x - 0.5);
  }
  get ty() {
    return Math.round(this.y - 0.5);
  }

  private canGo(dx: number, dy: number, open: OpenFn): boolean {
    const tx = this.tx;
    const ty = this.ty;
    const offX = this.x - (tx + 0.5);
    const offY = this.y - (ty + 0.5);
    if (dx !== 0) {
      if (Math.abs(offY) > EPS) return Math.abs(offY) <= TURN_TOL && open(tx + dx, ty);
      if (Math.abs(offX) > EPS) return true;
      return open(tx + dx, ty);
    }
    if (Math.abs(offX) > EPS) return Math.abs(offX) <= TURN_TOL && open(tx, ty + dy);
    if (Math.abs(offY) > EPS) return true;
    return open(tx, ty + dy);
  }

  private slide(axis: 0 | 1, sign: number, dist: number, open: OpenFn) {
    let guard = 0;
    while (dist > EPS && guard++ < 8) {
      const p = (axis === 0 ? this.x : this.y) - 0.5;
      const k = Math.round(p);
      let ahead: number;
      if (Math.abs(p - k) < EPS) {
        const nx = this.tx + (axis === 0 ? sign : 0);
        const ny = this.ty + (axis === 1 ? sign : 0);
        if (!open(nx, ny)) {
          if (axis === 0) this.x = k + 0.5;
          else this.y = k + 0.5;
          return;
        }
        ahead = k + sign;
      } else {
        ahead = sign > 0 ? Math.ceil(p) : Math.floor(p);
      }
      const d = Math.abs(ahead - p);
      const step = Math.min(d, dist);
      const np = step >= d - EPS ? ahead : p + sign * step;
      if (axis === 0) this.x = np + 0.5;
      else this.y = np + 0.5;
      dist -= step;
    }
  }

  private move(dx: number, dy: number, dist: number, open: OpenFn) {
    if (dx !== 0) {
      const ty = this.ty;
      const off = this.y - (ty + 0.5);
      if (Math.abs(off) > EPS) {
        const a = Math.min(dist, Math.abs(off));
        this.y = a >= Math.abs(off) - EPS ? ty + 0.5 : this.y - Math.sign(off) * a;
        dist -= a;
      }
      if (dist > EPS) this.slide(0, dx, dist, open);
    } else {
      const tx = this.tx;
      const off = this.x - (tx + 0.5);
      if (Math.abs(off) > EPS) {
        const a = Math.min(dist, Math.abs(off));
        this.x = a >= Math.abs(off) - EPS ? tx + 0.5 : this.x - Math.sign(off) * a;
        dist -= a;
      }
      if (dist > EPS) this.slide(1, dy, dist, open);
    }
  }

  /** Returns the distance travelled this frame. `held` is ordered oldest → newest. */
  update(dt: number, held: DirName[], open: OpenFn): number {
    const bx = this.x;
    const by = this.y;
    this.moving = false;
    for (let i = held.length - 1; i >= 0; i--) {
      const d = DIRS[held[i]];
      if (this.canGo(d.dx, d.dy, open)) {
        this.move(d.dx, d.dy, this.speed * dt, open);
        this.facing = d;
        break;
      }
    }
    const moved = Math.abs(this.x - bx) + Math.abs(this.y - by);
    this.moving = moved > 1e-6;
    if (this.moving) this.anim += dt;
    return moved;
  }
}
