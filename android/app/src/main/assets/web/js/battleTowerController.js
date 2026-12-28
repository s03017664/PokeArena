/**
 * PokeArena v4.0 — Stage 3: Roguelike Endless Battle Tower (🗼 無盡對戰塔)
 * Features:
 * - Random 3-Pokémon rental squad across distinct Battle Archetypes + random Held Items (1 free reroll!)
 * - Progressive floors with Gym Leader / Legendary Boss every 5th floor
 * - 3-Choose-1 Roguelike Blessing Cards after every victory:
 *     1. 屬性威力祝福 (+15% team ATK)
 *     2. 每回自動回氣 (+15 SP every turn)
 *     3. 全隊回血復活 (Heal 55% HP + revive KO'd allies)
 *     4. 原地進化 (+50 MaxHP & +22% ATK on active ally)
 *     5. 收編對手精靈 (Recruit the defeated foe into your 3-slot squad!)
 *     6. 領取新持有道具 (Equip a fresh classic Held Item)
 * - Auto-saved run progress in saveData.battleTower + Highest Floor & Squad Snapshot Hall
 */

import { POKEMON_LIST, getTypeMeta, getEffectiveness, renderPokemonImgHtml } from './data.js';
import { ARCHETYPES } from './battleEngine.js';
import { HELD_ITEMS, getHeldItem, adjustBondBerries } from './itemsBondEngine.js';
import { playSound, speakText } from './audio.js';
import { triggerHaptic } from './storage.js';

function pickRandomDistinctArchetypes() {
  const buckets = {};
  POKEMON_LIST.forEach((p) => {
    const a = p.archetype || 'speedster';
    if (!buckets[a]) buckets[a] = [];
    buckets[a].push(p);
  });
  const archKeys = Object.keys(buckets).sort(() => Math.random() - 0.5).slice(0, 3);
  const chosen = [];
  archKeys.forEach((ak) => {
    const list = buckets[ak];
    const p = list[Math.floor(Math.random() * list.length)];
    const item = HELD_ITEMS[Math.floor(Math.random() * HELD_ITEMS.length)];
    chosen.push({
      id: p.id,
      dexId: p.dexId,
      name: p.name,
      type: p.type,
      types: p.types || [p.type],
      archetype: p.archetype || ak,
      hp: p.maxHp,
      maxHp: p.maxHp,
      sp: 50,
      atkMult: 1.0,
      heldItemId: item.id
    });
  });
  return chosen;
}

function generateFloorEnemy(floor) {
  const isBoss = floor % 5 === 0;
  const pool = isBoss
    ? POKEMON_LIST.filter((p) => p.archetype === 'legendary' || p.maxHp >= 270)
    : POKEMON_LIST.filter((p) => p.archetype !== 'legendary' || floor >= 8);
  const base = (pool.length ? pool : POKEMON_LIST)[Math.floor(Math.random() * (pool.length || POKEMON_LIST.length))];
  const scale = 1 + (floor - 1) * 0.08 + (isBoss ? 0.28 : 0);
  const maxHp = Math.round(base.maxHp * scale);
  return {
    id: base.id,
    dexId: base.dexId,
    name: isBoss ? `👑 守關者・${base.name}` : base.name,
    rawName: base.name,
    type: base.type,
    types: base.types || [base.type],
    archetype: base.archetype || 'speedster',
    hp: maxHp,
    maxHp,
    sp: isBoss ? 60 : 35,
    atkScale: 0.86 + (floor - 1) * 0.05 + (isBoss ? 0.16 : 0),
    isBoss
  };
}

export function createBattleTowerController(ctx) {
  function getStore() {
    if (!ctx.saveData.battleTower) {
      ctx.saveData.battleTower = {
        bestFloor: 0,
        bestSquad: [],
        activeRun: null
      };
    }
    return ctx.saveData.battleTower;
  }

  function persistRun(run) {
    const store = getStore();
    store.activeRun = run;
    if (run && run.floor - 1 > store.bestFloor) {
      store.bestFloor = run.floor - 1;
      store.bestSquad = run.squad.map((m) => ({ dexId: m.dexId, name: m.name, heldItemId: m.heldItemId }));
    }
    ctx.syncSave();
  }

  function openModal() {
    playSound('click');
    const modal = document.getElementById('battleTowerModal');
    if (!modal) return;
    renderTowerView();
    modal.classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('battleTowerModal')?.classList.add('hidden');
  }

  function startNewRun() {
    playSound('click');
    const run = {
      phase: 'draft', // 'draft' | 'battle' | 'blessing' | 'gameover'
      floor: 1,
      rerollsLeft: 1,
      squad: pickRandomDistinctArchetypes(),
      activeIdx: 0,
      atkBonus: 1.0,
      spRegenPerTurn: 0,
      blessings: [],
      enemy: null,
      blessingChoices: [],
      logs: []
    };
    persistRun(run);
    renderTowerView();
  }

  function beginCurrentFloor() {
    const run = getStore().activeRun;
    if (!run) return;
    run.phase = 'battle';
    run.enemy = generateFloorEnemy(run.floor);
    if (run.squad[run.activeIdx]?.hp <= 0) {
      const alive = run.squad.findIndex((m) => m.hp > 0);
      run.activeIdx = alive >= 0 ? alive : 0;
    }
    run.logs = [`🗼 第 ${run.floor} 層${run.enemy.isBoss ? '【守門員 BOSS 戰！】' : ''}：「${run.enemy.name}」阻擋去路！`];
    persistRun(run);
    playSound(run.enemy.isBoss ? 'ult' : 'click');
    renderTowerView();
  }

  function buildThreeBlessings(run) {
    const randItem = HELD_ITEMS[Math.floor(Math.random() * HELD_ITEMS.length)];
    const pool = [
      {
        id: 'atk_bless',
        icon: '🔥',
        title: '屬性威力祝福',
        desc: '全隊攻擊力永久 +15%！',
        apply: () => { run.atkBonus = Number((run.atkBonus + 0.15).toFixed(2)); run.blessings.push('🔥攻+15%'); }
      },
      {
        id: 'sp_regen',
        icon: '⚡',
        title: '每回自動回氣',
        desc: '每次出招額外自動回復 +15 SP！',
        apply: () => { run.spRegenPerTurn += 15; run.blessings.push('⚡回氣+15'); }
      },
      {
        id: 'heal_revive',
        icon: '💚',
        title: '全隊回血復活',
        desc: '全隊回復 55% HP，並復活倒下精靈！',
        apply: () => {
          run.squad.forEach((m) => {
            const heal = Math.round(m.maxHp * 0.55);
            m.hp = Math.min(m.maxHp, (m.hp <= 0 ? 0 : m.hp) + heal);
          });
          run.blessings.push('💚全隊回血');
        }
      },
      {
        id: 'evolve_boost',
        icon: '✨',
        title: '原地進化突破',
        desc: `目前出戰「${run.squad[run.activeIdx].name}」最大血量 +50、攻擊 +22%！`,
        apply: () => {
          const cur = run.squad[run.activeIdx];
          cur.maxHp += 50;
          cur.hp = Math.min(cur.maxHp, cur.hp + 50);
          cur.atkMult = Number((cur.atkMult * 1.22).toFixed(2));
          run.blessings.push(`✨${cur.name}突破`);
        }
      },
      {
        id: 'recruit_foe',
        icon: '🔴',
        title: `收編「${run.enemy.rawName}」`,
        desc: `收服剛擊敗嘅「${run.enemy.rawName}」替換隊伍最後一格（滿血上場）！`,
        apply: () => {
          const base = ctx.getPokemon(run.enemy.id);
          run.squad[2] = {
            id: base.id,
            dexId: base.dexId,
            name: base.name,
            type: base.type,
            types: base.types || [base.type],
            archetype: base.archetype || 'speedster',
            hp: base.maxHp,
            maxHp: base.maxHp,
            sp: 60,
            atkMult: 1.05,
            heldItemId: randItem.id
          };
          run.blessings.push(`🔴收編${base.name}`);
        }
      },
      {
        id: 'new_item',
        icon: randItem.icon,
        title: `領取「${randItem.name}」`,
        desc: `為「${run.squad[run.activeIdx].name}」裝備 ${randItem.icon} ${randItem.name}（${randItem.short}）！`,
        apply: () => {
          run.squad[run.activeIdx].heldItemId = randItem.id;
          run.blessings.push(`${randItem.icon}${randItem.name}`);
        }
      }
    ];
    return pool.sort(() => Math.random() - 0.5).slice(0, 3);
  }

  function towerAttack(isUlt) {
    const run = getStore().activeRun;
    if (!run || run.phase !== 'battle') return;
    const ally = run.squad[run.activeIdx];
    const enemy = run.enemy;
    const pkmn = ctx.getPokemon(ally.id);
    if (isUlt && ally.sp < 60) {
      ctx.showToast('氣力未夠 60 SP！');
      return;
    }
    const move = isUlt ? (pkmn.moves[4] || pkmn.moves[0]) : (pkmn.moves[2] || pkmn.moves[0]);
    const eff = getEffectiveness(ally.type, enemy.types);
    let dmg = Math.round((move.dmg || 42) * (isUlt ? 1.55 : 1.1) * eff.mult * run.atkBonus * ally.atkMult);
    if (ally.heldItemId === 'life_orb') {
      dmg = Math.round(dmg * 1.3);
      ally.hp = Math.max(1, ally.hp - Math.round(ally.maxHp * 0.1));
    }
    enemy.hp = Math.max(0, enemy.hp - dmg);
    if (isUlt) ally.sp = Math.max(0, ally.sp - 60);
    else ally.sp = Math.min(100, ally.sp + 28 + run.spRegenPerTurn);

    playSound(isUlt ? 'ult' : 'hit', ally.type);
    triggerHaptic(isUlt ? 'ult' : 'hit');
    run.logs.unshift(`${isUlt ? '💥' : '⚔️'} ${ally.name}使出「${move.name}」，對${enemy.name}造成 ${dmg} 傷害${eff.mult >= 1.2 ? '（🔥剋制！）' : ''}！`);

    if (ally.heldItemId === 'leftovers' && ally.hp > 0 && ally.hp < ally.maxHp) {
      const h = Math.round(ally.maxHp * 0.08);
      ally.hp = Math.min(ally.maxHp, ally.hp + h);
    }

    if (enemy.hp <= 0) {
      playSound('win');
      const store = getStore();
      if (run.floor > store.bestFloor) {
        store.bestFloor = run.floor;
        store.bestSquad = run.squad.map((m) => ({ dexId: m.dexId, name: m.name, heldItemId: m.heldItemId }));
      }
      if (enemy.isBoss) {
        adjustBondBerries(ctx.saveData, 2);
        run.logs.unshift(`🏆 擊敗第 ${run.floor} 層守門員 BOSS！獎勵 🍓 親密樹果 +2！`);
      }
      run.phase = 'blessing';
      run.blessingChoices = buildThreeBlessings(run);
      persistRun(run);
      renderTowerView();
      return;
    }

    // Enemy counterattack
    const eEff = getEffectiveness(enemy.type, ally.types);
    const eUlt = enemy.sp >= 70;
    let eDmg = Math.round((eUlt ? 64 : 38) * enemy.atkScale * eEff.mult);
    if (eUlt) enemy.sp = 0;
    else enemy.sp += 35;

    const fullBefore = ally.hp >= ally.maxHp;
    ally.hp = Math.max(0, ally.hp - eDmg);
    if (ally.hp <= 0 && fullBefore && ally.heldItemId === 'focus_sash') {
      ally.hp = 1;
      ally.heldItemId = '';
      run.logs.unshift(`🎗️ ${ally.name}嘅氣勢披帶發動，留低 1 HP！`);
    }
    if (ally.heldItemId === 'rocky_helmet') {
      enemy.hp = Math.max(1, enemy.hp - Math.round(enemy.maxHp * 0.12));
    }
    run.logs.unshift(`💢 ${enemy.name}反擊，對${ally.name}造成 ${eDmg} 傷害！`);

    if (ally.hp <= 0) {
      const nextAlive = run.squad.findIndex((m) => m.hp > 0);
      if (nextAlive >= 0) {
        run.activeIdx = nextAlive;
        run.logs.unshift(`🔄 ${ally.name}倒下，自動派出「${run.squad[nextAlive].name}」接力！`);
      } else {
        run.phase = 'gameover';
        playSound('ko');
        run.logs.unshift(`🗼 止步於第 ${run.floor} 層！最高紀錄：第 ${getStore().bestFloor} 層`);
      }
    }
    persistRun(run);
    renderTowerView();
  }

  function renderTowerView() {
    const body = document.getElementById('battleTowerBody');
    if (!body) return;
    const store = getStore();
    const run = store.activeRun;

    const bestBanner = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:9px 12px;border-radius:14px;background:var(--surface-inset);border:1px solid var(--border-subtle);font-size:11.5px;">
        <span>🏆 歷史最高紀錄：<strong style="color:#fde047;">第 ${store.bestFloor} 層</strong></span>
        ${store.bestSquad?.length ? `<span style="color:var(--text-secondary);">王牌陣容：${store.bestSquad.map((m) => m.name).join(' · ')}</span>` : '<span style="color:var(--text-muted);">未有通關紀錄</span>'}
      </div>
    `;

    if (!run) {
      body.innerHTML = `
        ${bestBanner}
        <div style="text-align:center;padding:24px 12px;display:flex;flex-direction:column;align-items:center;gap:12px;">
          <div style="font-size:44px;">🗼</div>
          <h3 style="margin:0;font-size:18px;font-weight:900;">肉鴿無盡對戰塔</h3>
          <p style="margin:0;font-size:12px;color:var(--text-secondary);max-width:420px;line-height:1.55;">
            入場隨機分配 <strong>3 隻不同流派嘅租借寶可夢＋持有道具</strong>（附 1 次免費重抽）！每層勝利三選一強化卡，每 5 層挑戰道館／神獸守門員，進度自動暫存隨時續玩！
          </p>
          <button id="btnTowerNewRun" type="button" class="hud-pill-btn" style="padding:11px 22px;font-size:13.5px;border-color:#facc15;background:linear-gradient(135deg,rgba(250,204,21,0.25),rgba(245,158,11,0.22));">🚀 領取租借隊出發爬塔！</button>
        </div>
      `;
      body.querySelector('#btnTowerNewRun')?.addEventListener('click', startNewRun);
      return;
    }

    if (run.phase === 'draft') {
      body.innerHTML = `
        ${bestBanner}
        <div style="font-size:12.5px;font-weight:900;color:#fde047;">🎲 系統為你隨機分配咗 3 隻不同流派嘅租借精靈＋持有道具：</div>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;">
          ${run.squad.map((m) => {
            const arch = ARCHETYPES[m.archetype] || ARCHETYPES.speedster;
            const item = getHeldItem(m.heldItemId);
            return `
              <div style="padding:10px;border-radius:14px;background:var(--surface-inset);border:1px solid var(--border-subtle);text-align:center;">
                <div style="width:68px;height:68px;margin:0 auto;">${renderPokemonImgHtml(m.dexId, m.name, 'w-full h-full')}</div>
                <div style="font-size:13px;font-weight:900;margin-top:4px;">${m.name}</div>
                <div style="font-size:10px;color:${arch.color};font-weight:800;">${arch.icon} ${arch.short}</div>
                <div style="font-size:10px;color:#fde047;margin-top:3px;">${item ? `${item.icon} ${item.name}` : ''}</div>
              </div>
            `;
          }).join('')}
        </div>
        <div style="display:flex;gap:8px;justify-content:center;margin-top:6px;">
          <button id="btnTowerReroll" type="button" class="hud-pill-btn" ${run.rerollsLeft <= 0 ? 'disabled' : ''} style="border-color:#38bdf8;${run.rerollsLeft <= 0 ? 'opacity:0.5;' : ''}">🎲 免費重抽（剩 ${run.rerollsLeft} 次）</button>
          <button id="btnTowerStartF1" type="button" class="hud-pill-btn" style="border-color:#34d399;background:rgba(16,185,129,0.22);padding:9px 18px;">⚔️ 確認陣容，挑戰第 1 層！</button>
        </div>
      `;
      body.querySelector('#btnTowerReroll')?.addEventListener('click', () => {
        if (run.rerollsLeft <= 0) return;
        playSound('click');
        run.rerollsLeft -= 1;
        run.squad = pickRandomDistinctArchetypes();
        persistRun(run);
        renderTowerView();
      });
      body.querySelector('#btnTowerStartF1')?.addEventListener('click', beginCurrentFloor);
      return;
    }

    if (run.phase === 'blessing') {
      const choices = run.blessingChoices?.length ? run.blessingChoices : buildThreeBlessings(run);
      run.blessingChoices = choices;
      body.innerHTML = `
        ${bestBanner}
        <div style="text-align:center;font-size:15px;font-weight:900;color:#6ee7b7;">🎉 成功通關第 ${run.floor} 層！請揀選 1 張強化卡：</div>
        <div class="tower-blessing-grid">
          ${choices.map((c, idx) => `
            <button type="button" class="tower-blessing-card" data-bidx="${idx}">
              <div style="font-size:28px;">${c.icon}</div>
              <div style="font-size:13.5px;font-weight:900;color:#fde047;">${c.title}</div>
              <div style="font-size:11px;color:var(--text-secondary);line-height:1.45;">${c.desc}</div>
            </button>
          `).join('')}
        </div>
      `;
      body.querySelectorAll('.tower-blessing-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          const picked = choices[Number(btn.dataset.bidx)];
          if (picked?.apply) picked.apply();
          run.floor += 1;
          run.blessingChoices = [];
          playSound('heal');
          ctx.showToast(`✨ 已獲得強化：${picked.title}！進入第 ${run.floor} 層！`);
          beginCurrentFloor();
        });
      });
      return;
    }

    if (run.phase === 'gameover') {
      body.innerHTML = `
        ${bestBanner}
        <div style="text-align:center;padding:20px 10px;display:flex;flex-direction:column;gap:10px;align-items:center;">
          <div style="font-size:38px;">🏆</div>
          <div style="font-size:17px;font-weight:900;color:#fde047;">本次爬塔止步於第 ${run.floor} 層！</div>
          <div style="font-size:11.5px;color:var(--text-secondary);">獲得祝福：${run.blessings.join(' · ') || '無'}</div>
          <button id="btnTowerRestart" type="button" class="hud-pill-btn" style="border-color:#facc15;padding:10px 20px;">🔁 重新領取租借隊再戰！</button>
        </div>
      `;
      body.querySelector('#btnTowerRestart')?.addEventListener('click', startNewRun);
      return;
    }

    // Active Battle Floor
    const ally = run.squad[run.activeIdx];
    const enemy = run.enemy;
    const aPct = Math.max(0, Math.round((ally.hp / ally.maxHp) * 100));
    const ePct = Math.max(0, Math.round((enemy.hp / enemy.maxHp) * 100));
    const pkmn = ctx.getPokemon(ally.id);
    const eqItem = getHeldItem(ally.heldItemId);

    body.innerHTML = `
      ${bestBanner}
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:900;">
        <span style="color:#fde047;">🗼 第 ${run.floor} 層 ${enemy.isBoss ? '👑 守門員 BOSS！' : ''}（進度已自動暫存）</span>
        <span style="font-size:10.5px;color:var(--text-secondary);">攻×${run.atkBonus} · 回氣+${run.spRegenPerTurn}</span>
      </div>

      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;">
        <div style="padding:10px;border-radius:14px;background:var(--surface-inset);border:1px solid #38bdf866;text-align:center;">
          <div style="font-size:11px;font-weight:900;color:#7dd3fc;">我方出戰 ${eqItem ? `${eqItem.icon}${eqItem.name}` : ''}</div>
          <div style="width:76px;height:76px;margin:4px auto;">${renderPokemonImgHtml(ally.dexId, ally.name, 'w-full h-full')}</div>
          <div style="font-size:13.5px;font-weight:900;">${ally.name}</div>
          <div style="font-size:10.5px;color:var(--text-secondary);">HP ${ally.hp}/${ally.maxHp} · ⚡${ally.sp}SP</div>
          <div class="rpg-bar-track" style="height:8px;margin-top:4px;"><div class="hp-fill" style="width:${aPct}%;"></div></div>
        </div>
        <div style="padding:10px;border-radius:14px;background:var(--surface-inset);border:1px solid #f43f5e66;text-align:center;">
          <div style="font-size:11px;font-weight:900;color:#fda4af;">${enemy.isBoss ? '👑 守門員 BOSS' : '塔內挑戰者'}</div>
          <div style="width:76px;height:76px;margin:4px auto;">${renderPokemonImgHtml(enemy.dexId, enemy.name, 'w-full h-full')}</div>
          <div style="font-size:13.5px;font-weight:900;">${enemy.name}</div>
          <div style="font-size:10.5px;color:var(--text-secondary);">HP ${enemy.hp}/${enemy.maxHp}</div>
          <div class="rpg-bar-track" style="height:8px;margin-top:4px;"><div class="hp-fill hp-low" style="width:${ePct}%;"></div></div>
        </div>
      </div>

      <!-- Bench Switch Row -->
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
        ${run.squad.map((m, idx) => `
          <button type="button" class="hud-pill-btn btn-tower-swap" data-slot="${idx}" ${m.hp <= 0 ? 'disabled' : ''} style="justify-content:center;font-size:10.5px;${idx === run.activeIdx ? 'border-color:#facc15;background:rgba(250,204,21,0.16);' : ''}${m.hp <= 0 ? 'opacity:0.45;' : ''}">
            ${m.name} (${Math.round((m.hp / m.maxHp) * 100)}%)
          </button>
        `).join('')}
      </div>

      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
        <button id="btnTowerAtk" type="button" class="hud-pill-btn" style="justify-content:center;padding:10px;border-color:#38bdf8;">⚔️ ${pkmn.moves[2]?.name || '普攻'} (+${28 + run.spRegenPerTurn}氣)</button>
        <button id="btnTowerUlt" type="button" class="hud-pill-btn" ${ally.sp < 60 ? 'disabled' : ''} style="justify-content:center;padding:10px;border-color:#facc15;${ally.sp >= 60 ? 'background:rgba(250,204,21,0.2);' : 'opacity:0.55;'}">💥 ${pkmn.moves[4]?.name || '大絕'} (耗60氣)</button>
      </div>

      <div style="max-height:92px;overflow-y:auto;padding:8px;border-radius:10px;background:rgba(9,13,26,0.55);font-size:11px;">
        ${run.logs.slice(0, 6).map((l, i) => `<div style="color:${i === 0 ? '#fde047' : 'var(--text-secondary)'};">${l}</div>`).join('')}
      </div>

      <div style="display:flex;justify-content:flex-end;">
        <button id="btnTowerAbandon" type="button" class="hud-pill-btn" style="font-size:10.5px;border-color:rgba(244,63,94,0.5);color:#fda4af;">放棄本次並重開</button>
      </div>
    `;

    body.querySelector('#btnTowerAtk')?.addEventListener('click', () => towerAttack(false));
    body.querySelector('#btnTowerUlt')?.addEventListener('click', () => towerAttack(true));
    body.querySelectorAll('.btn-tower-swap').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.slot);
        if (run.squad[idx]?.hp > 0) {
          run.activeIdx = idx;
          playSound('click');
          persistRun(run);
          renderTowerView();
        }
      });
    });
    body.querySelector('#btnTowerAbandon')?.addEventListener('click', startNewRun);
  }

  function wireEvents() {
    document.getElementById('btnOpenBattleTower')?.addEventListener('click', openModal);
    document.getElementById('btnCloseBattleTower')?.addEventListener('click', closeModal);
    document.getElementById('battleTowerModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'battleTowerModal') closeModal();
    });
  }

  return { openModal, closeModal, wireEvents };
}
