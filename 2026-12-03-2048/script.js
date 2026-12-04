// 2048 — slide tiles, merge matching numbers, reach 2048!
(function () {
  "use strict";

  var SIZE = 4;
  var GAP = 10;
  var PAD = 10;
  var WIN_VALUE = 2048;
  var BEST_KEY = "mini-2048-best";

  var boardEl = document.getElementById("board");
  var scoreEl = document.getElementById("score");
  var bestEl = document.getElementById("best");
  var overlayEl = document.getElementById("overlay");
  var overlayTitleEl = document.getElementById("overlayTitle");
  var overlayTextEl = document.getElementById("overlayText");
  var keepPlayingBtn = document.getElementById("keepPlayingBtn");
  var playAgainBtn = document.getElementById("playAgainBtn");
  var newGameBtn = document.getElementById("newGameBtn");
  var undoBtn = document.getElementById("undoBtn");

  var grid = [];          // 4x4 values, 0 = empty
  var score = 0;
  var best = 0;
  var won = false;        // win overlay already shown
  var over = false;
  var prevState = null;   // for undo: { grid, score }
  var tileEls = {};       // "r,c" -> tile element
  var nextId = 1;
  var tiles = [];         // { id, value, row, col, merged, isNew }

  try { best = parseInt(localStorage.getItem(BEST_KEY), 10) || 0; } catch (e) { best = 0; }

  function emptyGrid() {
    var g = [];
    for (var r = 0; r < SIZE; r++) { g.push([0, 0, 0, 0]); }
    return g;
  }

  function cellSize() {
    var w = boardEl.clientWidth - PAD * 2;
    return (w - GAP * (SIZE - 1)) / SIZE;
  }

  function pos(index) { return PAD + index * (cellSize() + GAP); }

  function fontSizeFor(value) {
    var digits = String(value).length;
    var base = cellSize();
    if (digits <= 2) return Math.round(base * 0.42);
    if (digits === 3) return Math.round(base * 0.36);
    return Math.round(base * 0.30);
  }

  function render() {
    // Remove tile elements that no longer exist.
    var alive = {};
    tiles.forEach(function (t) { alive[t.id] = true; });
    Object.keys(tileEls).forEach(function (id) {
      if (!alive[id]) { tileEls[id].remove(); delete tileEls[id]; }
    });

    tiles.forEach(function (t) {
      var el = tileEls[t.id];
      if (!el) {
        el = document.createElement("div");
        el.className = "tile v" + t.value + (t.isNew ? "" : "");
        el.textContent = t.value;
        tileEls[t.id] = el;
        boardEl.appendChild(el);
        if (t.isNew) { void el.offsetWidth; el.style.animation = "pop 0.15s ease"; }
      } else {
        el.className = "tile v" + t.value + (t.merged ? " merged" : "");
        el.textContent = t.value;
      }
      var cs = cellSize();
      el.style.width = cs + "px";
      el.style.height = cs + "px";
      el.style.fontSize = fontSizeFor(t.value) + "px";
      el.style.left = pos(t.col) + "px";
      el.style.top = pos(t.row) + "px";
    });

    scoreEl.textContent = score;
    bestEl.textContent = best;
    undoBtn.disabled = !prevState;
    undoBtn.style.opacity = prevState ? "1" : "0.5";
  }

  function syncTilesFromGrid() {
    // Rebuild tile objects from the value grid (used on new game / undo).
    tiles = [];
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (grid[r][c]) tiles.push({ id: nextId++, value: grid[r][c], row: r, col: c, merged: false, isNew: false });
      }
    }
  }

  function emptyCells() {
    var cells = [];
    for (var r = 0; r < SIZE; r++)
      for (var c = 0; c < SIZE; c++)
        if (grid[r][c] === 0) cells.push([r, c]);
    return cells;
  }

  function spawnRandom() {
    var cells = emptyCells();
    if (!cells.length) return;
    var pick = cells[Math.floor(Math.random() * cells.length)];
    var value = Math.random() < 0.9 ? 2 : 4;
    grid[pick[0]][pick[1]] = value;
    tiles.push({ id: nextId++, value: value, row: pick[0], col: pick[1], merged: false, isNew: true });
  }

  function saveBest() {
    if (score > best) {
      best = score;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {}
    }
  }

  function move(dir) {
    if (over) return;
    var before = JSON.stringify(grid);
    var beforeScore = score;
    prevState = null;

    tiles.forEach(function (t) { t.merged = false; t.isNew = false; });

    // Build lines (arrays of {r,c}) in traversal order for each direction.
    var lines = [];
    var i, j;
    if (dir === "left" || dir === "right") {
      for (i = 0; i < SIZE; i++) {
        var row = [];
        for (j = 0; j < SIZE; j++) row.push([i, dir === "left" ? j : SIZE - 1 - j]);
        lines.push(row);
      }
    } else {
      for (j = 0; j < SIZE; j++) {
        var col = [];
        for (i = 0; i < SIZE; i++) col.push([dir === "up" ? i : SIZE - 1 - i, j]);
        lines.push(col);
      }
    }

    var moved = false;
    lines.forEach(function (line) {
      var target = 0;
      var lastTile = null; // tile object occupying the last target cell
      line.forEach(function (cell) {
        var r = cell[0], c = cell[1];
        var value = grid[r][c];
        if (!value) return;
        var tile = findTile(r, c);
        var tr = line[target][0], tc = line[target][1];
        if (lastTile && lastTile.value === value && !lastTile.merged) {
          // Merge into lastTile, which stays in its own cell.
          removeTile(tile);
          lastTile.value *= 2;
          lastTile.merged = true;
          grid[lastTile.row][lastTile.col] = lastTile.value;
          grid[r][c] = 0;
          score += lastTile.value;
          lastTile = null;
          moved = true;
        } else {
          if (tr !== r || tc !== c) {
            grid[tr][tc] = value;
            grid[r][c] = 0;
            tile.row = tr; tile.col = tc;
            moved = true;
          }
          lastTile = tile;
          target++;
        }
      });
    });

    if (!moved) return;
    prevState = { grid: JSON.parse(before), score: beforeScore };
    spawnRandom();
    saveBest();
    render();
    checkEnd();
  }

  function findTile(r, c) {
    for (var i = 0; i < tiles.length; i++)
      if (tiles[i].row === r && tiles[i].col === c) return tiles[i];
    return null;
  }

  function removeTile(tile) {
    var idx = tiles.indexOf(tile);
    if (idx >= 0) tiles.splice(idx, 1);
  }

  function canMove() {
    if (emptyCells().length) return true;
    for (var r = 0; r < SIZE; r++)
      for (var c = 0; c < SIZE; c++) {
        if (c + 1 < SIZE && grid[r][c] === grid[r][c + 1]) return true;
        if (r + 1 < SIZE && grid[r][c] === grid[r + 1][c]) return true;
      }
    return false;
  }

  function checkEnd() {
    var max = 0;
    tiles.forEach(function (t) { if (t.value > max) max = t.value; });
    if (!won && max >= WIN_VALUE) {
      won = true;
      showOverlay("🎉 You win!", "You reached 2048 with a score of " + score + ". Keep going for a bigger number?", true);
      return;
    }
    if (!canMove()) {
      over = true;
      showOverlay("😢 Game over", "No moves left. Final score: " + score + (score >= best && score > 0 ? " — a new best!" : "."), false);
    }
  }

  function showOverlay(title, text, allowKeepPlaying) {
    overlayTitleEl.textContent = title;
    overlayTextEl.textContent = text;
    keepPlayingBtn.classList.toggle("hidden", !allowKeepPlaying);
    overlayEl.classList.remove("hidden");
  }

  function hideOverlay() { overlayEl.classList.add("hidden"); }

  function newGame() {
    grid = emptyGrid();
    score = 0;
    won = false;
    over = false;
    prevState = null;
    tiles = [];
    hideOverlay();
    spawnRandom();
    spawnRandom();
    render();
  }

  function undo() {
    if (!prevState || over) return;
    grid = JSON.parse(JSON.stringify(prevState.grid));
    score = prevState.score;
    prevState = null;
    syncTilesFromGrid();
    won = tiles.some(function (t) { return t.value >= WIN_VALUE; });
    hideOverlay();
    render();
  }

  // Input: keyboard
  document.addEventListener("keydown", function (e) {
    var map = {
      ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
      w: "up", W: "up", s: "down", S: "down", a: "left", A: "left", d: "right", D: "right"
    };
    if (map[e.key]) { e.preventDefault(); move(map[e.key]); }
    else if (e.key === "u" || e.key === "U") { undo(); }
    else if (e.key === "n" || e.key === "N") { newGame(); }
  });

  // Input: swipe on the board
  var touchStart = null;
  boardEl.addEventListener("touchstart", function (e) {
    var t = e.changedTouches[0];
    touchStart = { x: t.clientX, y: t.clientY };
    e.preventDefault();
  }, { passive: false });
  boardEl.addEventListener("touchend", function (e) {
    if (!touchStart) return;
    var t = e.changedTouches[0];
    var dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y;
    touchStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
    e.preventDefault();
  }, { passive: false });

  // Input: on-screen buttons
  document.querySelectorAll(".controls button").forEach(function (btn) {
    btn.addEventListener("click", function () { move(btn.getAttribute("data-dir")); });
  });

  newGameBtn.addEventListener("click", newGame);
  playAgainBtn.addEventListener("click", newGame);
  undoBtn.addEventListener("click", undo);
  keepPlayingBtn.addEventListener("click", hideOverlay);

  // Static background cells (drawn once, sized on resize).
  var bgCells = [];
  for (var r = 0; r < SIZE; r++) {
    for (var c = 0; c < SIZE; c++) {
      var cell = document.createElement("div");
      cell.className = "cell";
      boardEl.appendChild(cell);
      bgCells.push({ el: cell, row: r, col: c });
    }
  }
  function layoutBackground() {
    var cs = cellSize();
    bgCells.forEach(function (cell) {
      cell.el.style.width = cs + "px";
      cell.el.style.height = cs + "px";
      cell.el.style.left = pos(cell.col) + "px";
      cell.el.style.top = pos(cell.row) + "px";
    });
  }
  window.addEventListener("resize", function () { layoutBackground(); render(); });

  layoutBackground();
  newGame();
})();
