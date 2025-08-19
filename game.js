// Asteroid Game - Neon Arena
// Tools: HTML Canvas + Tailwind (CDN) + JavaScript

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  const $score = document.getElementById('score');
  const $lives = document.getElementById('lives');
  const $wave = document.getElementById('wave');
  const $shield = document.getElementById('shield');
  const $start = document.getElementById('start');
  const $startBtn = document.getElementById('startBtn');
  const $pause = document.getElementById('pause');
  const $gameOver = document.getElementById('gameOver');
  const $finalScore = document.getElementById('finalScore');
  const $restartBtn = document.getElementById('restartBtn');
  // Mobile controls
  const $mc = document.getElementById('mobileControls');
  const $btnLeft = document.getElementById('btnLeft');
  const $btnRight = document.getElementById('btnRight');
  const $btnThrust = document.getElementById('btnThrust');
  const $btnFire = document.getElementById('btnFire');
  const $btnPause = document.getElementById('btnPause');
  const $pauseActions = document.getElementById('pauseActions');
  const $resumeBtn = document.getElementById('resumeBtn');
  const $pauseRestartBtn = document.getElementById('pauseRestartBtn');
  const $demoBtnStart = document.getElementById('demoBtnStart');
  const $demoBtnOver = document.getElementById('demoBtnOver');
  const $demoStartOverlay = document.getElementById('demoStartOverlay');
  const $demoStartBtn = document.getElementById('demoStartBtn');
  // Idle-to-demo config
  const IDLE_TO_DEMO_MS = 12000;
  let idleStart = 0;

  // --- Audio (Web Audio API) ---
  const SFX = (() => {
    let ctx = null;
    let master = null;
    let noiseBuffer = null;
    let muted = false;

    function ensure() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.28;
        master.connect(ctx.destination);
        // Build noise buffer
        noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const ch = noiseBuffer.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
    }

    function setMuted(m) {
      ensure();
      muted = !!m;
      if (muted) {
        stopAll();
        if (master) master.gain.value = 0;
      } else {
        if (master) master.gain.value = 0.28;
      }
    }

    function shoot() {
      if (muted) return;
      ensure();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(900, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.12);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.36, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.2);
    }

    function explosion(size = 2) {
      if (muted) return;
      ensure();
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = false;
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(900 + size * 250, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.85, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5 + size * 0.12);
      src.connect(lpf).connect(g).connect(master);
      src.start(t);
      src.stop(t + 1.2);
    }

    let thrustNode = null, thrustGain = null, thrustLPF = null;
    function setThrust(on) {
      if (muted) { if (thrustGain) thrustGain.gain.value = 0; return; }
      ensure();
      const t = ctx.currentTime;
      if (!thrustNode) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer; src.loop = true; src.start();
        const lpf = ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 700;
        const g = ctx.createGain(); g.gain.value = 0.0;
        src.connect(lpf).connect(g).connect(master);
        thrustNode = src; thrustGain = g; thrustLPF = lpf;
      }
      const target = on ? 0.22 : 0.0001;
      thrustGain.gain.cancelScheduledValues(t);
      thrustGain.gain.setTargetAtTime(target, t, 0.06);
      thrustLPF.frequency.setTargetAtTime(on ? 1200 : 600, t, 0.08);
    }

    let ufoOsc = null, ufoGain = null, ufoLFO = null, ufoLFOGain = null;
    function setUfo(on) {
      if (muted) { if (ufoGain) ufoGain.gain.value = 0; return; }
      ensure();
      const ts = ctx.currentTime;
      if (on) {
        if (!ufoOsc) {
          const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 220;
          const g = ctx.createGain(); g.gain.value = 0.0;
          const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 2.0;
          const lg = ctx.createGain(); lg.gain.value = 80; // vibrato depth
          lfo.connect(lg); lg.connect(osc.frequency);
          osc.connect(g).connect(master);
          osc.start(); lfo.start();
          ufoOsc = osc; ufoGain = g; ufoLFO = lfo; ufoLFOGain = lg;
        }
        ufoGain.gain.setTargetAtTime(0.12, ts, 0.2);
      } else if (ufoGain) {
        ufoGain.gain.setTargetAtTime(0.0001, ts, 0.25);
      }
    }

    // Classic Asteroids heartbeat (two alternating beeps) with dynamic tempo
    let beatTimer = 0, beatInterval = 0.9, beatToggle = false;
    function setBeatInterval(sec) { beatInterval = Math.max(0.12, sec); }
    function updateBeat(dt) {
      if (muted) return;
      ensure();
      beatTimer += dt;
      if (beatTimer >= beatInterval) {
        beatTimer -= beatInterval;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator(); osc.type = 'square';
        const g = ctx.createGain();
        const freq = beatToggle ? 440 : 330; beatToggle = !beatToggle;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(0.22, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        osc.connect(g).connect(master);
        osc.start(t); osc.stop(t + 0.12);
      }
    }

    function shieldHit() {
      if (muted) return;
      ensure();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator(); osc.type = 'triangle';
      const g = ctx.createGain();
      osc.frequency.setValueAtTime(620, t);
      osc.frequency.linearRampToValueAtTime(220, t + 0.14);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g).connect(master);
      osc.start(t); osc.stop(t + 0.25);
    }

    function start() { ensure(); }
    function stopAll() { try { setThrust(false); setUfo(false); } catch (_) {} }

    return { start, shoot, explosion, setThrust, setUfo, setBeatInterval, updateBeat, shieldHit, stopAll, setMuted };
  })();

  // Resize canvas
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();
  // Detect touch capability and show mobile controls
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (hasTouch && $mc) $mc.classList.remove('hidden');
  if (hasTouch && $demoBtnStart) $demoBtnStart.classList.remove('hidden');
  if (hasTouch && $demoBtnOver) $demoBtnOver.classList.remove('hidden');
  if (hasTouch && $pauseActions) $pauseActions.classList.remove('hidden');
  // Adjust help text for mobile non-play screens
  if (hasTouch) {
    const mv = document.getElementById('moveHelpVal'); if (mv) mv.textContent = '⟲ ⟳';
    const tv = document.getElementById('thrustHelpVal'); if (tv) tv.textContent = '▲ button';
    const tl = document.getElementById('thrustHelpLine'); if (tl) tl.classList.remove('hidden');
    const sh = document.getElementById('shootHelpVal'); if (sh) sh.textContent = '● button';
    const boostLine = document.getElementById('boostHelpLine'); if (boostLine) boostLine.classList.add('hidden');
    const ph = document.getElementById('pauseHelpVal'); if (ph) ph.textContent = 'Pause button (II)';
  }

  // Utility
  const TAU = Math.PI * 2;
  const rand = (a, b) => Math.random() * (b - a) + a;
  const randi = (a, b) => Math.floor(rand(a, b));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap = (v, max) => (v < 0 ? v + max : v % max);

  class Vec2 {
    constructor(x = 0, y = 0) { this.x = x; this.y = y; }
    add(v) { this.x += v.x; this.y += v.y; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; return this; }
    scale(s) { this.x *= s; this.y *= s; return this; }
    clone() { return new Vec2(this.x, this.y); }
    len() { return Math.hypot(this.x, this.y); }
    norm() { const l = this.len() || 1; this.x/=l; this.y/=l; return this; }
    rot(a) { const c=Math.cos(a), s=Math.sin(a); const x=this.x*c - this.y*s; this.y=this.x*s + this.y*c; this.x=x; return this; }
    static fromAngle(a, m=1) { return new Vec2(Math.cos(a)*m, Math.sin(a)*m); }
  }

  // Game state
  const state = {
    running: false,
    paused: false,
    autoPlay: false,
    score: 0,
    wave: 1,
    lives: 3,
    entities: [],
    particles: [],
    inputs: new Set(),
    bgStars: [],
    spawnCooldown: 0,
    difficulty: 1,
    beatMaxThreat: 0,
  };

  function screenWrap(e) {
    const pad = e.wrapPad || 0;
    if (e.pos.x < -pad) e.pos.x = canvas.width + pad;
    if (e.pos.x > canvas.width + pad) e.pos.x = -pad;
    if (e.pos.y < -pad) e.pos.y = canvas.height + pad;
    if (e.pos.y > canvas.height + pad) e.pos.y = -pad;
  }

  function addScore(v) { state.score += v; $score.textContent = state.score; }
  function setWave(v) { state.wave = v; $wave.textContent = v; }
  function setLives(v) { state.lives = v; $lives.textContent = v; }
  function setShield(p) { $shield.textContent = `${Math.round(clamp(p, 0, 100))}%`; }

  // Particles
  class Particle {
    constructor(x, y, color, life, size, vel) {
      this.pos = new Vec2(x, y);
      this.vel = vel || Vec2.fromAngle(rand(0, TAU), rand(40, 180));
      this.life = life;
      this.maxLife = life;
      this.size = size;
      this.color = color;
    }
    update(dt) {
      this.life -= dt;
      this.pos.add(this.vel.clone().scale(dt));
      screenWrap(this);
      return this.life > 0;
    }
    draw() {
      const t = this.life / this.maxLife;
      ctx.globalAlpha = t;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.pos.x, this.pos.y, this.size * (0.6 + 0.6 * t), 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function burst(x, y, color, count=16, speed=140, life=0.8) {
    for (let i=0;i<count;i++) {
      const v = Vec2.fromAngle(rand(0,TAU), rand(speed*0.5, speed*1.4));
      state.particles.push(new Particle(x,y,color, rand(life*0.6, life*1.2), rand(1,3), v));
    }
  }

  // Bullets
  class Bullet {
    constructor(x, y, angle, speed, color, owner) {
      this.pos = new Vec2(x, y);
      this.vel = Vec2.fromAngle(angle, speed);
      this.life = 1.3;
      this.color = color || '#aaf';
      this.owner = owner;
      this.r = 2.5;
    }
    update(dt) {
      this.life -= dt;
      this.pos.add(this.vel.clone().scale(dt));
      screenWrap(this);
      return this.life > 0;
    }
    draw() {
      ctx.save();
      ctx.translate(this.pos.x, this.pos.y);
      ctx.fillStyle = this.color;
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, this.r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  // Asteroid
  class Asteroid {
    constructor(x, y, size=3) {
      this.pos = new Vec2(x, y);
      this.size = size; // 3 big, 2 medium, 1 small
      const base = 30 * size;
      this.r = base * rand(0.9, 1.2);
      this.vel = Vec2.fromAngle(rand(0, TAU), rand(20, 60 + size * 20));
      this.rot = rand(0, TAU);
      this.rotSpeed = rand(-1, 1) * (0.5 + (4 - size) * 0.2);
      this.shape = this.randomShape();
    }
    randomShape() {
      const pts = [];
      const n = randi(8, 14);
      for (let i=0;i<n;i++) {
        const a = (i / n) * TAU + rand(-0.1, 0.1);
        const r = this.r * rand(0.7, 1.1);
        pts.push([Math.cos(a)*r, Math.sin(a)*r]);
      }
      return pts;
    }
    update(dt) {
      this.pos.add(this.vel.clone().scale(dt));
      this.rot += this.rotSpeed * dt;
      screenWrap(this);
      return true;
    }
    draw() {
      ctx.save();
      ctx.translate(this.pos.x, this.pos.y);
      ctx.rotate(this.rot);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(148,163,184,0.9)';
      ctx.shadowColor = 'rgba(148,163,184,0.6)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      const [x0,y0] = this.shape[0];
      ctx.moveTo(x0, y0);
      for (let i=1;i<this.shape.length;i++) ctx.lineTo(this.shape[i][0], this.shape[i][1]);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Ship base
  class Ship {
    constructor(x, y, palette) {
      this.pos = new Vec2(x, y);
      this.vel = new Vec2();
      this.angle = -Math.PI/2;
      this.thrust = 0;
      this.turn = 0;
      this.cool = 0;
      this.color = palette.main;
      this.glow = palette.glow;
      this.accent = palette.accent;
      this.maxSpeed = 280;
      this.accel = 220;
      this.friction = 0.995;
      this.r = 14;
      this.wrapPad = 16;
      this.shield = 100;
      this.dead = false;
      this.shape = palette.shape;
      this.name = palette.name || 'Ship';
    }
    shoot(bullets, speedMul=1) {
      if (this.cool > 0) return;
      this.cool = 0.15;
      const p = this.pos.clone().add(Vec2.fromAngle(this.angle, this.r + 8));
      const b = new Bullet(p.x, p.y, this.angle, 500 * speedMul + this.vel.len(), this.glow, this);
      bullets.push(b);
      burst(p.x, p.y, this.glow, 6, 120, 0.2);
      SFX.shoot();
    }
    takeDamage(d) {
      this.shield -= d;
      setShield(this.shield);
      burst(this.pos.x, this.pos.y, this.accent, 18, 180, 0.5);
      if (this.shield <= 0) {
        this.dead = true;
        SFX.explosion(3);
      } else {
        SFX.shieldHit();
      }
    }
    update(dt) {
      if (this.cool>0) this.cool -= dt;
      // Physics
      if (this.thrust>0) {
        const acc = Vec2.fromAngle(this.angle, this.accel * this.thrust);
        this.vel.add(acc.scale(dt));
      }
      this.vel.scale(this.friction);
      const speed = this.vel.len();
      if (speed > this.maxSpeed) this.vel.scale(this.maxSpeed / speed);
      this.pos.add(this.vel.clone().scale(dt));
      this.angle += this.turn * 3.2 * dt;
      screenWrap(this);
      this.shield = clamp(this.shield + dt * 4, 0, 100);
      return !this.dead;
    }
    draw() {
      ctx.save();
      ctx.translate(this.pos.x, this.pos.y);
      ctx.rotate(this.angle);
      // Glow
      ctx.shadowColor = this.glow;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.color;
      ctx.fillStyle = this.color + '33';
      ctx.beginPath();
      // shape points
      const pts = this.shape;
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i=1;i<pts.length;i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Thruster
      if (this.thrust>0) {
        const f = 1 + Math.random()*0.4;
        ctx.beginPath();
        ctx.moveTo(-14, -6);
        ctx.lineTo(-20-10*f, 0);
        ctx.lineTo(-14, 6);
        ctx.closePath();
        ctx.fillStyle = this.accent;
        ctx.shadowColor = this.accent;
        ctx.shadowBlur = 20;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Player ship palettes and shapes
  const SHIPS = [
    {
      name: 'Viper',
      main: '#6ee7b7', glow: '#5eead4', accent: '#22d3ee',
      shape: [ [16,0], [-8,-10], [-4,0], [-8,10] ]
    },
    {
      name: 'Raptor',
      main: '#c4b5fd', glow: '#a78bfa', accent: '#f0abfc',
      shape: [ [18,0], [0,-12], [-16,0], [0,12] ]
    },
    {
      name: 'Nova',
      main: '#fca5a5', glow: '#fda4af', accent: '#fdba74',
      shape: [ [16,0], [-6,-10], [-2,-4], [-2,4], [-6,10] ]
    }
  ];

  class Player extends Ship {
    constructor(x, y) {
      super(x, y, SHIPS[randi(0, SHIPS.length)]);
      this.name = 'Player';
      this.autoBrain = 0;
    }
    update(dt, inputs, bullets) {
      this.turn = 0; this.thrust = 0;
      if (state.autoPlay) {
        this.autoBrain -= dt;
        // Choose nearest target among asteroids and AI ships
        let target = null; let bestD = Infinity;
        const consider = (arr) => {
          for (const o of arr) {
            const d = Math.hypot(o.pos.x - this.pos.x, o.pos.y - this.pos.y);
            if (d < bestD) { bestD = d; target = o; }
          }
        };
        consider(asteroids); consider(ais);
        if (!target) {
          // idle drift and occasional spin
          this.thrust = 0.3;
          this.turn = Math.sin(performance.now()*0.001) * 0.3;
        } else {
          // Predict a bit if target is moving
          const to = target.pos.clone().sub(this.pos);
          if (target.vel) to.add(target.vel.clone().scale(0.35));
          const desiredAngle = Math.atan2(to.y, to.x);
          let diff = ((desiredAngle - this.angle + Math.PI) % TAU) - Math.PI;
          this.turn = clamp(diff * 2.2, -1, 1);
          const dist = to.len();
          this.thrust = clamp(1 - dist/900, 0.25, 1.2);
          if (Math.abs(diff) < 0.18 && dist < 800) {
            if (this.autoBrain <= 0) {
              this.shoot(bullets, 1);
              this.autoBrain = rand(0.08, 0.22);
            }
          }
        }
      } else {
        if (inputs.has('ArrowLeft') || inputs.has('KeyA')) this.turn = -1;
        if (inputs.has('ArrowRight') || inputs.has('KeyD')) this.turn = 1;
        if (inputs.has('ArrowUp') || inputs.has('KeyW')) this.thrust = inputs.has('ShiftLeft') || inputs.has('ShiftRight') ? 1.4 : 1;
        if (inputs.has('Space')) this.shoot(bullets);
      }
      return super.update(dt);
    }
  }

  // Simple AI ship
  class AIShip extends Ship {
    constructor(x, y, target) {
      super(x, y, SHIPS[randi(0, SHIPS.length)]);
      this.target = target;
      this.maxSpeed = 250;
      this.brain = 0; // timer
    }
    update(dt, bullets) {
      this.brain -= dt;
      // Seek player with prediction
      const to = this.target.pos.clone().sub(this.pos);
      const predict = this.target.vel.clone().scale(0.4);
      to.add(predict);
      const desiredAngle = Math.atan2(to.y, to.x);
      let diff = ((desiredAngle - this.angle + Math.PI) % TAU) - Math.PI;
      this.turn = clamp(diff * 2.0, -1, 1);
      const dist = to.len();
      this.thrust = clamp(1 - dist/800, 0.2, 1);
      if (Math.abs(diff) < 0.15 && dist < 700) {
        if (this.brain <= 0) {
          this.shoot(bullets, 1);
          this.brain = rand(0.1, 0.4);
        }
      }
      return super.update(dt);
    }
  }

  // Collision helpers
  function circleHit(a, b, rsum) {
    const dx = a.pos.x - b.pos.x; const dy = a.pos.y - b.pos.y;
    return dx*dx + dy*dy <= rsum*rsum;
  }

  // Background stars
  function initStars() {
    state.bgStars.length = 0;
    const count = Math.floor((canvas.width * canvas.height) / 12000);
    for (let i=0;i<count;i++) {
      state.bgStars.push({
        x: Math.random()*canvas.width,
        y: Math.random()*canvas.height,
        z: Math.random()*2 + 0.6,
        c: [ '#0ea5e9', '#22d3ee', '#a78bfa', '#f472b6', '#fde047'][randi(0,5)]
      });
    }
  }
  initStars();

  // Game setup
  let player, bullets, asteroids, ais;
  function resetGame() {
    state.running = true; state.paused = false;
    state.score = 0; state.wave = 1; state.lives = 3; state.particles.length = 0;
    $score.textContent = '0'; $wave.textContent = '1'; $lives.textContent = '3'; setShield(100);
    bullets = []; asteroids = []; ais = [];
    player = new Player(canvas.width/2, canvas.height/2);
    spawnWave(1);
  }

  function spawnWave(w) {
    setWave(w);
    const mobile = (typeof hasTouch !== 'undefined') ? hasTouch : false;
    const bottomPad = mobile ? Math.max(140, canvas.height * 0.18) : 0;

    // Asteroid count tuned for mobile
    const nAst = mobile ? Math.min(4 + Math.ceil(w * 0.8), 8) : Math.min(6 + w, 12);
    for (let i = 0; i < nAst; i++) {
      let attempts = 0;
      let x, y;
      while (true) {
        x = Math.random() * canvas.width;
        y = Math.random() * (canvas.height - bottomPad);
        const nearPlayer = Math.hypot(x - player.pos.x, y - player.pos.y) < 180;
        if (!nearPlayer) break;
        if (++attempts > 50) break;
      }
      asteroids.push(new Asteroid(x, y, randi(2, 4)));
    }

    // AI count tuned for mobile
    const nAI = mobile ? Math.min(1 + Math.floor(w / 2), 2) : Math.min(1 + Math.floor(w / 2), 4);
    for (let i = 0; i < nAI; i++) {
      let x = Math.random() * canvas.width;
      let y = Math.random() * (canvas.height - bottomPad);
      ais.push(new AIShip(x, y, player));
    }

    state.beatMaxThreat = asteroids.length + ais.length;
  }

  // Input
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP') { togglePause(); }
    if (e.code === 'KeyZ') { toggleDemo(); return; }
    state.inputs.add(e.code);
  });
  window.addEventListener('keyup', (e) => state.inputs.delete(e.code));

  // Bind mobile control buttons to synthesize keyboard inputs
  function bindHold(btn, code) {
    if (!btn) return;
    const down = (ev) => { ev.preventDefault(); state.inputs.add(code); };
    const up = (ev) => { ev.preventDefault(); state.inputs.delete(code); };
    btn.addEventListener('touchstart', down, { passive: false });
    btn.addEventListener('touchend', up, { passive: false });
    btn.addEventListener('touchcancel', up, { passive: false });
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('mousedown', down);
    btn.addEventListener('mouseup', up);
    btn.addEventListener('mouseleave', up);
  }
  if (hasTouch) {
    bindHold($btnLeft, 'KeyA');
    bindHold($btnRight, 'KeyD');
    bindHold($btnThrust, 'KeyW');
    bindHold($btnFire, 'Space');
    if ($btnPause) $btnPause.addEventListener('click', () => togglePause());
    if ($resumeBtn) $resumeBtn.addEventListener('click', () => togglePause());
    if ($pauseRestartBtn) $pauseRestartBtn.addEventListener('click', () => { resetGame(); });
    if ($demoBtnStart) $demoBtnStart.addEventListener('click', () => { if (!state.running) toggleDemo(); });
    if ($demoBtnOver) $demoBtnOver.addEventListener('click', () => { if (!state.running) toggleDemo(); });
    if ($demoStartBtn) $demoStartBtn.addEventListener('click', () => {
      if (state.autoPlay) {
        state.autoPlay = false;
        SFX.setMuted(false);
        if ($demoStartOverlay) $demoStartOverlay.classList.add('hidden');
        resetGame();
      }
    });
  }

  function updateMobileUI() {
    if (!hasTouch) return;
    // Show pause button only during active manual play
    const showPause = state.running && !state.paused && !state.autoPlay;
    if ($btnPause) $btnPause.classList.toggle('hidden', !showPause);
    // Show demo start button overlay during demo mode on mobile
    const showDemoStart = state.autoPlay && state.running;
    if ($demoStartOverlay) $demoStartOverlay.classList.toggle('hidden', !showDemoStart);
  }

  // Reset idle timer on any user activity while at game over screen
  function noteActivity() {
    if (!$gameOver.classList.contains('hidden')) idleStart = performance.now();
  }
  window.addEventListener('mousemove', noteActivity, { passive: true });
  window.addEventListener('mousedown', noteActivity, { passive: true });
  window.addEventListener('touchstart', noteActivity, { passive: true });
  window.addEventListener('keydown', noteActivity);

  function toggleDemo() {
    // Activate only when not actively playing a manual game
    if (!state.autoPlay) {
      if (state.running) return; // cannot activate during manual play
      state.autoPlay = true;
      SFX.setMuted(true);
      $start.classList.add('hidden');
      $gameOver.classList.add('hidden');
      resetGame();
    } else {
      // Deactivate demo and return to start screen
      state.autoPlay = false;
      SFX.setMuted(false);
      SFX.stopAll();
      state.running = false;
      $start.classList.remove('hidden');
      $gameOver.classList.add('hidden');
    }
  }

  function togglePause() {
    if (!state.running) return;
    state.paused = !state.paused;
    $pause.classList.toggle('hidden', !state.paused);
    if (state.paused) {
      SFX.setThrust(false);
      SFX.setUfo(false);
    }
  }

  // UI buttons
  $startBtn.addEventListener('click', () => {
    $start.classList.add('hidden');
    SFX.start();
    SFX.setMuted(false);
    state.autoPlay = false;
    resetGame();
  });
  $restartBtn.addEventListener('click', () => {
    $gameOver.classList.add('hidden');
    SFX.start();
    SFX.setMuted(false);
    state.autoPlay = false;
    resetGame();
  });

  // Main loop
  let last = 0;
  function loop(t) {
    requestAnimationFrame(loop);
    if (!state.running || state.paused) {
      // Auto-start demo from Game Over after idle
      if (!state.running && !state.autoPlay && !$gameOver.classList.contains('hidden')) {
        if (!idleStart) idleStart = performance.now();
        if (performance.now() - idleStart >= IDLE_TO_DEMO_MS) {
          toggleDemo();
          idleStart = 0;
        }
      }
      updateMobileUI();
      last = t; return;
    }
    const dt = Math.min((t - last) / 1000, 0.033);
    last = t;
    update(dt);
    draw();
    updateMobileUI();
  }
  requestAnimationFrame(loop);

  function update(dt) {
    // Update entities
    player.update(dt, state.inputs, bullets);
    setShield(player.shield);
    // Continuous sounds
    SFX.setThrust(player.thrust > 0);
    SFX.setUfo(ais.length > 0);
    bullets = bullets.filter(b => b.update(dt));
    asteroids = asteroids.filter(a => a.update(dt));
    ais = ais.filter(a => a.update(dt, bullets));
    state.particles = state.particles.filter(p => p.update(dt));

    // Collisions: bullets vs asteroids
    for (let i=bullets.length-1;i>=0;i--) {
      for (let j=asteroids.length-1;j>=0;j--) {
        if (circleHit(bullets[i], asteroids[j], asteroids[j].r + bullets[i].r)) {
          const a = asteroids[j];
          burst(a.pos.x, a.pos.y, '#94a3b8', 24, 220, 0.6);
          SFX.explosion(a.size);
          addScore(10 * a.size);
          // split
          if (a.size > 1) {
            for (let s=0;s<randi(2,3);s++) {
              const child = new Asteroid(a.pos.x, a.pos.y, a.size-1);
              child.vel = Vec2.fromAngle(rand(0,TAU), rand(40, 110));
              asteroids.push(child);
            }
          }
          asteroids.splice(j,1);
          bullets.splice(i,1);
          break;
        }
      }
    }

    // Bullets vs AI
    for (let i=bullets.length-1;i>=0;i--) {
      for (let k=ais.length-1;k>=0;k--) {
        const a = ais[k];
        if (bullets[i].owner === a) continue;
        if (circleHit(bullets[i], a, a.r + bullets[i].r)) {
          a.takeDamage(40);
          bullets.splice(i,1); break;
        }
      }
    }

    // AI bullets vs player
    for (let i=bullets.length-1;i>=0;i--) {
      if (bullets[i].owner === player) continue;
      if (circleHit(bullets[i], player, player.r + bullets[i].r)) {
        player.takeDamage(30);
        bullets.splice(i,1);
      }
    }

    // Asteroids vs player and AI
    for (let j=asteroids.length-1;j>=0;j--) {
      const a = asteroids[j];
      if (circleHit(a, player, a.r + player.r)) {
        burst(player.pos.x, player.pos.y, player.accent, 28, 240, 0.7);
        player.takeDamage(60);
        // nudge asteroid
        a.vel.add(Vec2.fromAngle(rand(0,TAU), rand(10,40)));
      }
      for (let k=ais.length-1;k>=0;k--) {
        if (circleHit(a, ais[k], a.r + ais[k].r)) {
          ais[k].takeDamage(50);
          a.vel.add(Vec2.fromAngle(rand(0,TAU), rand(10,40)));
        }
      }
    }

    // Clean up dead AI
    for (let i=ais.length-1;i>=0;i--) if (ais[i].dead) {
      burst(ais[i].pos.x, ais[i].pos.y, ais[i].accent, 36, 260, 0.9);
      SFX.explosion(3);
      addScore(150);
      ais.splice(i,1);
    }

    // Player death
    if (player.dead) {
      setLives(state.lives-1);
      if (state.lives <= 0) {
        if (state.autoPlay) {
          resetGame(); // loop demo automatically, no overlays
          return;
        } else {
          gameOver();
          return;
        }
      } else {
        player = new Player(canvas.width/2 + rand(-40,40), canvas.height/2 + rand(-40,40));
        setShield(100);
      }
    }

    // Wave progression
    const remainingThreat = asteroids.length + ais.length;
    if (state.beatMaxThreat && remainingThreat > 0) {
      const ratio = Math.max(0, Math.min(1, remainingThreat / state.beatMaxThreat));
      const interval = 0.18 + 0.72 * ratio; // 0.18s..0.9s
      SFX.setBeatInterval(interval);
      SFX.updateBeat(dt);
    }
    if (remainingThreat === 0) {
      spawnWave(state.wave + 1);
    }
  }

  function gameOver() {
    if (state.autoPlay) { return; }
    state.running = false;
    $finalScore.textContent = state.score;
    $gameOver.classList.remove('hidden');
    SFX.stopAll();
    idleStart = performance.now();
  }

  function drawBackground() {
    // subtle vignette and gradient already on body; draw stars
    ctx.clearRect(0,0,canvas.width, canvas.height);
    for (const s of state.bgStars) {
      const twinkle = 0.6 + Math.sin((performance.now()/1000 + s.x*0.01 + s.y*0.02)) * 0.2;
      ctx.fillStyle = s.c;
      ctx.globalAlpha = 0.5 * twinkle;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.z, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    drawBackground();
    // Soft grid
    ctx.save();
    ctx.strokeStyle = 'rgba(30,41,59,0.35)';
    ctx.lineWidth = 1;
    const grid = 80; const offx = (performance.now()*0.02) % grid;
    const offy = (performance.now()*0.015) % grid;
    for (let x=-grid; x<canvas.width+grid; x+=grid) {
      ctx.beginPath(); ctx.moveTo(x+offx,0); ctx.lineTo(x+offx,canvas.height); ctx.stroke();
    }
    for (let y=-grid; y<canvas.height+grid; y+=grid) {
      ctx.beginPath(); ctx.moveTo(0,y+offy); ctx.lineTo(canvas.width,y+offy); ctx.stroke();
    }
    ctx.restore();

    // Entities
    for (const a of asteroids) a.draw();
    for (const b of bullets) b.draw();
    for (const a of ais) a.draw();
    player.draw();
    for (const p of state.particles) p.draw();

    // Edge glow frame
    const grad = ctx.createLinearGradient(0,0,canvas.width,0);
    grad.addColorStop(0, 'rgba(20,184,166,0.2)');
    grad.addColorStop(0.5, 'rgba(99,102,241,0.2)');
    grad.addColorStop(1, 'rgba(236,72,153,0.2)');
    ctx.strokeStyle = grad; ctx.lineWidth = 4; ctx.strokeRect(2,2,canvas.width-4, canvas.height-4);
  }
})();
