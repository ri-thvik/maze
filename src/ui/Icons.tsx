interface IconProps {
  className?: string;
}

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function KeyIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden="true">
      <circle cx="7.5" cy="12" r="4.2" fill="currentColor" fillOpacity="0.25" />
      <path d="M11.7 12H21M18.2 12v4M15 12v3" />
    </svg>
  );
}

export function HeartIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 21s-7.2-4.7-9.4-9.3C1 8.3 2.9 4.8 6.3 4.8c2 0 3.6 1.1 5.7 3.3 2.1-2.2 3.7-3.3 5.7-3.3 3.4 0 5.3 3.5 3.7 6.9C19.2 16.3 12 21 12 21z"
        fill="currentColor"
      />
    </svg>
  );
}

export function DroneIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden="true">
      <path d="M12 4.5l6.6 3.8v7.4L12 19.5l-6.6-3.8V8.3z" fill="currentColor" fillOpacity="0.18" />
      <circle cx="12" cy="12" r="2.6" fill="currentColor" />
      <path d="M3 9.5A10 10 0 0 1 8 3.6M21 14.5a10 10 0 0 1-5 5.9" strokeWidth="1.6" />
    </svg>
  );
}

export function PlayerIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="5.2" fill="currentColor" fillOpacity="0.35" />
      <circle cx="12" cy="12" r="9" strokeDasharray="5 4" strokeWidth="1.6" />
      <circle cx="10.2" cy="11.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="13.8" cy="11.5" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function PortalIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" strokeDasharray="30 10" />
      <circle cx="12" cy="12" r="5.8" strokeDasharray="18 8" />
      <circle cx="12" cy="12" r="2.4" fill="currentColor" />
    </svg>
  );
}

export function DoorIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden="true">
      <path d="M12 3v18" strokeWidth="3" />
      <path d="M7 6v12M17 6v12" strokeWidth="1.6" />
      <circle cx="12" cy="3" r="1.4" fill="currentColor" />
      <circle cx="12" cy="21" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function SoundIcon({ className, on }: IconProps & { on: boolean }) {
  return (
    <svg {...base} className={className} aria-hidden="true">
      <path d="M4 9.5v5h3.6L12.5 19V5L7.6 9.5z" fill="currentColor" fillOpacity="0.25" />
      {on ? (
        <>
          <path d="M16 9.2a4 4 0 0 1 0 5.6" />
          <path d="M18.6 6.6a7.6 7.6 0 0 1 0 10.8" />
        </>
      ) : (
        <path d="M16.5 9.5l5 5M21.5 9.5l-5 5" />
      )}
    </svg>
  );
}

export function PauseIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="6" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" />
      <rect x="14" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" />
    </svg>
  );
}

export function LockIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden="true">
      <rect x="5" y="11" width="14" height="9.5" rx="2" fill="currentColor" fillOpacity="0.25" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export function ChevronIcon({ className, dir }: IconProps & { dir: "up" | "down" | "left" | "right" }) {
  const rot = { up: 0, right: 90, down: 180, left: 270 }[dir];
  return (
    <svg {...base} strokeWidth={3} className={className} style={{ transform: `rotate(${rot}deg)` }} aria-hidden="true">
      <path d="M6 15l6-6 6 6" />
    </svg>
  );
}
