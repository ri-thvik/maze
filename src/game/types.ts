export type DirName = "up" | "down" | "left" | "right";

export type Phase =
  | "idle"
  | "intro"
  | "playing"
  | "paused"
  | "exiting"
  | "dying"
  | "complete"
  | "over";

export interface Pt {
  x: number;
  y: number;
}

export type ToastTone = "info" | "good" | "bad" | "warn";

export interface HudState {
  level: number;
  levelName: string;
  time: number;
  keys: number;
  totalKeys: number;
  lives: number;
  maxLives: number;
  score: number;
  chasing: boolean;
  exitOpen: boolean;
}

export interface LevelResult {
  level: number;
  name: string;
  keys: number;
  keyScore: number;
  timeLeft: number;
  timeBonus: number;
  lives: number;
  livesBonus: number;
  clearBonus: number;
  flawlessBonus: number;
  levelScore: number;
  totalScore: number;
  levelTime: number;
  runTime: number;
  isFinal: boolean;
  newBest: boolean;
}

export interface GameOverInfo {
  level: number;
  name: string;
  reason: "time" | "lives";
  score: number;
  keys: number;
  totalKeys: number;
}

export interface GameEvents {
  onHud(h: HudState): void;
  onPhase(p: Phase): void;
  onToast(msg: string, tone: ToastTone): void;
  onLevelComplete(r: LevelResult): void;
  onGameOver(i: GameOverInfo): void;
}
