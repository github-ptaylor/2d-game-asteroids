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

  // Resize canvas
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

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
    score: 0,
    wave: 1,
    lives: 3,
    entities: [],
    particles: [],
    inputs: new Set(),
    bgStars: [],
    spawnCooldown: 0,
    difficulty: 1,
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
  function setShield(p) { $shield.textContent = `${Math.round(p)}%`; }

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
    }
    takeDamage(d) {
      this.shield -= d;
      setShield(this.shield);
      burst(this.pos.x, this.pos.y, this.accent, 18, 180, 0.5);
      if (this.shield <= 0) {
        this.dead = true;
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
    }
    update(dt, inputs, bullets) {
      this.turn = 0; this.thrust = 0;
      if (inputs.has('ArrowLeft') || inputs.has('KeyA')) this.turn = -1;
      if (inputs.has('ArrowRight') || inputs.has('KeyD')) this.turn = 1;
      if (inputs.has('ArrowUp') || inputs.has('KeyW')) this.thrust = inputs.has('ShiftLeft') || inputs.has('ShiftRight') ? 1.4 : 1;
      if (inputs.has('Space')) this.shoot(bullets);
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
    const nAst = Math.min(6 + w, 12);
    for (let i=0;i<nAst;i++) {
      let x = Math.random() * canvas.width;
      let y = Math.random() * canvas.height;
      if (Math.hypot(x - player.pos.x, y - player.pos.y) < 180) { i--; continue; }
      asteroids.push(new Asteroid(x, y, randi(2,4)));
    }
    const nAI = Math.min(1 + Math.floor(w/2), 4);
    for (let i=0;i<nAI;i++) {
      let x = Math.random() * canvas.width;
      let y = Math.random() * canvas.height;
      ais.push(new AIShip(x, y, player));
    }
  }

  // Input
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP') { togglePause(); }
    state.inputs.add(e.code);
  });
  window.addEventListener('keyup', (e) => state.inputs.delete(e.code));

  function togglePause() {
    if (!state.running) return;
    state.paused = !state.paused;
    $pause.classList.toggle('hidden', !state.paused);
  }

  // UI buttons
  $startBtn.addEventListener('click', () => {
    $start.classList.add('hidden');
    resetGame();
  });
  $restartBtn.addEventListener('click', () => {
    $gameOver.classList.add('hidden');
    resetGame();
  });

  // Main loop
  let last = 0;
  function loop(t) {
    requestAnimationFrame(loop);
    if (!state.running || state.paused) { last = t; return; }
    const dt = Math.min((t - last) / 1000, 0.033);
    last = t;
    update(dt);
    draw();
  }
  requestAnimationFrame(loop);

  function update(dt) {
    // Update entities
    player.update(dt, state.inputs, bullets);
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
      addScore(150);
      ais.splice(i,1);
    }

    // Player death
    if (player.dead) {
      setLives(state.lives-1);
      if (state.lives <= 0) {
        gameOver();
        return;
      } else {
        player = new Player(canvas.width/2 + rand(-40,40), canvas.height/2 + rand(-40,40));
      }
    }

    // Wave progression
    const remainingThreat = asteroids.length + ais.length;
    if (remainingThreat === 0) {
      spawnWave(state.wave + 1);
    }
  }

  function gameOver() {
    state.running = false;
    $finalScore.textContent = state.score;
    $gameOver.classList.remove('hidden');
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

