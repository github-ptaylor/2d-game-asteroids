# Asteroid Game — Implementation Summary

A vibrant, arcade-style 2D space shooter built with a full-screen HTML canvas, Tailwind CSS (CDN), and vanilla JavaScript. Fly a neon starfighter, dodge and destroy asteroids, and dogfight AI ships across escalating waves. Includes synthesized Web Audio SFX, demo/attract mode, and mobile/touch controls.

## Stack
- HTML5 Canvas for rendering
- Tailwind CSS via CDN for UI/overlays
- Vanilla JavaScript (single `game.js`)

## Files
- `index.html` — Canvas, HUD, Start/Pause/Game Over overlays, Tailwind + Orbitron font, mobile control buttons and overlays.
- `game.js` — Game loop, entities, physics, collisions, AI, waves, rendering, Web Audio SFX, demo mode, and mobile logic.

## How To Run
- Open `index.html` in any modern desktop browser. No build step or server required.

## Controls
- Desktop
  - Move: `WASD` or Arrow Keys
  - Shoot: `Space`
  - Boost: `Shift`
  - Pause: `P`
- Mobile
  - Rotate: on-screen ⟲ ⟳ (bottom-left)
  - Fire: on-screen ● (bottom-right)
  - Thrust: on-screen ▲ (bottom-right)
  - Pause: on-screen II (right-center)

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
- Web Audio SFX: square “pew” shots, filtered-noise explosions, triangle shield-hit chirp, continuous thrust noise, UFO sawtooth hum with vibrato, and a classic alternating “heartbeat” that speeds up as you clear waves.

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
- Waves: spawns scaled counts of asteroids and AI. Asteroids avoid spawning close to the player. On mobile, asteroid counts are reduced (min(4+ceil(0.8*wave), 8)), AI capped to 2, and new spawns avoid the bottom control zone (>=140px or ~18%).

- Audio engine (Web Audio): lightweight SFX synthesized on the fly; master gain node with mute support for demo mode; continuous sources for thrust and UFO hum with smooth gain envelopes.

- Demo/Attract mode: toggled by `Z` from non-play screens; runs muted, behaves like real play, loops on death without overlays; auto-starts after ~12s idle on Game Over; on mobile, a centered “Start Game” button exits demo into normal play.

## UI Flow
- Start: Click “Start Game” to initialize state and spawn Wave 1.
- Pause: Toggle with `P` (desktop) or pause button (mobile). On mobile, pause overlay also shows Resume and Restart.
- Game Over: Shows final score and “Restart” (desktop); adds a “Demo” button on mobile.
- Demo Mode: Toggle with `Z` from non-play; auto-starts after idle on Game Over; mobile shows a centered “Start Game” overlay to exit demo.
- HUD: Live updates for Score, Lives, Wave, Shield percentage (display clamped to 0–100%).

## Performance Notes
- Particle count bounded by natural lifetimes and lightweight draw calls.
- Arrays filter in-place each frame; `dt` capped to avoid large-step instability.
- Star count scales with screen area to balance fill cost.

## Extensibility Ideas
- Power-ups: triple-shot, spread/beam, temporary invulnerability, EMP.
- Enemy variety: snipers, chargers, swarm drones with formation logic.
- Boss waves with weak points and phase changes.
- Progression: ship unlocks, cosmetic trails, score multipliers.
- Music/ambience track with volume slider and mute toggle.
- Haptics on mobile (vibration) for hits and explosions.
- Settings: difficulty, colorblind-friendly palettes, particle density slider.

## Criteria Mapping
- Separate files: `index.html` (HTML) and `game.js` (JavaScript).
- Tools: HTML + Tailwind CSS (CDN) + JavaScript only.
- Vibrant/dynamic UI: neon HUD chips, animated starfield/grid, glows, gradients, particles.

## Known Limitations
- Simple circle collision; no polygonal collisions for asteroid edges.
- No settings UI (e.g., volume slider, key remapping); audio is globally muted in demo.

Happy to extend with power-ups, audio, mobile controls, or additional ship archetypes on request.
