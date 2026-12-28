/**
 * PokeArena v3.0 — Stage 2 Daily 3-Stage Gym Controller & Holographic Shiny Foil Album
 * - Date-seeded 3-Stage Daily Gym Circuit (Easy / Normal / Master)
 * - Gyroscope + Pointer 3D Rainbow Holographic Foil Cards
 * - Shiny Battle Deployment with Starlight Sparkle VFX & Chime SFX
 */

import {
  GYM_DIFFICULTIES,
  SHINY_CARD_POOL,
  getTodayDateKey,
  getDailyGymCircuit,
  drawShinyFoilCard
} from './dailyGym.js';
import { getTypeMeta, renderPokemonImgHtml } from './data.js';
import { audioSettings, playSound, startBgm, speakText } from './audio.js';
import { triggerHaptic } from './storage.js';

export function createGymAlbumController(ctx) {
  // ctx: { state, saveData, getPokemon, createFighterState, setBattleMode, selectArenaScene,
  //        renderWeatherFx, renderBattle, renderBgmTrackSelector, getVfxEngine, showToast, syncSave, switchTab }

  const gymState = {
    activeStage: null, // null or { stageNum, leader, badge, sceneId, weather, squad, bgmTrack, quote }
    difficulty: 'normal',
    gyroBound: false
  };

  function ensureDailyStateFresh() {
    const today = getTodayDateKey();
    if (!ctx.saveData.dailyGym) {
      ctx.saveData.dailyGym = { dateKey: today, clearedStages: [], rewardClaimed: false, dailyBadges: [] };
    }
    if (ctx.saveData.dailyGym.dateKey !== today) {
      ctx.saveData.dailyGym.dateKey = today;
      ctx.saveData.dailyGym.clearedStages = [];
      ctx.saveData.dailyGym.rewardClaimed = false;
      ctx.syncSave();
    }
    if (!Array.isArray(ctx.saveData.shinyCards) || !ctx.saveData.shinyCards.length) {
      ctx.saveData.shinyCards = ['shiny_pikachu'];
    }
    return ctx.saveData.dailyGym;
  }

  function updateHeaderShinyBadge() {
    const el = document.getElementById('shinyAlbumCountBadge');
    if (el) {
      const owned = (ctx.saveData.shinyCards || []).length;
      el.textContent = `${owned}/${SHINY_CARD_POOL.length}`;
    }
  }

  function renderDailyGymModal() {
    const daily = ensureDailyStateFresh();
    const circuit = getDailyGymCircuit(daily.dateKey);

    document.getElementById('dailyGymDateBadge').textContent = `${circuit.dateKey} 今日巡迴`;

    // Difficulty pills
    const diffBox = document.getElementById('gymDifficultyRow');
    diffBox.innerHTML = '';
    GYM_DIFFICULTIES.forEach((d) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-pill ${gymState.difficulty === d.id ? 'is-active' : ''}`;
      btn.style.flex = '1';
      btn.style.textAlign = 'center';
      btn.textContent = d.label;
      btn.title = d.desc;
      btn.addEventListener('click', () => {
        playSound('click');
        gymState.difficulty = d.id;
        renderDailyGymModal();
      });
      diffBox.appendChild(btn);
    });
    const curDiff = GYM_DIFFICULTIES.find((d) => d.id === gymState.difficulty) || GYM_DIFFICULTIES[1];
    document.getElementById('gymDifficultyDesc').textContent = curDiff.desc;

    // 3 Stage Cards
    const stagesBox = document.getElementById('dailyGymStagesList');
    stagesBox.innerHTML = '';
    circuit.stages.forEach((st) => {
      const cleared = daily.clearedStages.includes(st.stageNum);
      const locked = st.stageNum > 1 && !daily.clearedStages.includes(st.stageNum - 1) && !cleared;
      const card = document.createElement('div');
      card.className = 'glass-panel';
      card.style.padding = '11px 12px';
      card.style.borderColor = cleared
        ? 'rgba(52,211,153,0.75)'
        : (st.stageNum === 3 ? 'rgba(250,204,21,0.7)' : 'var(--border-subtle)');
      card.style.opacity = locked ? '0.62' : '1';

      const spritesHtml = st.squad.map((rid) => {
        const p = ctx.getPokemon(rid);
        return `
          <div style="width:42px;height:42px;border-radius:10px;background:${getTypeMeta(p.type).grad};padding:2px;" title="${p.name}">
            ${renderPokemonImgHtml(p.dexId, p.name, 'w-full h-full')}
          </div>
        `;
      }).join('');

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div>
            <div style="font-size:10.5px;font-weight:900;color:${st.stageNum === 3 ? '#facc15' : '#38bdf8'};">${st.tier}</div>
            <div style="font-size:14.5px;font-weight:900;margin-top:2px;">${st.leader}</div>
          </div>
          <button type="button" class="hud-pill-btn ${cleared ? '' : 'active-gold'} gym-start-btn" ${locked ? 'disabled' : ''}>
            ${cleared ? '🔁 再挑戰' : (locked ? '🔒 先過上一關' : `⚔️ 挑戰第 ${st.stageNum} 關`)}
          </button>
        </div>
        <div style="font-size:11px;color:var(--text-muted);margin:5px 0 8px;">「${st.quote}」</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div style="display:flex;gap:6px;">${spritesHtml}</div>
          <span style="font-size:10.5px;font-weight:800;color:${cleared ? '#34d399' : '#fde047'};">
            ${cleared ? `✅ 已獲 ${st.badge}` : `🏅 獎勵：${st.badge}`}
          </span>
        </div>
      `;

      card.querySelector('.gym-start-btn').addEventListener('click', () => {
        if (locked) return;
        startDailyGymStage(st);
      });
      stagesBox.appendChild(card);
    });

    // Reward Draw Box
    const allCleared = [1, 2, 3].every((n) => daily.clearedStages.includes(n));
    const rewardBtn = document.getElementById('btnClaimGymShiny');
    if (allCleared && !daily.rewardClaimed) {
      rewardBtn.disabled = false;
      rewardBtn.textContent = '🎁 3 關全破！立即抽取今日限定異色閃卡！';
    } else if (daily.rewardClaimed) {
      rewardBtn.disabled = true;
      rewardBtn.textContent = '✅ 今日限定異色閃卡已領取（明日再挑戰！）';
    } else {
      rewardBtn.disabled = true;
      rewardBtn.textContent = `🎁 通過全部 3 關解鎖今日異色閃卡抽卡（進度 ${daily.clearedStages.length} / 3）`;
    }
  }

  function startDailyGymStage(stageObj) {
    playSound('click');
    const diff = GYM_DIFFICULTIES.find((d) => d.id === gymState.difficulty) || GYM_DIFFICULTIES[1];
    gymState.activeStage = stageObj;

    const s = ctx.state;
    ctx.setBattleMode('3v3', true);
    s.aiLevel = diff.aiLevel;
    s.weather = stageObj.weather || 'clear';
    ctx.selectArenaScene(stageObj.sceneId, true);
    ctx.renderWeatherFx();

    // Configure Gym Leader 3v3 Squad (P2) with difficulty HP scaling
    s.squads[2] = stageObj.squad.map((rid) => {
      const f = ctx.createFighterState(rid);
      f.maxHp = Math.round(f.maxHp * diff.hpMult);
      f.hp = f.maxHp;
      return f;
    });
    s.activeSlot[2] = 0;
    s.fighters[2] = s.squads[2][0];

    // Refresh P1 squad full HP for fair challenge
    s.squads[1].forEach((f) => {
      const base = ctx.getPokemon(f.initialId || f.id);
      f.id = f.initialId || f.id;
      f.maxHp = base.maxHp;
      f.hp = base.maxHp;
      f.sp = 50;
      f.status = null;
      f.leechSeedTurns = 0;
      f.shield = false;
      f.reflectShield = false;
      f.atkBoost = 1.0;
      f.atkDebuffTurns = 0;
      f.transformForm = null;
      f.overrideDexId = null;
      f.permAtkMult = 1.0;
      f.evoStacks = 0;
      f.cooldowns = {};
    });
    s.activeSlot[1] = 0;
    s.fighters[1] = s.squads[1][0];
    s.transformUsed = { 1: false, 2: false };
    s.items = { 1: { potion: 1, healAll: 1, energy: 1 }, 2: { potion: 1, healAll: 1, energy: 1 } };
    s.turn = 1;
    s.gameOver = false;
    s.isAnimating = false;

    // Auto-select fitting BGM track (Stage 3 = Legendary Boss theme!)
    s.bgmTrack = stageObj.bgmTrack;
    audioSettings.bgmTrack = stageObj.bgmTrack;
    ctx.renderBgmTrackSelector();
    if (s.bgmOn) startBgm();

    document.getElementById('dailyGymModal')?.classList.add('hidden');
    document.getElementById('victoryModal')?.classList.add('hidden');
    updateGymBanner();
    ctx.switchTab('battle');

    const bannerMsg = `🏰【每日道館 第 ${stageObj.stageNum}/3 關】${stageObj.leader}：「${stageObj.quote}」`;
    document.getElementById('lastActionBanner').textContent = bannerMsg;
    s.logs.unshift(bannerMsg);
    if (s.announcerOn) speakText(`每日道館第${stageObj.stageNum}關開始！對手係${stageObj.leader}！`);
    ctx.renderBattle();
  }

  function updateGymBanner() {
    const el = document.getElementById('dailyGymBanner');
    if (!el) return;
    if (!gymState.activeStage) {
      el.classList.add('hidden');
      return;
    }
    const diff = GYM_DIFFICULTIES.find((d) => d.id === gymState.difficulty) || GYM_DIFFICULTIES[1];
    el.classList.remove('hidden');
    document.getElementById('dailyGymBannerText').textContent =
      `🏰 每日道館 第 ${gymState.activeStage.stageNum}/3 關 · ${gymState.activeStage.leader}（${diff.label}）`;
  }

  function exitGymChallenge() {
    gymState.activeStage = null;
    updateGymBanner();
    ctx.showToast('🚪 已離開每日道館巡迴');
  }

  /**
   * Called by app.js when a match ends! Handles Daily Gym Stage Clear progression & Shiny reward unlock.
   */
  function onMatchEnded(winnerNum) {
    if (!gymState.activeStage) return null;
    const st = gymState.activeStage;
    const daily = ensureDailyStateFresh();

    if (winnerNum === 1) {
      if (!daily.clearedStages.includes(st.stageNum)) {
        daily.clearedStages.push(st.stageNum);
        daily.clearedStages.sort((a, b) => a - b);
      }
      const badgeEntry = `${daily.dateKey} ${st.badge}`;
      if (!daily.dailyBadges.includes(badgeEntry)) {
        daily.dailyBadges.push(badgeEntry);
      }
      ctx.syncSave();

      const allCleared = [1, 2, 3].every((n) => daily.clearedStages.includes(n));
      if (allCleared && !daily.rewardClaimed) {
        return {
          title: `🏆 每日道館 3 關全破！`,
          desc: `恭喜擊敗最終守關 ${st.leader}！已解鎖今日限定「異色閃卡抽卡」機會！`,
          triggerShinyDraw: true
        };
      }
      return {
        title: `🎉 通過每日道館第 ${st.stageNum} 關！`,
        desc: `擊敗 ${st.leader}，獲得「${st.badge}」！準備好挑戰下一關未？`,
        nextStageNum: st.stageNum < 3 ? st.stageNum + 1 : null
      };
    }
    return {
      title: `💪 差少少就贏啦！`,
      desc: `${st.leader} 好強勁！試下調整隊伍屬性或者用道具再挑戰！`,
      retryStage: true
    };
  }

  function claimShinyDraw(isBonus = false) {
    const daily = ensureDailyStateFresh();
    if (!isBonus) {
      const allCleared = [1, 2, 3].every((n) => daily.clearedStages.includes(n));
      if (!allCleared || daily.rewardClaimed) return;
      daily.rewardClaimed = true;
    }

    const { card, isNew } = drawShinyFoilCard(ctx.saveData.shinyCards || []);
    if (isNew) {
      ctx.saveData.shinyCards = [...(ctx.saveData.shinyCards || []), card.id];
    }
    ctx.syncSave();
    updateHeaderShinyBadge();
    playSound('shiny');
    triggerHaptic('evolve');

    // Open Shiny Album directly highlighting the newly drawn holographic card!
    document.getElementById('dailyGymModal')?.classList.add('hidden');
    document.getElementById('victoryModal')?.classList.add('hidden');
    openShinyAlbumModal(card.id);
    ctx.showToast(`✨ 抽中${card.rarity}異色閃卡：【${card.title}·異色${card.name}】！`);
    if (ctx.state.announcerOn) speakText(`太勁啦！抽中閃亮異色${card.name}閃卡！`);
  }

  // ==================== HOLOGRAPHIC SHINY FOIL ALBUM & DEPLOY ====================
  function deployShinyPokemon(playerNum, card) {
    playSound('shiny');
    triggerHaptic('evolve');
    const s = ctx.state;
    const f = ctx.createFighterState(card.rosterId);
    f.isShiny = true;

    if (s.battleMode === '3v3') {
      const slot = s.activeSlot[playerNum] || 0;
      s.squads[playerNum][slot] = f;
      s.fighters[playerNum] = f;
    } else {
      s.fighters[playerNum] = f;
      s.squads[playerNum][0] = f;
    }
    s.gameOver = false;
    s.isAnimating = false;
    document.getElementById('shinyAlbumModal')?.classList.add('hidden');
    ctx.switchTab('battle');
    ctx.renderBattle();

    // Trigger Shiny Starlight Entrance VFX + Sound + Cantonese Shoutout!
    setTimeout(() => {
      ctx.getVfxEngine()?.playShinySparkle(playerNum);
      playSound('shiny');
    }, 120);
    const owner = playerNum === 1 ? '爸爸' : '仔仔';
    const msg = `✨ 閃星降臨！${owner}派出珍稀異色「${card.name}（${card.title}）」閃耀登場！`;
    document.getElementById('lastActionBanner').textContent = msg;
    s.logs.unshift(msg);
    if (s.announcerOn) speakText(`哇！閃亮異色${card.name}閃耀登場！`);
    ctx.showToast(`✨ 異色${card.name} 已閃耀登場！`);
  }

  function bindFoilCardTilt(cardEl) {
    const updateTilt = (clientX, clientY) => {
      const rect = cardEl.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      const rx = (0.5 - y) * 20;
      const ry = (x - 0.5) * 20;
      cardEl.style.setProperty('--rx', `${rx.toFixed(1)}deg`);
      cardEl.style.setProperty('--ry', `${ry.toFixed(1)}deg`);
      cardEl.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      cardEl.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      cardEl.style.setProperty('--foil-angle', `${Math.round(105 + (x - 0.5) * 90)}deg`);
    };

    cardEl.addEventListener('pointermove', (e) => updateTilt(e.clientX, e.clientY));
    cardEl.addEventListener('pointerleave', () => {
      cardEl.style.setProperty('--rx', '0deg');
      cardEl.style.setProperty('--ry', '0deg');
      cardEl.style.setProperty('--mx', '50%');
      cardEl.style.setProperty('--my', '50%');
    });
  }

  function bindGyroscopeForFoilCards() {
    if (gymState.gyroBound || typeof window.DeviceOrientationEvent === 'undefined') return;
    gymState.gyroBound = true;
    window.addEventListener('deviceorientation', (ev) => {
      const modal = document.getElementById('shinyAlbumModal');
      if (!modal || modal.classList.contains('hidden')) return;
      if (typeof ev.gamma !== 'number' || typeof ev.beta !== 'number') return;
      const gx = Math.max(-25, Math.min(25, ev.gamma));
      const gy = Math.max(-25, Math.min(25, ev.beta - 45));
      const mx = 50 + gx * 1.8;
      const my = 50 + gy * 1.8;
      const angle = Math.round(120 + gx * 3.5);
      modal.querySelectorAll('.holo-foil-card.is-owned').forEach((el) => {
        el.style.setProperty('--rx', `${(-gy * 0.45).toFixed(1)}deg`);
        el.style.setProperty('--ry', `${(gx * 0.45).toFixed(1)}deg`);
        el.style.setProperty('--mx', `${mx.toFixed(1)}%`);
        el.style.setProperty('--my', `${my.toFixed(1)}%`);
        el.style.setProperty('--foil-angle', `${angle}deg`);
      });
    });
  }

  function openShinyAlbumModal(highlightCardId = null) {
    playSound('click');
    ensureDailyStateFresh();
    bindGyroscopeForFoilCards();

    const ownedSet = new Set(ctx.saveData.shinyCards || []);
    document.getElementById('shinyAlbumProgress').textContent =
      `已收集 ${ownedSet.size} / ${SHINY_CARD_POOL.length} 張官方異色閃卡`;

    const grid = document.getElementById('shinyAlbumGrid');
    grid.innerHTML = '';

    SHINY_CARD_POOL.forEach((card) => {
      const owned = ownedSet.has(card.id);
      const tMeta = getTypeMeta(card.type);
      const el = document.createElement('div');
      el.className = `holo-foil-card ${owned ? 'is-owned' : 'is-locked'} ${highlightCardId === card.id ? 'is-new-glow' : ''}`;
      el.style.background = owned ? tMeta.grad : 'var(--surface-inset)';
      el.innerHTML = `
        <div class="holo-foil-sheen"></div>
        <div style="position:relative;z-index:2;display:flex;flex-direction:column;height:100%;justify-content:space-between;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="rarity-pill ${card.rarity === 'SSR' ? 'is-ssr' : 'is-sr'}">✨ ${card.rarity}</span>
            <span style="font-size:10px;font-weight:900;opacity:0.9;">#${String(card.dexId).padStart(4, '0')}</span>
          </div>
          <div style="width:94px;height:94px;margin:2px auto;${owned ? '' : 'filter:brightness(0.15) contrast(1.2);opacity:0.65;'}">
            ${renderPokemonImgHtml(card.dexId, `異色${card.name}`, owned ? 'pkmn-alive' : 'w-full h-full', true)}
          </div>
          <div style="text-align:center;">
            <div style="font-size:13.5px;font-weight:900;">${owned ? `✨ 異色${card.name}` : '？？？'}</div>
            <div style="font-size:10px;opacity:0.88;">${owned ? card.title : '通過每日道館解鎖'}</div>
          </div>
          ${owned ? `
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;">
              <button type="button" class="stage-mini-btn deploy-shiny-p1" style="background:rgba(14,165,233,0.85);color:#fff;">💙 爸出戰</button>
              <button type="button" class="stage-mini-btn deploy-shiny-p2" style="background:rgba(244,63,94,0.85);color:#fff;">❤️ 仔出戰</button>
            </div>
          ` : `<div style="text-align:center;font-size:10px;font-weight:800;opacity:0.75;padding:4px 0;">🔒 挑戰每日道館獲得</div>`}
        </div>
      `;

      if (owned) {
        bindFoilCardTilt(el);
        el.querySelector('.deploy-shiny-p1').addEventListener('click', (e) => {
          e.stopPropagation();
          deployShinyPokemon(1, card);
        });
        el.querySelector('.deploy-shiny-p2').addEventListener('click', (e) => {
          e.stopPropagation();
          deployShinyPokemon(2, card);
        });
      }
      grid.appendChild(el);
    });

    document.getElementById('shinyAlbumModal').classList.remove('hidden');
  }

  function wireEvents() {
    ensureDailyStateFresh();
    updateHeaderShinyBadge();

    document.getElementById('btnOpenDailyGym')?.addEventListener('click', () => {
      playSound('click');
      renderDailyGymModal();
      document.getElementById('dailyGymModal')?.classList.remove('hidden');
    });
    document.getElementById('btnCloseDailyGym')?.addEventListener('click', () => {
      document.getElementById('dailyGymModal')?.classList.add('hidden');
    });
    document.getElementById('dailyGymModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'dailyGymModal') e.target.classList.add('hidden');
    });
    document.getElementById('btnClaimGymShiny')?.addEventListener('click', () => claimShinyDraw(false));
    document.getElementById('btnExitDailyGym')?.addEventListener('click', exitGymChallenge);

    document.getElementById('btnOpenShinyAlbum')?.addEventListener('click', () => openShinyAlbumModal());
    document.getElementById('btnCloseShinyAlbum')?.addEventListener('click', () => {
      document.getElementById('shinyAlbumModal')?.classList.add('hidden');
    });
    document.getElementById('shinyAlbumModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'shinyAlbumModal') e.target.classList.add('hidden');
    });
    document.getElementById('btnBonusShinyDraw')?.addEventListener('click', () => claimShinyDraw(true));
  }

  return {
    gymState,
    wireEvents,
    onMatchEnded,
    openDailyGymModal: () => { renderDailyGymModal(); document.getElementById('dailyGymModal')?.classList.remove('hidden'); },
    openShinyAlbumModal,
    claimShinyDraw,
    updateHeaderShinyBadge,
    isGymActive: () => Boolean(gymState.activeStage)
  };
}
