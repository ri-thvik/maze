import { useEffect, useRef } from "react";

/** Animated synthwave backdrop for the menu screens: neon sun, perspective grid, drifting motes. */
export function NeonBackground({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const stars = Array.from({ length: 80 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.55,
      r: Math.random() * 1.3 + 0.3,
      p: Math.random() * 6,
    }));
    const colors = ["25,232,255", "255,61,240", "255,212,71", "122,92,255"];
    const motes = Array.from({ length: 34 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vy: 0.012 + Math.random() * 0.03,
      r: 1 + Math.random() * 2.6,
      c: colors[Math.floor(Math.random() * colors.length)],
      p: Math.random() * 6,
    }));

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const t = now / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const hor = h * 0.6;

      const sky = ctx.createLinearGradient(0, 0, 0, hor);
      sky.addColorStop(0, "#04020d");
      sky.addColorStop(0.7, "#150a3a");
      sky.addColorStop(1, "#3a0f55");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      for (const s of stars) {
        ctx.fillStyle = `rgba(200,220,255,${0.35 + 0.45 * Math.sin(t * 1.5 + s.p)})`;
        ctx.fillRect(s.x * w, s.y * h, s.r, s.r);
      }

      // neon sun
      const sr = Math.min(w, h) * 0.24;
      const sx = w / 2;
      const sy = hor - sr * 0.15;
      const sun = ctx.createLinearGradient(0, sy - sr, 0, sy + sr);
      sun.addColorStop(0, "#ffd447");
      sun.addColorStop(0.5, "#ff3df0");
      sun.addColorStop(1, "#6a2cff");
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = sun;
      ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
      ctx.fillStyle = "#150a3a";
      for (let i = 0; i < 7; i++) {
        const yy = sy + sr * (0.05 + i * 0.13);
        ctx.fillRect(sx - sr, yy, sr * 2, 2 + i * 1.6);
      }
      ctx.restore();
      const glow = ctx.createRadialGradient(sx, sy, sr * 0.8, sx, sy, sr * 2.2);
      glow.addColorStop(0, "rgba(255,61,240,0.28)");
      glow.addColorStop(1, "rgba(255,61,240,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, hor);

      // ground
      const ground = ctx.createLinearGradient(0, hor, 0, h);
      ground.addColorStop(0, "#1a0b3d");
      ground.addColorStop(1, "#04020d");
      ctx.fillStyle = ground;
      ctx.fillRect(0, hor, w, h - hor);

      // perspective grid
      ctx.strokeStyle = "rgba(25,232,255,0.55)";
      ctx.shadowColor = "#19e8ff";
      ctx.shadowBlur = 6;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const lines = 22;
      for (let i = -lines; i <= lines; i++) {
        ctx.moveTo(w / 2 + i * 14, hor);
        ctx.lineTo(w / 2 + i * w * 0.11, h);
      }
      const rowsN = 14;
      const off = (t * 0.35) % 1;
      for (let i = 0; i < rowsN; i++) {
        const z = (i + off) / rowsN;
        const y = hor + (h - hor) * Math.pow(z, 2.3);
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255,61,240,0.9)";
      ctx.lineWidth = 2;
      ctx.shadowColor = "#ff3df0";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(0, hor);
      ctx.lineTo(w, hor);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // motes
      ctx.globalCompositeOperation = "lighter";
      for (const m of motes) {
        m.y -= m.vy * 0.016;
        if (m.y < -0.05) {
          m.y = 1.05;
          m.x = Math.random();
        }
        const a = 0.25 + 0.25 * Math.sin(t * 2 + m.p);
        const g = ctx.createRadialGradient(m.x * w, m.y * h, 0, m.x * w, m.y * h, m.r * 5);
        g.addColorStop(0, `rgba(${m.c},${a + 0.3})`);
        g.addColorStop(1, `rgba(${m.c},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(m.x * w, m.y * h, m.r * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} className={`absolute inset-0 h-full w-full ${className}`} aria-hidden="true" />;
}
