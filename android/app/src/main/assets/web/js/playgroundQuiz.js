/**
 * PokeArena v5.0 — Playground Mode 1: Classic "Who's That Pokémon?" Silhouette + Official Cry Quiz
 * - 3 Difficulty Modes: Silhouette / Pure Official Cry (Advanced) / Hybrid
 * - Solo Timed Challenge + Face-to-Face 2-Player Split-Screen Buzzer (Dad vs Kid on Fold 7 / Phone)
 * - Cantonese Voice Answer Matching (supports HK aliases: 比卡超、超夢夢、奇異花、啟暴龍...)
 * - Reveals animated sprite + plays official cry + awards Gym Coins!
 */

import { POKEMON_LIST, getTypeMeta, normalizeSpokenQuery } from './data.js';
import { getBattleSpriteChain } from './spriteEngine.js';
import { playSound, speakText } from './audio.js';
import { playPokemonCry } from './pokemonCry.js';
import { awardGymCoins } from './rewardsVault.js';
import { triggerHaptic } from './storage.js';

const EXTRA_QUIZ_SPECIES = [
  { id: 'bulbasaur', dexId: 1, name: '妙蛙種子', type: 'grass' },
  { id: 'charmander', dexId: 4, name: '小火龍', type: 'fire' },
  { id: 'squirtle', dexId: 7, name: '傑尼龜', type: 'water' },
  { id: 'jigglypuff', dexId: 39, name: '胖丁', type: 'fairy' },
  { id: 'meowth', dexId: 52, name: '喵喵', type: 'normal' },
  { id: 'psyduck', dexId: 54, name: '可達鴨', type: 'water' },
  { id: 'snorlax', dexId: 143, name: '卡比獸', type: 'normal' },
  { id: 'eevee', dexId: 133, name: '伊布', type: 'normal' },
  { id: 'mew', dexId: 151, name: '夢幻', type: 'psychic' },
  { id: 'umbreon', dexId: 197, name: '月亮伊布', type: 'dark' },
  { id: 'rayquaza', dexId: 384, name: '烈空坐', type: 'dragon' },
  { id: 'garchomp', dexId: 445, name: '烈咬陸鯊', type: 'dragon' },
  { id: 'sylveon', dexId: 700, name: '仙子伊布', type: 'fairy' },
  { id: 'mimikyu', dexId: 778, name: '謎擬Q', type: 'ghost' }
];

export function createPlaygroundQuizController({ saveData, syncSave, showToast, getAllCatalog }) {
  const qs = {
    quizType: 'hybrid',   // 'silhouette' | 'cry' | 'hybrid'
    playMode: 'solo',     // 'solo' | 'split2p'
    active: false,
    round: 0,
    maxRounds: 8,
    scoreSolo: 0,
    scoreP1: 0,
    scoreP2: 0,
    buzzedPlayer: null,   // null | 1 | 2
    currentTarget: null,
    choices: [],
    revealed: false,
    timeLeft: 15,
    timerId: null
  };

  function getPool() {
    const base = [...POKEMON_LIST, ...EXTRA_QUIZ_SPECIES];
    const catalog = typeof getAllCatalog === 'function' ? getAllCatalog() : [];
    const seen = new Set(base.map((p) => Number(p.dexId)));
    const combined = base.map((p) => ({ dexId: Number(p.dexId), name: p.name, type: p.type || 'normal' }));
    for (const c of catalog.slice(0, 180)) {
      const id = Number(c.dexId);
      if (id > 0 && id <= 1025 && !seen.has(id) && c.name) {
        seen.add(id);
        combined.push({ dexId: id, name: c.name, type: c.type || 'normal' });
      }
    }
    return combined;
  }

  function clearTimer() {
    if (qs.timerId) {
      clearInterval(qs.timerId);
      qs.timerId = null;
    }
  }

  function nextQuestion() {
    clearTimer();
    if (qs.round >= qs.maxRounds) {
      finishSession();
      return;
    }
    qs.round += 1;
    qs.revealed = false;
    qs.buzzedPlayer = null;
    qs.timeLeft = 15;

    const pool = getPool();
    const target = pool[Math.floor(Math.random() * pool.length)];
    const distractors = [];
    while (distractors.length < 3) {
      const cand = pool[Math.floor(Math.random() * pool.length)];
      if (cand.dexId !== target.dexId && !distractors.some((d) => d.dexId === cand.dexId)) {
        distractors.push(cand);
      }
    }
    qs.currentTarget = target;
    qs.choices = [target, ...distractors].sort(() => Math.random() - 0.5);

    render();
    if (qs.quizType === 'cry' || qs.quizType === 'hybrid') {
      setTimeout(() => playPokemonCry(target.dexId), 260);
    }

    qs.timerId = setInterval(() => {
      if (qs.revealed) return;
      qs.timeLeft -= 1;
      const tEl = document.getElementById('quizTimerBadge');
      if (tEl) tEl.textContent = `⏱️ ${qs.timeLeft}s`;
      if (qs.timeLeft <= 0) {
        clearTimer();
        revealAnswer(false, null, '時間到！');
      }
    }, 1000);
  }

  function finishSession() {
    clearTimer();
    qs.active = false;
    const totalCorrect = qs.playMode === 'solo' ? qs.scoreSolo : (qs.scoreP1 + qs.scoreP2);
    const coins = Math.max(20, totalCorrect * 25);
    awardGymCoins(saveData, coins, '我是誰搶答賽獎勵', { syncSave, showToast });
    playSound('win');
    const summary = qs.playMode === 'solo'
      ? `🎉 單人挑戰完成！答中 ${qs.scoreSolo} / ${qs.maxRounds} 題，賺取 +${coins} 🪙`
      : `🏆 親子搶答完成！爸爸 ${qs.scoreP1} 分 vs 仔仔 ${qs.scoreP2} 分，齊齊賺取 +${coins} 🪙`;
    speakText(summary);
    render(summary);
  }

  function revealAnswer(isCorrect, winnerPlayer = null, customNote = '') {
    if (qs.revealed || !qs.currentTarget) return;
    qs.revealed = true;
    clearTimer();

    if (isCorrect) {
      playSound('switch_ok');
      triggerHaptic('hit');
      if (qs.playMode === 'solo') qs.scoreSolo += 1;
      else if (winnerPlayer === 1) qs.scoreP1 += 1;
      else if (winnerPlayer === 2) qs.scoreP2 += 1;
      awardGymCoins(saveData, 15, '答中寶可夢', { syncSave, silent: true });
    } else {
      playSound('ko');
    }

    playPokemonCry(qs.currentTarget.dexId);
    const msg = isCorrect
      ? `✅ 答啱啦！係「${qs.currentTarget.name}」！${winnerPlayer ? (winnerPlayer === 1 ? '（爸爸搶答得分！）' : '（仔仔搶答得分！）') : ''}`
      : `💡 ${customNote || '差少少！'}正解係「${qs.currentTarget.name}」！`;
    speakText(`係${qs.currentTarget.name}！`);
    render(msg);
  }

  function checkSpokenAnswer(rawText) {
    if (!qs.active || qs.revealed || !qs.currentTarget) return;
    const normalized = normalizeSpokenQuery(rawText || '').toLowerCase();
    const targetName = qs.currentTarget.name.toLowerCase();
    if (!normalized) return;
    const matched = normalized.includes(targetName) || targetName.includes(normalized);
    const winner = qs.playMode === 'split2p' ? (qs.buzzedPlayer || 2) : null;
    if (matched) {
      revealAnswer(true, winner);
    } else {
      showToast(`🎤 聽到「${rawText}」，未完全對中，再試或撳選項！`);
    }
  }

  function startQuizVoiceInput() {
    if (window.PokeArenaNative && typeof window.PokeArenaNative.startVoiceSearch === 'function') {
      window.__pokeQuizVoiceCallback = (txt) => checkSpokenAnswer(txt);
      window.PokeArenaNative.startVoiceSearch('zh-HK');
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      const manual = window.prompt('講出或輸入寶可夢名（支援香港俗稱如比卡超、超夢夢）：');
      if (manual) checkSpokenAnswer(manual);
      return;
    }
    try {
      const rec = new SR();
      rec.lang = 'zh-HK';
      rec.interimResults = false;
      rec.onresult = (e) => {
        const txt = e.results?.[0]?.[0]?.transcript || '';
        if (txt) checkSpokenAnswer(txt);
      };
      rec.onerror = () => showToast('🎤 語音未能辨識，可以直接撳選項！');
      rec.start();
      showToast('🎤 請講出寶可夢個名（廣東話俗稱都得！）');
    } catch {
      showToast('🎤 請直接撳下方選項作答');
    }
  }

  function render(bannerText = '') {
    const body = document.getElementById('playgroundModalBody');
    if (!body) return;

    if (!qs.active) {
      body.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:12px;">
          ${bannerText ? `<div class="glass-panel" style="padding:14px;text-align:center;font-weight:900;color:#fde047;border-color:rgba(250,204,21,0.6);">${bannerText}</div>` : ''}
          <div class="glass-panel" style="padding:14px;display:flex;flex-direction:column;gap:10px;">
            <strong style="font-size:13.5px;">🎯 選擇題型難度</strong>
            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;">
              <button type="button" class="filter-pill ${qs.quizType === 'silhouette' ? 'is-active' : ''}" data-qtype="silhouette">👤 剪影模式</button>
              <button type="button" class="filter-pill ${qs.quizType === 'cry' ? 'is-active' : ''}" data-qtype="cry">🔊 純原版叫聲</button>
              <button type="button" class="filter-pill ${qs.quizType === 'hybrid' ? 'is-active' : ''}" data-qtype="hybrid">✨ 剪影＋叫聲</button>
            </div>
            <strong style="font-size:13.5px;margin-top:4px;">👨‍👦 遊玩人數</strong>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
              <button type="button" class="filter-pill ${qs.playMode === 'solo' ? 'is-active' : ''}" data-pmode="solo">⏱️ 單人計時挑戰</button>
              <button type="button" class="filter-pill ${qs.playMode === 'split2p' ? 'is-active' : ''}" data-pmode="split2p">⚡ 面對面雙人搶答</button>
            </div>
            <button type="button" id="btnStartQuizGame" class="sw2-btn-primary" style="width:100%;padding:13px;font-size:15px;margin-top:4px;">
              🚀 開始「我是誰？」搶答賽！（8 題）
            </button>
          </div>
        </div>
      `;

      body.querySelectorAll('[data-qtype]').forEach((b) => {
        b.addEventListener('click', () => { playSound('switch_nav'); qs.quizType = b.dataset.qtype; render(bannerText); });
      });
      body.querySelectorAll('[data-pmode]').forEach((b) => {
        b.addEventListener('click', () => { playSound('switch_nav'); qs.playMode = b.dataset.pmode; render(bannerText); });
      });
      body.querySelector('#btnStartQuizGame')?.addEventListener('click', () => {
        playSound('switch_ok');
        qs.active = true;
        qs.round = 0;
        qs.scoreSolo = 0;
        qs.scoreP1 = 0;
        qs.scoreP2 = 0;
        nextQuestion();
      });
      return;
    }

    const t = qs.currentTarget;
    const typeMeta = getTypeMeta(t.type);
    const urls = getBattleSpriteChain(t.dexId, { visualMode: qs.revealed ? 'animated' : 'artwork' });
    const imgUrl = urls[0] || '';
    const showVisual = qs.quizType !== 'cry' || qs.revealed;

    const scoreHtml = qs.playMode === 'solo'
      ? `<span>🏆 得分：<strong>${qs.scoreSolo}</strong></span>`
      : `<span>💙 爸爸 <strong>${qs.scoreP1}</strong> : ❤️ 仔仔 <strong>${qs.scoreP2}</strong></span>`;

    const needBuzzer = qs.playMode === 'split2p' && !qs.buzzedPlayer && !qs.revealed;

    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:900;">
          <span>第 ${qs.round} / ${qs.maxRounds} 題</span>
          ${scoreHtml}
          <span id="quizTimerBadge" class="version-pill">⏱️ ${qs.timeLeft}s</span>
        </div>

        <div class="glass-panel" style="padding:16px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px;background:radial-gradient(circle at 50% 45%, rgba(0,229,255,0.18), rgba(9,13,26,0.92));">
          <div style="display:flex;gap:8px;align-items:center;">
            <span class="type-chip" style="background:${typeMeta.grad};color:#fff;">${typeMeta.icon} ${typeMeta.name}屬性提示</span>
            <button type="button" id="btnReplayQuizCry" class="hud-pill-btn active-gold">🔊 再聽原版叫聲</button>
          </div>
          ${showVisual
            ? `<img src="${imgUrl}" data-urls="${urls.join('|')}" data-fb="0" onerror="window.handlePokeImgError(this)" class="quiz-silhouette-img ${qs.revealed ? 'is-revealed' : 'is-hidden-form'}" alt="我是誰" />`
            : `<div style="width:168px;height:168px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:56px;">🔊<span style="font-size:12px;color:#7dd3fc;font-weight:900;">純叫聲挑戰！</span></div>`
          }
          ${bannerText ? `<div style="font-size:14px;font-weight:900;color:#fde047;">${bannerText}</div>` : ''}
        </div>

        ${needBuzzer ? `
          <div class="quiz-split-grid">
            <button type="button" id="btnBuzzP1" class="quiz-buzzer-btn quiz-buzzer-p1">💙 爸爸搶答！</button>
            <button type="button" id="btnBuzzP2" class="quiz-buzzer-btn quiz-buzzer-p2">❤️ 仔仔搶答！</button>
          </div>
        ` : (!qs.revealed ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span style="font-size:12px;font-weight:900;color:#7dd3fc;">
              ${qs.buzzedPlayer ? (qs.buzzedPlayer === 1 ? '💙 爸爸搶答成功！請揀答案或講出個名：' : '❤️ 仔仔搶答成功！請揀答案或講出個名：') : '揀選正確寶可夢，或者撳咪直接講（支援俗稱）！'}
            </span>
            <button type="button" id="btnQuizVoice" class="hud-pill-btn voice-cta">🎤 廣東話直講</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
            ${qs.choices.map((c) => `
              <button type="button" class="sw2-btn-primary" style="padding:13px 10px;background:var(--surface-elevated);border:1.5px solid var(--border-strong);" data-choice-id="${c.dexId}">
                ${c.name}
              </button>
            `).join('')}
          </div>
        ` : `
          <button type="button" id="btnQuizNext" class="sw2-btn-gold" style="width:100%;padding:13px;font-size:14.5px;">
            ${qs.round >= qs.maxRounds ? '🏆 結算成績領金幣！' : '➡️ 下一題'}
          </button>
        `)}
      </div>
    `;

    body.querySelector('#btnReplayQuizCry')?.addEventListener('click', () => playPokemonCry(t.dexId));
    body.querySelector('#btnBuzzP1')?.addEventListener('click', () => { playSound('switch_ok'); triggerHaptic('tap'); qs.buzzedPlayer = 1; render(); });
    body.querySelector('#btnBuzzP2')?.addEventListener('click', () => { playSound('switch_ok'); triggerHaptic('tap'); qs.buzzedPlayer = 2; render(); });
    body.querySelector('#btnQuizVoice')?.addEventListener('click', () => startQuizVoiceInput());
    body.querySelectorAll('[data-choice-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = Number(btn.dataset.choiceId);
        revealAnswer(picked === t.dexId, qs.buzzedPlayer);
      });
    });
    body.querySelector('#btnQuizNext')?.addEventListener('click', () => {
      playSound('switch_nav');
      nextQuestion();
    });
  }

  function open() {
    clearTimer();
    qs.active = false;
    render();
  }

  function close() {
    clearTimer();
    qs.active = false;
  }

  return { open, close, checkSpokenAnswer };
}
