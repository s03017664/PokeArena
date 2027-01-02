/**
 * PokeArena v5.0 — Nintendo Switch 2 "🎡 寶可夢遊樂場" Hub Controller
 * Coordinates all 6 Parent-Kid Playground Modes with Switch 2 large console game tiles.
 */

import { playSound } from './audio.js';
import { triggerHaptic } from './storage.js';
import { createPlaygroundQuizController } from './playgroundQuiz.js';
import { createPlaygroundArController } from './playgroundAr.js';
import { createPlaygroundTcgController } from './playgroundTcg.js';
import { createPlaygroundCampController } from './playgroundCamp.js';
import { createPlaygroundMonopolyController } from './playgroundMonopoly.js';
import { createPlaygroundStudyController } from './playgroundStudy.js';

const PLAYGROUND_MODES = [
  {
    id: 'quiz',
    icon: '👤',
    badge: '剪影＋原版叫聲',
    title: '模式 1：經典「我是誰？」親子搶答賽',
    desc: '純黑剪影／純原版叫聲進階挑戰！支援單人計時、面對面雙人半屏搶答與廣東話俗稱語音直講！',
    cta: '開始搶答賺金幣 ➔',
    accent: '#00e5ff',
    glow: 'rgba(0, 229, 255, 0.28)',
    grad: 'linear-gradient(135deg, #00e5ff, #2563eb)'
  },
  {
    id: 'ar',
    icon: '📸',
    badge: '實景鏡頭＋合照',
    title: '模式 2：AR 實景捉精靈＋親子合照相機',
    desc: '喺客廳或公園實景拋出精靈球／大師球收服動態寶可夢，仲可以拖曳縮放同家人拍高清合照！',
    cta: '啟動 AR 相機 ➔',
    accent: '#ff3b5c',
    glow: 'rgba(255, 59, 92, 0.28)',
    grad: 'linear-gradient(135deg, #ff3b5c, #f97316)'
  },
  {
    id: 'tcg',
    icon: '🃏',
    badge: '手指撕卡包＋QR換卡',
    title: '模式 3：撕卡包抽閃卡＋QR Code 換卡機',
    desc: '每日免費拆 1 包！橫掃撕開卡包抽 SSR 異色雷射卡，重複閃卡可生成 QR Code 親子交換！',
    cta: '撕開卡包抽閃卡 ➔',
    accent: '#facc15',
    glow: 'rgba(250, 204, 21, 0.30)',
    grad: 'linear-gradient(135deg, #facc15, #f59e0b)'
  },
  {
    id: 'camp',
    icon: '🏕️',
    badge: '2.5D 營地＋料理',
    title: '模式 4：寶可夢露營屋 & 煮咖哩／三文治',
    desc: '放出愛將喺 2.5D 綠地散步摸頭聽叫聲，父子合力煮傳說級咖哩或彩虹三文治狂升親密度！',
    cta: '進入親子露營地 ➔',
    accent: '#34d399',
    glow: 'rgba(52, 211, 153, 0.28)',
    grad: 'linear-gradient(135deg, #34d399, #059669)'
  },
  {
    id: 'monopoly',
    icon: '🎲',
    badge: '18 屬性道館棋盤',
    title: '模式 5：寶可夢「親子大富翁」棋盤冒險',
    desc: '擲骰仔佔領 18 屬性道館收租、踩中對手發動 1 回合迷你快打搶地、神獸奇遇驚喜連連！',
    cta: '開局擲骰冒險 ➔',
    accent: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.28)',
    grad: 'linear-gradient(135deg, #c084fc, #7c3aed)'
  },
  {
    id: 'study',
    icon: '🧠',
    badge: '邊玩邊學 1.5×增幅',
    title: '模式 6：寶可夢「知識蓄力」溫習開關',
    desc: '爸爸 PIN 碼自訂英文／心算／常識題庫！開啟後放大絕或捉神獸前答啱即觸發 1.5× 超負荷必中！',
    cta: '設定知識蓄力 ➔',
    accent: '#fb923c',
    glow: 'rgba(251, 146, 60, 0.28)',
    grad: 'linear-gradient(135deg, #fb923c, #e11d48)'
  }
];

export function createPlaygroundHubController({ saveData, syncSave, showToast, getPokemon, getAllCatalog, promptParentPin }) {
  const studyCtrl = createPlaygroundStudyController({ saveData, syncSave, showToast, promptParentPin });
  const quizCtrl = createPlaygroundQuizController({ saveData, syncSave, showToast, getAllCatalog });
  const arCtrl = createPlaygroundArController({
    saveData,
    syncSave,
    showToast,
    tryKnowledgeCharge: (label) => studyCtrl.triggerKnowledgeChargePopup(label)
  });
  const tcgCtrl = createPlaygroundTcgController({ saveData, syncSave, showToast });
  const campCtrl = createPlaygroundCampController({ saveData, syncSave, showToast, getPokemon });
  const monopolyCtrl = createPlaygroundMonopolyController({ saveData, syncSave, showToast });

  const controllers = {
    quiz: quizCtrl,
    ar: arCtrl,
    tcg: tcgCtrl,
    camp: campCtrl,
    monopoly: monopolyCtrl,
    study: studyCtrl
  };

  let currentModeId = null;

  function openMode(modeId) {
    const meta = PLAYGROUND_MODES.find((m) => m.id === modeId);
    const ctrl = controllers[modeId];
    const modal = document.getElementById('playgroundModal');
    if (!meta || !ctrl || !modal) return;

    if (currentModeId && controllers[currentModeId]) {
      controllers[currentModeId].close();
    }
    currentModeId = modeId;

    document.getElementById('playgroundModalTitle').textContent = `${meta.icon} ${meta.title}`;
    document.getElementById('playgroundModalSub').textContent = meta.desc;
    modal.classList.remove('hidden');

    playSound('switch_ok');
    triggerHaptic('tap');
    ctrl.open();
  }

  function closeModal() {
    if (currentModeId && controllers[currentModeId]) {
      controllers[currentModeId].close();
    }
    currentModeId = null;
    document.getElementById('playgroundModal')?.classList.add('hidden');
    renderHub();
  }

  function renderHub() {
    const grid = document.getElementById('playgroundTilesGrid');
    if (!grid) return;

    const studyOn = Boolean(saveData.settings?.studyChargeEnabled);
    grid.innerHTML = PLAYGROUND_MODES.map((m) => `
      <button type="button" class="sw2-game-tile" data-open-pg="${m.id}" style="--tile-accent:${m.accent};--tile-glow:${m.glow};--tile-grad:${m.grad};">
        <div class="sw2-tile-head">
          <span class="sw2-tile-icon">${m.icon}</span>
          <span class="sw2-tile-badge">${m.id === 'study' ? (studyOn ? '⚡ 已開啟 ON' : '💤 未開啟') : m.badge}</span>
        </div>
        <h3 class="sw2-tile-title">${m.title}</h3>
        <p class="sw2-tile-desc">${m.desc}</p>
        <div class="sw2-tile-footer">
          <span>${m.cta}</span>
          <span>🪙 賺金幣</span>
        </div>
      </button>
    `).join('');

    grid.querySelectorAll('[data-open-pg]').forEach((btn) => {
      btn.addEventListener('click', () => openMode(btn.dataset.openPg));
    });
  }

  function wireEvents() {
    document.getElementById('btnClosePlaygroundModal')?.addEventListener('click', () => {
      playSound('click');
      closeModal();
    });
    renderHub();
  }

  function openArPhotoWithPokemon(opts) {
    const modal = document.getElementById('playgroundModal');
    const titleEl = document.getElementById('playgroundModalTitle');
    const subEl = document.getElementById('playgroundModalSub');
    if (titleEl) titleEl.textContent = `📸 與「${opts?.name || '寶可夢'}」AR 合照相機`;
    if (subEl) subEl.textContent = '拖曳調整位置、縮放、加圖鑑相框或拍檔同框，一鍵影高清合照！';
    if (modal) modal.classList.remove('hidden');
    currentModeId = 'ar';
    arCtrl.openPhotoWithPokemon(opts);
  }

  return {
    renderHub,
    openMode,
    openArPhotoWithPokemon,
    closeModal,
    wireEvents,
    triggerKnowledgeChargePopup: (label) => studyCtrl.triggerKnowledgeChargePopup(label),
    checkQuizVoiceAnswer: (txt) => quizCtrl.checkSpokenAnswer(txt)
  };
}
