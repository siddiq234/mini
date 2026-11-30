// Memory Match — flip cards, find all the pairs, beat your best time.
(function () {
  "use strict";

  var EMOJIS = ["🐶", "🐱", "🦊", "🐼", "🦁", "🐸", "🐵", "🦄", "🐷", "🐰", "🐢", "🦉", "🐙", "🦋", "🌈", "🍕", "⚽", "🎸", "🚀", "🎲", "🍩", "🌻", "🐝", "🍓"];

  var DIFFICULTIES = {
    easy:   { pairs: 6,  boardClass: "board-easy",   label: "Easy" },
    medium: { pairs: 8,  boardClass: "board-medium", label: "Medium" },
    hard:   { pairs: 12, boardClass: "board-hard",   label: "Hard" }
  };

  var boardEl = document.getElementById("board");
  var timeEl = document.getElementById("time");
  var movesEl = document.getElementById("moves");
  var pairsEl = document.getElementById("pairs");
  var bestEl = document.getElementById("best");
  var overlayEl = document.getElementById("winOverlay");
  var winStatsEl = document.getElementById("winStats");
  var winBestEl = document.getElementById("winBest");

  var difficulty = "easy";
  var deck = [];          // shuffled emoji values, one per card
  var flipped = [];       // currently face-up, unmatched card elements
  var matchedCount = 0;
  var moves = 0;
  var lockBoard = false;
  var seconds = 0;
  var timerId = null;
  var timerStarted = false;
  var gameWon = false;

  function bestKey(diff) { return "memory-match-best-" + diff; }

  function formatTime(totalSeconds) {
    var m = Math.floor(totalSeconds / 60);
    var s = totalSeconds % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function getBest(diff) {
    var raw = null;
    try { raw = localStorage.getItem(bestKey(diff)); } catch (e) { /* storage unavailable */ }
    var n = raw === null ? null : parseInt(raw, 10);
    return isNaN(n) ? null : n;
  }

  function updateBestDisplay() {
    var best = getBest(difficulty);
    bestEl.textContent = best === null ? "—" : formatTime(best);
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  function updateStats() {
    timeEl.textContent = formatTime(seconds);
    movesEl.textContent = String(moves);
    pairsEl.textContent = matchedCount + " / " + DIFFICULTIES[difficulty].pairs;
  }

  function startTimer() {
    if (timerStarted) return;
    timerStarted = true;
    timerId = setInterval(function () {
      seconds++;
      timeEl.textContent = formatTime(seconds);
    }, 1000);
  }

  function stopTimer() {
    if (timerId !== null) { clearInterval(timerId); timerId = null; }
    timerStarted = false;
  }

  function buildBoard() {
    stopTimer();
    overlayEl.classList.add("hidden");
    flipped = [];
    matchedCount = 0;
    moves = 0;
    seconds = 0;
    lockBoard = false;
    gameWon = false;

    var cfg = DIFFICULTIES[difficulty];
    var chosen = shuffle(EMOJIS.slice()).slice(0, cfg.pairs);
    deck = shuffle(chosen.concat(chosen));

    boardEl.className = "board " + cfg.boardClass;
    boardEl.innerHTML = "";

    deck.forEach(function (emoji, index) {
      var card = document.createElement("button");
      card.type = "button";
      card.className = "card";
      card.dataset.emoji = emoji;
      card.dataset.index = String(index);
      card.setAttribute("aria-label", "Hidden card " + (index + 1));

      var back = document.createElement("span");
      back.className = "card-face card-back";
      back.textContent = "❓";

      var front = document.createElement("span");
      front.className = "card-face card-front";
      front.textContent = emoji;

      card.appendChild(back);
      card.appendChild(front);
      card.addEventListener("click", function () { onCardClick(card); });
      boardEl.appendChild(card);
    });

    updateBestDisplay();
    updateStats();
  }

  function onCardClick(card) {
    if (lockBoard || gameWon) return;
    if (card.classList.contains("flipped") || card.classList.contains("matched")) return;

    startTimer();
    card.classList.add("flipped");
    flipped.push(card);

    if (flipped.length === 2) {
      moves++;
      updateStats();
      if (flipped[0].dataset.emoji === flipped[1].dataset.emoji) {
        // A match! Lock both face up.
        flipped.forEach(function (c) {
          c.classList.add("matched");
          c.setAttribute("aria-label", "Matched " + c.dataset.emoji);
        });
        flipped = [];
        matchedCount++;
        updateStats();
        if (matchedCount === DIFFICULTIES[difficulty].pairs) {
          setTimeout(showWin, 500);
        }
      } else {
        // Not a match — flip them back after a short look.
        lockBoard = true;
        var pair = flipped.slice();
        flipped = [];
        setTimeout(function () {
          pair.forEach(function (c) {
            c.classList.add("shake");
            setTimeout(function () { c.classList.remove("shake"); }, 450);
            c.classList.remove("flipped");
          });
          lockBoard = false;
        }, 750);
      }
    }
  }

  function showWin() {
    gameWon = true;
    stopTimer();
    var cfg = DIFFICULTIES[difficulty];
    var best = getBest(difficulty);
    var isRecord = best === null || seconds < best;
    if (isRecord) {
      try { localStorage.setItem(bestKey(difficulty), String(seconds)); } catch (e) { /* storage unavailable */ }
    }
    winStatsEl.textContent =
      "You cleared all " + cfg.pairs + " pairs on " + cfg.label +
      " in " + moves + " moves and " + formatTime(seconds) + ".";
    winBestEl.textContent = isRecord
      ? "🏆 New best time for " + cfg.label + "!"
      : "Best time for " + cfg.label + ": " + formatTime(best) + ".";
    updateBestDisplay();
    overlayEl.classList.remove("hidden");
  }

  document.querySelectorAll(".diff-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".diff-btn").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      difficulty = btn.dataset.difficulty;
      buildBoard();
    });
  });

  document.getElementById("restartBtn").addEventListener("click", buildBoard);
  document.getElementById("playAgainBtn").addEventListener("click", buildBoard);

  buildBoard();
})();
