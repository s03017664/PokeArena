/**
 * PokeArena v3.0 — Stage 3 Parent-Kid Custom Signature Move Workshop
 * Features:
 * - Craft 1 custom signature move per Pokémon (name + Cantonese voice + 18 types + custom VFX + bonus effect)
 * - Auto-Balance Creative Point Pool (higher power / stronger bonus effect automatically raises SP Cost & Cooldown)
 * - QR Code (PA3M:...) & JSON Share / Import + Global & Duel Room Toggle
 */

import { ALL_18_TYPES, POKEMON_LIST, getTypeMeta } from './data.js';
import { renderQrSvg } from './qrCode.js';
import { playSound, speakText } from './audio.js';
import { triggerHaptic } from './storage.js';

export const CUSTOM_VFX_PRESETS = [
  { id: 'fire',     label: '🔥 噴火烈焰柱' },
  { id: 'electric', label: '⚡ 天降雷霆落雷' },
  { id: 'water',    label: '💧 螺旋高壓水炮' },
  { id: 'dragon',   label: '🐉 星辰流星隕石' },
  { id: 'ice',      label: '❄️ 絕對零度冰柱' },
  { id: 'grass',    label: '🌿 狂暴飛葉風暴' },
  { id: 'psychic',  label: '🔮 超能念力波紋' },
  { id: 'ghost',    label: '👻 暗影黑洞漩渦' },
  { id: 'fairy',    label: '✨ 月光星塵光束' },
  { id: 'ground',   label: '🏜️ 斷崖大地岩刃' }
];

export const CUSTOM_EFFECT_PRESETS = [
  { id: 'none',      label: '⚔️ 純粹高傷爆發',   pts: 0, fx: { kind: 'pierce', tag: '🎨 親子必殺', bg: 'rgba(250,204,21,0.32)', color: '#fef08a' } },
  { id: 'paralyze',  label: '⚡ 60% 麻痺對手',   pts: 2, fx: { kind: 'status', status: 'paralyze', chance: 0.6, turns: 2, tag: '⚡ 親子麻痺', bg: 'rgba(234,179,8,0.32)', color: '#fef08a' } },
  { id: 'burn',      label: '🔥 60% 灼傷降攻',   pts: 2, fx: { kind: 'status', status: 'burn', chance: 0.6, turns: 2, tag: '🔥 親子灼傷', bg: 'rgba(249,115,22,0.32)', color: '#fdba74' } },
  { id: 'shield',    label: '🛡️ 攻後張開護盾',   pts: 2, fx: { kind: 'shield', tag: '🛡️ 攻守合一', bg: 'rgba(56,189,248,0.32)', color: '#bae6fd' } },
  { id: 'drain',     label: '💚 40% 吸血回血',   pts: 3, fx: { kind: 'drain', ratio: 0.4, tag: '💚 親子吸血', bg: 'rgba(16,185,129,0.32)', color: '#6ee7b7' } },
  { id: 'multihit',  label: '⚡ 3 段高速連擊',   pts: 3, fx: { kind: 'multihit', hits: 3, tag: '⚡ 3段必殺連擊', bg: 'rgba(56,189,248,0.34)', color: '#e0f2fe' } },
  { id: 'supercrit', label: '🌟 破盾＋60%暴擊',  pts: 3, fx: { kind: 'supercrit', chance: 0.6, tag: '🌟 破盾暴擊', bg: 'rgba(250,204,21,0.38)', color: '#fef9c3' } }
];

/**
 * Automatic Balance Point Lock Formula:
 * Budget Points = floor((power - 65) / 10) + effectPts (0..11)
 * Automatically scales SP Cost (50..110) and Cooldown Turns (0..3) so custom moves stay fun & fair!
 */
export function computeCustomMoveBalance(power, effectId) {
  const clampedPower = Math.max(65, Math.min(145, Number(power) || 95));
  const effObj = CUSTOM_EFFECT_PRESETS.find((e) => e.id === effectId) || CUSTOM_EFFECT_PRESETS[0];
  const powerPts = Math.round((clampedPower - 65) / 10); // 0..8
  const totalPts = powerPts + effObj.pts; // 0..11

  const spCost = Math.min(110, 50 + totalPts * 5);
  const cooldown = totalPts >= 9 ? 3 : (totalPts >= 6 ? 2 : (totalPts >= 3 ? 1 : 0));

  return {
    power: clampedPower,
    totalPts,
    maxPts: 11,
    spCost,
    cooldown,
    tierLabel: totalPts >= 8 ? '🔥 終極傳說級' : (totalPts >= 4 ? '⚡ 王牌必殺級' : '✨ 靈活速發級')
  };
}

export function encodeCustomMoveShare(card) {
  const compact = {
    v: 3,
    p: card.pokemonId,
    n: card.name,
    t: card.type,
    x: card.vfxType,
    w: card.power,
    e: card.effectId
  };
  const bytes = new TextEncoder().encode(JSON.stringify(compact));
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return 'PA3M:' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeCustomMoveShare(raw) {
  const txt = (raw || '').trim();
  if (!txt.startsWith('PA3M:')) return null;
  try {
    let b64 = txt.slice(5).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const d = JSON.parse(new TextDecoder().decode(bytes));
    if (!d || !d.p || !d.n) return null;
    const bal = computeCustomMoveBalance(d.w || 95, d.e || 'none');
    return {
      id: 'cm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      pokemonId: String(d.p),
      name: String(d.n).slice(0, 18),
      type: String(d.t || 'electric'),
      vfxType: String(d.x || d.t || 'electric'),
      power: bal.power,
      effectId: String(d.e || 'none'),
      spCost: bal.spCost,
      cooldown: bal.cooldown
    };
  } catch (e) {
    return null;
  }
}

/**
 * Convert a saved custom move card into a live Battle Move object.
 */
export function customCardToBattleMove(card) {
  const bal = computeCustomMoveBalance(card.power, card.effectId);
  const eff = CUSTOM_EFFECT_PRESETS.find((e) => e.id === card.effectId) || CUSTOM_EFFECT_PRESETS[0];
  return {
    name: card.name,
    dmg: bal.power,
    kind: 'ult',
    spCost: bal.spCost,
    cooldown: bal.cooldown,
    customType: card.type,
    vfxType: card.vfxType || card.type,
    isCustom: true,
    fx: { ...eff.fx },
    desc: `🎨 親子自訂必殺技（${getTypeMeta(card.type).name}系 · ${eff.label}）`
  };
}

export function createWorkshopController(ctx) {
  // ctx: { state, saveData, getPokemon, renderBattle, syncSave, showToast, openVoiceModalForCustomName }

  function getCustomMovesList() {
    if (!Array.isArray(ctx.saveData.customMoves)) ctx.saveData.customMoves = [];
    return ctx.saveData.customMoves;
  }

  function getCustomMoveForPokemon(pokemonId) {
    if (!ctx.state.allowCustomMoves) return null;
    const list = getCustomMovesList();
    const found = list.find((c) => c.pokemonId === pokemonId);
    return found ? customCardToBattleMove(found) : null;
  }

  function updateBalancePreview() {
    const power = Number(document.getElementById('wsPowerSlider')?.value || 105);
    const effectId = document.getElementById('wsEffectSelect')?.value || 'none';
    const bal = computeCustomMoveBalance(power, effectId);

    document.getElementById('wsPowerVal').textContent = String(bal.power);
    document.getElementById('wsBalanceSummary').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;font-weight:900;">
        <span style="color:#facc15;">⚖️ 自動平衡點數鎖：${bal.totalPts} / ${bal.maxPts} 點（${bal.tierLabel}）</span>
      </div>
      <div style="display:flex;gap:10px;margin-top:4px;font-size:11.5px;font-weight:800;color:var(--text-secondary);">
        <span>⚡ 氣力消耗：<strong style="color:#fde047;">${bal.spCost} 氣</strong></span>
        <span>❄️ 冷卻回合：<strong style="color:#7dd3fc;">${bal.cooldown === 0 ? '無冷卻' : `${bal.cooldown} 回合`}</strong></span>
      </div>
    `;
  }

  function renderSavedCustomMoves() {
    const list = getCustomMovesList();
    const box = document.getElementById('wsSavedList');
    if (!box) return;
    box.innerHTML = '';

    if (!list.length) {
      box.innerHTML = '<div style="text-align:center;font-size:12px;color:var(--text-muted);padding:12px;">仲未創作任何親子必殺技！喺上面幫小朋友創作第 1 招啦！</div>';
      return;
    }

    list.forEach((card) => {
      const pkmn = ctx.getPokemon(card.pokemonId);
      const tMeta = getTypeMeta(card.type);
      const bal = computeCustomMoveBalance(card.power, card.effectId);
      const eff = CUSTOM_EFFECT_PRESETS.find((e) => e.id === card.effectId) || CUSTOM_EFFECT_PRESETS[0];

      const row = document.createElement('div');
      row.className = 'glass-panel';
      row.style.padding = '10px';
      row.style.borderColor = 'rgba(250,204,21,0.55)';
      row.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div>
            <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
              <span class="type-chip" style="background:${tMeta.grad};font-size:9.5px;">${tMeta.icon}${tMeta.name}</span>
              <strong style="font-size:13.5px;color:#facc15;">🎨 ${card.name}</strong>
            </div>
            <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">
              綁定：<strong>${pkmn.name}</strong> · 威力 ${bal.power} · 耗${bal.spCost}氣 · ${bal.cooldown ? `冷卻${bal.cooldown}回` : '免冷卻'} · ${eff.label}
            </div>
          </div>
          <div style="display:flex;gap:5px;">
            <button type="button" class="hud-pill-btn ws-qr-btn" style="padding:4px 8px;font-size:11px;">📲 QR</button>
            <button type="button" class="hud-pill-btn ws-del-btn" style="padding:4px 8px;font-size:11px;border-color:#fb7185;color:#fda4af;">🗑️</button>
          </div>
        </div>
      `;

      row.querySelector('.ws-qr-btn').addEventListener('click', () => {
        playSound('click');
        const code = encodeCustomMoveShare(card);
        const qrBox = document.getElementById('wsQrShareBox');
        qrBox.classList.remove('hidden');
        document.getElementById('wsQrSvgWrap').innerHTML = renderQrSvg(code, 180);
        document.getElementById('wsQrCodeInput').value = code;
        ctx.showToast(`📲 已產生「${card.name}」招式分享 QR Code！`);
      });

      row.querySelector('.ws-del-btn').addEventListener('click', () => {
        playSound('click');
        ctx.saveData.customMoves = getCustomMovesList().filter((c) => c.id !== card.id);
        ctx.syncSave();
        renderSavedCustomMoves();
        ctx.renderBattle();
        ctx.showToast(`🗑️ 已刪除自訂招式「${card.name}」`);
      });

      box.appendChild(row);
    });
  }

  function populateWorkshopSelects() {
    const pkmnSel = document.getElementById('wsPokemonSelect');
    if (pkmnSel && !pkmnSel.options.length) {
      POKEMON_LIST.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = `${getTypeMeta(p.type).icon} ${p.name}`;
        pkmnSel.appendChild(opt);
      });
      pkmnSel.value = 'pikachu';
    }

    const typeSel = document.getElementById('wsTypeSelect');
    if (typeSel && !typeSel.options.length) {
      ALL_18_TYPES.forEach((t) => {
        const opt = document.createElement('option');
        opt.value = t.key;
        opt.textContent = `${t.icon} ${t.name}屬性`;
        typeSel.appendChild(opt);
      });
      typeSel.value = 'electric';
    }

    const vfxSel = document.getElementById('wsVfxSelect');
    if (vfxSel && !vfxSel.options.length) {
      CUSTOM_VFX_PRESETS.forEach((v) => {
        const opt = document.createElement('option');
        opt.value = v.id;
        opt.textContent = v.label;
        vfxSel.appendChild(opt);
      });
      vfxSel.value = 'electric';
    }

    const effSel = document.getElementById('wsEffectSelect');
    if (effSel && !effSel.options.length) {
      CUSTOM_EFFECT_PRESETS.forEach((e) => {
        const opt = document.createElement('option');
        opt.value = e.id;
        opt.textContent = `${e.label} (+${e.pts}點)`;
        effSel.appendChild(opt);
      });
      effSel.value = 'paralyze';
    }
  }

  function saveCurrentCustomMove() {
    const pokemonId = document.getElementById('wsPokemonSelect').value;
    const rawName = (document.getElementById('wsNameInput').value || '').trim();
    const name = rawName.slice(0, 18) || '仔仔超級必殺技';
    const type = document.getElementById('wsTypeSelect').value;
    const vfxType = document.getElementById('wsVfxSelect').value;
    const power = Number(document.getElementById('wsPowerSlider').value);
    const effectId = document.getElementById('wsEffectSelect').value;
    const bal = computeCustomMoveBalance(power, effectId);

    const card = {
      id: 'cm_' + Date.now(),
      pokemonId,
      name,
      type,
      vfxType,
      power: bal.power,
      effectId,
      spCost: bal.spCost,
      cooldown: bal.cooldown
    };

    // Replace existing custom move for this Pokémon (1 signature custom move per Pokémon)
    const rest = getCustomMovesList().filter((c) => c.pokemonId !== pokemonId);
    ctx.saveData.customMoves = [card, ...rest];
    ctx.syncSave();
    playSound('win');
    triggerHaptic('evolve');
    renderSavedCustomMoves();
    ctx.renderBattle();
    const pkmn = ctx.getPokemon(pokemonId);
    ctx.showToast(`🎨 已為「${pkmn.name}」裝備專屬必殺技「${name}」！`);
    if (ctx.state.announcerOn) speakText(`${pkmn.name}學會咗全新親子必殺技，${name}！`);
  }

  function importCustomMoveCode() {
    const raw = document.getElementById('wsImportInput')?.value || '';
    const decoded = decodeCustomMoveShare(raw);
    if (!decoded) {
      ctx.showToast('❌ 招式分享碼無效（必須以 PA3M: 開頭）');
      return;
    }
    const rest = getCustomMovesList().filter((c) => c.pokemonId !== decoded.pokemonId);
    ctx.saveData.customMoves = [decoded, ...rest];
    ctx.syncSave();
    renderSavedCustomMoves();
    ctx.renderBattle();
    document.getElementById('wsImportInput').value = '';
    ctx.showToast(`✅ 已成功匯入親子招式卡「${decoded.name}」！`);
  }

  function openWorkshopModal() {
    playSound('click');
    populateWorkshopSelects();
    updateBalancePreview();
    renderSavedCustomMoves();
    const toggle = document.getElementById('wsAllowToggle');
    if (toggle) toggle.checked = Boolean(ctx.state.allowCustomMoves);
    document.getElementById('wsQrShareBox')?.classList.add('hidden');
    document.getElementById('workshopModal')?.classList.remove('hidden');
  }

  function wireEvents() {
    document.getElementById('btnOpenWorkshop')?.addEventListener('click', openWorkshopModal);
    document.getElementById('btnCloseWorkshop')?.addEventListener('click', () => {
      document.getElementById('workshopModal')?.classList.add('hidden');
    });
    document.getElementById('workshopModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'workshopModal') e.target.classList.add('hidden');
    });
    document.getElementById('wsPowerSlider')?.addEventListener('input', updateBalancePreview);
    document.getElementById('wsEffectSelect')?.addEventListener('change', updateBalancePreview);
    document.getElementById('btnSaveCustomMove')?.addEventListener('click', saveCurrentCustomMove);
    document.getElementById('btnImportCustomMove')?.addEventListener('click', importCustomMoveCode);
    document.getElementById('btnCopyWsQr')?.addEventListener('click', () => {
      const val = document.getElementById('wsQrCodeInput')?.value || '';
      navigator.clipboard?.writeText(val).catch(() => {});
      ctx.showToast('📋 已複製招式分享碼！');
    });
    document.getElementById('wsAllowToggle')?.addEventListener('change', (e) => {
      ctx.state.allowCustomMoves = Boolean(e.target.checked);
      ctx.syncSave();
      ctx.renderBattle();
      ctx.showToast(ctx.state.allowCustomMoves ? '🎨 已開啟對戰使用自訂招式' : '🔒 已關閉對戰自訂招式（純官方規則）');
    });
  }

  return {
    wireEvents,
    openWorkshopModal,
    getCustomMoveForPokemon
  };
}
