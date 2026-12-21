import type { LevelConfig } from "./levels";
import type { Pt } from "./types";

/** Small seeded PRNG (mulberry32) so a level can be regenerated identically. */
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(n: number): number {
    return Math.floor(this.next() * n);
  }
  pick<T>(a: readonly T[]): T {
    return a[this.int(a.length)];
  }
}

export interface DoorDef extends Pt {
  /** keys that must be collected before this door opens */
  requires: number;
  /** true when the corridor runs left-right (barrier is vertical) */
  horizontal: boolean;
}

export interface MazeData {
  cols: number;
  rows: number;
  /** 1 = wall, 0 = floor */
  grid: Uint8Array;
  start: Pt;
  exit: Pt;
  keys: Pt[];
  doors: DoorDef[];
  enemies: Pt[];
}

export const D4 = [
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
] as const;

/** Breadth-first distances from a tile. -1 = unreachable / wall. */
export function bfs(grid: Uint8Array, cols: number, rows: number, from: Pt): Int32Array {
  const d = new Int32Array(cols * rows).fill(-1);
  if (from.x < 0 || from.y < 0 || from.x >= cols || from.y >= rows) return d;
  const s = from.y * cols + from.x;
  if (grid[s] === 1) return d;
  const q = new Int32Array(cols * rows);
  let h = 0;
  let t = 0;
  d[s] = 0;
  q[t++] = s;
  while (h < t) {
    const c = q[h++];
    const x = c % cols;
    const y = (c / cols) | 0;
    for (let k = 0; k < 4; k++) {
      const nx = x + D4[k].dx;
      const ny = y + D4[k].dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (grid[ni] === 0 && d[ni] < 0) {
        d[ni] = d[c] + 1;
        q[t++] = ni;
      }
    }
  }
  return d;
}

function openCount(g: Uint8Array, cols: number, rows: number, x: number, y: number): number {
  let n = 0;
  for (let k = 0; k < 4; k++) {
    const nx = x + D4[k].dx;
    const ny = y + D4[k].dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    if (g[ny * cols + nx] === 0) n++;
  }
  return n;
}

/** Growing-tree maze carving + loop braiding. Returns a block grid (walls are tiles). */
function carve(cw: number, ch: number, rng: Rng, loops: number, branch: number): Uint8Array {
  const cols = cw * 2 + 1;
  const rows = ch * 2 + 1;
  const g = new Uint8Array(cols * rows).fill(1);
  const seen = new Uint8Array(cw * ch);
  const active: number[] = [];
  const first = rng.int(cw * ch);
  seen[first] = 1;
  active.push(first);
  g[(2 * Math.floor(first / cw) + 1) * cols + 2 * (first % cw) + 1] = 0;

  while (active.length) {
    const ai = rng.next() < branch ? rng.int(active.length) : active.length - 1;
    const c = active[ai];
    const cx = c % cw;
    const cy = (c / cw) | 0;
    const opts: number[] = [];
    for (let d = 0; d < 4; d++) {
      const nx = cx + D4[d].dx;
      const ny = cy + D4[d].dy;
      if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
      if (!seen[ny * cw + nx]) opts.push(d);
    }
    if (!opts.length) {
      active.splice(ai, 1);
      continue;
    }
    const d = D4[opts[rng.int(opts.length)]];
    const nx = cx + d.dx;
    const ny = cy + d.dy;
    g[(2 * cy + 1 + d.dy) * cols + 2 * cx + 1 + d.dx] = 0;
    g[(2 * ny + 1) * cols + 2 * nx + 1] = 0;
    seen[ny * cw + nx] = 1;
    active.push(ny * cw + nx);
  }

  // Turn some dead ends into loops so enemies can be out-maneuvered.
  for (let cy = 0; cy < ch; cy++) {
    for (let cx = 0; cx < cw; cx++) {
      const x = 2 * cx + 1;
      const y = 2 * cy + 1;
      if (openCount(g, cols, rows, x, y) !== 1) continue;
      if (rng.next() >= loops) continue;
      const cand: number[] = [];
      for (let k = 0; k < 4; k++) {
        const wx = x + D4[k].dx;
        const wy = y + D4[k].dy;
        const nx = x + D4[k].dx * 2;
        const ny = y + D4[k].dy * 2;
        if (nx < 1 || ny < 1 || nx > cols - 2 || ny > rows - 2) continue;
        if (g[wy * cols + wx] === 1) cand.push(wy * cols + wx);
      }
      if (cand.length) g[cand[rng.int(cand.length)]] = 0;
    }
  }

  // A few extra random openings for more intersections.
  const extra = Math.floor(cw * ch * loops * 0.1);
  for (let i = 0; i < extra; i++) {
    const cx = rng.int(cw);
    const cy = rng.int(ch);
    const k = D4[rng.int(4)];
    const nx = 2 * cx + 1 + k.dx * 2;
    const ny = 2 * cy + 1 + k.dy * 2;
    if (nx < 1 || ny < 1 || nx > cols - 2 || ny > rows - 2) continue;
    g[(2 * cy + 1 + k.dy) * cols + 2 * cx + 1 + k.dx] = 0;
  }
  return g;
}

function neighborsOpen(grid: Uint8Array, cols: number, rows: number, x: number, y: number) {
  const out: { dx: number; dy: number }[] = [];
  for (let k = 0; k < 4; k++) {
    const nx = x + D4[k].dx;
    const ny = y + D4[k].dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    if (grid[ny * cols + nx] === 0) out.push({ dx: D4[k].dx, dy: D4[k].dy });
  }
  return out;
}

function pathBetween(dist: Int32Array, grid: Uint8Array, cols: number, rows: number, to: Pt): Pt[] {
  const path: Pt[] = [{ x: to.x, y: to.y }];
  let cur = { x: to.x, y: to.y };
  while (dist[cur.y * cols + cur.x] > 0) {
    const dc = dist[cur.y * cols + cur.x];
    let moved = false;
    for (let k = 0; k < 4; k++) {
      const nx = cur.x + D4[k].dx;
      const ny = cur.y + D4[k].dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (grid[ny * cols + nx] === 0 && dist[ny * cols + nx] === dc - 1) {
        cur = { x: nx, y: ny };
        path.push(cur);
        moved = true;
        break;
      }
    }
    if (!moved) break;
  }
  return path.reverse();
}

/** Simulates a perfect player: collect every reachable key, opening doors as the key count rises. */
export function verifySolvable(m: MazeData): boolean {
  const { cols, rows } = m;
  const taken = new Array(m.keys.length).fill(false) as boolean[];
  let collected = 0;
  for (let guard = 0; guard < 20; guard++) {
    const g = m.grid.slice();
    for (const d of m.doors) if (collected < d.requires) g[d.y * cols + d.x] = 1;
    const dist = bfs(g, cols, rows, m.start);
    let changed = false;
    m.keys.forEach((k, i) => {
      if (!taken[i] && dist[k.y * cols + k.x] >= 0) {
        taken[i] = true;
        collected++;
        changed = true;
      }
    });
    if (collected === m.keys.length) return dist[m.exit.y * cols + m.exit.x] >= 0;
    if (!changed) return false;
  }
  return false;
}

function tryBuild(cfg: LevelConfig, rng: Rng, doorCount: number): MazeData | null {
  const cols = cfg.cw * 2 + 1;
  const rows = cfg.ch * 2 + 1;
  const N = cols * rows;
  const grid = carve(cfg.cw, cfg.ch, rng, cfg.loops, cfg.branch);
  const at = (p: Pt) => p.y * cols + p.x;

  const start: Pt = { x: rng.next() < 0.5 ? 1 : cols - 2, y: rng.next() < 0.5 ? 1 : rows - 2 };
  const dStart = bfs(grid, cols, rows, start);

  // Exit: far from the start, preferably in a dead end.
  let maxD = 0;
  for (let i = 0; i < N; i++) if (dStart[i] > maxD) maxD = dStart[i];
  const far: number[] = [];
  for (let i = 0; i < N; i++) if (dStart[i] >= maxD * 0.9) far.push(i);
  const dead = far.filter((i) => openCount(grid, cols, rows, i % cols, (i / cols) | 0) === 1);
  const pool = dead.length ? dead : far;
  const exitI = pool[rng.int(pool.length)];
  const exit: Pt = { x: exitI % cols, y: (exitI / cols) | 0 };
  const dExit = bfs(grid, cols, rows, exit);

  // Locked doors: only on corridors that are true bridges between the start and the exit.
  let doors: DoorDef[] = [];
  if (doorCount > 0) {
    const path = pathBetween(dStart, grid, cols, rows, exit);
    const cands: number[] = [];
    for (let i = 5; i < path.length - 5; i++) {
      const p = path[i];
      const nb = neighborsOpen(grid, cols, rows, p.x, p.y);
      if (nb.length !== 2) continue;
      if (!(nb[0].dx === -nb[1].dx && nb[0].dy === -nb[1].dy)) continue;
      const g2 = grid.slice();
      g2[at(p)] = 1;
      if (bfs(g2, cols, rows, start)[at(exit)] >= 0) continue;
      cands.push(i);
    }
    const chosen: number[] = [];
    for (let j = 1; j <= doorCount; j++) {
      const target = Math.round((path.length * j) / (doorCount + 1));
      let best = -1;
      let bestGap = Infinity;
      for (const c of cands) {
        if (chosen.some((o) => Math.abs(o - c) < 7)) continue;
        const gap = Math.abs(c - target);
        if (gap < bestGap) {
          bestGap = gap;
          best = c;
        }
      }
      if (best < 0) return null;
      chosen.push(best);
    }
    chosen.sort((a, b) => a - b);
    doors = chosen.map((i) => {
      const p = path[i];
      const nb = neighborsOpen(grid, cols, rows, p.x, p.y);
      return { x: p.x, y: p.y, requires: 0, horizontal: nb[0].dx !== 0 };
    });
  }

  // Regions: region j = reachable from the start when doors 0..j-1 are open.
  const region = new Int8Array(N).fill(-1);
  for (let j = 0; j <= doors.length; j++) {
    const g = grid.slice();
    for (let k = j; k < doors.length; k++) g[at(doors[k])] = 1;
    const d = bfs(g, cols, rows, start);
    for (let i = 0; i < N; i++) if (region[i] < 0 && d[i] >= 0) region[i] = j;
  }
  const isDoor = new Uint8Array(N);
  for (const d of doors) isDoor[at(d)] = 1;

  // Keys: spread across regions, far from the start, the exit and each other.
  const regionCount = doors.length + 1;
  const base = Math.floor(cfg.keys / regionCount);
  const rem = cfg.keys - base * regionCount;
  const quota: number[] = [];
  for (let r = 0; r < regionCount; r++) quota.push(base + (r < rem ? 1 : 0));

  const refs: Int32Array[] = [dStart, dExit];
  const keys: Pt[] = [];
  for (let r = 0; r < regionCount; r++) {
    for (let q = 0; q < quota[r]; q++) {
      let bestI = -1;
      let bestScore = -Infinity;
      for (let i = 0; i < N; i++) {
        if (grid[i] !== 0 || region[i] !== r || isDoor[i]) continue;
        let m = Infinity;
        for (const ref of refs) m = Math.min(m, ref[i]);
        if (m < 4) continue;
        const dead = openCount(grid, cols, rows, i % cols, (i / cols) | 0) === 1;
        const score = m + (dead ? 5 : 0) + rng.next() * 3;
        if (score > bestScore) {
          bestScore = score;
          bestI = i;
        }
      }
      if (bestI < 0) return null;
      const k = { x: bestI % cols, y: (bestI / cols) | 0 };
      keys.push(k);
      refs.push(bfs(grid, cols, rows, k));
    }
  }

  // A door opens once every key found in the zones before it has been collected.
  let cum = 0;
  doors.forEach((d, j) => {
    cum += quota[j];
    d.requires = cum;
  });

  // Enemies: away from the start and spread out.
  const keyAt = new Set(keys.map(at));
  const minSpawn = Math.max(6, Math.min(14, Math.floor(maxD * 0.4)));
  const eRefs: Int32Array[] = [dStart];
  const enemies: Pt[] = [];
  for (let n = 0; n < cfg.enemies; n++) {
    let bestI = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < N; i++) {
      if (grid[i] !== 0 || isDoor[i] || i === exitI || keyAt.has(i)) continue;
      if (dStart[i] < minSpawn) continue;
      let m = Infinity;
      for (const ref of eRefs) m = Math.min(m, ref[i]);
      const score = m + rng.next() * 5;
      if (score > bestScore) {
        bestScore = score;
        bestI = i;
      }
    }
    if (bestI < 0) break;
    const e = { x: bestI % cols, y: (bestI / cols) | 0 };
    enemies.push(e);
    eRefs.push(bfs(grid, cols, rows, e));
  }

  const maze: MazeData = { cols, rows, grid, start, exit, keys, doors, enemies };
  return verifySolvable(maze) ? maze : null;
}

/** Generates a connected, fully solvable maze for a level. */
export function generateMaze(cfg: LevelConfig, seed: number): MazeData {
  for (let attempt = 0; attempt < 90; attempt++) {
    const rng = new Rng(seed + attempt * 7919);
    const m = tryBuild(cfg, rng, attempt < 70 ? cfg.doors : 0);
    if (m) return m;
  }
  for (let a = 0; a < 400; a++) {
    const m = tryBuild(cfg, new Rng(seed + 100003 + a * 31), 0);
    if (m) return m;
  }
  throw new Error("Maze generation failed");
}
