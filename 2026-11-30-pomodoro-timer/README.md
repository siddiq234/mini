# Pomodoro Timer

A polished Pomodoro timer for focused work: 25 minutes of focus, a short break, and a long break after every 4 focus sessions.

## How to use

1. Open `index.html` in any browser — no build step, no dependencies.
2. (Optional) Type what you're working on and click **Set task** — it shows under the timer.
3. Click **Start** (or press **Space**) to begin a 25-minute focus session.
4. When the timer ends, a chime plays and a message tells you to take a break. After 4 focus sessions you get a long break.
5. **Skip →** jumps to the next phase; **Reset** restarts the current timer.

## Features

- Focus / Short Break / Long Break modes with a circular progress ring
- Session dots tracking progress toward the long break (4 focus sessions = 1 cycle)
- Custom durations for focus, short break and long break
- Current-task display to keep you on one thing
- Gentle chime at the end of each session (Web Audio API — no sound files)
- Today's stats: focus sessions, focus minutes and cycles completed, saved in your browser (localStorage)
- Keyboard shortcut: **Space** to start / pause
- Fully responsive — works on mobile and desktop

## Files

- `index.html` — page structure
- `style.css` — styling and the progress ring
- `script.js` — timer logic, stats and sounds
