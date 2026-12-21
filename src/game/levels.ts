export interface Theme {
  wall: string;
  ambientA: string;
  ambientB: string;
  accent: string;
}

export interface LevelConfig {
  id: number;
  name: string;
  tagline: string;
  briefing: string;
  /** maze size in cells (tile grid is 2n+1) */
  cw: number;
  ch: number;
  keys: number;
  enemies: number;
  /** seconds */
  time: number;
  /** 0..1 fraction of dead ends turned into loops */
  loops: number;
  /** 0..1 how branchy the maze is (more intersections) */
  branch: number;
  doors: number;
  fog: boolean;
  /** tiles per second */
  patrolSpeed: number;
  chaseSpeed: number;
  /** detection range in path-tiles */
  detect: number;
  /** 0..1 chance of turning randomly at intersections */
  restless: number;
  theme: Theme;
}

export const PLAYER_SPEED = 4.8;
export const MAX_LIVES = 3;

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: "TRAINING ZONE",
    tagline: "Learn movement and collect keys",
    briefing: "Grab the key, dodge the drone and reach the portal.",
    cw: 8,
    ch: 6,
    keys: 1,
    enemies: 1,
    time: 100,
    loops: 0.35,
    branch: 0.1,
    doors: 0,
    fog: false,
    patrolSpeed: 2.0,
    chaseSpeed: 2.9,
    detect: 5,
    restless: 0.25,
    theme: { wall: "#19e8ff", ambientA: "#6a2cff", ambientB: "#0a58ff", accent: "#ff3df0" },
  },
  {
    id: 2,
    name: "NEON CITY",
    tagline: "More obstacles and enemies",
    briefing: "A bigger grid with more crossroads. Two drones are on patrol.",
    cw: 11,
    ch: 8,
    keys: 2,
    enemies: 2,
    time: 120,
    loops: 0.5,
    branch: 0.3,
    doors: 0,
    fog: false,
    patrolSpeed: 2.4,
    chaseSpeed: 3.4,
    detect: 6,
    restless: 0.35,
    theme: { wall: "#22d3ff", ambientA: "#ff2bd6", ambientB: "#2447ff", accent: "#ffb02e" },
  },
  {
    id: 3,
    name: "CYBER LAB",
    tagline: "Locked doors and moving enemies",
    briefing: "Security doors open only when you carry enough keys. Drones are restless here.",
    cw: 12,
    ch: 9,
    keys: 3,
    enemies: 3,
    time: 130,
    loops: 0.25,
    branch: 0.25,
    doors: 2,
    fog: false,
    patrolSpeed: 2.8,
    chaseSpeed: 3.8,
    detect: 7,
    restless: 0.5,
    theme: { wall: "#2bf5c8", ambientA: "#0090ff", ambientB: "#7b2bff", accent: "#ff3df0" },
  },
  {
    id: 4,
    name: "DARK NETWORK",
    tagline: "Limited visibility",
    briefing: "The grid is offline. You can only see what is close. Watch for red eyes in the dark.",
    cw: 13,
    ch: 9,
    keys: 4,
    enemies: 3,
    time: 140,
    loops: 0.4,
    branch: 0.35,
    doors: 0,
    fog: true,
    patrolSpeed: 3.0,
    chaseSpeed: 4.0,
    detect: 7,
    restless: 0.5,
    theme: { wall: "#5aa0ff", ambientA: "#3a1aff", ambientB: "#9b1aff", accent: "#19e8ff" },
  },
  {
    id: 5,
    name: "FINAL CORE",
    tagline: "Difficult maze and multiple enemies",
    briefing: "The heart of the system. Five keys, two vaults, five hunters. Escape.",
    cw: 15,
    ch: 10,
    keys: 5,
    enemies: 5,
    time: 150,
    loops: 0.35,
    branch: 0.4,
    doors: 2,
    fog: false,
    patrolSpeed: 3.2,
    chaseSpeed: 4.3,
    detect: 8,
    restless: 0.55,
    theme: { wall: "#c06bff", ambientA: "#ff1f6b", ambientB: "#5a1fff", accent: "#19e8ff" },
  },
];
