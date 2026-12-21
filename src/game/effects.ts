export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  drag: number;
  /** if true the particle shrinks as it fades */
  shrink: boolean;
}

export interface FloatText {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
  /** css pixels */
  size: number;
}

const MAX_PARTICLES = 700;

export class Particles {
  list: Particle[] = [];

  clear() {
    this.list.length = 0;
  }

  add(p: Particle) {
    if (this.list.length >= MAX_PARTICLES) this.list.shift();
    this.list.push(p);
  }

  /** Radial burst. Speeds in tiles/sec, size in tiles. */
  burst(x: number, y: number, count: number, color: string, speed: number, life: number, size: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random() * 0.75);
      const l = life * (0.5 + Math.random() * 0.5);
      this.add({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: l,
        max: l,
        size: size * (0.5 + Math.random() * 0.7),
        color,
        drag: 2.2,
        shrink: true,
      });
    }
  }

  /** Small drifting spark (trails, ambient glints). */
  spark(x: number, y: number, color: string, size = 0.07, life = 0.45, spread = 0.4) {
    const l = life * (0.7 + Math.random() * 0.6);
    this.add({
      x: x + (Math.random() - 0.5) * 0.1,
      y: y + (Math.random() - 0.5) * 0.1,
      vx: (Math.random() - 0.5) * spread,
      vy: (Math.random() - 0.5) * spread,
      life: l,
      max: l,
      size,
      color,
      drag: 1.5,
      shrink: true,
    });
  }

  update(dt: number) {
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i];
      p.life -= dt;
      if (p.life <= 0) {
        l[i] = l[l.length - 1];
        l.pop();
        continue;
      }
      const k = Math.max(0, 1 - p.drag * dt);
      p.vx *= k;
      p.vy *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  /** Draws in world (tile) space with additive blending. */
  draw(ctx: CanvasRenderingContext2D, alpha: number) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.list) {
      const a = p.life / p.max;
      const r = p.shrink ? p.size * (0.35 + 0.65 * a) : p.size;
      ctx.globalAlpha = Math.min(1, a * 1.2) * alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 1.8, 0, Math.PI * 2);
      ctx.globalAlpha *= 0.28;
      ctx.fill();
      ctx.globalAlpha = Math.min(1, a * 1.2) * alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function updateTexts(texts: FloatText[], dt: number) {
  for (let i = texts.length - 1; i >= 0; i--) {
    const t = texts[i];
    t.life -= dt;
    t.y -= dt * 0.9;
    if (t.life <= 0) texts.splice(i, 1);
  }
}
