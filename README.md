# NEON MAZE
**2D ARCADE • PUZZLE • SURVIVAL** — a neon cyberpunk maze game built with React, TypeScript, Vite, Tailwind and the HTML5 Canvas.

## Run it
```bash
npm install
npm run dev        # play at the URL Vite prints
npm run build      # production build → dist/index.html (single self-contained file)
```

## Controls
| Action | Keys |
| --- | --- |
| Move | `W A S D` or arrow keys (on-screen D-pad on touch devices) |
| Pause / resume | `ESC` (or `P`) – the timer is frozen while paused |
| Restart level | `R` |

## The five sectors
| # | Name | Challenge |
| - | ---- | --------- |
| 1 | Training Zone | 1 key, 1 drone, generous timer |
| 2 | Neon City | Bigger maze, 2 keys, 2 drones, more intersections |
| 3 | Cyber Lab | 3 keys, 2 locked security doors, 3 restless drones |
| 4 | Dark Network | 4 keys, limited visibility (watch for red eyes in the dark) |
| 5 | Final Core | Large maze, 5 keys, 2 doors, 5 fast drones, tight countdown |

Collect every key to unlock the exit portal (red = locked, green = open). Doors show how many keys you must be carrying to open them.
You have 3 lives per level; a hit stuns the drone and gives you a short shield.

## Code map
```
src/game/maze.ts      seeded growing-tree maze generator, loop braiding, bridge-door placement, solvability check
src/game/levels.ts    the five level configs
src/game/player.ts    lane-based movement with forgiving corner turns (can never clip a wall)
src/game/enemy.ts     patrol / detect (path-distance range) / chase / lose-track AI
src/game/game.ts      game loop, input, collisions, scoring, doors, level flow, save data
src/game/renderer.ts  canvas rendering: cached neon walls, portal, keys, drones, fog, screen effects
src/game/effects.ts   particles + floating text
src/game/audio.ts     Web Audio synthesised SFX + ambient drone (no audio files)
src/game/storage.ts   localStorage: unlocked levels, best scores, sound setting
src/ui/*              React UI: menu, level select, how-to, HUD, pause / complete / game over / victory, touch pad
```
