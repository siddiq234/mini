(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;

  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const levelEl = document.getElementById('level');
  const livesEl = document.getElementById('lives');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const startBtn = document.getElementById('startBtn');
  const soundBtn = document.getElementById('soundBtn');
  const pauseBtn = document.getElementById('pauseBtn');

  // ---------- state ----------
  const BEST_KEY = 'breakout-best-score';
  let best = Number(localStorage.getItem(BEST_KEY) || 0);
  let score = 0, level = 1, lives = 3;
  let state = 'menu'; // menu | serving | playing | paused | levelclear | gameover
  let soundOn = true;
  let raf = null, lastTime = 0;

  bestEl.textContent = best;

  // ---------- audio (tiny WebAudio bleeps, no files) ----------
  let audioCtx = null;
  function beep(freq, dur = 0.07, type = 'square', vol = 0.05) {
    if (!soundOn) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      o.connect(g).connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    } catch (e) { /* audio unavailable — play silent */ }
  }
  const sfx = {
    paddle: () => beep(220, 0.06, 'square', 0.05),
    wall: () => beep(160, 0.05, 'square', 0.04),
    brick: () => beep(520, 0.06, 'triangle', 0.06),
    power: () => { beep(660, 0.08, 'sine', 0.06); setTimeout(() => beep(880, 0.1, 'sine', 0.06), 70); },
    lose: () => { beep(300, 0.15, 'sawtooth', 0.05); setTimeout(() => beep(180, 0.25, 'sawtooth', 0.05), 120); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.12, 'triangle', 0.06), i * 100)),
  };

  // ---------- entities ----------
  const paddle = { w: 110, h: 14, x: (W - 110) / 2, y: H - 34, speed: 620, wideUntil: 0 };
  let balls = [];
  let bricks = [];
  let particles = [];
  let powerups = [];

  const ROW_COLORS = ['#ff5d8f', '#ff8a5d', '#ffb84d', '#4de3c2', '#5da8ff', '#b78cff'];
  const BRICK = { w: 62, h: 22, gap: 8, top: 64 };

  function buildLevel(n) {
    bricks = [];
    const rows = Math.min(4 + n, 8);
    const cols = 9;
    const totalW = cols * BRICK.w + (cols - 1) * BRICK.gap;
    const x0 = (W - totalW) / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Higher levels: skip a few bricks to make fun patterns
        if (n > 1 && (r + c) % (7 - Math.min(n, 4)) === 0 && r > 1) continue;
        const hp = r === 0 ? 2 : 1; // top row is tougher
        bricks.push({
          x: x0 + c * (BRICK.w + BRICK.gap),
          y: BRICK.top + r * (BRICK.h + BRICK.gap),
          w: BRICK.w, h: BRICK.h,
          color: ROW_COLORS[r % ROW_COLORS.length],
          hp, maxHp: hp,
          points: (rows - r) * 10,
        });
      }
    }
  }

  function resetBall() {
    balls = [{
      x: paddle.x + paddle.w / 2, y: paddle.y - 10,
      vx: 0, vy: 0, r: 8, stuck: true,
    }];
  }

  function launchBall() {
    const b = balls.find(b => b.stuck);
    if (!b) return;
    const speed = 380 + level * 22;
    const angle = (Math.random() * 0.6 - 0.3) - Math.PI / 2;
    b.vx = Math.cos(angle) * speed;
    b.vy = Math.sin(angle) * speed;
    b.stuck = false;
    beep(440, 0.06, 'sine', 0.05);
  }

  function startGame() {
    score = 0; level = 1; lives = 3;
    paddle.w = 110; paddle.wideUntil = 0;
    powerups = []; particles = [];
    buildLevel(level);
    resetBall();
    updateHUD();
    hideOverlay();
    state = 'serving';
    loop();
  }

  function nextLevel() {
    level++;
    paddle.w = 110; paddle.wideUntil = 0;
    powerups = [];
    buildLevel(level);
    resetBall();
    updateHUD();
    state = 'serving';
    showOverlay('Level ' + level, 'Nice work! The bricks are faster and tougher now. Press Start to keep smashing.', '▶ Start level ' + level);
  }

  function gameOver(win) {
    state = 'gameover';
    if (score > best) { best = score; localStorage.setItem(BEST_KEY, String(best)); }
    updateHUD();
    if (win) { sfx.win(); showOverlay('You win! 🏆', 'You cleared every level — final score ' + score + '. Best: ' + best + '.', '↻ Play again'); }
    else { sfx.lose(); showOverlay('Game over', 'Final score: ' + score + ' · Best: ' + best + '. The ball got past you — give it another go!', '↻ Play again'); }
  }

  // ---------- helpers ----------
  function updateHUD() {
    scoreEl.textContent = score;
    bestEl.textContent = best;
    levelEl.textContent = level;
    livesEl.textContent = '●'.repeat(Math.max(lives, 0)) + '○'.repeat(Math.max(3 - lives, 0));
  }

  function showOverlay(title, text, btnLabel) {
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    startBtn.textContent = btnLabel;
    overlay.classList.remove('hidden');
  }
  function hideOverlay() { overlay.classList.add('hidden'); }

  function spawnParticles(x, y, color, n = 12) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 180;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.3, max: 0.8, color, size: 2 + Math.random() * 3 });
    }
  }

  function maybeDropPowerup(x, y) {
    if (Math.random() > 0.22) return;
    const kind = Math.random() < 0.5 ? 'wide' : 'multi';
    powerups.push({ x, y, vy: 130, kind, r: 11 });
  }

  function applyPowerup(kind) {
    sfx.power();
    if (kind === 'wide') {
      paddle.w = 170;
      paddle.wideUntil = performance.now() + 10000;
      showToast('Wide paddle!');
    } else {
      const src = balls[0];
      if (src && balls.length < 3) {
        for (const a of [-0.5, 0.5]) {
          const sp = Math.hypot(src.vx, src.vy) || 380;
          balls.push({ x: src.x, y: src.y, vx: Math.sin(a) * sp, vy: -Math.abs(Math.cos(a) * sp), r: 8, stuck: false });
        }
      }
      showToast('Multi-ball!');
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    // tiny floating label drawn on canvas via particles list trick: reuse overlay text area
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {}, 0);
    // Drawn in render(): store as transient message
    toast = { msg, until: performance.now() + 1200 };
  }
  let toast = null;

  // ---------- input ----------
  const keys = {};
  window.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (e.key === ' ' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.preventDefault();
    if (e.key === ' ') {
      if (state === 'serving') { launchBall(); state = 'playing'; }
      else if (state === 'menu' || state === 'gameover') startGame();
    }
    if (e.key.toLowerCase() === 'p') togglePause();
  });
  window.addEventListener('keyup', (e) => { keys[e.key] = false; });

  function pointerX(clientX) {
    const rect = canvas.getBoundingClientRect();
    return (clientX - rect.left) * (W / rect.width);
  }
  canvas.addEventListener('mousemove', (e) => {
    if (state !== 'playing' && state !== 'serving') return;
    paddle.x = clamp(pointerX(e.clientX) - paddle.w / 2, 0, W - paddle.w);
  });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (state !== 'playing' && state !== 'serving') return;
    paddle.x = clamp(pointerX(e.touches[0].clientX) - paddle.w / 2, 0, W - paddle.w);
  }, { passive: false });
  canvas.addEventListener('click', () => {
    if (state === 'serving') { launchBall(); state = 'playing'; }
  });

  function togglePause() {
    if (state === 'playing') { state = 'paused'; showOverlay('Paused', 'Take a breather — your game is waiting.', '▶ Resume'); pauseBtn.textContent = '▶'; }
    else if (state === 'paused') { hideOverlay(); state = 'playing'; pauseBtn.textContent = '⏸'; }
  }

  startBtn.addEventListener('click', () => {
    if (state === 'menu' || state === 'gameover') startGame();
    else if (state === 'paused') togglePause();
    else if (state === 'levelclear') nextLevel();
    else if (state === 'serving') { launchBall(); state = 'playing'; hideOverlay(); }
  });
  pauseBtn.addEventListener('click', togglePause);
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? '🔊' : '🔇';
  });

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // ---------- update ----------
  function update(dt) {
    // keyboard paddle
    if (keys['ArrowLeft'] || keys['a']) paddle.x -= paddle.speed * dt;
    if (keys['ArrowRight'] || keys['d']) paddle.x += paddle.speed * dt;
    paddle.x = clamp(paddle.x, 0, W - paddle.w);

    if (paddle.wideUntil && performance.now() > paddle.wideUntil) { paddle.w = 110; paddle.wideUntil = 0; }

    for (const b of balls) {
      if (b.stuck) { b.x = paddle.x + paddle.w / 2; b.y = paddle.y - 10; continue; }
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); sfx.wall(); }
      if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx); sfx.wall(); }
      if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); sfx.wall(); }

      // paddle
      if (b.vy > 0 && b.y + b.r >= paddle.y && b.y - b.r <= paddle.y + paddle.h &&
          b.x >= paddle.x - b.r && b.x <= paddle.x + paddle.w + b.r) {
        const hit = clamp((b.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2), -1, 1);
        const speed = Math.hypot(b.vx, b.vy);
        const angle = hit * (Math.PI / 3); // up to 60°
        b.vx = Math.sin(angle) * speed;
        b.vy = -Math.abs(Math.cos(angle) * speed);
        b.y = paddle.y - b.r;
        sfx.paddle();
      }

      // bricks
      for (let i = bricks.length - 1; i >= 0; i--) {
        const br = bricks[i];
        if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
          // bounce off the side hit least
          const overlapL = (b.x + b.r) - br.x, overlapR = (br.x + br.w) - (b.x - b.r);
          const overlapT = (b.y + b.r) - br.y, overlapB = (br.y + br.h) - (b.y - b.r);
          const minX = Math.min(overlapL, overlapR), minY = Math.min(overlapT, overlapB);
          if (minX < minY) b.vx = overlapL < overlapR ? -Math.abs(b.vx) : Math.abs(b.vx);
          else b.vy = overlapT < overlapB ? -Math.abs(b.vy) : Math.abs(b.vy);

          br.hp--;
          score += 5;
          if (br.hp <= 0) {
            score += br.points;
            spawnParticles(br.x + br.w / 2, br.y + br.h / 2, br.color);
            maybeDropPowerup(br.x + br.w / 2, br.y + br.h / 2);
            bricks.splice(i, 1);
            sfx.brick();
          } else {
            sfx.brick();
          }
          updateHUD();
          break;
        }
      }
    }

    balls = balls.filter(b => b.y - b.r < H + 40);
    if (balls.length === 0) {
      lives--;
      updateHUD();
      if (lives <= 0) { gameOver(false); return; }
      sfx.lose();
      resetBall();
      state = 'serving';
      showOverlay('Ball lost!', 'Lives left: ' + lives + '. Press Start to serve again.', '▶ Serve ball');
      return;
    }

    // power-ups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.y += p.vy * dt;
      if (p.y > paddle.y && p.y < paddle.y + paddle.h + 14 && p.x > paddle.x && p.x < paddle.x + paddle.w) {
        applyPowerup(p.kind);
        powerups.splice(i, 1);
      } else if (p.y > H) powerups.splice(i, 1);
    }

    // particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 300 * dt; pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    if (bricks.length === 0) {
      score += 100 * level;
      updateHUD();
      state = 'levelclear';
      showOverlay('Level ' + level + ' cleared! 🎉', 'Bonus +' + (100 * level) + ' points. Score: ' + score + '.', '▶ Next level');
      sfx.win();
    }
  }

  // ---------- render ----------
  function render() {
    ctx.clearRect(0, 0, W, H);

    // background stars
    ctx.fillStyle = '#12142b';
    ctx.fillRect(0, 0, W, H);

    // bricks
    for (const br of bricks) {
      ctx.fillStyle = br.color;
      roundRect(br.x, br.y, br.w, br.h, 5);
      ctx.fill();
      if (br.hp > 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        roundRect(br.x + 4, br.y + 4, br.w - 8, 5, 3);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      roundRect(br.x, br.y, br.w, br.h, 5);
      ctx.stroke();
    }

    // power-ups
    for (const p of powerups) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.kind === 'wide' ? '#4de3c2' : '#ffb84d';
      ctx.fill();
      ctx.fillStyle = '#12142b';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(p.kind === 'wide' ? 'W' : '×2', p.x, p.y + 0.5);
    }

    // paddle
    const grad = ctx.createLinearGradient(paddle.x, 0, paddle.x + paddle.w, 0);
    grad.addColorStop(0, '#ff5d8f'); grad.addColorStop(1, '#ff8a5d');
    ctx.fillStyle = grad;
    roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 7);
    ctx.fill();

    // balls
    for (const b of balls) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 2; ctx.stroke();
    }

    // particles
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(pt.life / pt.max, 0);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // toast
    if (toast && performance.now() < toast.until) {
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#4de3c2';
      ctx.fillText(toast.msg, W / 2, H - 90);
    } else if (toast) toast = null;

    // serving hint
    if (state === 'serving') {
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#9aa3c7';
      ctx.fillText('Press Space or click to launch the ball', W / 2, H - 70);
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

  // ---------- main loop ----------
  function loop(t = 0) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min((t - lastTime) / 1000 || 0, 0.033);
    lastTime = t;
    if (state === 'playing' || state === 'serving') update(dt);
    render();
  }

  // init
  buildLevel(1);
  resetBall();
  updateHUD();
  showOverlay('Breakout', 'Move the paddle with your mouse, arrow keys, or finger. Break all the bricks to clear the level — grab falling power-ups for a wider paddle or multi-ball.', '▶ Start game');
  loop();
})();
