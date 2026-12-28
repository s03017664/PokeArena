/**
 * PokeArena v2.0 — Stage 3 60fps 18-Type Elemental Particle & Beam VFX Canvas Engine
 * Renders authentic console-grade procedural beams, lightning bolts, flame pillars,
 * hydro streams, leaf storms, ice shatters, Draco Meteors, shadow orbs, and evolution bursts.
 */

export class BattleVfxEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 640;
    this.height = 320;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.effects = [];
    this.particles = [];
    this.rafId = null;
    this.lastTs = performance.now();

    this._bindResize();
  }

  _bindResize() {
    const sync = () => {
      if (!this.canvas || !this.canvas.parentElement) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width));
      const h = Math.max(180, Math.round(rect.height));
      if (w !== this.width || h !== this.height) {
        this.width = w;
        this.height = h;
        this.canvas.width = Math.round(w * this.dpr);
        this.canvas.height = Math.round(h * this.dpr);
      }
    };
    sync();
    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(sync);
      this._ro.observe(this.canvas.parentElement);
    }
    window.addEventListener('resize', sync);
  }

  _ensureRunning() {
    if (this.rafId) return;
    this.lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastTs) * 0.001);
      this.lastTs = now;
      this._updateAndDraw(dt);
      if (this.effects.length > 0 || this.particles.length > 0) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _getAnchors(atkNum, defNum) {
    const W = this.width;
    const H = this.height;
    return {
      sx: atkNum === 1 ? W * 0.25 : W * 0.75,
      sy: H * 0.44,
      tx: defNum === 2 ? W * 0.75 : W * 0.25,
      ty: H * 0.44
    };
  }

  /**
   * Spawn a full 18-type elemental attack animation.
   */
  playAttack(atkNum, defNum, moveType = 'fire', isUlt = false, hitCount = 1) {
    const { sx, sy, tx, ty } = this._getAnchors(atkNum, defNum);
    const scale = isUlt ? 1.45 : 1.0;

    if (isUlt) {
      this.effects.push({
        kind: 'screenFlash',
        color: this._typePrimaryColor(moveType),
        age: 0,
        dur: 0.42
      });
    }

    const waves = Math.max(1, Math.min(3, hitCount));
    for (let w = 0; w < waves; w++) {
      const delay = w * 0.11;
      this.effects.push({
        kind: 'elementalAttack',
        moveType,
        sx, sy, tx, ty,
        scale,
        isUlt,
        age: -delay,
        dur: isUlt ? 0.68 : 0.48,
        impacted: false,
        seed: Math.random() * 100
      });
    }

    this._ensureRunning();
  }

  /**
   * Spawn a support burst (heal, shield, buff, or evolution celebration).
   */
  playSupport(targetNum, style = 'heal') {
    const W = this.width;
    const H = this.height;
    const cx = targetNum === 1 ? W * 0.25 : W * 0.75;
    const cy = H * 0.46;

    const paletteMap = {
      heal: ['#34d399', '#6ee7b7', '#ffffff'],
      shield: ['#38bdf8', '#60a5fa', '#e0f2fe'],
      buff: ['#facc15', '#fb923c', '#fef08a'],
      evolve: ['#22d3ee', '#facc15', '#f472b6', '#ffffff'],
      transform: ['#e879f9', '#38bdf8', '#facc15', '#ffffff']
    };
    const colors = paletteMap[style] || paletteMap.heal;
    const count = style === 'evolve' || style === 'transform' ? 48 : 26;

    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 45 + Math.random() * (style === 'evolve' ? 210 : 120);
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 34,
        y: cy + (Math.random() - 0.5) * 34,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (style === 'heal' ? 65 : 20),
        size: 3 + Math.random() * 5,
        color: colors[i % colors.length],
        shape: style === 'shield' ? 'diamond' : 'spark',
        age: 0,
        dur: 0.55 + Math.random() * 0.45,
        gravity: style === 'heal' ? -45 : 30
      });
    }

    this.effects.push({
      kind: 'shockRing',
      x: cx,
      y: cy,
      color: colors[0],
      maxR: style === 'evolve' || style === 'transform' ? 145 : 85,
      age: 0,
      dur: 0.58
    });

    this._ensureRunning();
  }

  /**
   * Dedicated Shiny Pokémon Entrance Starlight Explosion (異色閃星進場動畫)!
   */
  playShinySparkle(targetNum) {
    const W = this.width;
    const H = this.height;
    const cx = targetNum === 1 ? W * 0.25 : W * 0.75;
    const cy = H * 0.44;
    const colors = ['#fef08a', '#facc15', '#38bdf8', '#f472b6', '#ffffff'];

    for (let ring = 0; ring < 2; ring++) {
      this.effects.push({
        kind: 'shockRing',
        x: cx,
        y: cy,
        color: ring === 0 ? '#fde047' : '#38bdf8',
        maxR: ring === 0 ? 115 : 155,
        age: -ring * 0.12,
        dur: 0.65
      });
    }

    for (let i = 0; i < 44; i++) {
      const ang = (Math.PI * 2 * i) / 44 + Math.random() * 0.2;
      const spd = 75 + Math.random() * 195;
      this.particles.push({
        x: cx + Math.cos(ang) * 14,
        y: cy + Math.sin(ang) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 25,
        size: 4 + Math.random() * 5.5,
        color: colors[i % colors.length],
        shape: 'diamond',
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 10,
        age: -Math.random() * 0.12,
        dur: 0.72 + Math.random() * 0.35,
        gravity: 50
      });
    }
    this._ensureRunning();
  }

  _typePrimaryColor(type) {
    const map = {
      fire: '#fb923c', water: '#38bdf8', grass: '#4ade80', electric: '#fde047',
      ice: '#67e8f9', dragon: '#818cf8', psychic: '#e879f9', ghost: '#a855f7',
      fighting: '#fb7185', steel: '#cbd5e1', fairy: '#f472b6', dark: '#71717a',
      ground: '#f59e0b', rock: '#d6d3d1', flying: '#7dd3fc', bug: '#a3e635',
      poison: '#c084fc', normal: '#fef08a'
    };
    return map[type] || '#facc15';
  }

  _spawnImpactBurst(x, y, moveType, isUlt) {
    const color = this._typePrimaryColor(moveType);
    const count = isUlt ? 42 : 22;
    const secondary = moveType === 'fire' ? '#ef4444'
      : moveType === 'electric' ? '#ffffff'
      : moveType === 'water' ? '#bae6fd'
      : moveType === 'grass' ? '#fde047'
      : moveType === 'ice' ? '#ffffff'
      : moveType === 'dragon' ? '#f97316'
      : moveType === 'ghost' ? '#3b0764'
      : '#ffffff';

    const shape = moveType === 'grass' ? 'leaf'
      : moveType === 'ice' || moveType === 'rock' || moveType === 'steel' ? 'diamond'
      : moveType === 'water' || moveType === 'poison' ? 'drop'
      : 'spark';

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (isUlt ? 95 : 65) + Math.random() * (isUlt ? 240 : 150);
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: (isUlt ? 4.5 : 3.2) + Math.random() * 5,
        color: i % 3 === 0 ? secondary : color,
        shape,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        age: 0,
        dur: 0.36 + Math.random() * 0.35,
        gravity: moveType === 'water' || moveType === 'rock' || moveType === 'ground' ? 240 : 35
      });
    }

    this.effects.push({
      kind: 'shockRing',
      x, y,
      color,
      maxR: isUlt ? 128 : 78,
      age: 0,
      dur: isUlt ? 0.48 : 0.36
    });
  }

  _drawLightningBolt(ctx, x1, y1, x2, y2, color, width, seed) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const steps = 9;
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const jx = (Math.sin(seed + i * 13.7) * 24);
      const jy = (Math.cos(seed + i * 9.3) * 18);
      ctx.lineTo(x1 + (x2 - x1) * f + jx, y1 + (y2 - y1) * f + jy);
    }
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  _drawBeam(ctx, sx, sy, cx, cy, outerColor, innerColor, thickness) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = outerColor;
    ctx.lineWidth = thickness;
    ctx.shadowColor = outerColor;
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(cx, cy);
    ctx.stroke();

    ctx.strokeStyle = innerColor;
    ctx.lineWidth = thickness * 0.42;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.restore();
  }

  _updateAndDraw(dt) {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Update & Draw Effects
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const ef = this.effects[i];
      ef.age += dt;
      if (ef.age < 0) continue;
      const p = ef.age / ef.dur;
      if (p >= 1) {
        this.effects.splice(i, 1);
        continue;
      }

      if (ef.kind === 'screenFlash') {
        ctx.save();
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.34;
        ctx.fillStyle = ef.color;
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.restore();
      } else if (ef.kind === 'shockRing') {
        const r = 14 + ef.maxR * Math.pow(p, 0.65);
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = Math.max(1.5, 6 * (1 - p));
        ctx.shadowColor = ef.color;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'elementalAttack') {
        const travel = Math.min(1, p / 0.62);
        const cx = ef.sx + (ef.tx - ef.sx) * travel;
        const cy = ef.sy + (ef.ty - ef.sy) * travel;
        const fade = p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1;

        if (travel >= 0.96 && !ef.impacted) {
          ef.impacted = true;
          this._spawnImpactBurst(ef.tx, ef.ty, ef.moveType, ef.isUlt);
        }

        ctx.save();
        ctx.globalAlpha = fade;
        const t = ef.moveType;

        if (t === 'electric') {
          // Sky-to-target branching thunderbolt + horizontal arc
          const skyX = ef.tx + (Math.sin(ef.seed) * 35);
          this._drawLightningBolt(ctx, skyX, 0, ef.tx, ef.ty, '#fde047', ef.isUlt ? 9 : 5.5, ef.seed + p * 35);
          this._drawLightningBolt(ctx, skyX, 0, ef.tx, ef.ty, '#ffffff', ef.isUlt ? 3.5 : 2, ef.seed + p * 35);
          if (ef.isUlt) {
            this._drawLightningBolt(ctx, ef.sx, ef.sy, ef.tx, ef.ty, '#38bdf8', 4, ef.seed + 9 + p * 40);
          }
        } else if (t === 'fire') {
          // Blazing flame beam + surging fireball head
          this._drawBeam(ctx, ef.sx, ef.sy, cx, cy, '#f97316', '#fef08a', ef.isUlt ? 30 : 18);
          const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, ef.isUlt ? 42 : 26);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.35, '#fde047');
          g.addColorStop(0.75, '#ea580c');
          g.addColorStop(1, 'rgba(239,68,68,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, ef.isUlt ? 42 : 26, 0, Math.PI * 2);
          ctx.fill();
        } else if (t === 'water') {
          // Pressurized Hydro Pump spiral beam
          this._drawBeam(ctx, ef.sx, ef.sy, cx, cy, '#0284c7', '#e0f2fe', ef.isUlt ? 32 : 18);
          ctx.strokeStyle = '#7dd3fc';
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let s = 0; s <= 18; s++) {
            const f = s / 18;
            const wx = ef.sx + (cx - ef.sx) * f;
            const wy = ef.sy + (cy - ef.sy) * f + Math.sin(f * 14 - p * 28) * (ef.isUlt ? 16 : 9);
            if (s === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.stroke();
        } else if (t === 'grass' || t === 'bug') {
          // Razor Leaf Storm vortex ribbon
          const cMain = t === 'grass' ? '#22c55e' : '#a3e635';
          for (let k = 0; k < (ef.isUlt ? 9 : 5); k++) {
            const frac = Math.max(0, travel - k * 0.08);
            const lx = ef.sx + (ef.tx - ef.sx) * frac;
            const ly = ef.sy + (ef.ty - ef.sy) * frac + Math.sin(frac * 10 + k * 1.4) * 24;
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(p * 14 + k);
            ctx.fillStyle = k % 2 === 0 ? cMain : '#bef264';
            ctx.beginPath();
            ctx.ellipse(0, 0, ef.isUlt ? 16 : 11, ef.isUlt ? 6 : 4.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        } else if (t === 'ice') {
          // Freezing Aurora Beam + jagged ice crystal spears
          this._drawBeam(ctx, ef.sx, ef.sy, cx, cy, '#06b6d4', '#ecfeff', ef.isUlt ? 24 : 14);
          ctx.fillStyle = '#cffafe';
          ctx.shadowColor = '#22d3ee';
          ctx.shadowBlur = 14;
          for (let k = -1; k <= 1; k++) {
            ctx.save();
            ctx.translate(cx, cy + k * 16);
            ctx.rotate(ef.tx > ef.sx ? 0 : Math.PI);
            ctx.beginPath();
            ctx.moveTo(22, 0);
            ctx.lineTo(-10, -8);
            ctx.lineTo(-4, 0);
            ctx.lineTo(-10, 8);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        } else if (t === 'dragon') {
          // Draco Meteor descending flaming comets from upper sky!
          const count = ef.isUlt ? 4 : 2;
          for (let m = 0; m < count; m++) {
            const mt = Math.min(1, Math.max(0, (p - m * 0.08) / 0.55));
            const startX = ef.tx + (ef.sx < ef.tx ? -140 : 140) + (m - 1) * 40;
            const startY = -20;
            const mx = startX + (ef.tx - startX) * mt;
            const my = startY + (ef.ty - startY) * mt;
            this._drawBeam(ctx, startX, startY, mx, my, '#7c3aed', '#f97316', ef.isUlt ? 20 : 12);
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(mx, my, ef.isUlt ? 16 : 11, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (t === 'psychic' || t === 'fairy') {
          // Concentric expanding neon psychic/moonblast rings along path
          const col = t === 'psychic' ? '#e879f9' : '#f472b6';
          for (let r = 0; r < 5; r++) {
            const rf = Math.max(0, travel - r * 0.12);
            const rx = ef.sx + (ef.tx - ef.sx) * rf;
            const ry = ef.sy + (ef.ty - ef.sy) * rf;
            ctx.strokeStyle = col;
            ctx.lineWidth = 3.5;
            ctx.shadowColor = col;
            ctx.shadowBlur = 16;
            ctx.beginPath();
            ctx.arc(rx, ry, (ef.isUlt ? 28 : 18) + r * 5, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (t === 'ghost' || t === 'dark' || t === 'poison') {
          // Pulsing Shadow Ball / Dark Pulse / Sludge Bomb orb
          const col = t === 'poison' ? '#a855f7' : (t === 'dark' ? '#3f3f46' : '#7e22ce');
          const rim = t === 'poison' ? '#e879f9' : '#c084fc';
          const rad = (ef.isUlt ? 34 : 22) * (0.9 + 0.18 * Math.sin(p * 30));
          const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
          g.addColorStop(0, '#09090b');
          g.addColorStop(0.65, col);
          g.addColorStop(1, rim);
          ctx.fillStyle = g;
          ctx.shadowColor = rim;
          ctx.shadowBlur = 24;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        } else if (t === 'ground' || t === 'rock') {
          // Erupting tectonic stone pillars under target
          const col = t === 'ground' ? '#d97706' : '#a8a29e';
          const rise = Math.sin(Math.min(1, p / 0.7) * Math.PI);
          for (let k = -2; k <= 2; k++) {
            const px = ef.tx + k * 24;
            const hPillar = (ef.isUlt ? 95 : 62) * rise * (1 - Math.abs(k) * 0.16);
            ctx.fillStyle = col;
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(px - 12, ef.ty + 48);
            ctx.lineTo(px, ef.ty + 48 - hPillar);
            ctx.lineTo(px + 12, ef.ty + 48);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        } else {
          // Fighting / Steel / Flying / Normal — Hyper Beam & Kinetic Impact Slashes
          const col = this._typePrimaryColor(t);
          this._drawBeam(ctx, ef.sx, ef.sy, cx, cy, col, '#ffffff', ef.isUlt ? 28 : 16);
          if (travel > 0.7) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = ef.isUlt ? 6 : 4;
            ctx.beginPath();
            ctx.moveTo(ef.tx - 32, ef.ty - 32);
            ctx.lineTo(ef.tx + 32, ef.ty + 32);
            ctx.moveTo(ef.tx + 32, ef.ty - 32);
            ctx.lineTo(ef.tx - 32, ef.ty + 32);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // 2. Update & Draw Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      if (pt.age >= pt.dur) {
        this.particles.splice(i, 1);
        continue;
      }
      const p = pt.age / pt.dur;
      pt.vy += (pt.gravity || 0) * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.vrot) pt.rot = (pt.rot || 0) + pt.vrot * dt;

      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = pt.color;
      ctx.shadowColor = pt.color;
      ctx.shadowBlur = 8;

      if (pt.shape === 'leaf') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot || 0);
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 1.4, pt.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.shape === 'diamond') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot || 0);
        ctx.beginPath();
        ctx.moveTo(0, -pt.size);
        ctx.lineTo(pt.size * 0.75, 0);
        ctx.lineTo(0, pt.size);
        ctx.lineTo(-pt.size * 0.75, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1 - p * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }
}
