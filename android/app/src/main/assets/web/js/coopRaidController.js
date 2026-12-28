/**
 * PokeArena v4.0 — Stage 3: 2v2 Parent-Kid Co-op Raid Boss Battle (極巨／太晶團體戰)
 * Features:
 * - 6 Giant Legendary / G-Max / Tera Raid Bosses with authentic animated sprites & giant aura
 * - Single-device shared-screen co-op + Zero-Install QR Code dual-device co-op (LAN / BroadcastChannel)
 * - Multi-phase Crystal Shields at 65% & 30% HP (60% damage reduction; broken shields stun Boss 1 turn)
 * - Danger Telegraph warning 1 turn before Boss unleashes full-party AoE ultimate
 * - 3 Team Cheers per player (Heal All / ATK Boost / Party Shield)
 * - 100% Parent-Kid Bond Fusion Ultimate (full-screen dual cut-in + massive damage + instant shield break!)
 */

import { getTypeMeta, getEffectiveness, renderPokemonImgHtml } from './data.js';
import { renderBattleStageAvatarHtml } from './spriteEngine.js';
import { playSound, speakText } from './audio.js';
import { triggerHaptic } from './storage.js';
import { generateRoomCode } from './duelNetwork.js';
import { renderQrSvg, encodeRoomInvitePayload } from './qrCode.js';
import { addBondXp, adjustBondBerries } from './itemsBondEngine.js';

export const RAID_BOSSES = [
  {
    id: 'gmax_charizard',
    dexId: 10196,
    fallbackDexId: 6,
    name: '超極巨噴火龍',
    title: '極巨煉獄霸主',
    type: 'fire',
    types: ['fire', 'flying'],
    maxHp: 1150,
    shieldBars: 4,
    auraClass: 'aura-gmax',
    normalMove: { name: '極巨火爆', dmg: 52, type: 'fire' },
    aoeMove: { name: '超極巨地獄滅焰', dmg: 88, type: 'fire' }
  },
  {
    id: 'eternatus',
    dexId: 890,
    fallbackDexId: 890,
    name: '無極汰那',
    title: '極巨能量源頭',
    type: 'dragon',
    types: ['poison', 'dragon'],
    maxHp: 1280,
    shieldBars: 4,
    auraClass: 'aura-gmax',
    normalMove: { name: '極巨炮', dmg: 58, type: 'dragon' },
    aoeMove: { name: '無極光束・滅世衝擊', dmg: 96, type: 'dragon' }
  },
  {
    id: 'raid_mewtwo',
    dexId: 150,
    fallbackDexId: 150,
    name: '超夢',
    title: '最強基因傳說',
    type: 'psychic',
    types: ['psychic'],
    maxHp: 1220,
    shieldBars: 4,
    auraClass: 'aura-mega',
    normalMove: { name: '精神擊破', dmg: 56, type: 'psychic' },
    aoeMove: { name: '超念力次元崩壞', dmg: 92, type: 'psychic' }
  },
  {
    id: 'raid_rayquaza',
    dexId: 384,
    fallbackDexId: 384,
    name: '烈空坐',
    title: '天空神龍降臨',
    type: 'dragon',
    types: ['dragon', 'flying'],
    maxHp: 1250,
    shieldBars: 4,
    auraClass: 'aura-mega',
    normalMove: { name: '畫龍點睛', dmg: 58, type: 'flying' },
    aoeMove: { name: '天空龍星風暴', dmg: 94, type: 'dragon' }
  },
  {
    id: 'tera_garchomp',
    dexId: 445,
    fallbackDexId: 445,
    name: '太晶烈咬陸鯊',
    title: '太晶地龍王者',
    type: 'dragon',
    types: ['dragon', 'ground'],
    maxHp: 1180,
    shieldBars: 3,
    auraClass: 'aura-tera',
    normalMove: { name: '太晶爆發・龍爪', dmg: 54, type: 'dragon' },
    aoeMove: { name: '太晶地震大崩裂', dmg: 90, type: 'ground' }
  },
  {
    id: 'raid_miraidon',
    dexId: 1008,
    fallbackDexId: 1008,
    name: '密勒頓',
    title: '未來閃電神獸',
    type: 'electric',
    types: ['electric', 'dragon'],
    maxHp: 1240,
    shieldBars: 4,
    auraClass: 'aura-tera',
    normalMove: { name: '閃電猛衝', dmg: 57, type: 'electric' },
    aoeMove: { name: '強子引擎・超載雷暴', dmg: 95, type: 'electric' }
  }
];

export function createCoopRaidController(ctx) {
  let raid = null;
  let coopChannel = null;
  let coopRoomCode = '';

  function openModal() {
    playSound('click');
    const modal = document.getElementById('coopRaidModal');
    if (!modal) return;
    if (!raid || raid.finished) {
      renderBossLobby();
    } else {
      renderRaidArena();
    }
    modal.classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('coopRaidModal')?.classList.add('hidden');
  }

  function startCoopQrShare(bossId) {
    coopRoomCode = generateRoomCode();
    const pagesUrl = (ctx.state.remotePagesUrl || '').trim();
    const baseUrl = pagesUrl || `${window.location.origin}${window.location.pathname}`;
    const url = `${baseUrl}?room=${coopRoomCode}&mode=lan&raid=${encodeURIComponent(bossId)}`;
    const qrBox = document.getElementById('raidQrBox');
    if (qrBox) {
      qrBox.classList.remove('hidden');
      qrBox.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;justify-content:center;">
          <div style="background:#fff;padding:8px;border-radius:12px;width:136px;height:136px;display:flex;align-items:center;justify-content:center;">
            ${renderQrSvg(url, 120)}
          </div>
          <div style="flex:1;min-width:180px;font-size:11.5px;display:flex;flex-direction:column;gap:5px;">
            <strong style="color:#7dd3fc;">📱 免安裝雙機協力房已開！</strong>
            <div>房號：<strong style="color:#fde047;letter-spacing:2px;">${coopRoomCode}</strong></div>
            <div style="color:var(--text-secondary);">叫仔仔／爸爸用手機相機掃碼即可聯手圍攻 BOSS！或者直接按下方「單機同屏開打」。</div>
            <button id="btnCopyRaidUrl" type="button" class="hud-pill-btn" style="width:fit-content;font-size:11px;border-color:#38bdf8;">🔗 複製協力連結</button>
          </div>
        </div>
      `;
      qrBox.querySelector('#btnCopyRaidUrl')?.addEventListener('click', () => {
        navigator.clipboard?.writeText(url).catch(() => {});
        ctx.showToast('🔗 已複製 2v2 協力討伐連結！');
      });
    }
    try {
      if (coopChannel) coopChannel.close();
      coopChannel = new BroadcastChannel(`pokearena_raid_${coopRoomCode}`);
      coopChannel.onmessage = (ev) => {
        if (ev.data?.type === 'RAID_SYNC' && ev.data.raid) {
          raid = ev.data.raid;
          renderRaidArena();
        }
      };
    } catch (e) {}
  }

  function broadcastRaidState() {
    if (!coopChannel || !raid) return;
    try {
      coopChannel.postMessage({ type: 'RAID_SYNC', raid });
    } catch (e) {}
  }

  function renderBossLobby() {
    const body = document.getElementById('coopRaidBody');
    if (!body) return;
    const p1 = ctx.getPokemon(ctx.state.fighters[1].id);
    const p2 = ctx.getPokemon(ctx.state.fighters[2].id);
    const clears = ctx.saveData.raidClears || 0;

    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:10px 12px;border-radius:14px;background:var(--surface-inset);border:1px solid var(--border-subtle);">
        <div style="font-size:12px;">
          <strong>👨‍👦 目前出戰拍檔：</strong>
          <span style="color:#38bdf8;font-weight:900;">爸爸·${p1.name}</span> ＋
          <span style="color:#fb7185;font-weight:900;">仔仔·${p2.name}</span>
        </div>
        <span class="type-chip" style="background:rgba(250,204,21,0.2);color:#fde047;">🏆 已討伐 ${clears} 次</span>
      </div>
      <div id="raidQrBox" class="hidden" style="padding:10px;border-radius:14px;background:rgba(14,165,233,0.12);border:1px solid rgba(56,189,248,0.45);"></div>
      <div style="font-size:12px;font-weight:900;color:var(--text-secondary);">揀選超巨型傳說 BOSS（65%／30% 開結晶護盾 · 100% 父子合體大絕）：</div>
      <div class="raid-boss-grid">
        ${RAID_BOSSES.map((b) => {
          const tm = getTypeMeta(b.type);
          return `
            <div class="raid-boss-card" style="border-color:${tm.hex}66;">
              <div style="display:flex;align-items:center;gap:10px;">
                <div style="width:66px;height:66px;border-radius:14px;background:${tm.grad};padding:4px;flex-shrink:0;" class="${b.auraClass}">
                  ${renderPokemonImgHtml(b.dexId, b.name, 'w-full h-full')}
                </div>
                <div style="flex:1;min-width:0;">
                  <div style="font-size:14px;font-weight:900;">${b.name}</div>
                  <div style="font-size:10.5px;color:#fde047;font-weight:800;">${b.title}</div>
                  <div style="font-size:10.5px;color:var(--text-secondary);margin-top:3px;">HP ${b.maxHp} · 護盾 ${b.shieldBars} 格</div>
                </div>
              </div>
              <div style="display:flex;gap:6px;margin-top:8px;">
                <button type="button" class="hud-pill-btn btn-start-raid" data-boss="${b.id}" style="flex:1;justify-content:center;border-color:#f43f5e;background:linear-gradient(135deg,rgba(244,63,94,0.28),rgba(245,158,11,0.25));">⚔️ 單機2v1開打</button>
                <button type="button" class="hud-pill-btn btn-qr-raid" data-boss="${b.id}" style="border-color:#38bdf8;color:#7dd3fc;">📱 QR協力</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    body.querySelectorAll('.btn-start-raid').forEach((btn) => {
      btn.addEventListener('click', () => startRaidBattle(btn.dataset.boss));
    });
    body.querySelectorAll('.btn-qr-raid').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSound('click');
        startCoopQrShare(btn.dataset.boss);
      });
    });
  }

  function startRaidBattle(bossId) {
    const bossCfg = RAID_BOSSES.find((b) => b.id === bossId) || RAID_BOSSES[0];
    const p1 = ctx.getPokemon(ctx.state.fighters[1].id);
    const p2 = ctx.getPokemon(ctx.state.fighters[2].id);

    raid = {
      boss: {
        ...bossCfg,
        hp: bossCfg.maxHp,
        shieldLeft: 0,
        phase65Triggered: false,
        phase30Triggered: false,
        stunnedTurns: 0,
        dangerCharging: false
      },
      allies: {
        1: { id: p1.id, dexId: p1.dexId, name: p1.name, type: p1.type, types: p1.types, hp: Math.round(p1.maxHp * 1.15), maxHp: Math.round(p1.maxHp * 1.15), sp: 50, cheersLeft: 3, atkBuff: 1.0, shield: false },
        2: { id: p2.id, dexId: p2.dexId, name: p2.name, type: p2.type, types: p2.types, hp: Math.round(p2.maxHp * 1.15), maxHp: Math.round(p2.maxHp * 1.15), sp: 50, cheersLeft: 3, atkBuff: 1.0, shield: false }
      },
      activeActor: 1, // 1 = Dad, 2 = Kid
      resonance: 20,  // 0..100% Parent-Kid Fusion Gauge
      round: 1,
      maxHit: 0,
      maxHitBy: p1.name,
      shieldsBroken: 0,
      finished: false,
      won: false,
      logs: [`🐲 超巨型「${bossCfg.name}」降臨！爸爸同仔仔聯手 2v1 討伐開始！`]
    };

    playSound('ult');
    triggerHaptic('ult');
    if (ctx.state.announcerOn) {
      speakText(`超巨型傳說寶可夢${bossCfg.name}登場！爸爸同仔仔一齊合力討伐啦！`);
    }
    broadcastRaidState();
    renderRaidArena();
  }

  function checkBossShieldThresholds() {
    const b = raid.boss;
    const pct = b.hp / b.maxHp;
    if (!b.phase65Triggered && pct <= 0.65 && b.hp > 0) {
      b.phase65Triggered = true;
      b.shieldLeft = b.shieldBars;
      raid.logs.unshift(`💎 BOSS 血量跌穿 65%！展開【結晶護盾 ${b.shieldBars} 格】（減傷 60%）！快用屬性剋制或絕招破盾！`);
      playSound('click');
      if (ctx.state.announcerOn) speakText(`${b.name}展開咗結晶護盾！快啲合力破盾呀！`);
    } else if (!b.phase30Triggered && pct <= 0.30 && b.hp > 0) {
      b.phase30Triggered = true;
      b.shieldLeft = b.shieldBars;
      raid.logs.unshift(`💎 BOSS 進入狂暴階段（30% HP）！再次展開【結晶護盾 ${b.shieldBars} 格】！`);
      playSound('click');
      if (ctx.state.announcerOn) speakText(`${b.name}再次展開終極結晶護盾！頂住呀！`);
    }
  }

  function executeAllyAction(actorNum, action) {
    if (!raid || raid.finished || raid.activeActor !== actorNum) return;
    const ally = raid.allies[actorNum];
    const partner = raid.allies[actorNum === 1 ? 2 : 1];
    const pkmn = ctx.getPokemon(ally.id);
    const boss = raid.boss;
    const owner = actorNum === 1 ? '爸爸' : '仔仔';

    if (action.kind === 'fusion') {
      if (raid.resonance < 100) return;
      raid.resonance = 0;
      const baseFusion = 260 + Math.round((ally.atkBuff + partner.atkBuff - 2) * 80);
      const shieldBrokenNow = boss.shieldLeft > 0;
      boss.shieldLeft = 0;
      boss.dangerCharging = false;
      boss.stunnedTurns = 1;
      boss.hp = Math.max(0, boss.hp - baseFusion);
      if (shieldBrokenNow) raid.shieldsBroken += 1;
      if (baseFusion > raid.maxHit) { raid.maxHit = baseFusion; raid.maxHitBy = `${ally.name}×${partner.name}`; }
      raid.logs.unshift(`🌟💥【父子合體連攜絕招！】${ally.name} × ${partner.name} 雙重共鳴爆發，重創 ${baseFusion} 傷害並強制破盾暈眩 BOSS！`);
      playSound('ult');
      triggerHaptic('ult');
      if (ctx.state.announcerOn) speakText(`太熱血啦！父子合體連攜絕招爆發！直接重創${boss.name}並打破護盾！`);
      checkBossShieldThresholds();
      finalizeAfterAllyAction(actorNum);
      return;
    }

    if (action.kind === 'cheer') {
      if (ally.cheersLeft <= 0) return;
      ally.cheersLeft -= 1;
      raid.resonance = Math.min(100, raid.resonance + 22);
      if (action.cheerType === 'heal') {
        [ally, partner].forEach((a) => {
          if (a.hp > 0) a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.35));
          else a.hp = Math.round(a.maxHp * 0.35);
        });
        raid.logs.unshift(`📣💚 ${owner}發動「全體打氣回血」！父子雙精靈回復 35% HP，共鳴 +22%！`);
        playSound('heal');
      } else if (action.cheerType === 'atk') {
        ally.atkBuff = Math.min(1.8, ally.atkBuff + 0.3);
        partner.atkBuff = Math.min(1.8, partner.atkBuff + 0.3);
        raid.logs.unshift(`📣🔥 ${owner}發動「全體熱血加攻」！父子攻擊力 +30%，共鳴 +22%！`);
        playSound('click');
      } else {
        ally.shield = true;
        partner.shield = true;
        raid.logs.unshift(`📣🛡️ ${owner}發動「全體減傷鐵壁」！抵擋 BOSS 下次傷害 50%，共鳴 +22%！`);
        playSound('click');
      }
      finalizeAfterAllyAction(actorNum);
      return;
    }

    // Attack move (normal or ult)
    const isUlt = action.kind === 'ult';
    if (isUlt && ally.sp < 60) {
      ctx.showToast('氣力未夠 60 SP！先出普通招儲氣！');
      return;
    }
    const moveObj = isUlt
      ? (pkmn.moves[4] || pkmn.moves[pkmn.moves.length - 1])
      : (pkmn.moves[action.moveIdx || 0] || pkmn.moves[0]);
    const eff = getEffectiveness(pkmn.type, boss.types);
    let dmg = Math.round((moveObj.dmg || 45) * (isUlt ? 1.55 : 1.15) * eff.mult * ally.atkBuff);
    const shielded = boss.shieldLeft > 0;
    if (shielded) {
      dmg = Math.max(15, Math.round(dmg * 0.4));
      const breakAmt = (isUlt || eff.mult >= 1.2) ? 2 : 1;
      boss.shieldLeft = Math.max(0, boss.shieldLeft - breakAmt);
      if (boss.shieldLeft === 0) {
        boss.stunnedTurns = 1;
        boss.dangerCharging = false;
        raid.shieldsBroken += 1;
        raid.logs.unshift(`💥💎 破盾成功！${boss.name}陷入暈眩 1 回合！`);
        if (ctx.state.announcerOn) speakText(`漂亮！成功打破結晶護盾，${boss.name}暈咗啦！`);
      }
    }
    boss.hp = Math.max(0, boss.hp - dmg);
    if (isUlt) ally.sp = Math.max(0, ally.sp - 60);
    else ally.sp = Math.min(100, ally.sp + 30);
    raid.resonance = Math.min(100, raid.resonance + (isUlt ? 25 : 14));
    if (dmg > raid.maxHit) { raid.maxHit = dmg; raid.maxHitBy = ally.name; }

    raid.logs.unshift(`${isUlt ? '💥' : '⚔️'} ${owner}嘅${ally.name}使出「${moveObj.name}」，對${boss.name}造成 ${dmg} 傷害${eff.mult >= 1.2 ? '（🔥剋制！）' : ''}${shielded ? '（護盾減傷）' : ''}！`);
    playSound(isUlt ? 'ult' : 'hit', pkmn.type);
    triggerHaptic(isUlt ? 'ult' : 'hit');
    checkBossShieldThresholds();
    finalizeAfterAllyAction(actorNum);
  }

  function finalizeAfterAllyAction(actorNum) {
    if (raid.boss.hp <= 0) {
      raid.finished = true;
      raid.won = true;
      ctx.saveData.raidClears = (ctx.saveData.raidClears || 0) + 1;
      adjustBondBerries(ctx.saveData, 3);
      addBondXp(ctx.saveData, raid.allies[1].dexId, 18);
      addBondXp(ctx.saveData, raid.allies[2].dexId, 18);
      ctx.syncSave();
      playSound('win');
      raid.logs.unshift(`🏆 討伐大勝利！爸爸同仔仔成功擊敗超巨型「${raid.boss.name}」！獲得 🍓 親密樹果 +3 ＆ 雙方親密度 +18！`);
      if (ctx.state.announcerOn) speakText(`大勝利！爸爸同仔仔合力打敗咗超巨型${raid.boss.name}！`);
      broadcastRaidState();
      renderRaidArena();
      return;
    }

    // Advance turn: P1 -> P2 -> Boss -> P1
    const partnerNum = actorNum === 1 ? 2 : 1;
    if (actorNum === 1 && raid.allies[2].hp > 0) {
      raid.activeActor = 2;
      broadcastRaidState();
      renderRaidArena();
      return;
    }

    // Boss Turn!
    executeBossTurn();
    if (!raid.finished) {
      raid.round += 1;
      raid.activeActor = raid.allies[1].hp > 0 ? 1 : 2;
    }
    broadcastRaidState();
    renderRaidArena();
  }

  function executeBossTurn() {
    const b = raid.boss;
    if (b.stunnedTurns > 0) {
      b.stunnedTurns -= 1;
      raid.logs.unshift(`💫 ${b.name}暈眩中，今個回合動彈不得！`);
      return;
    }

    const living = [1, 2].filter((n) => raid.allies[n].hp > 0);
    if (!living.length) return;

    if (b.dangerCharging) {
      b.dangerCharging = false;
      living.forEach((n) => {
        const a = raid.allies[n];
        const eff = getEffectiveness(b.aoeMove.type, a.types || a.type);
        let d = Math.round(b.aoeMove.dmg * eff.mult);
        if (a.shield) { d = Math.round(d * 0.5); a.shield = false; }
        a.hp = Math.max(0, a.hp - d);
      });
      raid.logs.unshift(`🌋💥 ${b.name}施放全體大招「${b.aoeMove.name}」！對父子雙精靈造成毀滅性衝擊！`);
      playSound('ult', b.type);
      triggerHaptic('ult');
    } else {
      const targetNum = living[Math.floor(Math.random() * living.length)];
      const target = raid.allies[targetNum];
      const eff = getEffectiveness(b.normalMove.type, target.types || target.type);
      let d = Math.round(b.normalMove.dmg * eff.mult);
      if (target.shield) { d = Math.round(d * 0.5); target.shield = false; }
      target.hp = Math.max(0, target.hp - d);
      raid.logs.unshift(`🐲 ${b.name}使出「${b.normalMove.name}」攻擊${targetNum === 1 ? '爸爸' : '仔仔'}嘅${target.name}，扣 ${d} HP！`);
      playSound('hit', b.type);

      // Telegraph danger AoE every 2nd round!
      if (raid.round % 2 === 0 && b.hp > 0) {
        b.dangerCharging = true;
        raid.logs.unshift(`🚨【危險預警！】${b.name}正在蓄力全體大招「${b.aoeMove.name}」！下回合快用 🛡️ 打氣護盾或破盾打斷！`);
        if (ctx.state.announcerOn) speakText(`小心呀！${b.name}準備出全體大招，快啲開護盾或者破盾！`);
      }
    }

    if (raid.allies[1].hp <= 0 && raid.allies[2].hp <= 0) {
      raid.finished = true;
      raid.won = false;
      raid.logs.unshift(`💔 雙精靈都倒下咗⋯⋯撳「再戰」換屬性剋制拍檔再挑！`);
      playSound('ko');
    }
  }

  function renderRaidArena() {
    const body = document.getElementById('coopRaidBody');
    if (!body || !raid) return;
    const b = raid.boss;
    const bm = getTypeMeta(b.type);
    const bPct = Math.max(0, Math.round((b.hp / b.maxHp) * 100));
    const actor = raid.allies[raid.activeActor];
    const actorPkmn = ctx.getPokemon(actor.id);
    const actorLabel = raid.activeActor === 1 ? '💙 輪到 爸爸 (P1) 行動' : '❤️ 輪到 仔仔 (P2) 行動';
    const effBoss = getEffectiveness(actorPkmn.type, b.types);

    const bossAvatarHtml = renderBattleStageAvatarHtml(
      { dexId: b.dexId, name: b.name, type: b.type, archetype: 'legendary' },
      { transformForm: 'gmax', overrideDexId: b.dexId },
      { visualMode: ctx.state.visualMode, isPlayerSide: false, playerBackView: false, typeGrad: bm.grad }
    );

    const shieldBlocks = b.shieldLeft > 0
      ? `<div class="raid-shield-row">💎 結晶護盾（減傷60%）：${'🛡️'.repeat(b.shieldLeft)}（剩 ${b.shieldLeft} 格）</div>`
      : '';
    const dangerBanner = b.dangerCharging
      ? `<div class="raid-danger-banner">🚨 危險預警！BOSS 下回合施放全體大招「${b.aoeMove.name}」！快開 🛡️ 打氣或破盾！</div>`
      : '';
    const stunBanner = b.stunnedTurns > 0
      ? `<div class="raid-stun-banner">💫 BOSS 破盾暈眩中！全力輸出！</div>`
      : '';

    body.innerHTML = `
      <!-- Boss Stage -->
      <div class="raid-boss-stage" style="border-color:${bm.hex}88;">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:900;">
          <span style="color:#fde047;">🐲 第 ${raid.round} 回合 · ${b.title}</span>
          <span class="type-chip" style="background:${bm.grad};">${bm.icon} ${bm.name}</span>
        </div>
        <div style="display:flex;align-items:center;gap:14px;margin:8px 0;">
          <div style="width:104px;height:104px;flex-shrink:0;" class="${b.auraClass}">${bossAvatarHtml}</div>
          <div style="flex:1;min-width:0;">
            <div style="display:flex;justify-content:space-between;align-items:baseline;">
              <strong style="font-size:17px;">${b.name}</strong>
              <span style="font-size:12px;font-weight:900;color:#fca5a5;">${b.hp} / ${b.maxHp} HP</span>
            </div>
            <div class="rpg-bar-track" style="height:12px;margin:6px 0;">
              <div class="hp-fill ${bPct > 50 ? '' : (bPct > 25 ? 'hp-mid' : 'hp-low')}" style="width:${bPct}%;"></div>
            </div>
            ${shieldBlocks}
            ${dangerBanner}
            ${stunBanner}
          </div>
        </div>
      </div>

      <!-- Parent-Kid Bond Resonance Bar -->
      <div class="raid-resonance-box">
        <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:900;">
          <span style="color:#fde047;">⚡ 父子共鳴條（滿 100% 發動合體破盾大絕！）</span>
          <span>${raid.resonance}%</span>
        </div>
        <div class="rpg-bar-track sp-track" style="height:10px;margin-top:4px;">
          <div class="sp-fill" style="width:${raid.resonance}%;background:linear-gradient(90deg,#38bdf8,#f472b6,#facc15);"></div>
        </div>
      </div>

      <!-- 2 Allies Row -->
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
        ${[1, 2].map((n) => {
          const a = raid.allies[n];
          const pct = Math.max(0, Math.round((a.hp / a.maxHp) * 100));
          const isTurn = !raid.finished && raid.activeActor === n;
          return `
            <div class="raid-ally-card ${isTurn ? 'is-active' : ''}" style="border-color:${n === 1 ? '#38bdf8' : '#fb7185'}66;">
              <div style="display:flex;align-items:center;gap:8px;">
                <div style="width:46px;height:46px;flex-shrink:0;">${renderPokemonImgHtml(a.dexId, a.name, 'w-full h-full')}</div>
                <div style="flex:1;min-width:0;">
                  <div style="font-size:11.5px;font-weight:900;">${n === 1 ? '💙 爸爸' : '❤️ 仔仔'} · ${a.name}</div>
                  <div style="font-size:10px;color:var(--text-secondary);">HP ${a.hp}/${a.maxHp} · ⚡${a.sp}SP · 📣×${a.cheersLeft}</div>
                  <div class="rpg-bar-track" style="height:6px;margin-top:3px;"><div class="hp-fill" style="width:${pct}%;"></div></div>
                </div>
              </div>
              <div style="font-size:9.5px;color:#fde047;margin-top:3px;">${a.shield ? '🛡️護盾 ' : ''}${a.atkBuff > 1 ? `🔥攻+${Math.round((a.atkBuff - 1) * 100)}%` : ''}</div>
            </div>
          `;
        }).join('')}
      </div>

      <!-- Action Deck or Result -->
      ${raid.finished ? `
        <div style="padding:12px;border-radius:14px;background:var(--surface-inset);text-align:center;border:1px solid ${raid.won ? '#34d399' : '#f43f5e'};">
          <div style="font-size:16px;font-weight:900;color:${raid.won ? '#6ee7b7' : '#fda4af'};">
            ${raid.won ? `🏆 討伐成功！獲得 🍓 樹果 +3` : '💔 討伐失敗，再接再厲！'}
          </div>
          <div style="font-size:11.5px;color:var(--text-secondary);margin:4px 0 10px;">
            最高單發傷害：${raid.maxHit}（${raid.maxHitBy}） · 成功破盾 ${raid.shieldsBroken} 次
          </div>
          <div style="display:flex;gap:8px;justify-content:center;">
            <button id="btnRaidRematch" type="button" class="hud-pill-btn" style="border-color:#facc15;">🔁 換 BOSS 再戰</button>
            <button id="btnRaidCloseDone" type="button" class="hud-pill-btn" style="border-color:#38bdf8;">返回主舞台</button>
          </div>
        </div>
      ` : `
        <div style="padding:10px;border-radius:14px;background:var(--surface-inset);border:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;font-weight:900;">
            <span>${actorLabel}（${actor.name}）</span>
            <span style="color:#fde047;">${effBoss.mult >= 1.2 ? '🔥 屬性剋制 破盾×2！' : '合力攻擊儲共鳴'}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
            <button id="btnRaidAtk1" type="button" class="hud-pill-btn" style="justify-content:center;padding:9px;border-color:#38bdf8;">⚔️ ${actorPkmn.moves[0]?.name || '普攻'} (+30氣)</button>
            <button id="btnRaidUlt" type="button" class="hud-pill-btn" ${actor.sp < 60 ? 'disabled' : ''} style="justify-content:center;padding:9px;border-color:#facc15;${actor.sp >= 60 ? 'background:rgba(250,204,21,0.2);' : 'opacity:0.55;'}">💥 ${actorPkmn.moves[4]?.name || '絕招'} (耗60氣·破盾×2)</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
            <button type="button" class="hud-pill-btn btn-raid-cheer" data-cheer="heal" ${actor.cheersLeft <= 0 ? 'disabled' : ''} style="justify-content:center;font-size:11px;border-color:#34d399;">💚 全體回血 (${actor.cheersLeft})</button>
            <button type="button" class="hud-pill-btn btn-raid-cheer" data-cheer="atk" ${actor.cheersLeft <= 0 ? 'disabled' : ''} style="justify-content:center;font-size:11px;border-color:#fb923c;">🔥 全體加攻 (${actor.cheersLeft})</button>
            <button type="button" class="hud-pill-btn btn-raid-cheer" data-cheer="shield" ${actor.cheersLeft <= 0 ? 'disabled' : ''} style="justify-content:center;font-size:11px;border-color:#60a5fa;">🛡️ 全體護盾 (${actor.cheersLeft})</button>
          </div>
          ${raid.resonance >= 100 ? `
            <button id="btnRaidFusion" type="button" class="hud-pill-btn" style="width:100%;justify-content:center;padding:11px;font-size:13px;font-weight:900;background:linear-gradient(135deg,#ec4899,#f59e0b);color:#fff;border-color:#fde047;">
              🌟⚡ 發動「父子合體連攜絕招」！（重創＋強制破盾！）
            </button>
          ` : ''}
        </div>
      `}

      <!-- Raid Log -->
      <div style="max-height:110px;overflow-y:auto;padding:8px 10px;border-radius:12px;background:rgba(9,13,26,0.6);font-size:11px;display:flex;flex-direction:column;gap:4px;">
        ${raid.logs.slice(0, 8).map((l, i) => `<div style="color:${i === 0 ? '#fde047' : 'var(--text-secondary)'};font-weight:${i === 0 ? '800' : '600'};">${l}</div>`).join('')}
      </div>
    `;

    body.querySelector('#btnRaidAtk1')?.addEventListener('click', () => executeAllyAction(raid.activeActor, { kind: 'normal', moveIdx: 2 }));
    body.querySelector('#btnRaidUlt')?.addEventListener('click', () => executeAllyAction(raid.activeActor, { kind: 'ult' }));
    body.querySelector('#btnRaidFusion')?.addEventListener('click', () => executeAllyAction(raid.activeActor, { kind: 'fusion' }));
    body.querySelectorAll('.btn-raid-cheer').forEach((b) => {
      b.addEventListener('click', () => executeAllyAction(raid.activeActor, { kind: 'cheer', cheerType: b.dataset.cheer }));
    });
    body.querySelector('#btnRaidRematch')?.addEventListener('click', renderBossLobby);
    body.querySelector('#btnRaidCloseDone')?.addEventListener('click', closeModal);
  }

  function wireEvents() {
    document.getElementById('btnOpenCoopRaid')?.addEventListener('click', openModal);
    document.getElementById('btnCloseCoopRaid')?.addEventListener('click', closeModal);
    document.getElementById('coopRaidModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'coopRaidModal') closeModal();
    });

    // Auto-open Co-op Raid if launched via ?raid=<bossId>
    const params = new URLSearchParams(window.location.search);
    const raidParam = params.get('raid');
    if (raidParam) {
      setTimeout(() => {
        openModal();
        startRaidBattle(raidParam);
      }, 450);
    }
  }

  return { openModal, closeModal, wireEvents };
}
