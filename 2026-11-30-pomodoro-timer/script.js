// Pomodoro Timer — focus / short break / long break with stats & sounds.
// Plain JS, no dependencies. State is saved to localStorage.

(function () {
  "use strict";

  var CIRCUMFERENCE = 2 * Math.PI * 132; // matches r=132 in the SVG ring
  var SESSIONS_BEFORE_LONG = 4;
  var STORAGE_KEY = "pomodoro-2026-11-30";

  var DEFAULTS = { focus: 25, short: 5, long: 15 };

  var state = {
    mode: "focus",            // "focus" | "short" | "long"
    durations: { focus: 25, short: 5, long: 15 },
    totalSeconds: 25 * 60,
    remaining: 25 * 60,
    running: false,
    completedFocus: 0,        // focus sessions done in the current cycle (0-3)
    task: "",
    stats: { sessions: 0, focusMinutes: 0, cycles: 0, day: todayKey() },
  };

  var timerId = null;
  var audioCtx = null;

  // ---------- DOM ----------
  var $ = function (id) { return document.getElementById(id); };
  var timeDisplay = $("timeDisplay");
  var modeLabel = $("modeLabel");
  var taskLabel = $("taskLabel");
  var ringFg = $("ringFg");
  var timerCard = $("timerCard");
  var startPauseBtn = $("startPauseBtn");
  var resetBtn = $("resetBtn");
  var skipBtn = $("skipBtn");
  var dotsWrap = $("sessionDots");
  var taskInput = $("taskInput");
  var focusLen = $("focusLen");
  var shortLen = $("shortLen");
  var longLen = $("longLen");

  var MODE_LABELS = {
    focus: "Focus time",
    short: "Short break",
    long: "Long break",
  };

  // ---------- Helpers ----------
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }

  function clampMinutes(v, fallback) {
    var n = parseInt(v, 10);
    if (isNaN(n) || n < 1) return fallback;
    return Math.min(n, 180);
  }

  function fmt(total) {
    var m = Math.floor(total / 60);
    var s = total % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        durations: state.durations,
        task: state.task,
        stats: state.stats,
      }));
    } catch (e) { /* storage unavailable — timer still works */ }
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (data.durations) {
        state.durations.focus = clampMinutes(data.durations.focus, DEFAULTS.focus);
        state.durations.short = clampMinutes(data.durations.short, DEFAULTS.short);
        state.durations.long = clampMinutes(data.durations.long, DEFAULTS.long);
      }
      if (typeof data.task === "string") state.task = data.task;
      if (data.stats && data.stats.day === todayKey()) state.stats = data.stats;
    } catch (e) { /* corrupted storage — start fresh */ }
  }

  // ---------- Sound (Web Audio, no files needed) ----------
  function chime() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      [523.25, 659.25, 783.99].forEach(function (freq, i) {
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, audioCtx.currentTime + i * 0.18);
        gain.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + i * 0.18 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + i * 0.18 + 0.7);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + i * 0.18);
        osc.stop(audioCtx.currentTime + i * 0.18 + 0.75);
      });
    } catch (e) { /* audio unavailable — silent finish */ }
  }

  // ---------- Rendering ----------
  function render() {
    timeDisplay.textContent = fmt(state.remaining);
    modeLabel.textContent = MODE_LABELS[state.mode];
    taskLabel.textContent = state.task
      ? "Working on: " + state.task
      : "No task set — add one below";
    document.title = fmt(state.remaining) + " — " + MODE_LABELS[state.mode] + " | Pomodoro Timer";

    var frac = state.totalSeconds > 0 ? state.remaining / state.totalSeconds : 0;
    ringFg.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - frac));

    timerCard.classList.remove("mode-focus", "mode-short", "mode-long");
    timerCard.classList.add("mode-" + state.mode);

    document.querySelectorAll(".mode-tab").forEach(function (tab) {
      var active = tab.dataset.mode === state.mode;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });

    dotsWrap.innerHTML = "";
    for (var i = 0; i < SESSIONS_BEFORE_LONG; i++) {
      var dot = document.createElement("span");
      dot.className = "dot" + (i < state.completedFocus ? " done" : "");
      dot.title = i < state.completedFocus ? "Focus session done" : "Focus session " + (i + 1) + " of 4";
      dotsWrap.appendChild(dot);
    }

    startPauseBtn.textContent = state.running ? "Pause" : (state.remaining < state.totalSeconds ? "Resume" : "Start");
    $("statSessions").textContent = state.stats.sessions;
    $("statMinutes").textContent = state.stats.focusMinutes;
    $("statCycles").textContent = state.stats.cycles;
  }

  // ---------- Timer logic ----------
  function setMode(mode, autoStart) {
    pause();
    state.mode = mode;
    state.totalSeconds = state.durations[mode] * 60;
    state.remaining = state.totalSeconds;
    if (autoStart) start();
    render();
  }

  function start() {
    if (state.running) return;
    state.running = true;
    timerId = setInterval(tick, 1000);
    render();
  }

  function pause() {
    state.running = false;
    if (timerId) { clearInterval(timerId); timerId = null; }
    render();
  }

  function tick() {
    if (state.remaining > 0) {
      state.remaining--;
      render();
      if (state.remaining === 0) finishSession();
    }
  }

  function finishSession() {
    pause();
    chime();
    if (state.mode === "focus") {
      state.stats.sessions++;
      state.stats.focusMinutes += state.durations.focus;
      state.completedFocus++;
      if (state.completedFocus >= SESSIONS_BEFORE_LONG) {
        state.stats.cycles++;
        state.completedFocus = 0;
        save();
        alert("🎉 Focus session done! You finished a full cycle of 4 — enjoy a long break.");
        setMode("long", false);
      } else {
        save();
        alert("✅ Focus session done! Time for a short break — stretch, drink water, breathe.");
        setMode("short", false);
      }
    } else {
      save();
      alert("⏰ Break over! Ready for another focus session?");
      setMode("focus", false);
    }
  }

  function skip() {
    if (state.mode === "focus") {
      state.completedFocus++;
      if (state.completedFocus >= SESSIONS_BEFORE_LONG) {
        state.completedFocus = 0;
        setMode("long", false);
      } else {
        setMode("short", false);
      }
    } else {
      setMode("focus", false);
    }
  }

  // ---------- Events ----------
  startPauseBtn.addEventListener("click", function () {
    if (state.running) pause(); else start();
  });

  resetBtn.addEventListener("click", function () {
    pause();
    state.remaining = state.totalSeconds;
    render();
  });

  skipBtn.addEventListener("click", skip);

  document.querySelectorAll(".mode-tab").forEach(function (tab) {
    tab.addEventListener("click", function () { setMode(tab.dataset.mode, false); });
  });

  $("setTaskBtn").addEventListener("click", function () {
    state.task = taskInput.value.trim();
    taskInput.value = "";
    save();
    render();
  });
  taskInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") $("setTaskBtn").click();
  });

  function onDurationChange() {
    state.durations.focus = clampMinutes(focusLen.value, DEFAULTS.focus);
    state.durations.short = clampMinutes(shortLen.value, DEFAULTS.short);
    state.durations.long = clampMinutes(longLen.value, DEFAULTS.long);
    focusLen.value = state.durations.focus;
    shortLen.value = state.durations.short;
    longLen.value = state.durations.long;
    save();
    setMode(state.mode, false);
  }
  [focusLen, shortLen, longLen].forEach(function (input) {
    input.addEventListener("change", onDurationChange);
  });

  $("resetStatsBtn").addEventListener("click", function () {
    if (confirm("Reset today's stats?")) {
      state.stats = { sessions: 0, focusMinutes: 0, cycles: 0, day: todayKey() };
      save();
      render();
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.code === "Space" && e.target === document.body) {
      e.preventDefault();
      if (state.running) pause(); else start();
    }
  });

  // ---------- Init ----------
  load();
  focusLen.value = state.durations.focus;
  shortLen.value = state.durations.short;
  longLen.value = state.durations.long;
  state.totalSeconds = state.durations.focus * 60;
  state.remaining = state.totalSeconds;
  render();
})();
