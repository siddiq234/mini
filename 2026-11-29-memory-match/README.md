# Memory Match

A polished card-matching memory game. Flip the cards, find all the matching pairs, and clear the board as fast as you can.

## How to play

1. Open `index.html` in any browser — no build step, no dependencies.
2. Pick a difficulty: **Easy** (6 pairs), **Medium** (8 pairs) or **Hard** (12 pairs).
3. Click a card to flip it. Flip a second card:
   - If they match, they stay face up. 🎉
   - If not, they flip back over — so remember where they were!
4. Clear all the pairs to win. Your time and move count are shown at the top, and your best time for each difficulty is saved in your browser (localStorage).

## Features

- Three difficulty levels with different board sizes
- Live timer, move counter and pairs tracker
- Best time per difficulty, saved locally
- Smooth 3D card-flip animations, match pop and mismatch shake
- Win screen with your stats and a "New best time" badge
- Fully responsive — plays nicely on mobile and desktop

## Files

- `index.html` — page structure
- `style.css` — styling and card-flip animations
- `script.js` — game logic (shuffle, matching, timer, best times)
