# Breakout — 2026-12-01

A polished, complete Breakout arcade game in plain HTML, CSS and JavaScript. No build step, no external dependencies.

## How to play

Open `index.html` in any modern browser.

- **Move the paddle** with your mouse, the ← → arrow keys (or A / D), or your finger on touch screens.
- **Launch the ball** with Space or a click/tap. While a ball is stuck to the paddle, aim with the paddle's position.
- **Break all the bricks** to clear the level. Each level the ball gets faster.
- **Don't let the ball drop** — you have 3 lives. Top-row bricks take two hits and are worth the most points.

## Features

- 5 rows of coloured bricks with different point values (10–50)
- Paddle-angle ball physics — hit with the paddle edge for sharper angles
- Falling power-ups: **W** widens the paddle, **M** splits the ball into three, **S** slows the ball down
- Particle effects, levels that speed up, and a 100-point bonus per cleared level
- Score, level, lives and best score (saved in localStorage)
- Pause (P or the Pause button), restart, and a mute toggle
- Retro WebAudio sound effects synthesized in code — no audio files
- Mouse, keyboard and touch controls; responsive layout

## Files

- `index.html` — page structure and HUD
- `style.css` — neon arcade styling
- `script.js` — full game logic (canvas rendering, physics, power-ups, sounds)
