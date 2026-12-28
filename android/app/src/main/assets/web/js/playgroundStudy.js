/**
 * PokeArena v5.0 — Playground Mode 6: "Knowledge Charge" Study Adventure Switch (🧠 知識蓄力溫習)
 * - Built-in Elementary Sample Bank: English Vocabulary / Mental Math / General Knowledge
 * - Parent PIN-Protected Bank Editor: Add, Voice Dictate, Batch JSON/CSV Import, Delete
 * - Global Knowledge Charge Switch: before Ultimates in Battle or AR Catching,
 *   answer 1 question -> triggers "⚡ 知識超負荷蓄力" (1.5× Guaranteed Crit / 2× AR Catch + 20 Coins!)
 *   Wrong answer gives gentle encouraging explanation with zero penalty.
 */

import { playSound, speakText } from './audio.js';
import { awardGymCoins } from './rewardsVault.js';
import { triggerHaptic } from './storage.js';

export const DEFAULT_STUDY_QUESTIONS = [
  { id: 'q1', cat: 'math',    q: '7 × 8 等於幾多？', options: ['54', '56', '64', '48'], answer: 1, explain: '七八五十六！7 × 8 = 56！' },
  { id: 'q2', cat: 'math',    q: '25 + 37 等於幾多？', options: ['52', '62', '64', '58'], answer: 1, explain: '25 + 30 = 55，再加 7 等於 62！' },
  { id: 'q3', cat: 'math',    q: '100 - 36 等於幾多？', options: ['64', '74', '66', '54'], answer: 0, explain: '100 減 30 等於 70，再減 6 等於 64！' },
  { id: 'q4', cat: 'math',    q: '9 × 6 等於幾多？', options: ['52', '56', '54', '45'], answer: 2, explain: '六九五十四！9 × 6 = 54！' },
  { id: 'q5', cat: 'english', q: '「閃電 / 雷電」嘅英文係咩？', options: ['Thunder', 'Water', 'Forest', 'Mountain'], answer: 0, explain: 'Thunder 係雷電，皮卡丘最擅長！' },
  { id: 'q6', cat: 'english', q: '「勇敢」嘅英文係邊個？', options: ['Sleepy', 'Brave', 'Hungry', 'Quiet'], answer: 1, explain: 'Brave 係勇敢嘅意思！' },
  { id: 'q7', cat: 'english', q: '「彩虹」嘅英文點串？', options: ['Rainbow', 'Sunshine', 'Cloudy', 'Snowman'], answer: 0, explain: 'Rain（雨）+ Bow（弓）= Rainbow（彩虹）！' },
  { id: 'q8', cat: 'english', q: '「朋友」嘅英文係咩？', options: ['Teacher', 'Doctor', 'Friend', 'Driver'], answer: 2, explain: 'Friend 就係好朋友！' },
  { id: 'q9', cat: 'general', q: '地球圍繞住邊個星球公轉？', options: ['月球', '太陽', '火星', '木星'], answer: 1, explain: '地球每日自轉，同時圍繞太陽公轉一圈為一年！' },
  { id: 'q10', cat: 'general', q: '水喺攝氏幾多度會結成冰？', options: ['100°C', '50°C', '0°C', '20°C'], answer: 2, explain: '水喺 0°C 會結冰，100°C 會沸騰！' },
  { id: 'q11', cat: 'general', q: '植物進行光合作用主要需要陽光、水同咩氣體？', options: ['二氧化碳', '氦氣', '黃金', '沙石'], answer: 0, explain: '植物吸收二氧化碳同陽光，製造氧氣同養分！' },
  { id: 'q12', cat: 'general', q: '香港嘅區花係邊種花？', options: ['玫瑰花', '洋紫荊', '向日葵', '鬱金香'], answer: 1, explain: '洋紫荊係香港特別行政區嘅區花！' }
];

const CAT_LABELS = {
  english: '🔤 英文生字',
  math:    '🔢 心算數學',
  general: '🌍 常識百科'
};

export function ensureStudyBank(saveData) {
  if (!Array.isArray(saveData.studyBank) || !saveData.studyBank.length) {
    saveData.studyBank = DEFAULT_STUDY_QUESTIONS.map((x) => ({ ...x, options: x.options.slice() }));
  }
  if (!saveData.studyStats) saveData.studyStats = { answered: 0, correct: 0 };
  return saveData.studyBank;
}

export function createPlaygroundStudyController({ saveData, syncSave, showToast, promptParentPin }) {
  ensureStudyBank(saveData);
  let parentUnlocked = false;
  let filterCat = 'all';

  function pickRandomQuestion() {
    const bank = ensureStudyBank(saveData);
    return bank[Math.floor(Math.random() * bank.length)];
  }

  /**
   * Reusable Knowledge Charge Popup called before Battle Ultimates or AR Legendary Catch!
   * Returns Promise<{ boosted: boolean }>
   */
  function triggerKnowledgeChargePopup(contextLabel = '招式威力 1.5× 必中會心') {
    return new Promise((resolve) => {
      const modal = document.getElementById('knowledgeChargeModal');
      if (!modal) {
        resolve({ boosted: false });
        return;
      }
      const q = pickRandomQuestion();
      if (!q) {
        resolve({ boosted: false });
        return;
      }

      document.getElementById('kcContextLabel').textContent = `⚡ 答啱即時觸發「知識超負荷蓄力」：${contextLabel}！`;
      document.getElementById('kcCategoryBadge').textContent = CAT_LABELS[q.cat] || '🧠 知識挑戰';
      document.getElementById('kcQuestionText').textContent = q.q;
      const feedbackEl = document.getElementById('kcFeedbackText');
      feedbackEl.textContent = '';
      feedbackEl.className = '';

      const optBox = document.getElementById('kcOptionsGrid');
      let settled = false;

      const finish = (boosted) => {
        if (settled) return;
        settled = true;
        setTimeout(() => {
          modal.classList.add('hidden');
          resolve({ boosted });
        }, boosted ? 900 : 1400);
      };

      optBox.innerHTML = q.options.map((opt, idx) => `
        <button type="button" class="sw2-btn-primary" style="padding:12px;background:var(--surface-elevated);border:1.5px solid var(--border-strong);" data-kc-idx="${idx}">
          ${opt}
        </button>
      `).join('');

      optBox.querySelectorAll('[data-kc-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (settled) return;
          const picked = Number(btn.dataset.kcIdx);
          saveData.studyStats.answered += 1;
          if (picked === q.answer) {
            saveData.studyStats.correct += 1;
            btn.style.background = 'linear-gradient(135deg,#10b981,#22c55e)';
            feedbackEl.textContent = `⚡ 知識超負荷蓄力成功！${q.explain}（+20 🪙）`;
            feedbackEl.style.color = '#34d399';
            playSound('transform');
            triggerHaptic('crit');
            awardGymCoins(saveData, 20, '知識蓄力答啱', { syncSave, silent: true });
            speakText('答啱啦！知識超負荷蓄力發動！');
            finish(true);
          } else {
            btn.style.background = 'linear-gradient(135deg,#f43f5e,#e11d48)';
            feedbackEl.textContent = `💡 唔緊要，記住呢個知識：${q.explain}（繼續出招唔扣血！）`;
            feedbackEl.style.color = '#fde047';
            playSound('click');
            syncSave();
            finish(false);
          }
        });
      });

      document.getElementById('btnKcSkip').onclick = () => {
        if (settled) return;
        settled = true;
        modal.classList.add('hidden');
        resolve({ boosted: false });
      };

      modal.classList.remove('hidden');
    });
  }

  function importBatchText(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return;
    const bank = ensureStudyBank(saveData);
    let added = 0;

    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of arr) {
          if (item && item.q && Array.isArray(item.options) && item.options.length >= 2) {
            bank.push({
              id: `q_${Date.now()}_${added}`,
              cat: CAT_LABELS[item.cat] ? item.cat : 'general',
              q: String(item.q),
              options: item.options.slice(0, 4).map(String),
              answer: Math.max(0, Math.min(item.options.length - 1, Number(item.answer) || 0)),
              explain: String(item.explain || '好叻呀！繼續加油！')
            });
            added++;
          }
        }
      } catch {
        showToast('❌ JSON 格式錯誤，請檢查括號同逗號');
        return;
      }
    } else {
      // CSV format: category,question,opt1,opt2,opt3,opt4,answerIndex(0-3),explain
      const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      for (const line of lines) {
        const cols = line.split(',').map((c) => c.trim());
        if (cols.length >= 6) {
          const cat = CAT_LABELS[cols[0]] ? cols[0] : 'general';
          const opts = cols.slice(2, 6).filter(Boolean);
          bank.push({
            id: `q_${Date.now()}_${added}`,
            cat,
            q: cols[1],
            options: opts,
            answer: Math.max(0, Math.min(opts.length - 1, Number(cols[6]) || 0)),
            explain: cols[7] || '好叻呀！記住呢個答案！'
          });
          added++;
        }
      }
    }

    if (added > 0) {
      syncSave();
      playSound('switch_ok');
      showToast(`✅ 成功批次匯入 ${added} 條溫習題目！`);
      render();
    } else {
      showToast('⚠️ 未偵測到有效題目，請參考範例格式');
    }
  }

  function render() {
    const body = document.getElementById('playgroundModalBody');
    if (!body) return;
    const bank = ensureStudyBank(saveData);
    const enabled = Boolean(saveData.settings?.studyChargeEnabled);
    const filtered = filterCat === 'all' ? bank : bank.filter((q) => q.cat === filterCat);

    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="glass-panel" style="padding:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;border-color:${enabled ? '#00e5ff' : 'var(--border-subtle)'};">
          <div>
            <div style="font-size:14.5px;font-weight:900;">⚡ 知識蓄力冒險開關（邊玩邊溫習）</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">開啟後，對戰放大絕或 AR 捉精靈前答啱 1 題即觸發 1.5× 必中會心 / 捕獲率翻倍＋送金幣！</div>
          </div>
          <button type="button" id="btnToggleStudyCharge" class="${enabled ? 'sw2-btn-primary' : 'hud-pill-btn'}" style="padding:10px 16px;">
            ${enabled ? '⚡ 已開啟：知識蓄力 ON' : '💤 目前關閉：點擊開啟'}
          </button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
          <button type="button" id="btnPracticeOneNow" class="sw2-btn-gold" style="padding:12px;">🧠 立即挑戰 1 題賺 +20 🪙</button>
          <button type="button" id="btnUnlockStudyParent" class="hud-pill-btn ${parentUnlocked ? 'active-gold' : ''}" style="justify-content:center;padding:12px;">
            ${parentUnlocked ? '🔓 爸爸題庫管理中' : '🔐 爸爸 PIN 管理題庫'}
          </button>
        </div>

        <div style="font-size:12px;color:#34d399;font-weight:800;text-align:center;">
          📊 累計溫習戰績：已答 ${saveData.studyStats.answered} 題 · 答啱 ${saveData.studyStats.correct} 題 · 題庫共 ${bank.length} 題
        </div>

        ${parentUnlocked ? `
          <div class="sw2-parent-admin-panel" style="display:flex;flex-direction:column;gap:8px;">
            <strong style="font-size:13px;color:#fde047;">👨‍👦 爸爸快速出題區（支援手動／CSV／JSON 匯入）</strong>
            <div style="display:grid;grid-template-columns:130px 1fr;gap:6px;">
              <select id="studyNewCat" class="game-input" style="padding:8px;">
                <option value="english">🔤 英文生字</option>
                <option value="math">🔢 心算數學</option>
                <option value="general">🌍 常識百科</option>
              </select>
              <input id="studyNewQ" type="text" class="game-input" style="padding:8px 10px;" placeholder="輸入題目（例如：Apple 嘅中文係咩？）" />
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
              <input id="studyOpt0" type="text" class="game-input" style="padding:7px 10px;" placeholder="選項 A（正確答案）" />
              <input id="studyOpt1" type="text" class="game-input" style="padding:7px 10px;" placeholder="選項 B" />
              <input id="studyOpt2" type="text" class="game-input" style="padding:7px 10px;" placeholder="選項 C" />
              <input id="studyOpt3" type="text" class="game-input" style="padding:7px 10px;" placeholder="選項 D" />
            </div>
            <input id="studyNewExplain" type="text" class="game-input" style="padding:7px 10px;" placeholder="溫柔解析鼓勵語（選填）" />
            <button type="button" id="btnAddStudyQ" class="sw2-btn-primary">➕ 加入題庫（選項 A 自動設為正解並隨機排序）</button>

            <textarea id="studyBatchImportArea" rows="3" class="game-input" style="padding:8px;font-size:11px;margin-top:4px;" placeholder="批次匯入 CSV (分類,題目,A,B,C,D,正解0-3,解析) 或 JSON 陣列"></textarea>
            <button type="button" id="btnBatchImportStudy" class="hud-pill-btn" style="justify-content:center;">📥 批次匯入 JSON / CSV</button>
          </div>
        ` : ''}

        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="filter-pill ${filterCat === 'all' ? 'is-active' : ''}" data-scat="all">全部 (${bank.length})</button>
          <button type="button" class="filter-pill ${filterCat === 'english' ? 'is-active' : ''}" data-scat="english">🔤 英文</button>
          <button type="button" class="filter-pill ${filterCat === 'math' ? 'is-active' : ''}" data-scat="math">🔢 數學</button>
          <button type="button" class="filter-pill ${filterCat === 'general' ? 'is-active' : ''}" data-scat="general">🌍 常識</button>
        </div>

        <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;">
          ${filtered.map((q) => `
            <div style="padding:9px 11px;border-radius:12px;background:var(--surface-inset);border:1px solid var(--border-subtle);display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;">
              <div>
                <span style="font-size:10px;color:#7dd3fc;font-weight:900;">${CAT_LABELS[q.cat] || '題目'}</span>
                <div style="font-weight:800;">${q.q}</div>
                <div style="font-size:11px;color:#34d399;">正解：${q.options[q.answer] || ''}</div>
              </div>
              ${parentUnlocked ? `<button type="button" class="hud-icon-btn" data-del-q="${q.id}">🗑️</button>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;

    body.querySelector('#btnToggleStudyCharge')?.addEventListener('click', () => {
      saveData.settings.studyChargeEnabled = !saveData.settings.studyChargeEnabled;
      syncSave();
      playSound('switch_ok');
      showToast(saveData.settings.studyChargeEnabled ? '⚡ 已開啟「知識蓄力開關」！對戰絕招與 AR 捕獲可答題增幅！' : '已關閉知識蓄力開關');
      render();
    });

    body.querySelector('#btnPracticeOneNow')?.addEventListener('click', async () => {
      await triggerKnowledgeChargePopup('溫習練習額外金幣');
      render();
    });

    body.querySelector('#btnUnlockStudyParent')?.addEventListener('click', () => {
      if (parentUnlocked) {
        parentUnlocked = false;
        render();
        return;
      }
      promptParentPin('🔐 爸爸 PIN 碼解鎖題庫管理', () => {
        parentUnlocked = true;
        render();
      });
    });

    body.querySelector('#btnAddStudyQ')?.addEventListener('click', () => {
      const cat = body.querySelector('#studyNewCat').value;
      const qText = body.querySelector('#studyNewQ').value.trim();
      const rawOpts = [0, 1, 2, 3].map((i) => body.querySelector(`#studyOpt${i}`).value.trim()).filter(Boolean);
      const explain = body.querySelector('#studyNewExplain').value.trim() || '好叻呀！答啱呢題！';
      if (!qText || rawOpts.length < 2) {
        showToast('請輸入題目同最少 2 個選項！');
        return;
      }
      const correctVal = rawOpts[0];
      const shuffled = rawOpts.slice().sort(() => Math.random() - 0.5);
      bank.unshift({
        id: `q_${Date.now()}`,
        cat,
        q: qText,
        options: shuffled,
        answer: shuffled.indexOf(correctVal),
        explain
      });
      syncSave();
      playSound('switch_ok');
      showToast('✅ 已新增題目至親子溫習題庫！');
      render();
    });

    body.querySelector('#btnBatchImportStudy')?.addEventListener('click', () => {
      importBatchText(body.querySelector('#studyBatchImportArea')?.value || '');
    });

    body.querySelectorAll('[data-scat]').forEach((b) => {
      b.addEventListener('click', () => { playSound('click'); filterCat = b.dataset.scat; render(); });
    });

    body.querySelectorAll('[data-del-q]').forEach((b) => {
      b.addEventListener('click', () => {
        const qid = b.dataset.delQ;
        saveData.studyBank = bank.filter((x) => x.id !== qid);
        syncSave();
        render();
      });
    });
  }

  function open() {
    render();
  }

  function close() {}

  return { open, close, triggerKnowledgeChargePopup };
}
