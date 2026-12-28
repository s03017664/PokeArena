/**
 * PokeArena v5.0 — Gym Coins Economy & Parent-Kid Real-World Reward Vouchers (🎟️ 親子獎勵屋)
 * - Unified Gym Coins earned from Battle, Co-op Raid, Battle Tower, Quiz, Camp, AR, Study
 * - 4-Digit Parent PIN protection (default: '1234', customizable by Dad)
 * - Add / Edit / Delete real-world reward vouchers
 * - Physical Ticket Tear + Red Ink Stamp Redemption Animation & History
 */

import { playSound, speakText } from './audio.js';
import { triggerHaptic } from './storage.js';

export const DEFAULT_REWARD_VOUCHERS = [
  { id: 'v_icecream', icon: '🍦', title: '週末揀雪糕味', desc: '去雪糕店或超市自由揀一款最愛口味！', cost: 300, color: '#f472b6' },
  { id: 'v_park15',   icon: '🛝', title: '公園玩多 15 分鐘', desc: '今次去公園可以延長放電 15 分鐘！', cost: 500, color: '#34d399' },
  { id: 'v_anime',    icon: '📺', title: '額外睇一集寶可夢動畫', desc: '揀一集最鐘意嘅寶可夢動畫同爸爸一齊睇！', cost: 400, color: '#38bdf8' },
  { id: 'v_dinner',   icon: '🍕', title: '週末晚餐話事人', desc: '由小朋友決定週末家庭晚餐食咩主題！', cost: 800, color: '#fb923c' },
  { id: 'v_cardpack', icon: '🎁', title: '實體寶可夢卡包 1 包', desc: '獎勵努力儲金幣嘅小小訓練家！', cost: 1200, color: '#facc15' }
];

export function ensureEconomyState(saveData) {
  if (typeof saveData.gymCoins !== 'number' || Number.isNaN(saveData.gymCoins)) {
    saveData.gymCoins = 250; // Welcome bonus coins for v5.0 upgrade!
  }
  if (!saveData.rewardsVault || typeof saveData.rewardsVault !== 'object') {
    saveData.rewardsVault = {
      pin: '1234',
      vouchers: DEFAULT_REWARD_VOUCHERS.map((v) => ({ ...v })),
      pendingTickets: [],
      history: []
    };
  }
  if (!Array.isArray(saveData.rewardsVault.vouchers) || !saveData.rewardsVault.vouchers.length) {
    saveData.rewardsVault.vouchers = DEFAULT_REWARD_VOUCHERS.map((v) => ({ ...v }));
  }
  if (!Array.isArray(saveData.rewardsVault.pendingTickets)) saveData.rewardsVault.pendingTickets = [];
  if (!Array.isArray(saveData.rewardsVault.history)) saveData.rewardsVault.history = [];
  if (!saveData.rewardsVault.pin) saveData.rewardsVault.pin = '1234';
  return saveData.rewardsVault;
}

export function updateCoinHudBadges(saveData) {
  ensureEconomyState(saveData);
  const val = Math.max(0, Math.floor(saveData.gymCoins || 0));
  document.querySelectorAll('[data-gym-coins-display]').forEach((el) => {
    el.textContent = String(val);
  });
}

export function awardGymCoins(saveData, amount, reason = '', { syncSave, showToast, silent = false } = {}) {
  ensureEconomyState(saveData);
  const delta = Math.round(Number(amount) || 0);
  if (delta === 0) return saveData.gymCoins;
  saveData.gymCoins = Math.max(0, Math.floor(saveData.gymCoins + delta));
  updateCoinHudBadges(saveData);
  if (typeof syncSave === 'function') syncSave();
  if (!silent && delta > 0) {
    playSound('coin');
    if (typeof showToast === 'function') {
      showToast(`🪙 獲得 +${delta} 道館金幣！${reason ? `（${reason}）` : ''}`);
    }
  }
  return saveData.gymCoins;
}

export function spendGymCoins(saveData, amount, { syncSave, showToast } = {}) {
  ensureEconomyState(saveData);
  const cost = Math.max(0, Math.round(Number(amount) || 0));
  if (saveData.gymCoins < cost) {
    if (typeof showToast === 'function') {
      showToast(`🪙 道館金幣未夠！仲差 ${cost - saveData.gymCoins} 金幣`);
    }
    return false;
  }
  saveData.gymCoins -= cost;
  updateCoinHudBadges(saveData);
  if (typeof syncSave === 'function') syncSave();
  return true;
}

/**
 * Create the Rewards Vault UI Controller (rendered inside 🏆 榮譽與獎勵 tab + Ticket Tear Modal).
 */
export function createRewardsVaultController({ saveData, syncSave, showToast }) {
  ensureEconomyState(saveData);
  let parentUnlocked = false;

  function verifyPin(input) {
    const vault = ensureEconomyState(saveData);
    return String(input || '').trim() === String(vault.pin || '1234');
  }

  function promptParentPin(title, onSuccess) {
    const modal = document.getElementById('pinVerifyModal');
    if (!modal) {
      const entered = window.prompt(`${title}\n（預設 PIN：1234）`);
      if (verifyPin(entered)) onSuccess();
      else if (entered !== null) showToast('❌ PIN 碼唔啱，請再試！');
      return;
    }
    document.getElementById('pinModalTitle').textContent = title;
    const input = document.getElementById('pinModalInput');
    const errEl = document.getElementById('pinModalError');
    input.value = '';
    errEl.textContent = '';
    modal.classList.remove('hidden');
    setTimeout(() => input.focus(), 60);

    const confirmBtn = document.getElementById('btnPinConfirm');
    const cancelBtn = document.getElementById('btnPinCancel');

    const cleanup = () => {
      modal.classList.add('hidden');
      confirmBtn.onclick = null;
      cancelBtn.onclick = null;
      input.onkeydown = null;
    };

    const submit = () => {
      if (verifyPin(input.value)) {
        playSound('switch_ok');
        triggerHaptic('tap');
        cleanup();
        onSuccess();
      } else {
        playSound('ko');
        errEl.textContent = '❌ 爸爸 PIN 碼不正確（預設 1234）';
        input.value = '';
        input.focus();
      }
    };

    confirmBtn.onclick = submit;
    cancelBtn.onclick = cleanup;
    input.onkeydown = (e) => {
      if (e.key === 'Enter') submit();
      if (e.key === 'Escape') cleanup();
    };
  }

  function showTicketTearAnimation(ticket) {
    const modal = document.getElementById('ticketTearModal');
    if (!modal) return;
    document.getElementById('tearTicketIcon').textContent = ticket.icon || '🎟️';
    document.getElementById('tearTicketTitle').textContent = ticket.title;
    document.getElementById('tearTicketDesc').textContent = ticket.desc || '親子獎勵已核銷！';
    document.getElementById('tearTicketMeta').textContent = `消耗 ${ticket.cost} 🪙 · ${new Date().toLocaleString('zh-HK')}`;

    const card = document.getElementById('tearTicketCard');
    card.classList.remove('is-torn');
    modal.classList.remove('hidden');

    playSound('win');
    triggerHaptic('evolve');
    setTimeout(() => {
      card.classList.add('is-torn');
      playSound('tear');
      triggerHaptic('crit');
      speakText(`核銷成功！恭喜小朋友獲得${ticket.title}！`);
    }, 320);
  }

  function renderRewardsVault() {
    const container = document.getElementById('rewardsVaultRoot');
    if (!container) return;
    const vault = ensureEconomyState(saveData);
    updateCoinHudBadges(saveData);

    const pendingHtml = vault.pendingTickets.length
      ? vault.pendingTickets.map((t) => `
        <div class="sw2-ticket-card is-pending">
          <div class="sw2-ticket-left">
            <span class="sw2-ticket-icon">${t.icon}</span>
            <div>
              <div class="sw2-ticket-title">${t.title}</div>
              <div class="sw2-ticket-sub">待爸爸核銷 · ${new Date(t.claimedAt).toLocaleDateString('zh-HK')}</div>
            </div>
          </div>
          <div class="sw2-ticket-stub">
            <button type="button" class="sw2-btn-coral" data-redeem-ticket="${t.ticketId}">🔐 爸爸撕票</button>
          </div>
        </div>
      `).join('')
      : `<div class="sw2-empty-hint">未有待核銷獎勵券，儲夠道館金幣即刻喺下面揀一張！</div>`;

    const vouchersHtml = vault.vouchers.map((v) => {
      const canAfford = saveData.gymCoins >= v.cost;
      return `
        <div class="sw2-voucher-tile" style="--voucher-accent:${v.color || '#facc15'};">
          <div class="sw2-voucher-top">
            <span class="sw2-voucher-emoji">${v.icon}</span>
            <span class="sw2-voucher-cost">🪙 ${v.cost}</span>
          </div>
          <div class="sw2-voucher-title">${v.title}</div>
          <div class="sw2-voucher-desc">${v.desc || ''}</div>
          <div class="sw2-voucher-actions">
            <button type="button" class="sw2-btn-primary ${canAfford ? '' : 'is-dim'}" data-claim-voucher="${v.id}" ${canAfford ? '' : 'disabled'}>
              ${canAfford ? '🎟️ 立即兌換' : `差 ${v.cost - saveData.gymCoins} 金幣`}
            </button>
            ${parentUnlocked ? `<button type="button" class="hud-icon-btn" data-delete-voucher="${v.id}" title="刪除此獎勵">🗑️</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    const historyHtml = vault.history.slice(0, 8).map((h) => `
      <div class="sw2-history-row">
        <span>${h.icon || '🎟️'} <strong>${h.title}</strong></span>
        <span class="sw2-history-meta">✅ 已核銷 · ${new Date(h.redeemedAt).toLocaleDateString('zh-HK')}</span>
      </div>
    `).join('') || `<div class="sw2-empty-hint">暫時未有核銷紀錄</div>`;

    container.innerHTML = `
      <div class="sw2-vault-banner">
        <div>
          <div class="sw2-kicker">PARENT-KID REWARDS HOUSE</div>
          <h3 class="sw2-section-title">🎟️ 親子道館獎勵屋</h3>
          <p class="sw2-muted">對戰、討伐、爬塔、搶答、露營、溫習都可以賺金幣換現實獎勵！</p>
        </div>
        <div class="sw2-coin-vault-box">
          <span class="sw2-coin-big">🪙 <strong data-gym-coins-display>${Math.floor(saveData.gymCoins)}</strong></span>
          <button type="button" id="btnToggleParentAdmin" class="hud-pill-btn ${parentUnlocked ? 'active-gold' : ''}">
            ${parentUnlocked ? '🔓 爸爸管理中' : '🔐 爸爸 PIN 管理'}
          </button>
        </div>
      </div>

      ${parentUnlocked ? `
        <div class="sw2-parent-admin-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <strong style="font-size:13px;color:#fde047;">👨‍👦 爸爸獎勵券管理區（已解鎖）</strong>
            <div style="display:flex;gap:6px;">
              <button type="button" id="btnDadBonusCoins" class="hud-pill-btn active-gold">🪙 爸爸派發 +100 金幣</button>
              <button type="button" id="btnChangeParentPin" class="hud-pill-btn">🔑 更改 4 位數 PIN</button>
            </div>
          </div>
          <div class="sw2-voucher-form">
            <input id="newVoucherIcon" type="text" class="game-input" value="🎉" maxlength="4" style="width:56px;padding:8px;text-align:center;" placeholder="圖示" />
            <input id="newVoucherTitle" type="text" class="game-input" style="flex:1;padding:8px 12px;" placeholder="新獎勵名稱（如：去海洋公園 / 睇戲）" />
            <input id="newVoucherCost" type="number" min="50" step="50" value="400" class="game-input" style="width:92px;padding:8px 10px;" placeholder="金幣" />
            <button type="button" id="btnAddNewVoucher" class="sw2-btn-primary">➕ 新增</button>
          </div>
        </div>
      ` : ''}

      <div class="sw2-subsection">
        <h4 class="sw2-subhead">🎫 待核銷門票（${vault.pendingTickets.length} 張）</h4>
        <div class="sw2-pending-list">${pendingHtml}</div>
      </div>

      <div class="sw2-subsection">
        <h4 class="sw2-subhead">🏪 可兌換現實獎勵券</h4>
        <div class="sw2-voucher-grid">${vouchersHtml}</div>
      </div>

      <div class="sw2-subsection">
        <h4 class="sw2-subhead">📜 最近核銷紀錄</h4>
        <div class="sw2-history-list">${historyHtml}</div>
      </div>
    `;

    // Wire dynamic buttons
    container.querySelector('#btnToggleParentAdmin')?.addEventListener('click', () => {
      if (parentUnlocked) {
        parentUnlocked = false;
        renderRewardsVault();
        return;
      }
      promptParentPin('🔐 請輸入爸爸 4 位數 PIN 碼', () => {
        parentUnlocked = true;
        renderRewardsVault();
      });
    });

    container.querySelector('#btnDadBonusCoins')?.addEventListener('click', () => {
      awardGymCoins(saveData, 100, '爸爸特別獎勵', { syncSave, showToast });
      renderRewardsVault();
    });

    container.querySelector('#btnChangeParentPin')?.addEventListener('click', () => {
      const nextPin = window.prompt('請輸入新嘅 4 位數爸爸 PIN 碼（純數字）：');
      if (nextPin && /^\d{4}$/.test(nextPin.trim())) {
        vault.pin = nextPin.trim();
        syncSave();
        showToast('🔑 已成功更新爸爸 4 位數 PIN 碼！');
      } else if (nextPin !== null) {
        showToast('⚠️ 請輸入 4 位數字（例如 2026）');
      }
    });

    container.querySelector('#btnAddNewVoucher')?.addEventListener('click', () => {
      const icon = (container.querySelector('#newVoucherIcon').value || '🎁').trim();
      const title = (container.querySelector('#newVoucherTitle').value || '').trim();
      const cost = Math.max(50, Math.round(Number(container.querySelector('#newVoucherCost').value) || 300));
      if (!title) {
        showToast('請輸入獎勵券名稱！');
        return;
      }
      vault.vouchers.push({
        id: `v_${Date.now()}`,
        icon,
        title,
        desc: '爸爸專屬設定嘅親子獎勵券！',
        cost,
        color: '#38bdf8'
      });
      syncSave();
      playSound('switch_ok');
      showToast(`✅ 已新增獎勵券「${icon} ${title}」！`);
      renderRewardsVault();
    });

    container.querySelectorAll('[data-claim-voucher]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const vid = btn.getAttribute('data-claim-voucher');
        const v = vault.vouchers.find((x) => x.id === vid);
        if (!v) return;
        if (!spendGymCoins(saveData, v.cost, { syncSave, showToast })) return;
        vault.pendingTickets.unshift({
          ticketId: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          voucherId: v.id,
          icon: v.icon,
          title: v.title,
          desc: v.desc,
          cost: v.cost,
          claimedAt: new Date().toISOString()
        });
        syncSave();
        playSound('win');
        triggerHaptic('hit');
        showToast(`🎟️ 成功兌換「${v.title}」！請搵爸爸輸入 PIN 碼撕票核銷！`);
        renderRewardsVault();
      });
    });

    container.querySelectorAll('[data-redeem-ticket]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = btn.getAttribute('data-redeem-ticket');
        const idx = vault.pendingTickets.findIndex((t) => t.ticketId === tid);
        if (idx < 0) return;
        const ticket = vault.pendingTickets[idx];
        promptParentPin(`🎟️ 爸爸核銷「${ticket.title}」`, () => {
          vault.pendingTickets.splice(idx, 1);
          vault.history.unshift({
            ...ticket,
            redeemedAt: new Date().toISOString()
          });
          if (vault.history.length > 40) vault.history.length = 40;
          syncSave();
          showTicketTearAnimation(ticket);
          renderRewardsVault();
        });
      });
    });

    container.querySelectorAll('[data-delete-voucher]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const vid = btn.getAttribute('data-delete-voucher');
        vault.vouchers = vault.vouchers.filter((x) => x.id !== vid);
        syncSave();
        showToast('🗑️ 已刪除獎勵券');
        renderRewardsVault();
      });
    });
  }

  function wireEvents() {
    document.getElementById('btnCloseTicketTear')?.addEventListener('click', () => {
      document.getElementById('ticketTearModal')?.classList.add('hidden');
    });
  }

  return {
    renderRewardsVault,
    promptParentPin,
    wireEvents
  };
}
