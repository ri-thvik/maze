import { useRef, useState } from "react";
import type { DirName } from "../game/types";
import { ChevronIcon } from "./Icons";

interface Props {
  onPress: (d: DirName) => void;
  onRelease: (d: DirName) => void;
}

/** One round pad: the finger can slide between directions without lifting. */
export function TouchControls({ onPress, onRelease }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const cur = useRef<DirName | null>(null);
  const down = useRef(false);
  const [active, setActive] = useState<DirName | null>(null);

  const set = (d: DirName | null) => {
    if (cur.current === d) return;
    if (cur.current) onRelease(cur.current);
    cur.current = d;
    if (d) onPress(d);
    setActive(d);
  };

  const handle = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < r.width * 0.1) return set(null);
    set(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
  };

  const arrow = (d: DirName, pos: string) => (
    <div
      className={`pointer-events-none absolute flex h-1/3 w-1/3 items-center justify-center rounded-lg transition-all ${pos} ${
        active === d ? "bg-cyan-300/35 shadow-[0_0_20px_rgba(25,232,255,0.8)]" : ""
      }`}
    >
      <ChevronIcon dir={d} className={`h-8 w-8 ${active === d ? "text-white" : "text-cyan-200/80"}`} />
    </div>
  );

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Directional pad"
      className="absolute bottom-4 left-4 z-20 h-36 w-36 touch-none select-none rounded-full border border-cyan-300/40 bg-[#07041a]/60 shadow-[0_0_30px_rgba(25,232,255,0.25),inset_0_0_24px_rgba(25,232,255,0.12)] backdrop-blur-sm sm:h-44 sm:w-44"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        down.current = true;
        handle(e);
      }}
      onPointerMove={(e) => {
        if (down.current) handle(e);
      }}
      onPointerUp={() => {
        down.current = false;
        set(null);
      }}
      onPointerCancel={() => {
        down.current = false;
        set(null);
      }}
    >
      {arrow("up", "left-1/3 top-[4%]")}
      {arrow("down", "bottom-[4%] left-1/3")}
      {arrow("left", "left-[4%] top-1/3")}
      {arrow("right", "right-[4%] top-1/3")}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-300/50 bg-cyan-300/20" />
    </div>
  );
}
