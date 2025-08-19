# Asteroid Game — Implementation Summary

A vibrant, arcade-style 2D space shooter built with a full-screen HTML canvas, Tailwind CSS (CDN), and vanilla JavaScript. Fly a neon starfighter, dodge and destroy asteroids, and dogfight AI ships across escalating waves.

## Stack
- HTML5 Canvas for rendering
- Tailwind CSS via CDN for UI/overlays
- Vanilla JavaScript (single `game.js`)

## Files
- `index.html` — Canvas, HUD, Start/Pause/Game Over overlays, Tailwind + Orbitron font.
- `game.js` — Game loop, entities, physics, collisions, AI, waves, rendering.

## How To Run
- Open `index.html` in any modern desktop browser. No build step or server required.

## Controls
- Move: `WASD` or Arrow Keys
- Shoot: `Space`
- Boost: `Shift`
- Pause: `P`

## Gameplay Overview
- Fly and fight in a wraparound arena with neon visuals.
- Destroy asteroids that split into smaller fragments.
- Battle computer-controlled AI ships that chase and shoot.
- Earn points for asteroid chunks and AI kills.
- Survive with regenerating shields and limited lives.
- Progress through waves that scale difficulty (more asteroids and AI).

## Design & Visuals
- Neon ship palettes (Viper, Raptor, Nova) with unique, stylized silhouettes.
- Glow bullets, particle bursts on impacts, and shield hit feedback.
- Twinkling starfield background, soft animated grid, and gradient frame.
- HUD uses Tailwind: vibrant chips for Score, Lives, Wave, Shield.
- Start screen and overlays styled with gradients and subtle glows.

## Architecture
- Main loop: `requestAnimationFrame` with `update(dt)` then `draw()`; `dt` clamped for stability.
- State: centralized store for score, lives, wave, entities, particles, inputs.
- Entities (classes):
  - `Vec2` (vector math)
  - `Ship` (base: physics, thrust/turn, firing, shields)
  - `Player` (input-driven)
  - `AIShip` (seeking + timed fire; simple prediction of player motion)
  - `Asteroid` (irregular polygon shape, spin, splits on hit)
  - `Bullet` (life span, fast projectiles)
  - `Particle` (decaying glow fragments for bursts/trails)
- Physics: thrust acceleration, friction, max speed cap, screen wrap with padding.
- Collisions: simple circle overlaps for bullets vs. ships/asteroids and ship vs. asteroid.
- Waves: spawns scaled counts of asteroids and AI. Asteroids avoid spawning close to the player.

## UI Flow
- Start: Click “Start Game” to initialize state and spawn Wave 1.
- Pause: Toggle with `P` overlay; simulation halts.
- Game Over: Shows final score and “Restart” button.
- HUD: Live updates for Score, Lives, Wave, Shield percentage.

## Performance Notes
- Particle count bounded by natural lifetimes and lightweight draw calls.
- Arrays filter in-place each frame; `dt` capped to avoid large-step instability.
- Star count scales with screen area to balance fill cost.

## Extensibility Ideas
- Power-ups: triple-shot, spread/beam, temporary invulnerability, EMP.
- Enemy variety: snipers, chargers, swarm drones with formation logic.
- Boss waves with weak points and phase changes.
- Progression: ship unlocks, cosmetic trails, score multipliers.
- Audio: retro pew/explosion SFX and ambient soundtrack.
- Input: mobile/touch controls and on-screen buttons.
- Settings: difficulty, colorblind-friendly palettes, particle density slider.

## Criteria Mapping
- Separate files: `index.html` (HTML) and `game.js` (JavaScript).
- Tools: HTML + Tailwind CSS (CDN) + JavaScript only.
- Vibrant/dynamic UI: neon HUD chips, animated starfield/grid, glows, gradients, particles.

## Known Limitations
- No sound effects/music yet.
- Desktop keyboard controls only (no touch/gyro mapping).
- Simple circle collision; no polygonal collisions for asteroid edges.

Happy to extend with power-ups, audio, mobile controls, or additional ship archetypes on request.
