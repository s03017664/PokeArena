/**
 * PokeArena v4.0 — Stage 3: Post-Match Professor Recap (🎙️ 小博士戰報復盤)
 * Features:
 * - Tracks live match telemetry: MVP Pokémon, Max Single-Hit Damage, Turning Point highlight
 * - 15-second Cantonese Voice Commentary (auto-playable & replayable)
 * - 1 Fun Type Matchup Quick Quiz ("屬性快問快答") rewarding +2 Bond Berries (🍓)!
 */

import { renderPokemonImgHtml } from './data.js';
import { playSound, speakText } from './audio.js';
import { adjustBondBerries, getBondBerries } from './itemsBondEngine.js';

const TYPE_QUIZ_BANK = [
  { q: '「火屬性 🔥」招式打落「草屬性 🌿」寶可夢，效果係點？', options: ['🔥 效果絕佳 (2×)', '⚠️ 效果微弱 (0.5×)', '➖ 普通 (1×)'], answer: 0 },
  { q: '「水屬性 💧」招式最剋制以下邊一種屬性？', options: ['⚡ 電屬性', '🔥 火屬性', '🐉 龍屬性'], answer: 1 },
  { q: '「電屬性 ⚡」招式打落「水屬性 💧」寶可夢，效果係點？', options: ['🔥 效果絕佳 (2×)', '⚠️ 效果微弱 (0.5×)', '❌ 無效'], answer: 0 },
  { q: '「冰屬性 ❄️」係以下邊一種超強屬性嘅大剋星？', options: ['🔥 火屬性', '🐉 龍屬性', '💧 水屬性'], answer: 1 },
  { q: '「妖精屬性 🧚」招式最擅長對付邊種屬性？', options: ['🐉 龍屬性', '🔥 火屬性', '⚙️ 鋼屬性'], answer: 0 },
  { q: '「格鬥屬性 🥊」招式打落「惡屬性 🌙」同「冰屬性 ❄️」，效果係？', options: ['⚠️ 效果微弱', '🔥 效果絕佳 (2×)', '➖ 普通'], answer: 1 },
  { q: '「草屬性 🌿」招式打落「水屬性 💧」同「地面屬性 🏜️」，效果係？', options: ['🔥 效果絕佳 (2×)', '⚠️ 效果微弱', '❌ 無效'], answer: 0 }
];

export function createMatchRecapController(ctx) {
  let stats = createEmptyStats();

  function createEmptyStats() {
    return {
      turns: 0,
      maxHit: { dmg: 0, pkmnName: '', dexId: 25, moveName: '' },
      damageByPkmn: {}, // key -> { name, dexId, totalDmg }
      turningPoint: '雙方勢均力敵，招招精彩！',
      quizAnswered: false
    };
  }

  function resetStats() {
    stats = createEmptyStats();
  }

  function recordHit({ pkmn, moveName, dmg, isCrit, isBondCrit, itemNote, effLabel }) {
    stats.turns += 1;
    const key = String(pkmn.dexId);
    if (!stats.damageByPkmn[key]) {
      stats.damageByPkmn[key] = { name: pkmn.name, dexId: pkmn.dexId, totalDmg: 0 };
    }
    stats.damageByPkmn[key].totalDmg += dmg;

    if (dmg > stats.maxHit.dmg) {
      stats.maxHit = { dmg, pkmnName: pkmn.name, dexId: pkmn.dexId, moveName };
    }

    if (isBondCrit) {
      stats.turningPoint = `💖 ${pkmn.name} 觸發「友情會心一擊」，一招「${moveName}」打出 ${dmg} 逆轉重創！`;
    } else if (itemNote && itemNote.trim()) {
      stats.turningPoint = `🎒 關鍵道具發動：${itemNote.trim()}，直接改寫戰局！`;
    } else if (isCrit) {
      stats.turningPoint = `⚡ ${pkmn.name} 漂亮「會心一擊」（${moveName} -${dmg} HP）打破僵局！`;
    } else if (effLabel && effLabel.includes('絕佳')) {
      stats.turningPoint = `🔥 ${pkmn.name} 善用屬性剋制使出「${moveName}」重創 ${dmg} HP！`;
    }
  }

  function renderIntoVictoryModal(winnerNum, winnerPkmn) {
    const box = document.getElementById('professorRecapBox');
    if (!box) return;
    stats.quizAnswered = false;

    const entries = Object.values(stats.damageByPkmn);
    entries.sort((a, b) => b.totalDmg - a.totalDmg);
    const mvp = entries[0] || { name: winnerPkmn?.name || '皮卡丘', dexId: winnerPkmn?.dexId || 25, totalDmg: 0 };
    const maxHitText = stats.maxHit.dmg > 0
      ? `${stats.maxHit.pkmnName}「${stats.maxHit.moveName}」${stats.maxHit.dmg} HP`
      : '一擊定勝負！';

    const winnerOwner = winnerNum === 1 ? '爸爸' : '仔仔';
    const voiceReview = `小博士戰報時間！今場${winnerOwner}精彩獲勝！全場 MVP 係${mvp.name}，總共打出 ${mvp.totalDmg} 點傷害！最高單發傷害係${maxHitText}！關鍵轉折點：${stats.turningPoint}，大家表現都好出色呀！`;

    const quiz = TYPE_QUIZ_BANK[Math.floor(Math.random() * TYPE_QUIZ_BANK.length)];

    box.innerHTML = `
      <div class="recap-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong style="font-size:12.5px;color:#fde047;">🎙️ 小博士戰報復盤</strong>
          <button id="btnSpeakRecap" type="button" class="hud-pill-btn" style="font-size:10.5px;padding:3px 9px;border-color:#38bdf8;">🔊 15秒廣東話點評</button>
        </div>
        <div style="display:flex;align-items:center;gap:10px;margin-top:8px;text-align:left;">
          <div style="width:52px;height:52px;border-radius:12px;background:rgba(250,204,21,0.16);border:1px solid rgba(250,204,21,0.5);padding:3px;flex-shrink:0;">
            ${renderPokemonImgHtml(mvp.dexId, mvp.name, 'w-full h-full')}
          </div>
          <div style="font-size:11px;line-height:1.5;color:var(--text-secondary);">
            <div>🏆 <strong>MVP 精靈</strong>：<span style="color:#fde047;font-weight:900;">${mvp.name}</span>（累計輸出 ${mvp.totalDmg} HP）</div>
            <div>💥 <strong>最高單發</strong>：${maxHitText}</div>
            <div>✨ <strong>關鍵轉折</strong>：${stats.turningPoint}</div>
          </div>
        </div>

        <!-- 1-Question Type Quiz for Bond Berries -->
        <div class="recap-quiz-box">
          <div style="font-size:11px;font-weight:900;color:#7dd3fc;">🧠 小博士屬性快問快答（答啱賺 🍓 親密樹果 +2！）</div>
          <div style="font-size:11.5px;margin:4px 0 6px;color:var(--text-primary);font-weight:700;">${quiz.q}</div>
          <div id="recapQuizOpts" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;">
            ${quiz.options.map((opt, idx) => `
              <button type="button" class="hud-pill-btn btn-recap-quiz" data-idx="${idx}" style="justify-content:center;font-size:10.5px;padding:6px 4px;">${opt}</button>
            `).join('')}
          </div>
          <div id="recapQuizResult" style="font-size:11px;font-weight:800;margin-top:5px;"></div>
        </div>
      </div>
    `;

    box.querySelector('#btnSpeakRecap')?.addEventListener('click', () => {
      playSound('click');
      speakText(voiceReview);
    });

    box.querySelectorAll('.btn-recap-quiz').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (stats.quizAnswered) return;
        stats.quizAnswered = true;
        const picked = Number(btn.dataset.idx);
        const resEl = box.querySelector('#recapQuizResult');
        if (picked === quiz.answer) {
          adjustBondBerries(ctx.saveData, 2);
          ctx.syncSave();
          playSound('win');
          btn.style.borderColor = '#34d399';
          btn.style.background = 'rgba(16,185,129,0.28)';
          if (resEl) {
            resEl.style.color = '#6ee7b7';
            resEl.textContent = `🎉 答啱咗！獲得 🍓 親密樹果 +2（現有 ${getBondBerries(ctx.saveData)} 粒），快啲去圖鑑餵精靈！`;
          }
          if (ctx.state.announcerOn) speakText('答啱咗！獎勵你兩粒親密度樹果！');
        } else {
          playSound('click');
          btn.style.borderColor = '#f43f5e';
          if (resEl) {
            resEl.style.color = '#fda4af';
            resEl.textContent = `💡 差少少！正確答案係「${quiz.options[quiz.answer]}」，下場再接再厲！`;
          }
        }
      });
    });
  }

  return { resetStats, recordHit, renderIntoVictoryModal };
}
