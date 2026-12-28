/**
 * PokeArena v5.0 — Playground Mode 2: AR Real-World Catch + Parent-Kid Photo Booth Camera
 * - Live Camera Stream (rear/front toggle) with graceful scenic fallback when no camera
 * - Catch Mode: Swipe-up or tap Poké Ball / Great / Ultra / Master Ball with arc + 3 shakes + sparkle
 * - Integrates with Mode 6 Knowledge Charge (2x catch rate + bonus coins!)
 * - Photo Booth Mode: Drag, scale, mirror-flip any favorite Pokémon over live camera & save HD photo!
 */

import { POKEMON_LIST } from './data.js';
import { getBattleSpriteChain } from './spriteEngine.js';
import { playSound, speakText } from './audio.js';
import { playPokemonCry } from './pokemonCry.js';
import { awardGymCoins } from './rewardsVault.js';
import { triggerHaptic } from './storage.js';

const BALL_TYPES = [
  { id: 'poke',   name: '精靈球', icon: '🔴', rate: 0.55 },
  { id: 'great',  name: '超級球', icon: '🔵', rate: 0.72 },
  { id: 'ultra',  name: '高級球', icon: '🟡', rate: 0.86 },
  { id: 'master', name: '大師球', icon: '🟣', rate: 1.0 }
];

const WILD_POOL = [
  ...POKEMON_LIST.map((p) => ({ dexId: p.dexId, name: p.name, legendary: [150, 384, 1007, 1008].includes(p.dexId) })),
  { dexId: 133, name: '伊布', legendary: false },
  { dexId: 143, name: '卡比獸', legendary: false },
  { dexId: 151, name: '夢幻', legendary: true },
  { dexId: 382, name: '蓋歐卡', legendary: true },
  { dexId: 383, name: '固拉多', legendary: true },
  { dexId: 778, name: '謎擬Q', legendary: false }
];

export function createPlaygroundArController({ saveData, syncSave, showToast, tryKnowledgeCharge }) {
  let mode = 'catch'; // 'catch' | 'photo'
  let facingMode = 'environment';
  let mediaStream = null;
  let selectedBall = 'poke';
  let wildTarget = WILD_POOL[0];
  let isThrowing = false;
  let knowledgeBoostActive = false;

  // Photo booth transform state
  const photo = {
    dexId: 25,
    name: '皮卡丘',
    xPct: 50,
    yPct: 52,
    scale: 1.0,
    flipped: false
  };

  function stopCamera() {
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
      mediaStream = null;
    }
  }

  async function startCamera() {
    stopCamera();
    const video = document.getElementById('arLiveVideo');
    const statusEl = document.getElementById('arCamStatus');
    if (!video) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (statusEl) statusEl.textContent = '🌳 模擬公園實景模式（裝置未啟用鏡頭）';
      return;
    }
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode } },
        audio: false
      });
      video.srcObject = mediaStream;
      await video.play();
      if (statusEl) statusEl.textContent = facingMode === 'environment' ? '📷 後置實景鏡頭已啟動' : '🤳 前置自拍合照鏡頭已啟動';
    } catch {
      if (statusEl) statusEl.textContent = '🌳 模擬實景模式（請允許相機權限以使用真實鏡頭）';
    }
  }

  function spawnWildPokemon() {
    wildTarget = WILD_POOL[Math.floor(Math.random() * WILD_POOL.length)];
    knowledgeBoostActive = false;
    playPokemonCry(wildTarget.dexId);
    render();
    startCamera();
  }

  async function throwBall() {
    if (isThrowing || mode !== 'catch') return;

    // Mode 6 Knowledge Charge Hook before throwing at Pokémon!
    if (saveData.settings?.studyChargeEnabled && !knowledgeBoostActive && typeof tryKnowledgeCharge === 'function') {
      const res = await tryKnowledgeCharge(`AR 捕獲「${wildTarget.name}」捕獲率翻倍`);
      if (res && res.boosted) {
        knowledgeBoostActive = true;
        showToast('⚡ 知識超負荷蓄力啟動！捕獲率翻倍！');
      }
    }

    isThrowing = true;
    const ballEl = document.getElementById('arBallActor');
    const pkmnEl = document.getElementById('arPkmnLayer');
    const ballCfg = BALL_TYPES.find((b) => b.id === selectedBall) || BALL_TYPES[0];

    playSound('pokeball');
    triggerHaptic('tap');
    if (ballEl) {
      ballEl.classList.remove('is-flying', 'is-shaking');
      void ballEl.offsetWidth;
      ballEl.classList.add('is-flying');
    }

    setTimeout(() => {
      if (pkmnEl) pkmnEl.style.opacity = '0.18';
      if (ballEl) {
        ballEl.classList.remove('is-flying');
        ballEl.classList.add('is-shaking');
      }
      playSound('click');
      triggerHaptic('hit');
    }, 680);

    setTimeout(() => {
      isThrowing = false;
      if (ballEl) ballEl.classList.remove('is-shaking');
      if (pkmnEl) pkmnEl.style.opacity = '1';

      const baseRate = wildTarget.legendary ? ballCfg.rate * 0.72 : ballCfg.rate;
      const finalRate = Math.min(1, knowledgeBoostActive ? baseRate * 2 : baseRate);
      const caught = Math.random() <= finalRate;

      if (caught) {
        if (!Array.isArray(saveData.arCaptured)) saveData.arCaptured = [];
        if (!saveData.arCaptured.includes(wildTarget.dexId)) {
          saveData.arCaptured.push(wildTarget.dexId);
        }
        const reward = wildTarget.legendary ? 90 : 40;
        awardGymCoins(saveData, reward, `AR 收服 ${wildTarget.name}`, { syncSave, showToast });
        playSound('win');
        playPokemonCry(wildTarget.dexId);
        triggerHaptic('evolve');
        speakText(`好耶！成功喺實景收服${wildTarget.name}！`);
        spawnWildPokemon();
      } else {
        playSound('ko');
        showToast(`💨 ${wildTarget.name} 掙脫咗！試下換超級球／高級球或者再拋一次！`);
      }
    }, 2050);
  }

  function snapPhotoAndDownload() {
    const viewport = document.getElementById('arViewport');
    const video = document.getElementById('arLiveVideo');
    const img = document.getElementById('arPkmnImg');
    if (!viewport) return;

    const canvas = document.createElement('canvas');
    const w = 960;
    const h = 720;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // Draw camera frame or scenic gradient
    if (video && video.readyState >= 2 && video.videoWidth > 0) {
      ctx.drawImage(video, 0, 0, w, h);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0ea5e9');
      grad.addColorStop(0.55, '#1e293b');
      grad.addColorStop(1, '#15803d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // Draw shadow & Pokémon sprite
    const px = (photo.xPct / 100) * w;
    const py = (photo.yPct / 100) * h;
    const size = Math.round(240 * photo.scale);

    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(px, py + size * 0.42, size * 0.36, size * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    if (img && img.complete && img.naturalWidth > 0) {
      ctx.save();
      ctx.translate(px, py);
      if (photo.flipped) ctx.scale(-1, 1);
      try {
        ctx.drawImage(img, -size / 2, -size / 2, size, size);
      } catch {
        // Cross-origin fallback text
      }
      ctx.restore();
    }

    // Watermark badge
    ctx.fillStyle = 'rgba(7, 11, 24, 0.72)';
    ctx.fillRect(20, h - 62, 340, 42);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`PokeArena v5.0 · 與 ${photo.name} 合照`, 34, h - 34);

    try {
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `PokeArena-AR-${photo.name}-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      playSound('switch_ok');
      awardGymCoins(saveData, 15, '親子 AR 合照留念', { syncSave, showToast });
    } catch {
      showToast('📸 已拍攝合照！（瀏覽器安全限制未能匯出跨域貼圖，可直接使用手機截圖保存！）');
    }
  }

  function render() {
    const body = document.getElementById('playgroundModalBody');
    if (!body) return;

    const targetDex = mode === 'catch' ? wildTarget.dexId : photo.dexId;
    const targetName = mode === 'catch' ? wildTarget.name : photo.name;
    const spriteUrls = getBattleSpriteChain(targetDex, { visualMode: 'animated' });
    const activeBall = BALL_TYPES.find((b) => b.id === selectedBall) || BALL_TYPES[0];
    const caughtCount = Array.isArray(saveData.arCaptured) ? saveData.arCaptured.length : 0;

    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
          <button type="button" class="filter-pill ${mode === 'catch' ? 'is-active' : ''}" data-armode="catch">🔴 AR 實景捉精靈 (${caughtCount})</button>
          <button type="button" class="filter-pill ${mode === 'photo' ? 'is-active' : ''}" data-armode="photo">📷 親子合照相機</button>
        </div>

        <div id="arViewport" class="ar-viewport">
          <video id="arLiveVideo" class="ar-video" autoplay playsinline muted></video>
          <div style="position:absolute;top:10px;left:10px;right:10px;z-index:8;display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span id="arCamStatus" style="font-size:11px;font-weight:800;padding:4px 10px;border-radius:999px;background:rgba(7,11,24,0.72);color:#7dd3fc;">📷 啟動實景鏡頭中...</span>
            <button type="button" id="btnArFlipCam" class="stage-mini-btn">🔄 切換鏡頭</button>
          </div>

          <div id="arPkmnLayer" class="ar-pkmn-layer" style="left:${mode === 'photo' ? photo.xPct : 50}%;top:${mode === 'photo' ? photo.yPct : 46}%;transform:translate(-50%,-50%) scale(${mode === 'photo' ? photo.scale : 1});">
            <img id="arPkmnImg" crossorigin="anonymous" src="${spriteUrls[0]}" data-urls="${spriteUrls.join('|')}" data-fb="0" onerror="window.handlePokeImgError(this)" style="width:136px;height:136px;object-fit:contain;transform:${mode === 'photo' && photo.flipped ? 'scaleX(-1)' : 'none'};" alt="${targetName}" />
            <div class="ar-pkmn-shadow"></div>
            <span style="font-size:11.5px;font-weight:900;padding:2px 10px;border-radius:999px;background:rgba(7,11,24,0.75);color:#fde047;margin-top:4px;">
              ${targetName}${mode === 'catch' && wildTarget.legendary ? ' 👑傳說' : ''}
            </span>
          </div>

          ${mode === 'catch' ? `
            <div id="arBallActor" class="ar-pokeball-throw" title="向上滑動或點擊拋出精靈球">${activeBall.icon}</div>
          ` : ''}
        </div>

        ${mode === 'catch' ? `
          <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;">
            ${BALL_TYPES.map((b) => `
              <button type="button" class="filter-pill ${selectedBall === b.id ? 'is-active' : ''}" data-ball="${b.id}" style="text-align:center;">
                ${b.icon} ${b.name}
              </button>
            `).join('')}
          </div>
          <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:8px;">
            <button type="button" id="btnArThrowNow" class="sw2-btn-coral">🎯 拋出${activeBall.name}捕捉！</button>
            <button type="button" id="btnArNextWild" class="sw2-btn-primary">🔍 搵下一隻精靈</button>
          </div>
        ` : `
          <div class="glass-panel" style="padding:10px;display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <select id="arPhotoPkmnSelect" class="game-input" style="flex:1;padding:7px 10px;font-size:12.5px;">
                ${WILD_POOL.map((p) => `<option value="${p.dexId}" ${p.dexId === photo.dexId ? 'selected' : ''}>${p.name} (#${p.dexId})</option>`).join('')}
              </select>
              <button type="button" id="btnArMirrorPkmn" class="hud-pill-btn">↔️ 鏡像翻轉</button>
            </div>
            <div style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:800;">
              <span>🔍 精靈大小</span>
              <input id="arPhotoScaleSlider" type="range" min="0.5" max="1.8" step="0.05" value="${photo.scale}" style="flex:1;accent-color:#00e5ff;" />
              <span>${Math.round(photo.scale * 100)}%</span>
            </div>
            <div style="font-size:11px;color:var(--text-muted);text-align:center;">👆 直接喺畫面拖曳寶可夢位置，擺好 Pose 一鍵影相！</div>
            <button type="button" id="btnArSnapPhoto" class="sw2-btn-gold" style="width:100%;padding:12px;">📸 拍攝並儲存高清親子合照</button>
          </div>
        `}
      </div>
    `;

    // Wire events
    body.querySelectorAll('[data-armode]').forEach((b) => {
      b.addEventListener('click', () => {
        playSound('switch_nav');
        mode = b.dataset.armode;
        facingMode = mode === 'photo' ? 'user' : 'environment';
        render();
        startCamera();
      });
    });

    body.querySelector('#btnArFlipCam')?.addEventListener('click', () => {
      playSound('click');
      facingMode = facingMode === 'environment' ? 'user' : 'environment';
      startCamera();
    });

    body.querySelectorAll('[data-ball]').forEach((b) => {
      b.addEventListener('click', () => {
        playSound('switch_nav');
        selectedBall = b.dataset.ball;
        render();
        startCamera();
      });
    });

    body.querySelector('#btnArThrowNow')?.addEventListener('click', throwBall);
    body.querySelector('#btnArNextWild')?.addEventListener('click', spawnWildPokemon);

    // Swipe-up ball throw gesture
    const ballActor = body.querySelector('#arBallActor');
    if (ballActor) {
      let startY = null;
      ballActor.addEventListener('pointerdown', (e) => { startY = e.clientY; });
      ballActor.addEventListener('pointerup', (e) => {
        if (startY !== null && (startY - e.clientY > 24 || Math.abs(startY - e.clientY) < 12)) {
          throwBall();
        }
        startY = null;
      });
    }

    // Photo booth drag & controls
    const vp = body.querySelector('#arViewport');
    const pkmnLayer = body.querySelector('#arPkmnLayer');
    if (mode === 'photo' && vp && pkmnLayer) {
      let dragging = false;
      pkmnLayer.addEventListener('pointerdown', (e) => { dragging = true; e.preventDefault(); });
      vp.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const rect = vp.getBoundingClientRect();
        photo.xPct = Math.max(12, Math.min(88, ((e.clientX - rect.left) / rect.width) * 100));
        photo.yPct = Math.max(15, Math.min(85, ((e.clientY - rect.top) / rect.height) * 100));
        pkmnLayer.style.left = `${photo.xPct}%`;
        pkmnLayer.style.top = `${photo.yPct}%`;
      });
      window.addEventListener('pointerup', () => { dragging = false; }, { once: false });
    }

    body.querySelector('#arPhotoPkmnSelect')?.addEventListener('change', (e) => {
      const id = Number(e.target.value);
      const found = WILD_POOL.find((p) => p.dexId === id);
      if (found) {
        photo.dexId = found.dexId;
        photo.name = found.name;
        playPokemonCry(found.dexId);
        render();
        startCamera();
      }
    });
    body.querySelector('#btnArMirrorPkmn')?.addEventListener('click', () => {
      photo.flipped = !photo.flipped;
      playSound('click');
      render();
      startCamera();
    });
    body.querySelector('#arPhotoScaleSlider')?.addEventListener('input', (e) => {
      photo.scale = Number(e.target.value);
      if (pkmnLayer) pkmnLayer.style.transform = `translate(-50%,-50%) scale(${photo.scale})`;
    });
    body.querySelector('#btnArSnapPhoto')?.addEventListener('click', snapPhotoAndDownload);
  }

  function open() {
    mode = 'catch';
    facingMode = 'environment';
    wildTarget = WILD_POOL[Math.floor(Math.random() * WILD_POOL.length)];
    render();
    startCamera();
  }

  function close() {
    stopCamera();
    isThrowing = false;
  }

  return { open, close };
}
