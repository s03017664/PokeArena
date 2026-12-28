/**
 * PokeArena v2.0 — 6 Dynamic Console-Grade Animated Battle Arenas (60fps Canvas Engine)
 * 1. stadium   : 🏟️ 冠軍聯盟競技場（聚光燈＋觀眾席光海）
 * 2. volcano   : 🌋 火山熔岩道館（飄浮火星＋熔岩熱浪）
 * 3. waterfall : 🌊 碧海瀑布秘境（水波反光＋水霧）
 * 4. forest    : 🌲 翠綠古代森林（陽光穿葉＋飄浮樹葉）
 * 5. glacier   : ❄️ 極光冰川雪原（流動極光＋飄雪）
 * 6. cosmos    : 🌌 宇宙星辰殿堂（星雲粒子＋神獸決戰氛圍）
 */

export const ARENA_SCENES = [
  {
    id: 'stadium',
    icon: '🏟️',
    name: '冠軍聯盟競技場',
    shortName: '競技場',
    subtitle: '聚光燈 · 觀眾席光海',
    accent: '#38bdf8',
    accentSecondary: '#f59e0b',
    previewGrad: 'linear-gradient(135deg, #1d4ed8 0%, #0f172a 55%, #b45309 100%)'
  },
  {
    id: 'volcano',
    icon: '🌋',
    name: '火山熔岩道館',
    shortName: '熔岩道館',
    subtitle: '飄浮火星 · 熔岩熱浪',
    accent: '#fb923c',
    accentSecondary: '#ef4444',
    previewGrad: 'linear-gradient(135deg, #7c2d12 0%, #dc2626 55%, #f59e0b 100%)'
  },
  {
    id: 'waterfall',
    icon: '🌊',
    name: '碧海瀑布秘境',
    shortName: '碧海瀑布',
    subtitle: '水波反光 · 清涼水霧',
    accent: '#22d3ee',
    accentSecondary: '#0284c7',
    previewGrad: 'linear-gradient(135deg, #0369a1 0%, #0d9488 55%, #38bdf8 100%)'
  },
  {
    id: 'forest',
    icon: '🌲',
    name: '翠綠古代森林',
    shortName: '古代森林',
    subtitle: '陽光穿葉 · 飄浮樹葉',
    accent: '#4ade80',
    accentSecondary: '#facc15',
    previewGrad: 'linear-gradient(135deg, #14532d 0%, #15803d 55%, #84cc16 100%)'
  },
  {
    id: 'glacier',
    icon: '❄️',
    name: '極光冰川雪原',
    shortName: '極光冰川',
    subtitle: '流動極光 · 紛飛飄雪',
    accent: '#67e8f9',
    accentSecondary: '#a78bfa',
    previewGrad: 'linear-gradient(135deg, #0f172a 0%, #0e7490 50%, #6366f1 100%)'
  },
  {
    id: 'cosmos',
    icon: '🌌',
    name: '宇宙星辰殿堂',
    shortName: '星辰殿堂',
    subtitle: '星雲粒子 · 神獸決戰',
    accent: '#c084fc',
    accentSecondary: '#fde047',
    previewGrad: 'linear-gradient(135deg, #1e1b4b 0%, #581c87 55%, #0f172a 100%)'
  }
];

export class BattleSceneEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sceneId = 'stadium';
    this.particles = [];
    this.crowdLights = [];
    this.stars = [];
    this.shootingStars = [];
    this.rafId = null;
    this.startTime = performance.now();
    this.width = 640;
    this.height = 320;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this._resizeObserver = null;
    this._bindResize();
    this.setScene('stadium');
    this.start();
  }

  _bindResize() {
    const syncSize = () => {
      if (!this.canvas || !this.canvas.parentElement) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width));
      const h = Math.max(180, Math.round(rect.height));
      if (w !== this.width || h !== this.height) {
        this.width = w;
        this.height = h;
        this.canvas.width = Math.round(w * this.dpr);
        this.canvas.height = Math.round(h * this.dpr);
        this._seedSceneAssets();
      }
    };
    syncSize();
    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(syncSize);
      this._resizeObserver.observe(this.canvas.parentElement);
    }
    window.addEventListener('resize', syncSize);
  }

  setScene(sceneId) {
    if (!ARENA_SCENES.some((s) => s.id === sceneId)) sceneId = 'stadium';
    this.sceneId = sceneId;
    this._seedSceneAssets();
  }

  _seedSceneAssets() {
    const W = this.width;
    const H = this.height;
    this.particles = [];
    this.crowdLights = [];
    this.stars = [];
    this.shootingStars = [];

    if (this.sceneId === 'stadium') {
      const palette = ['#38bdf8', '#f43f5e', '#facc15', '#a855f7', '#4ade80', '#ffffff'];
      for (let i = 0; i < 85; i++) {
        this.crowdLights.push({
          x: Math.random() * W,
          y: H * (0.28 + Math.random() * 0.28),
          r: 1.4 + Math.random() * 2.2,
          color: palette[i % palette.length],
          phase: Math.random() * Math.PI * 2,
          speed: 1.8 + Math.random() * 3.2
        });
      }
      for (let i = 0; i < 28; i++) {
        this.particles.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 1 + Math.random() * 2,
          vx: (Math.random() - 0.5) * 0.25,
          vy: -0.2 - Math.random() * 0.45,
          alpha: 0.25 + Math.random() * 0.5
        });
      }
    } else if (this.sceneId === 'volcano') {
      for (let i = 0; i < 55; i++) {
        this.particles.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 1.5 + Math.random() * 3.2,
          vx: (Math.random() - 0.5) * 0.9,
          vy: -0.7 - Math.random() * 1.6,
          hue: 15 + Math.random() * 35,
          life: Math.random()
        });
      }
    } else if (this.sceneId === 'waterfall') {
      for (let i = 0; i < 48; i++) {
        this.particles.push({
          x: Math.random() * W,
          y: H * (0.55 + Math.random() * 0.45),
          r: 2 + Math.random() * 6,
          vx: (Math.random() - 0.5) * 0.6,
          vy: -0.35 - Math.random() * 0.8,
          alpha: 0.15 + Math.random() * 0.35
        });
      }
    } else if (this.sceneId === 'forest') {
      for (let i = 0; i < 36; i++) {
        this.particles.push({
          x: Math.random() * W,
          y: Math.random() * H,
          size: 4 + Math.random() * 6,
          vx: 0.35 + Math.random() * 0.55,
          vy: 0.3 + Math.random() * 0.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.05,
          isFirefly: i % 3 === 0,
          phase: Math.random() * Math.PI * 2
        });
      }
    } else if (this.sceneId === 'glacier') {
      for (let i = 0; i < 65; i++) {
        this.particles.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 1.2 + Math.random() * 2.8,
          vx: -0.3 + Math.random() * 0.8,
          vy: 0.55 + Math.random() * 1.2,
          phase: Math.random() * Math.PI * 2
        });
      }
    } else if (this.sceneId === 'cosmos') {
      for (let i = 0; i < 95; i++) {
        this.stars.push({
          x: Math.random() * W,
          y: Math.random() * H * 0.85,
          r: 0.7 + Math.random() * 2.1,
          phase: Math.random() * Math.PI * 2,
          speed: 1.2 + Math.random() * 3.0,
          tint: i % 5 === 0 ? '#fde047' : (i % 3 === 0 ? '#93c5fd' : '#ffffff')
        });
      }
      for (let i = 0; i < 3; i++) {
        this.shootingStars.push({
          x: Math.random() * W,
          y: Math.random() * H * 0.35,
          vx: 4.5 + Math.random() * 3,
          vy: 2.0 + Math.random() * 1.5,
          len: 35 + Math.random() * 40,
          cooldown: Math.random() * 260
        });
      }
    }
  }

  start() {
    if (this.rafId) return;
    const loop = (now) => {
      const t = (now - this.startTime) * 0.001;
      this._render(t);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _drawBattlePlatforms(ctx, W, H, t, leftGlow, rightGlow, ringColor) {
    // Ground perspective horizon floor
    const floorY = H * 0.64;

    // P1 Platform Ring (Left)
    const drawPad = (cx, cy, rx, ry, glowHex) => {
      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy, rx * 0.08, cx, cy, rx);
      grad.addColorStop(0, glowHex);
      grad.addColorStop(0.68, 'rgba(15, 23, 42, 0.32)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(t * 2.5);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.78, ry * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    drawPad(W * 0.25, floorY + H * 0.14, W * 0.21, H * 0.11, leftGlow);
    drawPad(W * 0.75, floorY + H * 0.14, W * 0.21, H * 0.11, rightGlow);

    // Center League Pokeball Arena Circle
    ctx.save();
    ctx.strokeStyle = ringColor;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(W * 0.5, floorY + H * 0.14, W * 0.14, H * 0.09, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W * 0.36, floorY + H * 0.14);
    ctx.lineTo(W * 0.64, floorY + H * 0.14);
    ctx.stroke();
    ctx.restore();
  }

  _render(t) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, W, H);

    switch (this.sceneId) {
      case 'volcano':
        this._renderVolcano(ctx, W, H, t);
        break;
      case 'waterfall':
        this._renderWaterfall(ctx, W, H, t);
        break;
      case 'forest':
        this._renderForest(ctx, W, H, t);
        break;
      case 'glacier':
        this._renderGlacier(ctx, W, H, t);
        break;
      case 'cosmos':
        this._renderCosmos(ctx, W, H, t);
        break;
      case 'stadium':
      default:
        this._renderStadium(ctx, W, H, t);
        break;
    }

    ctx.restore();
  }

  _renderStadium(ctx, W, H, t) {
    // Rich champion arena night gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0c1a3a');
    sky.addColorStop(0.45, '#172554');
    sky.addColorStop(0.65, '#0f172a');
    sky.addColorStop(1, '#090d1a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Stadium tiered stands silhouette
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.25);
    ctx.quadraticCurveTo(W * 0.5, H * 0.17, W, H * 0.25);
    ctx.lineTo(W, H * 0.62);
    ctx.lineTo(0, H * 0.62);
    ctx.closePath();
    ctx.fill();

    // Sweeping Volumetric Spotlights
    const beams = [
      { ox: W * 0.12, angle: 0.35 + Math.sin(t * 0.8) * 0.22, color: 'rgba(56, 189, 248, 0.20)' },
      { ox: W * 0.88, angle: -0.35 + Math.cos(t * 0.75) * 0.22, color: 'rgba(244, 63, 94, 0.20)' },
      { ox: W * 0.5,  angle: Math.sin(t * 0.55) * 0.34, color: 'rgba(250, 204, 21, 0.14)' }
    ];
    beams.forEach((b) => {
      ctx.save();
      ctx.translate(b.ox, -10);
      ctx.rotate(b.angle);
      const beamGrad = ctx.createLinearGradient(0, 0, 0, H * 1.1);
      beamGrad.addColorStop(0, b.color);
      beamGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(14, 0);
      ctx.lineTo(W * 0.18, H * 1.15);
      ctx.lineTo(-W * 0.18, H * 1.15);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // Cheering Audience Lightstick Sea
    this.crowdLights.forEach((cl) => {
      const pulse = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * cl.speed + cl.phase));
      ctx.globalAlpha = pulse * 0.85;
      ctx.fillStyle = cl.color;
      ctx.beginPath();
      ctx.arc(cl.x, cl.y, cl.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Illuminated Arena Field Deck
    const deckGrad = ctx.createLinearGradient(0, H * 0.58, 0, H);
    deckGrad.addColorStop(0, '#1e3a5f');
    deckGrad.addColorStop(0.25, '#0f2744');
    deckGrad.addColorStop(1, '#091426');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(0, H * 0.58, W, H * 0.42);

    // Bright stadium horizon rim line
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.58);
    ctx.lineTo(W, H * 0.58);
    ctx.stroke();

    this._drawBattlePlatforms(ctx, W, H, t, 'rgba(56, 189, 248, 0.40)', 'rgba(244, 63, 94, 0.40)', '#7dd3fc');

    // Floating spotlight dust motes
    this.particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.y < -10) { p.y = H + 5; p.x = Math.random() * W; }
      ctx.fillStyle = `rgba(254, 240, 138, ${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  _renderVolcano(ctx, W, H, t) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1c0a0a');
    bg.addColorStop(0.45, '#5c140e');
    bg.addColorStop(0.7, '#9a1c15');
    bg.addColorStop(1, '#260908');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Volcanic Mountain Silhouettes
    ctx.fillStyle = '#290d0b';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.62);
    ctx.lineTo(W * 0.16, H * 0.34);
    ctx.lineTo(W * 0.32, H * 0.52);
    ctx.lineTo(W * 0.52, H * 0.22);
    ctx.lineTo(W * 0.68, H * 0.50);
    ctx.lineTo(W * 0.86, H * 0.30);
    ctx.lineTo(W, H * 0.60);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Glowing Magma Core & Lava Rivers
    const pulse = 0.72 + 0.28 * Math.sin(t * 3.1);
    const lavaGrad = ctx.createLinearGradient(0, H * 0.58, 0, H);
    lavaGrad.addColorStop(0, `rgba(251, 146, 60, ${0.42 * pulse})`);
    lavaGrad.addColorStop(0.5, `rgba(239, 68, 68, ${0.32 * pulse})`);
    lavaGrad.addColorStop(1, '#1a0707');
    ctx.fillStyle = lavaGrad;
    ctx.fillRect(0, H * 0.58, W, H * 0.42);

    // Flowing lava veins
    ctx.save();
    ctx.strokeStyle = `rgba(253, 224, 71, ${0.45 * pulse})`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const yBase = H * (0.66 + i * 0.1);
      ctx.beginPath();
      for (let x = 0; x <= W; x += 24) {
        const y = yBase + Math.sin(x * 0.02 + t * 2 + i) * 5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    this._drawBattlePlatforms(ctx, W, H, t, 'rgba(251, 146, 60, 0.48)', 'rgba(239, 68, 68, 0.48)', '#fdba74');

    // Rising Ember Sparks
    this.particles.forEach((p) => {
      p.x += p.vx + Math.sin(t * 3 + p.y * 0.05) * 0.35;
      p.y += p.vy;
      if (p.y < -8) {
        p.y = H + 8;
        p.x = Math.random() * W;
      }
      ctx.fillStyle = `hsla(${p.hue}, 100%, 64%, 0.88)`;
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.shadowBlur = 0;
  }

  _renderWaterfall(ctx, W, H, t) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#082f49');
    bg.addColorStop(0.42, '#0e7490');
    bg.addColorStop(0.62, '#0369a1');
    bg.addColorStop(1, '#082032');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Twin Emerald Cliff Walls
    ctx.fillStyle = '#0b3b3c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W * 0.34, 0);
    ctx.lineTo(W * 0.28, H * 0.62);
    ctx.lineTo(0, H * 0.62);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(W, 0);
    ctx.lineTo(W * 0.66, 0);
    ctx.lineTo(W * 0.72, H * 0.62);
    ctx.lineTo(W, H * 0.62);
    ctx.closePath();
    ctx.fill();

    // Cascading Waterfall Curtain
    const wfGrad = ctx.createLinearGradient(0, 0, 0, H * 0.64);
    wfGrad.addColorStop(0, 'rgba(186, 230, 253, 0.75)');
    wfGrad.addColorStop(1, 'rgba(56, 189, 248, 0.32)');
    ctx.fillStyle = wfGrad;
    ctx.fillRect(W * 0.33, 0, W * 0.34, H * 0.63);

    // Animated falling water streaks
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const x = W * (0.35 + (i / 13) * 0.30);
      const offset = ((t * 140 + i * 37) % (H * 0.62));
      ctx.beginPath();
      ctx.moveTo(x, offset - 26);
      ctx.lineTo(x, offset + 18);
      ctx.stroke();
    }

    // Sunlit Shimmering Lagoon Floor
    const waterFloor = ctx.createLinearGradient(0, H * 0.60, 0, H);
    waterFloor.addColorStop(0, '#0284c7');
    waterFloor.addColorStop(1, '#082f49');
    ctx.fillStyle = waterFloor;
    ctx.fillRect(0, H * 0.60, W, H * 0.40);

    // Horizontal water ripple highlights
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 1.5;
    for (let r = 0; r < 6; r++) {
      const y = H * (0.64 + r * 0.06);
      const shift = Math.sin(t * 2.2 + r) * 18;
      ctx.beginPath();
      ctx.moveTo(W * 0.1 + shift, y);
      ctx.lineTo(W * 0.9 + shift, y);
      ctx.stroke();
    }

    this._drawBattlePlatforms(ctx, W, H, t, 'rgba(56, 189, 248, 0.5)', 'rgba(34, 211, 238, 0.5)', '#bae6fd');

    // Rising Mist Bubbles
    this.particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.y < H * 0.42) {
        p.y = H * 0.66 + Math.random() * 20;
        p.x = W * (0.2 + Math.random() * 0.6);
      }
      ctx.fillStyle = `rgba(224, 242, 254, ${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  _renderForest(ctx, W, H, t) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#064e3b');
    bg.addColorStop(0.5, '#14532d');
    bg.addColorStop(0.72, '#166534');
    bg.addColorStop(1, '#052e16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Ancient Tree Trunks in depth layers
    ctx.fillStyle = 'rgba(5, 46, 22, 0.75)';
    [0.08, 0.24, 0.48, 0.74, 0.92].forEach((pos, idx) => {
      const tw = 18 + (idx % 2) * 12;
      ctx.fillRect(W * pos - tw / 2, 0, tw, H * 0.65);
    });

    // Diagonal Golden Sunbeams (God Rays)
    for (let i = 0; i < 4; i++) {
      ctx.save();
      const xStart = W * (0.15 + i * 0.22) + Math.sin(t * 0.5 + i) * 12;
      const rayGrad = ctx.createLinearGradient(xStart, 0, xStart + 90, H * 0.85);
      rayGrad.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
      rayGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(xStart, 0);
      ctx.lineTo(xStart + 36, 0);
      ctx.lineTo(xStart + 130, H);
      ctx.lineTo(xStart + 45, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Lush Moss Meadow Floor
    const floor = ctx.createLinearGradient(0, H * 0.60, 0, H);
    floor.addColorStop(0, '#15803d');
    floor.addColorStop(1, '#052e16');
    ctx.fillStyle = floor;
    ctx.fillRect(0, H * 0.60, W, H * 0.40);

    this._drawBattlePlatforms(ctx, W, H, t, 'rgba(74, 222, 128, 0.45)', 'rgba(163, 230, 53, 0.45)', '#bbf7d0');

    // Drifting Leaves & Forest Fireflies
    this.particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.isFirefly ? Math.sin(t * 2.5 + p.phase) * 0.45 : p.vy;
      p.rot += p.vrot;
      if (p.x > W + 12) p.x = -12;
      if (p.y > H + 12) p.y = -10;

      if (p.isFirefly) {
        const glow = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.5 + p.phase));
        ctx.fillStyle = `rgba(253, 224, 71, ${glow})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = 'rgba(134, 239, 172, 0.78)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });
  }

  _renderGlacier(ctx, W, H, t) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#070e24');
    bg.addColorStop(0.5, '#0c2747');
    bg.addColorStop(0.68, '#164e63');
    bg.addColorStop(1, '#0b1b30');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Flowing Northern Lights (Aurora Borealis Ribbons)
    const ribbons = [
      { y: H * 0.22, color: 'rgba(52, 211, 153, 0.26)', amp: 18, freq: 0.011, speed: 1.1 },
      { y: H * 0.30, color: 'rgba(34, 211, 238, 0.24)', amp: 14, freq: 0.014, speed: 1.4 },
      { y: H * 0.18, color: 'rgba(167, 139, 250, 0.20)', amp: 20, freq: 0.009, speed: 0.85 }
    ];
    ribbons.forEach((rb) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, rb.y);
      for (let x = 0; x <= W; x += 18) {
        const y = rb.y + Math.sin(x * rb.freq + t * rb.speed) * rb.amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, rb.y + 46);
      ctx.lineTo(0, rb.y + 46);
      ctx.closePath();
      ctx.fillStyle = rb.color;
      ctx.fill();
      ctx.restore();
    });

    // Crystalline Glacier Peaks
    ctx.fillStyle = 'rgba(165, 243, 252, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.62);
    ctx.lineTo(W * 0.18, H * 0.40);
    ctx.lineTo(W * 0.36, H * 0.56);
    ctx.lineTo(W * 0.58, H * 0.36);
    ctx.lineTo(W * 0.78, H * 0.54);
    ctx.lineTo(W * 0.92, H * 0.42);
    ctx.lineTo(W, H * 0.62);
    ctx.closePath();
    ctx.fill();

    // Ice Sheet Floor
    const iceFloor = ctx.createLinearGradient(0, H * 0.60, 0, H);
    iceFloor.addColorStop(0, '#0e7490');
    iceFloor.addColorStop(0.4, '#155e75');
    iceFloor.addColorStop(1, '#082f49');
    ctx.fillStyle = iceFloor;
    ctx.fillRect(0, H * 0.60, W, H * 0.40);

    this._drawBattlePlatforms(ctx, W, H, t, 'rgba(103, 232, 249, 0.5)', 'rgba(165, 243, 252, 0.45)', '#cffafe');

    // Drifting Snowflakes
    this.particles.forEach((p) => {
      p.x += p.vx + Math.sin(t * 2 + p.phase) * 0.35;
      p.y += p.vy;
      if (p.y > H + 6) { p.y = -6; p.x = Math.random() * W; }
      if (p.x > W + 6) p.x = -6;
      if (p.x < -6) p.x = W + 6;
      ctx.fillStyle = 'rgba(240, 249, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  _renderCosmos(ctx, W, H, t) {
    // Deep Space Nebula
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.3, 20, W * 0.5, H * 0.5, W * 0.85);
    bg.addColorStop(0, '#3b0764');
    bg.addColorStop(0.45, '#1e1b4b');
    bg.addColorStop(1, '#050816');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Soft Drifting Nebula Clouds
    const n1 = ctx.createRadialGradient(
      W * (0.28 + 0.04 * Math.sin(t * 0.5)), H * 0.34, 10,
      W * 0.28, H * 0.34, W * 0.34
    );
    n1.addColorStop(0, 'rgba(192, 132, 252, 0.24)');
    n1.addColorStop(1, 'rgba(192, 132, 252, 0)');
    ctx.fillStyle = n1;
    ctx.fillRect(0, 0, W, H);

    const n2 = ctx.createRadialGradient(
      W * (0.74 + 0.04 * Math.cos(t * 0.45)), H * 0.36, 10,
      W * 0.74, H * 0.36, W * 0.32
    );
    n2.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    n2.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = n2;
    ctx.fillRect(0, 0, W, H);

    // Twinkling Starfield
    this.stars.forEach((s) => {
      const a = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
      ctx.globalAlpha = a;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Shooting Stars
    this.shootingStars.forEach((ss) => {
      if (ss.cooldown > 0) {
        ss.cooldown -= 1;
        return;
      }
      ss.x += ss.vx;
      ss.y += ss.vy;
      const g = ctx.createLinearGradient(ss.x, ss.y, ss.x - ss.vx * 6, ss.y - ss.vy * 6);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      g.addColorStop(1, 'rgba(192, 132, 252, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ss.x, ss.y);
      ctx.lineTo(ss.x - ss.vx * 6, ss.y - ss.vy * 6);
      ctx.stroke();

      if (ss.x > W + 40 || ss.y > H * 0.65) {
        ss.x = Math.random() * W * 0.5;
        ss.y = Math.random() * H * 0.25;
        ss.cooldown = 140 + Math.random() * 240;
      }
    });

    // Rotating Sacred Astral Ring in center
    ctx.save();
    ctx.translate(W * 0.5, H * 0.76);
    ctx.scale(1, 0.36);
    ctx.rotate(t * 0.35);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, W * 0.26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, W * 0.33, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    this._drawBattlePlatforms(ctx, W, H, t, 'rgba(192, 132, 252, 0.48)', 'rgba(250, 204, 21, 0.42)', '#e9d5ff');
  }
}
