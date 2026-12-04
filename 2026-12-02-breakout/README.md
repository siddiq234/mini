# Breakout

A polished arcade brick-breaker game — smash every brick, don't let the ball drop.

## How to play

Open `index.html` in any browser. No build step, no dependencies.

- **Move the paddle:** mouse, arrow keys (or A/D), or touch/drag.
- **Launch the ball:** press `Space` or click.
- **Pause:** `P` or the pause button.
- **Sound:** toggle with the speaker button.

## Rules & features

- 6 rows of colourful bricks; the top row takes two hits.
- 3 lives per game. Lose a ball and you lose a life.
- Clear all the bricks to advance — each level adds more rows, tougher patterns, and a faster ball.
- Falling power-ups: **W** widens the paddle for 10 seconds, **×2** splits the ball into multi-ball.
- Score for every brick hit, plus a level-clear bonus. Best score is saved in your browser (localStorage).
- Particle bursts, WebAudio sound effects, and a high-score display.

## Files

- `index.html` — page structure and HUD
- `style.css` — neon arcade styling
- `script.js` — game logic (canvas rendering, physics, levels, power-ups)

Daily mini project · 2026-12-02
