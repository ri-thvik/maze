const KEY = "neon-maze-save-v1";

export interface SaveData {
  /** number of unlocked levels (1..5) */
  unlocked: number;
  best: Record<string, { score: number; time: number }>;
  sound: boolean;
}

const DEFAULT: SaveData = { unlocked: 1, best: {}, sound: true };

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT, best: {} };
    const p = JSON.parse(raw) as Partial<SaveData>;
    return {
      unlocked: Math.max(1, Math.min(5, Number(p.unlocked) || 1)),
      best: p.best && typeof p.best === "object" ? p.best : {},
      sound: p.sound !== false,
    };
  } catch {
    return { ...DEFAULT, best: {} };
  }
}

export function writeSave(s: SaveData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable – progress just will not persist */
  }
}

export function updateSave(fn: (s: SaveData) => SaveData): SaveData {
  const next = fn(loadSave());
  writeSave(next);
  return next;
}

export function resetProgress(): SaveData {
  const cur = loadSave();
  const next: SaveData = { unlocked: 1, best: {}, sound: cur.sound };
  writeSave(next);
  return next;
}
