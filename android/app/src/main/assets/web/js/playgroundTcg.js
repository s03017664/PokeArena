/**
 * PokeArena v5.0 — Playground Mode 3: TCG Booster Pack Ripper + Holo Foil Cards + QR Code Trade Machine
 * - Theme Packs: Classic Starters, Legendary Mythics, Shiny Secret, Daily 1 Free Pack
 * - Tactile horizontal finger-swipe / click pack-ripping animation with foil rip SFX
 * - Rarity tiers: N / R / SR / SSR Shiny Holographic Foil (tilt/pointer holo sheen)
 * - QR Code Parent-Kid Card Trade Machine (PA5C: protocol) for exchanging duplicate foil cards!
 */

import { getBattleSpriteChain } from './spriteEngine.js';
import { playSound, speakText } from './audio.js';
import { playPokemonCry } from './pokemonCry.js';
import { spendGymCoins, awardGymCoins } from './rewardsVault.js';
import { generateQrSvg } from './qrCode.js';
import { triggerHaptic } from './storage.js';

const TCG_PACKS = [
  {
    id: 'starter',
    name: '經典御三家卡包',
    icon: '🔥',
    cost: 80,
    grad: 'linear-gradient(145deg,#f97316,#e11d48,#facc15)',
    pool: [
      { dexId: 1, name: '妙蛙種子', rarity: 'N' }, { dexId: 4, name: '小火龍', rarity: 'N' },
      { dexId: 7, name: '傑尼龜', rarity: 'N' }, { dexId: 25, name: '皮卡丘', rarity: 'R' },
      { dexId: 133, name: '伊布', rarity: 'R' }, { dexId: 6, name: '噴火龍', rarity: 'SR' },
      { dexId: 9, name: '水箭龜', rarity: 'SR' }, { dexId: 3, name: '妙蛙花', rarity: 'SR' },
      { dexId: 658, name: '異色甲賀忍蛙', rarity: 'SSR', shiny: true },
      { dexId: 6, name: '異色黑噴火龍', rarity: 'SSR', shiny: true }
    ]
  },
  {
    id: 'legendary',
    name: '傳說神獸卡包',
    icon: '👑',
    cost: 150,
    grad: 'linear-gradient(145deg,#4f46e5,#9333ea,#00e5ff)',
    pool: [
      { dexId: 149, name: '快龍', rarity: 'R' }, { dexId: 448, name: '路卡利歐', rarity: 'R' },
      { dexId: 445, name: '烈咬陸鯊', rarity: 'R' }, { dexId: 150, name: '超夢', rarity: 'SR' },
      { dexId: 249, name: '洛奇亞', rarity: 'SR' }, { dexId: 382, name: '蓋歐卡', rarity: 'SR' },
      { dexId: 383, name: '固拉多', rarity: 'SR' }, { dexId: 384, name: '異色黑烈空坐', rarity: 'SSR', shiny: true },
      { dexId: 151, name: '異色藍夢幻', rarity: 'SSR', shiny: true },
      { dexId: 1007, name: '故勒頓 EX', rarity: 'SSR', shiny: false }
    ]
  },
  {
    id: 'shiny',
    name: '異色秘境閃卡包',
    icon: '✨',
    cost: 220,
    grad: 'linear-gradient(145deg,#db2777,#facc15,#00e5ff)',
    pool: [
      { dexId: 131, name: '異色拉普拉斯', rarity: 'R', shiny: true },
      { dexId: 197, name: '異色月亮伊布', rarity: 'SR', shiny: true },
      { dexId: 282, name: '異色沙奈朵', rarity: 'SR', shiny: true },
      { dexId: 376, name: '異色巨金怪', rarity: 'SR', shiny: true },
      { dexId: 700, name: '異色仙子伊布', rarity: 'SR', shiny: true },
      { dexId: 94, name: '異色白色耿鬼', rarity: 'SSR', shiny: true },
      { dexId: 25, name: '異色黃金皮卡丘', rarity: 'SSR', shiny: true },
      { dexId: 130, name: '異色紅色暴鯉龍', rarity: 'SSR', shiny: true }
    ]
  }
];

function getTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function createPlaygroundTcgController({ saveData, syncSave, showToast }) {
  let activeSubTab = 'packs'; // 'packs' | 'binder' | 'trade'
  let pendingPack = null;
  let pulledCards = [];
  let tradeQrCardKey = null;

  function ensureTcgStore() {
    if (!saveData.tcgCards || typeof saveData.tcgCards !== 'object') saveData.tcgCards = {};
  }

  function cardKeyOf(c) {
    return `${c.dexId}_${c.rarity}_${c.shiny ? 'S' : 'N'}`;
  }

  function addCardToCollection(c) {
    ensureTcgStore();
    const key = cardKeyOf(c);
    if (!saveData.tcgCards[key]) {
      saveData.tcgCards[key] = { ...c, count: 0 };
    }
    saveData.tcgCards[key].count += 1;
  }

  function rollPackCards(pack) {
    const out = [];
    for (let i = 0; i < 4; i++) {
      const r = Math.random();
      let tier = 'N';
      if (i === 3) {
        tier = r < 0.28 ? 'SSR' : (r < 0.72 ? 'SR' : 'R');
      } else {
        tier = r < 0.1 ? 'SSR' : (r < 0.32 ? 'SR' : (r < 0.68 ? 'R' : 'N'));
      }
      const candidates = pack.pool.filter((p) => p.rarity === tier);
      const list = candidates.length ? candidates : pack.pool;
      const picked = list[Math.floor(Math.random() * list.length)];
      out.push({ ...picked });
    }
    return out;
  }

  function startPackOpen(pack, isFree = false) {
    if (!isFree) {
      if (!spendGymCoins(saveData, pack.cost, { syncSave, showToast })) return;
    } else {
      saveData.tcgFreePackDate = getTodayKey();
      syncSave();
    }
    pendingPack = pack;
    pulledCards = [];
    playSound('switch_ok');
    render();
  }

  function ripPendingPack() {
    if (!pendingPack) return;
    const wrapper = document.getElementById('tcgPackWrapper');
    if (wrapper) wrapper.classList.add('is-ripped');
    playSound('tear');
    triggerHaptic('evolve');

    const cards = rollPackCards(pendingPack);
    cards.forEach(addCardToCollection);
    syncSave();

    setTimeout(() => {
      pulledCards = cards;
      pendingPack = null;
      const hasSsr = cards.some((c) => c.rarity === 'SSR');
      if (hasSsr) {
        playSound('shiny');
        speakText('嘩！抽中超稀有 SSR 異色雷射閃卡呀！');
      } else {
        playSound('win');
      }
      render();
    }, 440);
  }

  function importTradeCode(rawCode) {
    const cleaned = String(rawCode || '').trim();
    if (!cleaned.startsWith('PA5C:')) {
      showToast('❌ 無效換卡碼（應以 PA5C: 開頭）');
      return;
    }
    try {
      const parts = cleaned.slice(5).split('|');
      const dexId = Number(parts[0]);
      const rarity = parts[1] || 'SR';
      const shiny = parts[2] === '1';
      const name = decodeURIComponent(parts[3] || `寶可夢 #${dexId}`);
      if (!dexId) throw new Error('bad dexId');
      addCardToCollection({ dexId, name, rarity, shiny });
      awardGymCoins(saveData, 20, '親子換卡成功', { syncSave, showToast });
      playSound('shiny');
      playPokemonCry(dexId);
      showToast(`🃏 換卡成功！已收入「${name} (${rarity})」進卡冊！`);
      activeSubTab = 'binder';
      render();
    } catch {
      showToast('❌ 換卡碼格式錯誤，請重新掃描或貼上！');
    }
  }

  function renderCardHtml(c, extraBtn = '') {
    const urls = getBattleSpriteChain(c.dexId, { visualMode: 'artwork', isShiny: Boolean(c.shiny) });
    return `
      <div class="tcg-holo-card rarity-${c.rarity}" data-holo-card="1" data-cry-id="${c.dexId}">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;font-weight:900;margin-bottom:4px;">
          <span style="color:${c.rarity === 'SSR' ? '#fde047' : (c.rarity === 'SR' ? '#e879f9' : '#7dd3fc')};">${c.rarity}${c.shiny ? ' ✨' : ''}</span>
          ${c.count ? `<span style="opacity:.8;">×${c.count}</span>` : ''}
        </div>
        <img src="${urls[0]}" data-urls="${urls.join('|')}" data-fb="0" onerror="window.handlePokeImgError(this)" style="width:88px;height:88px;object-fit:contain;margin:0 auto;display:block;" alt="${c.name}" />
        <div style="font-size:12px;font-weight:900;margin-top:4px;">${c.name}</div>
        ${extraBtn}
      </div>
    `;
  }

  function render() {
    ensureTcgStore();
    const body = document.getElementById('playgroundModalBody');
    if (!body) return;

    const freeAvailable = saveData.tcgFreePackDate !== getTodayKey();
    const allOwned = Object.entries(saveData.tcgCards).map(([k, v]) => ({ key: k, ...v }));
    const duplicates = allOwned.filter((c) => c.count >= 2);

    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
          <button type="button" class="filter-pill ${activeSubTab === 'packs' ? 'is-active' : ''}" data-tcgtab="packs">🎁 撕卡包抽卡</button>
          <button type="button" class="filter-pill ${activeSubTab === 'binder' ? 'is-active' : ''}" data-tcgtab="binder">📖 閃卡冊 (${allOwned.length})</button>
          <button type="button" class="filter-pill ${activeSubTab === 'trade' ? 'is-active' : ''}" data-tcgtab="trade">📲 QR 換卡機</button>
        </div>

        ${activeSubTab === 'packs' ? (
          pendingPack ? `
            <div style="text-align:center;">
              <div style="font-size:13px;font-weight:900;color:#fde047;margin-bottom:4px;">👆 用手指喺卡包頂部「橫向掃過」或者撳一下撕開卡包！</div>
              <div id="tcgPackWrapper" class="tcg-pack-wrapper" style="background:${pendingPack.grad};">
                <div class="tcg-pack-top-strip">✂️ 橫掃撕開卡包 ➔</div>
                <div style="font-size:52px;margin-top:18px;">${pendingPack.icon}</div>
                <div style="font-size:16px;font-weight:900;color:#fff;margin-top:8px;">${pendingPack.name}</div>
                <div style="font-size:11px;color:rgba(255,255,255,0.85);margin-top:4px;">內含 4 張隨機寶可夢閃卡</div>
              </div>
              <button type="button" id="btnRipPackNow" class="sw2-btn-gold" style="margin-top:6px;">✂️ 一鍵撕開卡包！</button>
            </div>
          ` : `
            ${pulledCards.length ? `
              <div class="glass-panel" style="padding:12px;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <strong style="font-size:13.5px;color:#fde047;">✨ 剛抽出嘅閃卡（點擊聽叫聲＋滑動睇雷射光！）</strong>
                </div>
                <div class="tcg-card-grid">${pulledCards.map((c) => renderCardHtml(c)).join('')}</div>
              </div>
            ` : ''}

            ${freeAvailable ? `
              <button type="button" id="btnDailyFreePack" class="sw2-btn-gold" style="width:100%;padding:13px;font-size:14px;">
                🎁 領取今日免費 1 包「經典御三家卡包」！
              </button>
            ` : ''}

            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:10px;">
              ${TCG_PACKS.map((p) => `
                <div class="glass-panel" style="padding:14px;text-align:center;display:flex;flex-direction:column;gap:8px;border-top:4px solid #facc15;">
                  <div style="font-size:34px;">${p.icon}</div>
                  <div style="font-size:14px;font-weight:900;">${p.name}</div>
                  <div style="font-size:11.5px;color:var(--text-muted);">每次抽出 4 張 · 必中 R 以上</div>
                  <button type="button" class="sw2-btn-primary" data-buy-pack="${p.id}">🪙 ${p.cost} 抽一包</button>
                </div>
              `).join('')}
            </div>
          `
        ) : activeSubTab === 'binder' ? `
          <div class="tcg-card-grid">
            ${allOwned.length ? allOwned.map((c) => renderCardHtml(c)).join('') : '<div class="sw2-empty-hint" style="grid-column:1/-1;">仲未有卡片，去「🎁 撕卡包抽卡」免費拆一包啦！</div>'}
          </div>
        ` : `
          <div class="glass-panel" style="padding:14px;display:flex;flex-direction:column;gap:10px;">
            <strong style="font-size:13.5px;">📤 送出重複閃卡生成 QR Code（爸爸／朋友掃碼接收）</strong>
            ${duplicates.length ? `
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${duplicates.map((d) => `
                  <button type="button" class="filter-pill ${tradeQrCardKey === d.key ? 'is-active' : ''}" data-share-card="${d.key}">
                    ${d.name} (${d.rarity}) ×${d.count}
                  </button>
                `).join('')}
              </div>
              <div id="tcgTradeQrBox" style="text-align:center;"></div>
            ` : `<div class="sw2-empty-hint">抽到重複（×2 以上）嘅閃卡就可以生成 QR Code 同爸爸交換！</div>`}

            <hr style="border:none;border-top:1px solid var(--border-subtle);width:100%;margin:4px 0;" />
            <strong style="font-size:13.5px;">📥 接收對方換卡碼（貼上或掃碼）</strong>
            <div style="display:flex;gap:6px;">
              <input id="tcgTradeImportInput" type="text" class="game-input" style="padding:8px 10px;font-size:12px;" placeholder="貼上 PA5C:... 換卡碼" />
              <button type="button" id="btnImportTcgCard" class="sw2-btn-primary">接收卡片</button>
            </div>
          </div>
        `}
      </div>
    `;

    // Wire events
    body.querySelectorAll('[data-tcgtab]').forEach((b) => {
      b.addEventListener('click', () => { playSound('switch_nav'); activeSubTab = b.dataset.tcgtab; render(); });
    });
    body.querySelector('#btnDailyFreePack')?.addEventListener('click', () => startPackOpen(TCG_PACKS[0], true));
    body.querySelectorAll('[data-buy-pack]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = TCG_PACKS.find((x) => x.id === b.dataset.buyPack);
        if (p) startPackOpen(p, false);
      });
    });

    // Swipe-to-rip gesture on pack!
    const packEl = body.querySelector('#tcgPackWrapper');
    if (packEl) {
      let startX = null;
      packEl.addEventListener('pointerdown', (e) => { startX = e.clientX; });
      packEl.addEventListener('pointermove', (e) => {
        if (startX !== null && Math.abs(e.clientX - startX) > 48) {
          startX = null;
          ripPendingPack();
        }
      });
      packEl.addEventListener('pointerup', () => { startX = null; });
    }
    body.querySelector('#btnRipPackNow')?.addEventListener('click', ripPendingPack);

    // Holo sheen pointer tilt + click cry
    body.querySelectorAll('[data-holo-card]').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const pct = ((e.clientX - rect.left) / rect.width - 0.5) * 90;
        card.style.setProperty('--holo-x', `${pct}%`);
      });
      card.addEventListener('click', () => {
        playPokemonCry(Number(card.dataset.cryId));
      });
    });

    // Trade QR generation
    body.querySelectorAll('[data-share-card]').forEach((b) => {
      b.addEventListener('click', () => {
        tradeQrCardKey = b.dataset.shareCard;
        render();
      });
    });

    const qrBox = body.querySelector('#tcgTradeQrBox');
    if (qrBox && tradeQrCardKey && saveData.tcgCards[tradeQrCardKey]) {
      const c = saveData.tcgCards[tradeQrCardKey];
      const payload = `PA5C:${c.dexId}|${c.rarity}|${c.shiny ? '1' : '0'}|${encodeURIComponent(c.name)}`;
      let svg = '';
      try { svg = generateQrSvg(payload, 176); } catch {}
      qrBox.innerHTML = `
        <div style="display:inline-block;padding:8px;background:#fff;border-radius:16px;">${svg}</div>
        <div style="font-size:11px;color:#7dd3fc;margin-top:6px;word-break:break-all;">${payload}</div>
        <button type="button" id="btnConfirmSentCard" class="hud-pill-btn" style="margin-top:6px;">✅ 對方已掃碼（扣減 1 張重複卡）</button>
      `;
      qrBox.querySelector('#btnConfirmSentCard')?.addEventListener('click', () => {
        if (saveData.tcgCards[tradeQrCardKey].count > 1) {
          saveData.tcgCards[tradeQrCardKey].count -= 1;
          syncSave();
          awardGymCoins(saveData, 20, '分享卡片獎勵', { syncSave, showToast });
          render();
        }
      });
    }

    body.querySelector('#btnImportTcgCard')?.addEventListener('click', () => {
      const val = body.querySelector('#tcgTradeImportInput')?.value || '';
      importTradeCode(val);
    });
  }

  function open() {
    activeSubTab = 'packs';
    pendingPack = null;
    render();
  }

  function close() {
    pendingPack = null;
  }

  return { open, close };
}
