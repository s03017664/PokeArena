/**
 * PokeArena v3.0 — Stage 1 Dual-Device QR Multiplayer Controller,
 * Simultaneous Blind-Pick Authoritative Resolution, Battle Stickers & Team QR Share.
 */

import {
  renderQrSvg,
  encodeRoomInvitePayload,
  parseRoomInvitePayload,
  encodeTeamSharePayload,
  decodeTeamSharePayload,
  startBrowserQrScanner
} from './qrCode.js';
import {
  DUEL_STICKERS,
  DuelNetworkClient,
  generateRoomCode,
  resolveBlindTurnOrder
} from './duelNetwork.js';
import { ARCHETYPES, getHandicapModifiers, applyEntryAbility } from './battleEngine.js';
import { getEffectiveness, getTypeMeta, TRANSFORM_ART_MAP, POKEMON_LIST, renderPokemonImgHtml } from './data.js';
import { playSound, speakText } from './audio.js';
import { triggerHaptic } from './storage.js';

export function createDuelController(ctx) {
  // ctx: { state, getPokemon, createFighterState, syncActiveFighters, renderBattle, renderWeatherFx, selectArenaScene,
  //        showArenaCutin, showFloatingDamage, playElementalVfx, getVfxEngine, showToast, syncSave, renderClassifyGrid,
  //        setBattleMode, resetFighterStats, checkAndAwardBadges, recordAceUsage, getNextEvolutionTarget, ensureBattleFighterFromDex }

  const GUEST_PRESET_TEAMS = [
    { id: 'starters', icon: '🔥', name: '御三家經典隊', desc: '噴火龍 · 水箭龜 · 妙蛙花', ids: ['charizard', 'blastoise', 'venusaur'], grad: 'linear-gradient(135deg,#ea580c,#0284c7)' },
    { id: 'electric', icon: '⚡', name: '皮卡丘閃電隊', desc: '皮卡丘 · 甲賀忍蛙 · 路卡利歐', ids: ['pikachu', 'greninja', 'lucario'], grad: 'linear-gradient(135deg,#eab308,#2563eb)' },
    { id: 'legends',  icon: '🐉', name: '傳說神獸隊',   desc: '烈空坐 · 超夢 · 蒼響',     ids: ['rayquaza', 'mewtwo', 'zacian'],      grad: 'linear-gradient(135deg,#7c3aed,#db2777)' },
    { id: 'surprise', icon: '🎲', name: '隨機驚喜隊',   desc: '隨機 3 隻不同流派精靈！',  ids: null,                                  grad: 'linear-gradient(135deg,#10b981,#6366f1)' }
  ];

  const duel = {
    active: false,
    role: null, // 'host' | 'guest' | 'spectator'
    myNum: 1,
    roomCode: '',
    lanUrl: '',
    httpBase: '',
    hostMode: 'lan', // 'lan' | 'remote'
    qrView: 'player', // 'player' | 'spectator'
    currentQrUrl: '',
    rules: {
      battleMode: '1v1',
      sceneId: 'stadium',
      handicapMode: 'auto',
      turnTimer: true,
      allowCustomMoves: true
    },
    round: 1,
    myLockedAction: null,
    oppLocked: false,
    hostPending: { 1: null, 2: null },
    timerSec: 25,
    timerInterval: null,
    cameraHandle: null,
    teamCameraHandle: null,
    qrScanMode: 'room' // 'room' | 'team'
  };

  const client = new DuelNetworkClient({
    onLanReady: (info) => {
      if (typeof info === 'string') {
        duel.lanUrl = info;
      } else if (info) {
        duel.lanUrl = info.lanUrl || '';
        duel.httpBase = info.httpBase || '';
      }
      refreshHostQr();
    },
    onStatus: (status, msg) => {
      const hostEl = document.getElementById('hostConnStatus');
      const joinEl = document.getElementById('joinConnStatus');
      if (hostEl) hostEl.textContent = msg;
      if (joinEl) joinEl.textContent = msg;

      if (status === 'connected') {
        playSound('win');
        if (duel.role === 'host') {
          document.getElementById('btnStartSyncedDuel')?.classList.remove('hidden');
          client.send({
            type: 'WELCOME',
            rules: duel.rules,
            hostSquad: serializeSquad(ctx.state.squads[1])
          });
          if (duel.active) {
            client.send({ type: 'STATE_SNAPSHOT', snapshot: buildSnapshot() });
            ctx.showToast('✅ 已同步最新戰局至連線裝置！');
          }
        } else if (duel.role === 'spectator') {
          client.send({ type: 'SPECTATOR_HELLO' });
          enterSpectatorBigScreenUI();
        } else {
          client.send({
            type: 'GUEST_HELLO',
            guestSquad: serializeSquad(ctx.state.squads[2])
          });
          if (!duel.active) openGuestQuickPickModal();
        }
      } else if (status === 'reconnecting') {
        ctx.showToast('⚠️ 連線中斷，30 秒內自動重連...');
        updateBlindStripUI();
      } else if (status === 'disconnected') {
        exitDuelMode(true);
        ctx.showToast('❌ 連線超時，已返回離線模式');
      }
    },
    onReconnectCountdown: (sec) => {
      const txt = document.getElementById('duelBlindStateText');
      if (sec > 0 && txt && duel.active) {
        txt.textContent = `📡 斷線自動重連中... (${sec}s)`;
      }
    },
    onMessage: handleInboundMessage
  });

  // Native Android ML Kit QR Scanner callback
  window.onNativeQrResult = (raw) => {
    if (!raw) return;
    if (duel.qrScanMode === 'team') {
      document.getElementById('teamImportPasteInput').value = raw;
      ctx.showToast('✅ 已掃描隊伍 QR Code！請撳下方匯入爸爸隊或仔仔隊！');
    } else {
      handleScannedRoomInvite(raw);
    }
  };

  function serializeSquad(squad) {
    return squad.map((f) => {
      const p = ctx.getPokemon(f.id);
      return {
        id: f.id,
        dexId: p.dexId,
        name: p.name,
        types: p.types || [p.type]
      };
    });
  }

  function hydrateSquad(serialized) {
    if (!Array.isArray(serialized) || !serialized.length) return null;
    return serialized.slice(0, 3).map((item) => {
      const exists = ctx.getPokemon(item.id);
      if (exists && exists.id === item.id) return ctx.createFighterState(item.id);
      const dynId = ctx.ensureBattleFighterFromDex({
        id: item.dexId || 25,
        speciesId: item.dexId || 25,
        name: item.name || '皮卡丘',
        displayName: item.name || '皮卡丘',
        types: item.types || ['normal'],
        formCategory: 'stage2'
      });
      return ctx.createFighterState(dynId);
    });
  }

  function buildSnapshot() {
    const s = ctx.state;
    return {
      round: duel.round,
      battleMode: s.battleMode,
      sceneId: s.sceneId,
      weather: s.weather,
      handicapMode: s.handicapMode,
      activeSlot: { ...s.activeSlot },
      squads: {
        1: s.squads[1].map((f) => ({ ...f, cooldowns: { ...f.cooldowns } })),
        2: s.squads[2].map((f) => ({ ...f, cooldowns: { ...f.cooldowns } }))
      },
      items: {
        1: { ...s.items[1] },
        2: { ...s.items[2] }
      },
      transformUsed: { ...s.transformUsed },
      gameOver: s.gameOver
    };
  }

  function applySnapshot(snap) {
    if (!snap) return;
    const s = ctx.state;
    duel.round = snap.round || duel.round;
    s.battleMode = snap.battleMode || s.battleMode;
    s.weather = snap.weather || s.weather;
    s.handicapMode = snap.handicapMode || s.handicapMode;
    s.activeSlot = { ...snap.activeSlot };
    s.squads[1] = snap.squads[1].map((f) => ({ ...f, cooldowns: { ...(f.cooldowns || {}) } }));
    s.squads[2] = snap.squads[2].map((f) => ({ ...f, cooldowns: { ...(f.cooldowns || {}) } }));
    s.fighters[1] = s.squads[1][s.activeSlot[1]] || s.squads[1][0];
    s.fighters[2] = s.squads[2][s.activeSlot[2]] || s.squads[2][0];
    s.items = { 1: { ...snap.items[1] }, 2: { ...snap.items[2] } };
    s.transformUsed = { ...snap.transformUsed };
    s.gameOver = Boolean(snap.gameOver);
    if (snap.sceneId && snap.sceneId !== s.sceneId) ctx.selectArenaScene(snap.sceneId, true);
    ctx.renderWeatherFx();
  }

  function refreshHostQr() {
    const remoteBase = document.getElementById('hostRemoteUrlInput')?.value?.trim() || ctx.state.remotePagesUrl || '';
    const isSpec = duel.qrView === 'spectator';
    const payload = encodeRoomInvitePayload({
      roomCode: duel.roomCode,
      lanUrl: duel.lanUrl,
      httpBase: duel.httpBase,
      mode: duel.hostMode,
      spectate: isSpec,
      remoteBase
    });
    duel.currentQrUrl = payload;
    const wrap = document.getElementById('hostQrSvgWrap');
    if (wrap) wrap.innerHTML = renderQrSvg(payload, 210);
    const disp = document.getElementById('hostRoomCodeDisplay');
    if (disp) disp.textContent = duel.roomCode;
    const hint = document.getElementById('hostQrHintText');
    if (hint) {
      hint.textContent = isSpec
        ? '📺 用平板、電腦或電視掃描此 QR Code，即開「觀戰大銀幕賽事直播視角」（自動隱藏暗牌）！'
        : (duel.hostMode === 'lan'
            ? '📶 對方用 iPhone Safari / Android Chrome 原相機一掃即開打，零安裝 APK、零延遲！'
            : '🌐 跨網 4G/5G 遠距 QR Code：對方掃碼直開 GitHub Pages 網頁版自動配對！');
    }
  }

  function handleScannedRoomInvite(raw) {
    const parsed = parseRoomInvitePayload(raw);
    if (!parsed) {
      ctx.showToast('❌ 無效嘅房間 QR Code，請再試一次');
      return;
    }
    document.getElementById('joinRoomCodeInput').value = parsed.roomCode;
    joinRoom(parsed.roomCode, parsed.lanUrl, Boolean(parsed.spectate));
  }

  function createHostRoom() {
    playSound('click');
    const code = generateRoomCode();
    duel.role = 'host';
    duel.myNum = 1;
    duel.roomCode = code;
    duel.qrView = 'player';
    duel.rules = {
      battleMode: document.getElementById('ruleDuel3v3')?.checked ? '3v3' : '1v1',
      sceneId: ctx.state.sceneId,
      handicapMode: document.getElementById('ruleDuelCost')?.checked ? 'auto' : 'off',
      turnTimer: Boolean(document.getElementById('ruleDuelTimer')?.checked),
      allowCustomMoves: Boolean(document.getElementById('ruleDuelCustom')?.checked)
    };

    document.getElementById('hostRoomReadyBox').classList.remove('hidden');
    document.getElementById('btnStartSyncedDuel').classList.add('hidden');
    client.hostRoom(code, duel.rules).then((res) => {
      duel.lanUrl = res.lanUrl || '';
      duel.httpBase = res.httpBase || '';
      refreshHostQr();
    });
  }

  function joinRoom(roomCode, lanUrl = '', isSpectator = false) {
    const clean = String(roomCode || '').replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) {
      ctx.showToast('請輸入 6 位數字房間碼');
      return;
    }
    stopCamera();
    playSound('click');
    duel.role = isSpectator ? 'spectator' : 'guest';
    duel.myNum = isSpectator ? 0 : 2;
    duel.roomCode = clean;
    client.joinRoom(clean, lanUrl, isSpectator);
  }

  function openGuestQuickPickModal() {
    const modal = document.getElementById('guestQuickPickModal');
    const grid = document.getElementById('guestQuickPresetsGrid');
    const lbl = document.getElementById('guestQuickRoomLabel');
    if (!modal || !grid) return;
    if (lbl) lbl.textContent = `✅ 已連入房間 ${duel.roomCode}！3 秒快選一隊即刻準備出戰：`;
    grid.innerHTML = '';

    GUEST_PRESET_TEAMS.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'scene-card-btn';
      btn.style.background = preset.grad;
      btn.innerHTML = `
        <div style="font-size:22px;margin-bottom:4px;">${preset.icon}</div>
        <div style="font-size:13.5px;font-weight:900;">${preset.name}</div>
        <div style="font-size:10.5px;opacity:0.9;margin-top:2px;">${preset.desc}</div>
      `;
      btn.addEventListener('click', () => {
        playSound('win');
        triggerHaptic('tap');
        const pickedIds = preset.ids
          ? preset.ids
          : POKEMON_LIST.slice().sort(() => Math.random() - 0.5).slice(0, 3).map((p) => p.id);
        ctx.state.squads[2] = pickedIds.map(ctx.createFighterState);
        ctx.state.activeSlot[2] = 0;
        ctx.state.fighters[2] = ctx.state.squads[2][0];
        client.send({
          type: 'GUEST_HELLO',
          guestSquad: serializeSquad(ctx.state.squads[2])
        });
        modal.classList.add('hidden');
        ctx.renderBattle();
        ctx.showToast(`⚡ 已選「${preset.name}」並通知房主！等待房主開打！`);
      });
      grid.appendChild(btn);
    });
    modal.classList.remove('hidden');
  }

  function enterSpectatorBigScreenUI() {
    duel.active = true;
    document.body.classList.add('spectator-mode');
    document.getElementById('duelModal')?.classList.add('hidden');
    document.getElementById('guestQuickPickModal')?.classList.add('hidden');
    document.getElementById('duelStatusStrip')?.classList.remove('hidden');
    document.getElementById('duelRoleBadge').textContent = '📺 大銀幕觀戰';
    document.getElementById('duelRoomPill').textContent = `直播房 ${duel.roomCode}`;
    document.getElementById('duelBlindStateText').textContent = '📺 大銀幕賽事直播中（自動隱藏雙方暗牌出招）';
    document.getElementById('duelStickersRow').innerHTML = '';
    ctx.renderBattle();
    ctx.showToast('📺 已進入大銀幕觀戰直播視角！');
  }

  function checkUrlAutoJoin() {
    try {
      const params = new URLSearchParams(window.location.search);
      const room = (params.get('room') || '').replace(/\D/g, '').slice(0, 6);
      if (room.length !== 6) return;
      const ws = params.get('ws') || '';
      const spectate = params.get('spectate') === '1';
      joinRoom(room, ws, spectate);
    } catch (e) {}
  }

  function startSyncedMatchAsHost() {
    if (duel.role !== 'host') return;
    playSound('click');
    const s = ctx.state;
    ctx.setBattleMode(duel.rules.battleMode, true);
    s.handicapMode = duel.rules.handicapMode;
    s.allowCustomMoves = Boolean(duel.rules.allowCustomMoves);
    s.aiLevel = 'off';
    s.squads[1].forEach(ctx.resetFighterStats);
    s.squads[2].forEach(ctx.resetFighterStats);
    s.activeSlot = { 1: 0, 2: 0 };
    s.fighters[1] = s.squads[1][0];
    s.fighters[2] = s.squads[2][0];
    s.transformUsed = { 1: false, 2: false };
    s.items = { 1: { potion: 1, healAll: 1, energy: 1 }, 2: { potion: 1, healAll: 1, energy: 1 } };
    s.gameOver = false;
    s.isAnimating = false;

    duel.active = true;
    duel.round = 1;
    duel.myLockedAction = null;
    duel.oppLocked = false;
    duel.hostPending = { 1: null, 2: null };

    const snap = buildSnapshot();
    client.send({
      type: 'MATCH_START',
      rules: duel.rules,
      snapshot: snap
    });

    enterActiveDuelUI();
  }

  function enterActiveDuelUI() {
    if (duel.role === 'spectator') {
      enterSpectatorBigScreenUI();
      return;
    }
    document.body.classList.remove('spectator-mode');
    document.getElementById('duelModal')?.classList.add('hidden');
    document.getElementById('guestQuickPickModal')?.classList.add('hidden');
    document.getElementById('victoryModal')?.classList.add('hidden');
    document.getElementById('duelStatusStrip')?.classList.remove('hidden');
    document.getElementById('duelRoleBadge').textContent = duel.myNum === 1 ? '房主 我方 P1' : '訪客 我方 P2';
    document.getElementById('duelRoomPill').textContent = `房號 ${duel.roomCode}`;
    // Perspective Mirroring: Guest P2 sees their own fighter on the Left/Foreground!
    document.getElementById('fightersGrid')?.classList.toggle('is-mirrored', duel.myNum === 2);
    ctx.state.turn = duel.myNum;
    renderStickersBar();
    startRoundTimer();
    updateBlindStripUI();
    ctx.renderBattle();
    ctx.showToast('⚔️ 雙機同步暗牌對戰開始！雙方私密揀招！');
  }

  function renderStickersBar() {
    const row = document.getElementById('duelStickersRow');
    if (!row) return;
    row.innerHTML = '';
    DUEL_STICKERS.forEach((st) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-pill';
      btn.style.padding = '4px 9px';
      btn.style.fontSize = '11px';
      btn.textContent = `${st.icon} ${st.text}`;
      btn.addEventListener('click', () => {
        playSound('click');
        triggerHaptic('tap');
        showStickerBubble(duel.myNum, st);
        client.send({ type: 'STICKER_EMOTE', playerNum: duel.myNum, stickerId: st.id });
      });
      row.appendChild(btn);
    });
  }

  function showStickerBubble(playerNum, sticker) {
    const anchor = document.getElementById(`stickerAnchorP${playerNum}`);
    if (!anchor || !sticker) return;
    anchor.innerHTML = `<div class="sticker-bubble">${sticker.icon} ${sticker.text}</div>`;
    if (ctx.state.announcerOn && sticker.speech) speakText(sticker.speech);
    setTimeout(() => {
      if (anchor.firstChild) anchor.innerHTML = '';
    }, 2350);
  }

  function startRoundTimer() {
    clearInterval(duel.timerInterval);
    const badge = document.getElementById('duelTimerBadge');
    if (!duel.active || !duel.rules.turnTimer || ctx.state.gameOver) {
      badge?.classList.add('hidden');
      return;
    }
    duel.timerSec = 25;
    if (badge) {
      badge.classList.remove('hidden');
      badge.classList.remove('is-urgent');
      badge.textContent = `⏱️ ${duel.timerSec}s`;
    }
    duel.timerInterval = setInterval(() => {
      if (!duel.active || ctx.state.gameOver || ctx.state.isAnimating) return;
      duel.timerSec -= 1;
      if (badge) {
        badge.textContent = `⏱️ ${Math.max(0, duel.timerSec)}s`;
        badge.classList.toggle('is-urgent', duel.timerSec <= 7);
      }
      if (duel.timerSec <= 0) {
        clearInterval(duel.timerInterval);
        if (!duel.myLockedAction) {
          commitBlindAction({ actionType: 'move', moveIndex: 0 });
          ctx.showToast('⏱️ 25 秒倒數結束，自動鎖定第 1 招！');
        }
      }
    }, 1000);
  }

  function updateBlindStripUI() {
    const txt = document.getElementById('duelBlindStateText');
    if (!txt || !duel.active) return;
    if (ctx.state.gameOver) {
      txt.textContent = '🏆 雙機對戰結束！撳「原班再打」即可同步開新局！';
    } else if (duel.myLockedAction && duel.oppLocked) {
      txt.textContent = '💥 雙方已鎖定！同步高速結算動畫中...';
    } else if (duel.myLockedAction) {
      txt.textContent = '🔒 你已鎖定行動！等待對手鎖定行動⋯⋯';
    } else if (duel.oppLocked) {
      txt.textContent = '⚡ 對手已鎖定暗牌！輪到你私密出招！';
    } else {
      txt.textContent = `🤫 第 ${duel.round} 回合暗牌出招：請私密揀招（對手睇唔到！）`;
    }
  }

  /**
   * Called by app.js whenever player clicks a move/switch/item/awaken/evolve in Online Duel Mode!
   */
  function commitBlindAction(action) {
    if (!duel.active || ctx.state.gameOver || ctx.state.isAnimating || duel.myLockedAction) return false;
    playSound('click');
    triggerHaptic('tap');
    duel.myLockedAction = { ...action, playerNum: duel.myNum, round: duel.round };
    updateBlindStripUI();
    ctx.renderBattle();

    if (duel.role === 'host') {
      duel.hostPending[1] = duel.myLockedAction;
      client.send({ type: 'OPPONENT_LOCKED', round: duel.round });
      maybeResolveHostRound();
    } else {
      client.send({ type: 'ACTION_LOCK', action: duel.myLockedAction });
    }
    return true;
  }

  function handleInboundMessage(msg) {
    if (msg.type === 'WELCOME' && duel.role === 'guest') {
      duel.rules = { ...duel.rules, ...(msg.rules || {}) };
      const hostSq = hydrateSquad(msg.hostSquad);
      if (hostSq) {
        ctx.state.squads[1] = hostSq;
        ctx.state.fighters[1] = hostSq[0];
      }
      const el = document.getElementById('joinConnStatus');
      if (el) el.textContent = '✅ 已進入房主準備大廳！等待房主點擊開始對戰...';
    } else if (msg.type === 'GUEST_HELLO' && duel.role === 'host') {
      const guestSq = hydrateSquad(msg.guestSquad);
      if (guestSq) {
        ctx.state.squads[2] = guestSq;
        ctx.state.fighters[2] = guestSq[0];
      }
      document.getElementById('btnStartSyncedDuel')?.classList.remove('hidden');
      const el = document.getElementById('hostConnStatus');
      if (el) el.textContent = '🎉 對手（仔仔 P2）已加入大廳！撳下面開始對戰！';
    } else if (msg.type === 'SPECTATOR_HELLO' && duel.role === 'host') {
      client.send({ type: 'STATE_SNAPSHOT', snapshot: buildSnapshot() });
      ctx.showToast('📺 觀戰大銀幕已連入直播！');
    } else if (msg.type === 'MATCH_START') {
      duel.rules = { ...duel.rules, ...(msg.rules || {}) };
      duel.active = true;
      duel.myLockedAction = null;
      duel.oppLocked = false;
      applySnapshot(msg.snapshot);
      enterActiveDuelUI();
    } else if (msg.type === 'OPPONENT_LOCKED') {
      duel.oppLocked = true;
      playSound('click');
      updateBlindStripUI();
    } else if (msg.type === 'ACTION_LOCK' && duel.role === 'host') {
      duel.oppLocked = true;
      duel.hostPending[2] = msg.action;
      updateBlindStripUI();
      maybeResolveHostRound();
    } else if (msg.type === 'ROUND_RESOLVE') {
      playResolvedRoundSequence(msg);
    } else if (msg.type === 'STICKER_EMOTE') {
      const st = DUEL_STICKERS.find((x) => x.id === msg.stickerId);
      if (st) showStickerBubble(msg.playerNum, st);
    } else if (msg.type === 'STATE_SNAPSHOT') {
      applySnapshot(msg.snapshot);
      duel.myLockedAction = null;
      duel.oppLocked = false;
      updateBlindStripUI();
      ctx.renderBattle();
    } else if (msg.type === 'REMATCH_REQUEST' && duel.role === 'host') {
      startSyncedMatchAsHost();
    }
  }

  /**
   * Authoritative Host Resolution: computes exact turn order (Priority -> Speed -> Random)
   * and executes both actions deterministically, producing an events[] playback timeline.
   */
  function maybeResolveHostRound() {
    if (duel.role !== 'host') return;
    if (!duel.hostPending[1] || !duel.hostPending[2]) return;

    clearInterval(duel.timerInterval);
    const s = ctx.state;
    const act1 = duel.hostPending[1];
    const act2 = duel.hostPending[2];
    const order = resolveBlindTurnOrder(
      act1, act2,
      s.fighters[1], s.fighters[2],
      ctx.getPokemon(s.fighters[1].id),
      ctx.getPokemon(s.fighters[2].id)
    );

    const events = [];
    let winnerNum = null;
    let winningMoveName = '';

    for (const actorNum of order) {
      const act = actorNum === 1 ? act1 : act2;
      const oppNum = actorNum === 1 ? 2 : 1;
      const f = s.fighters[actorNum];
      const oppF = s.fighters[oppNum];
      if (f.hp <= 0 || s.gameOver) continue;

      const p = ctx.getPokemon(f.id);
      const oppP = ctx.getPokemon(oppF.id);
      const owner = actorNum === 1 ? '爸爸' : '仔仔';

      if (act.actionType === 'switch' && s.battleMode === '3v3') {
        const targetSlot = Number(act.slotIndex);
        if (s.squads[actorNum][targetSlot] && s.squads[actorNum][targetSlot].hp > 0) {
          s.activeSlot[actorNum] = targetSlot;
          ctx.syncActiveFighters();
          const abRes = applyEntryAbility(actorNum, s, ctx.getPokemon);
          if (abRes?.weatherChanged) s.weather = abRes.weatherChanged;
          events.push({
            kind: 'switch',
            actorNum,
            banner: abRes?.message || `🔄 ${owner}換咗「${ctx.getPokemon(s.fighters[actorNum].id).name}」上場！`,
            snapshot: buildSnapshot()
          });
        }
      } else if (act.actionType === 'item') {
        const bag = s.items[actorNum];
        if (bag && bag[act.itemKey] > 0) {
          bag[act.itemKey] -= 1;
          let heal = 0;
          let label = '道具';
          if (act.itemKey === 'potion') { f.hp = Math.min(f.maxHp, f.hp + 80); heal = 80; label = '超級傷藥'; }
          else if (act.itemKey === 'healAll') { f.status = null; f.leechSeedTurns = 0; f.hp = Math.min(f.maxHp, f.hp + 25); heal = 25; label = '萬靈藥'; }
          else if (act.itemKey === 'energy') { f.sp = Math.min(ARCHETYPES[p.archetype]?.spMax || 100, f.sp + 60); heal = 60; label = '⚡氣力+60'; }
          events.push({
            kind: 'item',
            actorNum,
            heal,
            label,
            banner: `🎒 ${owner}使用咗「${label}」！`,
            snapshot: buildSnapshot()
          });
        }
      } else if (act.actionType === 'awaken' && !s.transformUsed[actorNum]) {
        s.transformUsed[actorNum] = true;
        f.transformForm = act.formType;
        const hpAdd = act.formType === 'gmax' ? 90 : (act.formType === 'mega' ? 60 : 40);
        f.maxHp += hpAdd;
        f.hp += hpAdd;
        f.permAtkMult *= act.formType === 'tera' ? 1.3 : (act.formType === 'mega' ? 1.25 : 1.2);
        if (act.formType === 'mega' && TRANSFORM_ART_MAP.mega[p.dexId]) f.overrideDexId = TRANSFORM_ART_MAP.mega[p.dexId];
        if (act.formType === 'gmax' && TRANSFORM_ART_MAP.gmax[p.dexId]) f.overrideDexId = TRANSFORM_ART_MAP.gmax[p.dexId];
        events.push({
          kind: 'awaken',
          actorNum,
          formType: act.formType,
          hpAdd,
          dexId: f.overrideDexId || p.dexId,
          pkmnName: p.name,
          banner: `✨ ${owner}嘅${p.name}發動覺醒變身（+${hpAdd}HP）！`,
          snapshot: buildSnapshot()
        });
      } else if (act.actionType === 'evolve') {
        const nextEntry = ctx.getNextEvolutionTarget(p);
        const evoCost = ARCHETYPES[p.archetype]?.evoCost || 50;
        if (nextEntry && (s.freeUltMode || f.sp >= evoCost)) {
          if (!s.freeUltMode) f.sp = Math.max(0, f.sp - evoCost);
          const newId = ctx.ensureBattleFighterFromDex(nextEntry);
          const newBase = ctx.getPokemon(newId);
          f.id = newId;
          f.maxHp = Math.max(f.maxHp + 50, newBase.maxHp);
          f.hp = Math.min(f.maxHp, f.hp + 50);
          f.evoStacks = (f.evoStacks || 0) + 1;
          f.permAtkMult = Math.min(1.75, (f.permAtkMult || 1) * 1.22);
          f.status = null;
          events.push({
            kind: 'evolve',
            actorNum,
            dexId: nextEntry.id,
            pkmnName: nextEntry.displayName,
            banner: `✨ ${owner}嘅${p.name}進化做「${nextEntry.displayName}」！逆轉爆發啟動！`,
            snapshot: buildSnapshot()
          });
        }
      } else {
        // Move Execution
        Object.keys(f.cooldowns || {}).forEach((k) => {
          f.cooldowns[k] -= 1;
          if (f.cooldowns[k] <= 0) delete f.cooldowns[k];
        });
        const mvIdx = Number(act.moveIndex) || 0;
        const move = p.moves[mvIdx] || p.moves[0];
        const fx = move.fx || { kind: 'normal' };
        const atkArch = ARCHETYPES[p.archetype] || ARCHETYPES.speedster;
        const defArch = ARCHETYPES[oppP.archetype] || ARCHETYPES.speedster;
        const eff = getEffectiveness(p.type, oppP.types || oppP.type);
        const hMod = getHandicapModifiers(actorNum, p, oppP, s.handicapMode);

        if (!s.freeUltMode && move.cooldown > 0) f.cooldowns[mvIdx] = move.cooldown;
        let mult = eff.mult * atkArch.atkMult * hMod.atkMult * hMod.dmgTakenMult * (1 - (defArch.defReduction || 0)) * (f.permAtkMult || 1) * (f.atkBoost || 1);
        f.atkBoost = 1.0;
        const isCrit = Math.random() < Math.min(0.85, (fx.chance || 0.12) + (atkArch.baseCritBonus || 0));
        if (isCrit) mult *= 1.48;
        const hitCount = fx.kind === 'multihit' ? (fx.hits || 2) : 1;
        if (hitCount > 1) mult *= 1 + (hitCount - 1) * 0.14;
        if ((oppF.shield || oppF.reflectShield) && fx.kind !== 'pierce' && fx.kind !== 'supercrit') {
          mult *= 0.52;
          oppF.shield = false;
          oppF.reflectShield = false;
        }
        const dmg = Math.max(8, Math.round(move.dmg * mult));
        if (move.kind === 'normal') f.sp = Math.min(atkArch.spMax || 100, f.sp + (move.spGain || 25));
        else if (!s.freeUltMode) f.sp = Math.max(0, f.sp - (move.spCost || 60));

        oppF.sp = Math.min(defArch.spMax || 100, oppF.sp + (defArch.spOnHitTaken || 5));
        oppF.hp = Math.max(0, oppF.hp - dmg);

        if (fx.kind === 'drain') f.hp = Math.min(f.maxHp, f.hp + Math.round(dmg * 0.4));
        else if (fx.kind === 'heal') f.hp = Math.min(f.maxHp, f.hp + (fx.amount || 45));
        else if (fx.kind === 'shield' || fx.kind === 'reflect') { f.shield = true; f.reflectShield = fx.kind === 'reflect'; }
        else if (fx.kind === 'boost') f.atkBoost = 1.35;

        let koTagInName = null;
        if (oppF.hp <= 0) {
          if (s.battleMode === '3v3') {
            const nextIdx = s.squads[oppNum].findIndex((m) => m.hp > 0);
            if (nextIdx >= 0) {
              s.activeSlot[oppNum] = nextIdx;
              ctx.syncActiveFighters();
              koTagInName = ctx.getPokemon(s.squads[oppNum][nextIdx].id).name;
            } else {
              s.gameOver = true;
              winnerNum = actorNum;
              winningMoveName = move.name;
            }
          } else {
            s.gameOver = true;
            winnerNum = actorNum;
            winningMoveName = move.name;
          }
        }

        events.push({
          kind: 'move',
          actorNum,
          defNum: oppNum,
          moveName: move.name,
          moveType: p.type,
          isUlt: move.kind === 'ult',
          dmg,
          isCrit,
          hitCount,
          effLabel: eff.label,
          pkmnName: p.name,
          dexId: f.overrideDexId || p.dexId,
          koTagInName,
          banner: `${move.kind === 'ult' ? '💥 絕招！' : '⚔️ '}${owner}嘅${p.name}先手使出「${move.name}」，造成 ${dmg} 傷害！${isCrit ? '【會心！】' : ''}`,
          snapshot: buildSnapshot()
        });
      }
    }

    duel.round += 1;
    duel.hostPending = { 1: null, 2: null };
    const packet = {
      type: 'ROUND_RESOLVE',
      round: duel.round,
      events,
      winnerNum,
      winningMoveName,
      finalSnapshot: buildSnapshot()
    };

    client.send(packet);
    playResolvedRoundSequence(packet);
  }

  /**
   * Synchronized Choreography Playback on BOTH Host and Guest devices!
   */
  function playResolvedRoundSequence(packet) {
    clearInterval(duel.timerInterval);
    ctx.state.isAnimating = true;
    duel.myLockedAction = null;
    duel.oppLocked = false;
    updateBlindStripUI();

    const events = packet.events || [];
    const playStep = (idx) => {
      if (idx >= events.length) {
        applySnapshot(packet.finalSnapshot);
        ctx.state.isAnimating = false;
        if (packet.winnerNum) {
          const wOwner = packet.winnerNum === 1 ? '爸爸 (P1)' : '仔仔 (P2)';
          const wPkmn = ctx.getPokemon(ctx.state.fighters[packet.winnerNum].id);
          ctx.state.scores[packet.winnerNum] = (ctx.state.scores[packet.winnerNum] || 0) + 1;
          ctx.state.scores.totalMatches = (ctx.state.scores.totalMatches || 0) + 1;
          ctx.recordAceUsage(1, ctx.getPokemon(ctx.state.fighters[1].id));
          ctx.recordAceUsage(2, ctx.getPokemon(ctx.state.fighters[2].id));
          ctx.checkAndAwardBadges();
          playSound('win');
          document.getElementById('victoryTitle').textContent = `🎉 ${wOwner} 贏咗雙機對戰！`;
          document.getElementById('victoryDesc').textContent = `${wPkmn.name} 使出「${packet.winningMoveName}」完美終結對手！`;
          document.getElementById('victoryModal').classList.remove('hidden');
        } else {
          startRoundTimer();
        }
        updateBlindStripUI();
        ctx.renderBattle();
        return;
      }

      const ev = events[idx];
      document.getElementById('lastActionBanner').textContent = ev.banner;
      ctx.state.logs.unshift(ev.banner);
      if (ctx.state.logs.length > 35) ctx.state.logs.pop();

      if (ev.kind === 'move') {
        playSound(ev.isUlt ? 'ult' : 'hit', ev.moveType);
        triggerHaptic(ev.isUlt ? 'ult' : (ev.isCrit ? 'crit' : 'hit'));
        ctx.playElementalVfx(ev.actorNum, ev.defNum, ev.moveType, ev.isUlt, ev.hitCount || 1);
        if (ev.isUlt) {
          ctx.showArenaCutin(`💥 ${ev.moveName}！`, `${ev.pkmnName} 暗牌終極大絕！`, getTypeMeta(ev.moveType).grad, ev.dexId, 'SYNCED ULTIMATE');
          document.getElementById('arenaStage')?.classList.add('arena-shake');
          setTimeout(() => document.getElementById('arenaStage')?.classList.remove('arena-shake'), 480);
        }
        if (ctx.state.announcerOn) speakText(`${ev.pkmnName}使出${ev.moveName}！${ev.isCrit ? '會心一擊！' : ''}`);
        const atkCard = document.getElementById(`cardP${ev.actorNum}`);
        const defCard = document.getElementById(`cardP${ev.defNum}`);
        atkCard?.classList.add(ev.actorNum === 1 ? 'animate-lunge-right' : 'animate-lunge-left');
        setTimeout(() => {
          defCard?.classList.add('animate-hit-recoil');
          ctx.showFloatingDamage(ev.defNum, ev.dmg, ev.isUlt || ev.isCrit, [ev.hitCount > 1 ? `${ev.hitCount}連擊!` : '', ev.isCrit ? '會心!' : '', ev.effLabel].filter(Boolean).join(' '));
          applySnapshot(ev.snapshot);
          ctx.renderBattle();
        }, 240);
        setTimeout(() => {
          atkCard?.classList.remove('animate-lunge-right', 'animate-lunge-left');
          defCard?.classList.remove('animate-hit-recoil');
          playStep(idx + 1);
        }, 900);
      } else {
        playSound(ev.kind === 'awaken' ? 'transform' : (ev.kind === 'evolve' ? 'evolve' : 'heal'));
        ctx.getVfxEngine()?.playSupport(ev.actorNum, ev.kind === 'awaken' ? 'transform' : (ev.kind === 'evolve' ? 'evolve' : 'heal'));
        if (ev.kind === 'awaken') {
          ctx.showArenaCutin(`✨ ${ev.pkmnName} 覺醒！`, ev.banner, 'linear-gradient(135deg,#d946ef,#06b6d4)', ev.dexId, 'SYNCED AWAKENING');
        }
        applySnapshot(ev.snapshot);
        ctx.renderBattle();
        setTimeout(() => playStep(idx + 1), 760);
      }
    };

    playStep(0);
  }

  function exitDuelMode(silent = false) {
    clearInterval(duel.timerInterval);
    stopCamera();
    duel.active = false;
    duel.role = null;
    duel.myLockedAction = null;
    duel.oppLocked = false;
    client.disconnect(true);
    document.body.classList.remove('spectator-mode');
    document.getElementById('fightersGrid')?.classList.remove('is-mirrored');
    document.getElementById('duelStatusStrip')?.classList.add('hidden');
    ctx.state.isAnimating = false;
    ctx.renderBattle();
    if (!silent) ctx.showToast('🚪 已退出雙機連線對戰，返回單機模式');
  }

  function requestRematch() {
    if (!duel.active) return false;
    if (duel.role === 'host') {
      startSyncedMatchAsHost();
    } else {
      client.send({ type: 'REMATCH_REQUEST' });
      ctx.showToast('🔁 已向房主發送再戰請求...');
    }
    return true;
  }

  // ==================== QR CAMERA & TEAM QR SHARE ====================
  function stopCamera() {
    if (duel.cameraHandle) { duel.cameraHandle.stop(); duel.cameraHandle = null; }
    if (duel.teamCameraHandle) { duel.teamCameraHandle.stop(); duel.teamCameraHandle = null; }
    document.getElementById('qrCameraBox')?.classList.add('hidden');
    document.getElementById('teamCameraBox')?.classList.add('hidden');
  }

  function startQrScan(mode) {
    duel.qrScanMode = mode;
    if (window.PokeArenaNative && typeof window.PokeArenaNative.scanQrCode === 'function') {
      window.PokeArenaNative.scanQrCode();
      return;
    }
    const camBox = document.getElementById(mode === 'team' ? 'teamCameraBox' : 'qrCameraBox');
    const vid = document.getElementById(mode === 'team' ? 'teamScannerVideo' : 'qrScannerVideo');
    camBox?.classList.remove('hidden');
    startBrowserQrScanner(
      vid,
      (raw) => {
        stopCamera();
        if (mode === 'team') {
          document.getElementById('teamImportPasteInput').value = raw;
          ctx.showToast('✅ 已掃描隊伍 QR Code！請揀匯入爸爸隊或仔仔隊');
        } else {
          handleScannedRoomInvite(raw);
        }
      },
      (errMsg) => ctx.showToast(errMsg)
    ).then((handle) => {
      if (mode === 'team') duel.teamCameraHandle = handle;
      else duel.cameraHandle = handle;
    });
  }

  function openTeamShareModal(isImport = false) {
    playSound('click');
    stopCamera();
    document.getElementById('teamQrSharePane').classList.toggle('hidden', isImport);
    document.getElementById('teamQrImportPane').classList.toggle('hidden', !isImport);
    document.getElementById('teamQrTitle').textContent = isImport ? '📷 掃碼 / 貼上匯入隊伍' : '📲 產生隊伍 QR Code 分享';

    if (!isImport) {
      const mode = ctx.state.classifyMode;
      const teamArr = mode === 'kid' ? ctx.state.kidTeam : ctx.state.dadTeam;
      const members = teamArr.length
        ? teamArr.slice(0, 6)
        : ctx.state.squads[mode === 'kid' ? 2 : 1].map((f) => {
            const p = ctx.getPokemon(f.id);
            return { id: p.dexId, name: p.name, types: p.types || [p.type] };
          });
      const label = mode === 'kid' ? '仔仔精靈隊' : '爸爸精靈隊';
      const code = encodeTeamSharePayload(label, members);
      document.getElementById('teamQrSvgWrap').innerHTML = renderQrSvg(code, 210);
      document.getElementById('teamQrDesc').textContent = `${label}（${members.map((m) => m.name).join(' · ')}）`;
      document.getElementById('teamQrCodeText').value = code;
    }
    document.getElementById('teamQrModal').classList.remove('hidden');
  }

  function importTeamFromPaste(targetTeamKey) {
    const raw = document.getElementById('teamImportPasteInput')?.value || '';
    const decoded = decodeTeamSharePayload(raw);
    if (!decoded || !decoded.members.length) {
      ctx.showToast('❌ 隊伍分享碼無效（必須以 PA3T: 開頭）');
      return;
    }
    if (targetTeamKey === 'dad') ctx.state.dadTeam = decoded.members;
    else ctx.state.kidTeam = decoded.members;
    ctx.syncSave();
    ctx.renderClassifyGrid();
    document.getElementById('teamQrModal').classList.add('hidden');
    ctx.showToast(`✅ 已成功匯入「${decoded.label}」（${decoded.members.length} 隻）至${targetTeamKey === 'dad' ? '爸爸隊' : '仔仔隊'}！`);
  }

  function wireEvents() {
    document.getElementById('btnDuelOnline')?.addEventListener('click', () => {
      playSound('click');
      document.getElementById('duelModal')?.classList.remove('hidden');
    });
    document.getElementById('btnCloseDuelModal')?.addEventListener('click', () => {
      stopCamera();
      document.getElementById('duelModal')?.classList.add('hidden');
    });
    document.getElementById('duelModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'duelModal') { stopCamera(); e.target.classList.add('hidden'); }
    });

    document.getElementById('duelTabHost')?.addEventListener('click', () => {
      stopCamera();
      document.getElementById('duelTabHost').classList.add('is-active');
      document.getElementById('duelTabJoin').classList.remove('is-active');
      document.getElementById('duelPanelHost').classList.remove('hidden');
      document.getElementById('duelPanelJoin').classList.add('hidden');
    });
    document.getElementById('duelTabJoin')?.addEventListener('click', () => {
      document.getElementById('duelTabJoin').classList.add('is-active');
      document.getElementById('duelTabHost').classList.remove('is-active');
      document.getElementById('duelPanelJoin').classList.remove('hidden');
      document.getElementById('duelPanelHost').classList.add('hidden');
    });

    document.getElementById('btnHostModeLan')?.addEventListener('click', () => {
      duel.hostMode = 'lan';
      document.getElementById('btnHostModeLan').classList.add('is-active');
      document.getElementById('btnHostModeRemote').classList.remove('is-active');
      document.getElementById('remoteUrlWrap').classList.add('hidden');
      if (duel.roomCode) refreshHostQr();
    });
    document.getElementById('btnHostModeRemote')?.addEventListener('click', () => {
      duel.hostMode = 'remote';
      document.getElementById('btnHostModeRemote').classList.add('is-active');
      document.getElementById('btnHostModeLan').classList.remove('is-active');
      document.getElementById('remoteUrlWrap').classList.remove('hidden');
      if (duel.roomCode) refreshHostQr();
    });
    document.getElementById('hostRemoteUrlInput')?.addEventListener('input', (e) => {
      ctx.state.remotePagesUrl = e.target.value.trim();
      ctx.syncSave();
      if (duel.roomCode) refreshHostQr();
    });
    document.getElementById('btnQrTabPlayer')?.addEventListener('click', () => {
      duel.qrView = 'player';
      document.getElementById('btnQrTabPlayer').classList.add('is-active');
      document.getElementById('btnQrTabSpectator').classList.remove('is-active');
      refreshHostQr();
    });
    document.getElementById('btnQrTabSpectator')?.addEventListener('click', () => {
      duel.qrView = 'spectator';
      document.getElementById('btnQrTabSpectator').classList.add('is-active');
      document.getElementById('btnQrTabPlayer').classList.remove('is-active');
      refreshHostQr();
    });
    document.getElementById('btnCopyRoomUrl')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(duel.currentQrUrl).catch(() => {});
      ctx.showToast('🔗 已複製免安裝直連網址！');
    });
    document.getElementById('btnCloseGuestQuick')?.addEventListener('click', () => {
      document.getElementById('guestQuickPickModal')?.classList.add('hidden');
    });
    document.getElementById('btnGuestCustomPick')?.addEventListener('click', () => {
      document.getElementById('guestQuickPickModal')?.classList.add('hidden');
      document.getElementById('btnChangeP2')?.click();
    });

    document.getElementById('btnCreateDuelRoom')?.addEventListener('click', createHostRoom);
    document.getElementById('btnStartSyncedDuel')?.addEventListener('click', startSyncedMatchAsHost);
    document.getElementById('btnCopyRoomCode')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(duel.roomCode).catch(() => {});
      ctx.showToast(`📋 已複製房間碼：${duel.roomCode}`);
    });
    document.getElementById('btnScanRoomQr')?.addEventListener('click', () => startQrScan('room'));
    document.getElementById('btnStopQrCamera')?.addEventListener('click', stopCamera);
    document.getElementById('btnJoinRoomByCode')?.addEventListener('click', () => joinRoom(document.getElementById('joinRoomCodeInput').value));
    document.getElementById('btnExitDuel')?.addEventListener('click', () => exitDuelMode(false));

    // Team QR Share
    document.getElementById('btnShareTeamQr')?.addEventListener('click', () => openTeamShareModal(false));
    document.getElementById('btnScanTeamQr')?.addEventListener('click', () => openTeamShareModal(true));
    document.getElementById('btnCloseTeamQr')?.addEventListener('click', () => {
      stopCamera();
      document.getElementById('teamQrModal')?.classList.add('hidden');
    });
    document.getElementById('teamQrModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'teamQrModal') { stopCamera(); e.target.classList.add('hidden'); }
    });
    document.getElementById('btnCopyTeamShare')?.addEventListener('click', () => {
      const val = document.getElementById('teamQrCodeText')?.value || '';
      navigator.clipboard?.writeText(val).catch(() => {});
      ctx.showToast('📋 已複製隊伍分享碼！');
    });
    document.getElementById('btnStartTeamScan')?.addEventListener('click', () => startQrScan('team'));
    document.getElementById('btnStopTeamCamera')?.addEventListener('click', stopCamera);
    document.getElementById('btnImportToDad')?.addEventListener('click', () => importTeamFromPaste('dad'));
    document.getElementById('btnImportToKid')?.addEventListener('click', () => importTeamFromPaste('kid'));
  }

  return {
    duel,
    wireEvents,
    checkUrlAutoJoin,
    commitBlindAction,
    requestRematch,
    isDuelActive: () => duel.active,
    isSpectator: () => duel.role === 'spectator',
    isMyInputLocked: () => duel.active && (duel.role === 'spectator' || Boolean(duel.myLockedAction)),
    getMyPlayerNum: () => duel.myNum
  };
}
