import type { ButtonHTMLAttributes, ReactNode } from "react";
import { audio } from "../game/audio";
import { cn } from "../utils/cn";

type Variant = "cyan" | "magenta" | "gold" | "ghost";

const VARIANTS: Record<Variant, { btn: string; tint: string }> = {
  cyan: {
    btn: "border-cyan-300/70 text-cyan-50 shadow-[0_0_20px_rgba(25,232,255,0.3)] hover:shadow-[0_0_38px_rgba(25,232,255,0.65)]",
    tint: "bg-cyan-400",
  },
  magenta: {
    btn: "border-fuchsia-400/70 text-fuchsia-50 shadow-[0_0_20px_rgba(255,61,240,0.3)] hover:shadow-[0_0_38px_rgba(255,61,240,0.65)]",
    tint: "bg-fuchsia-500",
  },
  gold: {
    btn: "border-amber-300/80 text-amber-50 shadow-[0_0_20px_rgba(255,200,60,0.3)] hover:shadow-[0_0_38px_rgba(255,200,60,0.65)]",
    tint: "bg-amber-400",
  },
  ghost: {
    btn: "border-white/20 text-slate-200 hover:border-white/40",
    tint: "bg-white",
  },
};

interface NeonButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "sm" | "md" | "lg";
  children: ReactNode;
}

export function NeonButton({ variant = "cyan", size = "md", className, onClick, children, ...rest }: NeonButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      onClick={(e) => {
        audio.unlock();
        audio.ui();
        e.currentTarget.blur();
        onClick?.(e);
      }}
      className={cn(
        "group relative overflow-hidden rounded-md border bg-[#06031a]/80 backdrop-blur-sm font-display font-bold uppercase tracking-[0.18em] transition-all duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:shadow-none",
        size === "lg" ? "px-8 py-4 text-base sm:text-lg" : size === "sm" ? "px-3 py-2 text-[11px]" : "px-6 py-3 text-sm",
        VARIANTS[variant].btn,
        className,
      )}
    >
      <span
        className={cn(
          "pointer-events-none absolute inset-0 opacity-[0.12] transition-opacity duration-200 group-enabled:group-hover:opacity-30",
          VARIANTS[variant].tint,
        )}
      />
      <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>
      <span className="pointer-events-none absolute left-0 top-0 h-full w-1/3 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/30 to-transparent opacity-0 group-hover:animate-[sweep_0.9s_ease] group-hover:opacity-100" />
    </button>
  );
}

const PANEL_TONES = {
  cyan: "border-cyan-400/40 shadow-[0_0_50px_rgba(25,232,255,0.18),inset_0_0_30px_rgba(25,232,255,0.05)]",
  magenta: "border-fuchsia-400/45 shadow-[0_0_50px_rgba(255,61,240,0.2),inset_0_0_30px_rgba(255,61,240,0.05)]",
  red: "border-red-400/50 shadow-[0_0_60px_rgba(255,47,91,0.28),inset_0_0_30px_rgba(255,47,91,0.06)]",
  gold: "border-amber-300/50 shadow-[0_0_60px_rgba(255,200,60,0.25),inset_0_0_30px_rgba(255,200,60,0.05)]",
  green: "border-emerald-300/50 shadow-[0_0_60px_rgba(61,255,154,0.25),inset_0_0_30px_rgba(61,255,154,0.05)]",
};

export function Panel({
  children,
  className,
  tone = "cyan",
}: {
  children: ReactNode;
  className?: string;
  tone?: keyof typeof PANEL_TONES;
}) {
  return (
    <div className={cn("relative rounded-xl border bg-[#070418]/88 backdrop-blur-md", PANEL_TONES[tone], className)}>
      {children}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex min-w-[1.9rem] items-center justify-center rounded border border-cyan-300/50 bg-cyan-400/10 px-2 py-0.5 font-display text-[11px] font-bold text-cyan-100 shadow-[0_0_8px_rgba(25,232,255,0.3)]">
      {children}
    </kbd>
  );
}
