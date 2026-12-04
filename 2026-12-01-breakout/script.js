"use strict";

/* ---------- Setup ---------- */
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;

const scoreEl = document.getElementById("score");
const levelEl = document.getElementById("level");
const livesEl = document.getElementById("lives");
const bestEl = document.getElementById("best");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayText = document.getElementById("overlay-text");
const startBtn = document.getElementById("start-btn");
const pauseBtn = document.getElementById("pause-btn");
const soundBtn = document.getElementById("sound-btn");
const restartBtn = document.getElementById("restart-btn");

const BEST_KEY = "breakout-best-score";
let best = Number(localStorage.getItem(BEST_KEY) || 0);
bestEl.textContent = best;

/* ---------- Sound (tiny WebAudio synth, no files) ---------- */
let audioCtx = null;
let soundOn = true;
function beep(freq, dur = 0.07, type = "square", vol = 0.05) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* audio unavailable — play silently */ }
}
const sfx = {
  paddle: () => beep(220, 0.06, "square", 0.05),
  brick:  () => beep(440, 0.05, "square", 0.045),
  wall:   () => beep(180, 0.04, "square", 0.03),
  lose:   () => { beep(320, 0.18, "sawtooth", 0.05); setTimeout(() => beep(180, 0.25, "sawtooth", 0.05), 120); },
  power:  () => { beep(520, 0.07, "sine", 0.06); setTimeout(() => beep(780, 0.1, "sine", 0.06), 70); },
  level:  () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.12, "triangle", 0.06), i * 90)),
};

/* ---------- Game state ---------- */
const ROW_COLORS = ["#ff6b6b", "#ff9f43", "#ffd93d", "#6bcb77", "#4d96ff"];
const ROW_POINTS = [50, 40, 30, 20, 10];

let state = "ready"; // ready | playing | paused | over
let score = 0, level = 1, lives = 3;
let balls = [], bricks = [], powerups = [], particles = [];
let paddle, ballSpeed;
let keys = {};
let paddleTargetX = null; // mouse / touch target
let rafId = null, lastTime = 0;

function newPaddle() {
  return { w: 96, h: 12, x: W / 2 - 48, y: H - 32, speed: 520, wideUntil: 0 };
}
function newBall(x, y, angle) {
  const a = angle !== undefined ? angle : -Math.PI / 2 + (Math.random() * 0.5 - 0.25);
  return { x, y, r: 8, dx: Math.cos(a) * ballSpeed, dy: Math.sin(a) * ballSpeed, stuck: true };
}
function buildBricks() {
  bricks = [];
  const rows = 5, cols = 8;
  const gap = 8, top = 56;
  const bw = (W - gap * (cols + 1)) / cols, bh = 22;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      bricks.push({
        x: gap + c * (bw + gap), y: top + r * (bh + gap),
        w: bw, h: bh, hp: r === 0 ? 2 : 1,
        color: ROW_COLORS[r], points: ROW_POINTS[r], alive: true,
      });
    }
  }
}
function resetLevel() {
  paddle = newPaddle();
  ballSpeed = 300 + (level - 1) * 35;
  balls = [newBall(W / 2, paddle.y - 14)];
  powerups = []; particles = [];
  buildBricks();
}
function resetGame() {
  score = 0; level = 1; lives = 3;
  resetLevel();
  updateHUD();
}

/* ---------- HUD / overlay ---------- */
function updateHUD() {
  scoreEl.textContent = score;
  levelEl.textContent = level;
  livesEl.textContent = "●".repeat(Math.max(lives, 0)) + "○".repeat(Math.max(3 - lives, 0));
  bestEl.textContent = Math.max(best, score);
}
function showOverlay(title, text, btnLabel) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  startBtn.textContent = btnLabel;
  overlay.classList.remove("hidden");
}
function hideOverlay() { overlay.classList.add("hidden"); }

/* ---------- Power-ups & particles ---------- */
const POWER_TYPES = [
  { key: "W", label: "WIDE", color: "#6bcb77" },
  { key: "M", label: "MULTI", color: "#ffd93d" },
  { key: "S", label: "SLOW", color: "#4d96ff" },
];
function maybeDropPowerup(x, y) {
  if (Math.random() > 0.22) return;
  const t = POWER_TYPES[Math.floor(Math.random() * POWER_TYPES.length)];
  powerups.push({ x, y, vy: 130, r: 12, ...t });
}
function applyPowerup(p) {
  sfx.power();
  if (p.key === "W") { paddle.w = 150; paddle.wideUntil = performance.now() + 12000; }
  if (p.key === "M") {
    const src = balls[0] || newBall(paddle.x + paddle.w / 2, paddle.y - 14);
    [-0.6, 0, 0.6].forEach(off => {
      const b = newBall(src.x, src.y, -Math.PI / 2 + off);
      b.stuck = false; balls.push(b);
    });
  }
  if (p.key === "S") balls.forEach(b => { const s = Math.hypot(b.dx, b.dy); b.dx *= 0.7; b.dy *= 0.7; });
}
function spawnParticles(x, y, color, n = 10) {
  for (let i = 0; i < n; i++) {
    particles.push({ x, y, vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260, life: 0.5, color });
  }
}

/* ---------- Update ---------- */
function update(dt) {
  // Paddle movement
  const now = performance.now();
  if (paddle.wideUntil && now > paddle.wideUntil) { paddle.w = 96; paddle.wideUntil = 0; }
  if (paddleTargetX !== null) {
    paddle.x += (paddleTargetX - paddle.w / 2 - paddle.x) * Math.min(1, dt * 18);
  } else {
    if (keys.ArrowLeft || keys.a) paddle.x -= paddle.speed * dt;
    if (keys.ArrowRight || keys.d) paddle.x += paddle.speed * dt;
  }
  paddle.x = Math.max(4, Math.min(W - paddle.w - 4, paddle.x));

  // Balls
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    if (b.stuck) { b.x = paddle.x + paddle.w / 2; b.y = paddle.y - b.r - 2; continue; }
    b.x += b.dx * dt; b.y += b.dy * dt;

    if (b.x - b.r < 0) { b.x = b.r; b.dx = Math.abs(b.dx); sfx.wall(); }
    if (b.x + b.r > W) { b.x = W - b.r; b.dx = -Math.abs(b.dx); sfx.wall(); }
    if (b.y - b.r < 0) { b.y = b.r; b.dy = Math.abs(b.dy); sfx.wall(); }

    // Paddle bounce — angle depends on where it hits the paddle
    if (b.dy > 0 && b.y + b.r >= paddle.y && b.y - b.r <= paddle.y + paddle.h &&
        b.x >= paddle.x - b.r && b.x <= paddle.x + paddle.w + b.r) {
      const rel = Math.max(-1, Math.min(1, (b.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2)));
      const angle = -Math.PI / 2 + rel * (Math.PI / 3);
      const speed = Math.hypot(b.dx, b.dy);
      b.dx = Math.cos(angle) * speed;
      b.dy = Math.sin(angle) * speed;
      b.y = paddle.y - b.r - 1;
      sfx.paddle();
    }

    // Brick collisions
    for (const br of bricks) {
      if (!br.alive) continue;
      if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
        const overlapL = b.x + b.r - br.x, overlapR = br.x + br.w - (b.x - b.r);
        const overlapT = b.y + b.r - br.y, overlapB = br.y + br.h - (b.y - b.r);
        const minX = Math.min(overlapL, overlapR), minY = Math.min(overlapT, overlapB);
        if (minX < minY) b.dx = overlapL < overlapR ? -Math.abs(b.dx) : Math.abs(b.dx);
        else b.dy = overlapT < overlapB ? -Math.abs(b.dy) : Math.abs(b.dy);
        br.hp--;
        if (br.hp <= 0) {
          br.alive = false;
          score += br.points;
          spawnParticles(b.x, b.y, br.color);
          maybeDropPowerup(br.x + br.w / 2, br.y + br.h / 2);
        }
        sfx.brick();
        updateHUD();
        break;
      }
    }

    // Ball lost
    if (b.y - b.r > H) balls.splice(i, 1);
  }

  // Power-ups
  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    p.y += p.vy * dt;
    if (p.y > paddle.y && p.y < paddle.y + paddle.h + 14 &&
        p.x > paddle.x - p.r && p.x < paddle.x + paddle.w + p.r) {
      applyPowerup(p); powerups.splice(i, 1);
    } else if (p.y > H + 20) powerups.splice(i, 1);
  }

  // Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
    if (pt.life <= 0) particles.splice(i, 1);
  }

  // Level cleared
  if (bricks.every(b => !b.alive)) {
    score += 100 * level;
    updateHUD();
    level++;
    sfx.level();
    state = "ready";
    resetLevel();
    showOverlay("Level " + level + "!", "Nice work — you cleared the board. It gets faster from here. +" + (100 * (level - 1)) + " bonus points.", "▶ Next level");
    return;
  }

  // All balls lost
  if (balls.length === 0) {
    lives--;
    sfx.lose();
    updateHUD();
    if (lives <= 0) return gameOver();
    state = "ready";
    resetLevel();
    showOverlay("Ball lost!", "You have " + lives + (lives === 1 ? " life" : " lives") + " left. Click Start to serve again.", "▶ Serve ball");
  }
}

function gameOver() {
  state = "over";
  if (score > best) { best = score; localStorage.setItem(BEST_KEY, String(best)); }
  updateHUD();
  showOverlay("Game over", "Final score: " + score + (score >= best && score > 0 ? " — a new best! 🏆" : ". Best: " + best + "."), "↺ Play again");
}

/* ---------- Draw ---------- */
function draw() {
  ctx.clearRect(0, 0, W, H);

  // Subtle background grid
  ctx.strokeStyle = "rgba(255,255,255,0.04)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // Bricks
  for (const br of bricks) {
    if (!br.alive) continue;
    ctx.fillStyle = br.color;
    roundRect(br.x, br.y, br.w, br.h, 5);
    ctx.fill();
    if (br.hp > 1) {
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("2×", br.x + br.w / 2, br.y + br.h / 2 + 0.5);
    }
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    roundRect(br.x, br.y, br.w, 6, 3);
    ctx.fill();
  }

  // Power-ups
  for (const p of powerups) {
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color; ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#0b1020";
    ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(p.key, p.x, p.y + 0.5);
  }

  // Particles
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(pt.life * 2, 0);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;

  // Paddle
  const grad = ctx.createLinearGradient(paddle.x, 0, paddle.x + paddle.w, 0);
  grad.addColorStop(0, "#4d96ff"); grad.addColorStop(1, "#6bcb77");
  ctx.fillStyle = grad;
  roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 6);
  ctx.fill();

  // Balls
  for (const b of balls) {
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.beginPath(); ctx.arc(b.x - 2.5, b.y - 2.5, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd93d"; ctx.fill();
  }

  // "Click / Space to launch" hint while a ball is stuck
  if (state === "playing" && balls.some(b => b.stuck)) {
    ctx.fillStyle = "rgba(232,236,244,0.75)";
    ctx.font = "14px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("Press Space or click to launch", W / 2, H - 90);
  }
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

/* ---------- Main loop ---------- */
function loop(t) {
  const dt = Math.min((t - lastTime) / 1000 || 0, 0.033);
  lastTime = t;
  if (state === "playing") update(dt);
  draw();
  rafId = requestAnimationFrame(loop);
}

/* ---------- Controls ---------- */
function launchBall() {
  balls.forEach(b => {
    if (b.stuck) {
      b.stuck = false;
      const a = -Math.PI / 2 + (Math.random() * 0.4 - 0.2);
      const s = Math.hypot(b.dx, b.dy) || ballSpeed;
      b.dx = Math.cos(a) * s; b.dy = Math.sin(a) * s;
    }
  });
}
function startGame() {
  if (state === "over" || state === "ready" && lives <= 0) resetGame();
  if (state === "ready" && balls.length && balls.every(b => b.stuck) && score === 0 && level === 1 && lives === 3 && bricks.every(b => b.alive)) {
    // first serve of a fresh game — nothing special needed
  }
  hideOverlay();
  state = "playing";
  pauseBtn.textContent = "⏸ Pause";
}
function togglePause() {
  if (state === "playing") {
    state = "paused";
    pauseBtn.textContent = "▶ Resume";
    showOverlay("Paused", "Take a breather — your game is waiting.", "▶ Resume");
  } else if (state === "paused") {
    hideOverlay();
    state = "playing";
    pauseBtn.textContent = "⏸ Pause";
  }
}

startBtn.addEventListener("click", () => {
  if (state === "over") resetGame();
  if (state === "paused") { togglePause(); return; }
  startGame();
});
pauseBtn.addEventListener("click", togglePause);
restartBtn.addEventListener("click", () => { resetGame(); hideOverlay(); state = "playing"; pauseBtn.textContent = "⏸ Pause"; });
soundBtn.addEventListener("click", () => {
  soundOn = !soundOn;
  soundBtn.textContent = soundOn ? "🔊 Sound on" : "🔇 Sound off";
});

window.addEventListener("keydown", e => {
  keys[e.key] = true;
  if (e.key === " " || e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
  if (e.key === " ") {
    if (state === "ready" || state === "over") startBtn.click();
    else if (state === "playing") launchBall();
  }
  if (e.key === "p" || e.key === "P") togglePause();
});
window.addEventListener("keyup", e => { keys[e.key] = false; });

function canvasX(clientX) {
  const rect = canvas.getBoundingClientRect();
  return (clientX - rect.left) * (W / rect.width);
}
canvas.addEventListener("mousemove", e => { paddleTargetX = canvasX(e.clientX); });
canvas.addEventListener("mousedown", () => { if (state === "playing") launchBall(); });
canvas.addEventListener("touchstart", e => { e.preventDefault(); paddleTargetX = canvasX(e.touches[0].clientX); if (state === "playing") launchBall(); }, { passive: false });
canvas.addEventListener("touchmove", e => { e.preventDefault(); paddleTargetX = canvasX(e.touches[0].clientX); }, { passive: false });
canvas.addEventListener("touchend", () => { paddleTargetX = null; });

/* ---------- Boot ---------- */
resetGame();
showOverlay("Breakout", "Move the paddle with your mouse, arrow keys, or finger. Break all the bricks to clear the level — each level gets faster.", "▶ Start game");
updateHUD();
requestAnimationFrame(loop);
