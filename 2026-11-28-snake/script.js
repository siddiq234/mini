// Snake — plain HTML/CSS/JS, no dependencies.
// Open index.html in a browser and play.

(function () {
  "use strict";

  var canvas = document.getElementById("board");
  var ctx = canvas.getContext("2d");
  var scoreEl = document.getElementById("score");
  var bestEl = document.getElementById("best");
  var speedEl = document.getElementById("speed");
  var overlay = document.getElementById("overlay");
  var overlayTitle = document.getElementById("overlay-title");
  var overlayText = document.getElementById("overlay-text");
  var startBtn = document.getElementById("start-btn");
  var pauseBtn = document.getElementById("pause-btn");
  var restartBtn = document.getElementById("restart-btn");

  var GRID = 20;                 // 20 x 20 cells
  var CELL = canvas.width / GRID;
  var BASE_TICK = 150;           // ms per step at speed 1
  var MIN_TICK = 70;

  var BEST_KEY = "snake-best-score";
  var best = 0;
  try { best = parseInt(localStorage.getItem(BEST_KEY), 10) || 0; } catch (e) { best = 0; }
  bestEl.textContent = best;

  var snake, dir, dirQueue, food, score, tickMs, timer, state;
  // state: "ready" | "running" | "paused" | "over"

  function reset() {
    snake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 }
    ];
    dir = { x: 1, y: 0 };
    dirQueue = [];
    score = 0;
    tickMs = BASE_TICK;
    food = spawnFood();
    updateHud();
  }

  function spawnFood() {
    var cell;
    do {
      cell = {
        x: Math.floor(Math.random() * GRID),
        y: Math.floor(Math.random() * GRID)
      };
    } while (snake.some(function (s) { return s.x === cell.x && s.y === cell.y; }));
    return cell;
  }

  function updateHud() {
    scoreEl.textContent = score;
    bestEl.textContent = best;
    speedEl.textContent = (BASE_TICK / tickMs).toFixed(1).replace(/\.0$/, "") + "×";
  }

  function setDirection(x, y) {
    // Ignore reversals and duplicate queued turns.
    var last = dirQueue.length ? dirQueue[dirQueue.length - 1] : dir;
    if ((x === -last.x && y === -last.y) || (x === last.x && y === last.y)) return;
    if (dirQueue.length < 3) dirQueue.push({ x: x, y: y });
  }

  function step() {
    if (dirQueue.length) dir = dirQueue.shift();

    var head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    // Wall or self collision ends the game.
    if (
      head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID ||
      snake.some(function (s) { return s.x === head.x && s.y === head.y; })
    ) {
      return gameOver();
    }

    snake.unshift(head);

    if (head.x === food.x && head.y === food.y) {
      score += 10;
      if (score > best) {
        best = score;
        try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) { /* private mode */ }
      }
      // Speed up a little with every apple, down to the floor.
      tickMs = Math.max(MIN_TICK, BASE_TICK - Math.floor(score / 10) * 6);
      food = spawnFood();
      updateHud();
      restartTimer();
    } else {
      snake.pop();
    }

    draw();
  }

  function draw() {
    ctx.fillStyle = "#0a1f0f";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Faint checkerboard for depth.
    ctx.fillStyle = "rgba(255,255,255,0.025)";
    for (var y = 0; y < GRID; y++) {
      for (var x = 0; x < GRID; x++) {
        if ((x + y) % 2 === 0) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }

    // Food: a pulsing apple.
    var pulse = 1 + 0.12 * Math.sin(Date.now() / 180);
    var r = (CELL / 2 - 2) * pulse;
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, r, 0, Math.PI * 2);
    ctx.fillStyle = "#ef5350";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2 - r * 0.3, food.y * CELL + CELL / 2 - r * 0.3, r * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fill();

    // Snake: rounded gradient body, head with eyes.
    snake.forEach(function (seg, i) {
      var t = i / Math.max(1, snake.length - 1);
      var g = Math.round(200 - t * 90);
      ctx.fillStyle = "rgb(76," + g + ",80)";
      roundRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2, 6);
      ctx.fill();
    });

    var head = snake[0];
    var cx = head.x * CELL + CELL / 2;
    var cy = head.y * CELL + CELL / 2;
    var ex = dir.x * 4, ey = dir.y * 4;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(cx - 5 + ex, cy - 5 + ey, 2.6, 0, Math.PI * 2);
    ctx.arc(cx + 5 + ex, cy - 5 + ey, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(cx - 5 + ex, cy - 5 + ey, 1.3, 0, Math.PI * 2);
    ctx.arc(cx + 5 + ex, cy - 5 + ey, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function restartTimer() {
    clearInterval(timer);
    timer = setInterval(step, tickMs);
  }

  function showOverlay(title, text, btnLabel) {
    overlayTitle.textContent = title;
    overlayText.innerHTML = text;
    startBtn.textContent = btnLabel;
    overlay.classList.remove("hidden");
  }

  function startGame() {
    reset();
    state = "running";
    overlay.classList.add("hidden");
    pauseBtn.disabled = false;
    pauseBtn.textContent = "⏸ Pause";
    draw();
    restartTimer();
  }

  function togglePause() {
    if (state === "running") {
      state = "paused";
      clearInterval(timer);
      pauseBtn.textContent = "▶ Resume";
      showOverlay("Paused", "Take a breath. Your snake is waiting.", "▶ Resume");
    } else if (state === "paused") {
      state = "running";
      overlay.classList.add("hidden");
      pauseBtn.textContent = "⏸ Pause";
      restartTimer();
    }
  }

  function gameOver() {
    state = "over";
    clearInterval(timer);
    pauseBtn.disabled = true;
    showOverlay(
      "Game over!",
      "You scored <strong>" + score + "</strong> points." +
        (score >= best && score > 0 ? "<br>🎉 That's a new best!" : "<br>Best: " + best),
      "↻ Play again"
    );
  }

  // Keyboard controls.
  var KEYS = {
    ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0]
  };
  document.addEventListener("keydown", function (e) {
    if (e.code === "Space" || e.code === "KeyP") {
      e.preventDefault();
      if (state === "running" || state === "paused") togglePause();
      else if (state === "ready" || state === "over") startGame();
      return;
    }
    var d = KEYS[e.code];
    if (d) {
      e.preventDefault();
      if (state === "ready" || state === "over") startGame();
      if (state === "running") setDirection(d[0], d[1]);
    }
  });

  // On-screen D-pad.
  document.querySelectorAll(".dpad button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var map = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      var d = map[btn.getAttribute("data-dir")];
      if (state === "ready" || state === "over") startGame();
      if (state === "running") setDirection(d[0], d[1]);
    });
  });

  // Swipe controls on the board.
  var touchStart = null;
  canvas.addEventListener("touchstart", function (e) {
    touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });
  canvas.addEventListener("touchend", function (e) {
    if (!touchStart) return;
    var dx = e.changedTouches[0].clientX - touchStart.x;
    var dy = e.changedTouches[0].clientY - touchStart.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) {
      if (state === "ready" || state === "over") startGame();
      if (state === "running") {
        if (Math.abs(dx) > Math.abs(dy)) setDirection(dx > 0 ? 1 : -1, 0);
        else setDirection(0, dy > 0 ? 1 : -1);
      }
    }
    touchStart = null;
  });

  startBtn.addEventListener("click", function () {
    if (state === "paused") togglePause();
    else startGame();
  });
  pauseBtn.addEventListener("click", togglePause);
  restartBtn.addEventListener("click", startGame);

  // Initial state.
  state = "ready";
  reset();
  draw();
})();
