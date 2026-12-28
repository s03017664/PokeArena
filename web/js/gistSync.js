/**
 * PokeArena v4.0 — Stage 4: Optional GitHub Gist Cloud Sync (☁️ 雲端備份與還原)
 * - Keeps local JSON export/import 100% intact.
 * - Stores optional GitHub Token & Gist ID strictly in localStorage ('pokearena_gist_cfg'),
 *   NEVER inside exported JSON or uploaded Gist payloads.
 * - Syncs all teams, Shiny cards, custom moves, Held Items, Bond XP, Battle Tower & Raid records.
 */

import { persistSaveData } from './storage.js';
import { playSound } from './audio.js';

const GIST_CFG_KEY = 'pokearena_gist_cfg';
const GIST_FILENAME = 'pokearena-save-v4.json';

function loadGistConfig() {
  try {
    const raw = localStorage.getItem(GIST_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        token: String(parsed.token || ''),
        gistId: String(parsed.gistId || ''),
        lastSyncAt: String(parsed.lastSyncAt || '')
      };
    }
  } catch (e) {}
  return { token: '', gistId: '', lastSyncAt: '' };
}

function saveGistConfig(cfg) {
  try {
    localStorage.setItem(GIST_CFG_KEY, JSON.stringify({
      token: String(cfg.token || '').trim(),
      gistId: String(cfg.gistId || '').trim(),
      lastSyncAt: String(cfg.lastSyncAt || '')
    }));
  } catch (e) {}
}

export function createGistSyncController(ctx) {
  function setStatus(msg, color = 'var(--text-secondary)') {
    const el = document.getElementById('gistSyncStatus');
    if (el) {
      el.textContent = msg;
      el.style.color = color;
    }
  }

  function openModal() {
    playSound('click');
    const modal = document.getElementById('gistSyncModal');
    if (!modal) return;
    const cfg = loadGistConfig();
    const tokenEl = document.getElementById('gistTokenInput');
    const idEl = document.getElementById('gistIdInput');
    if (tokenEl) tokenEl.value = cfg.token;
    if (idEl) idEl.value = cfg.gistId;
    setStatus(
      cfg.lastSyncAt
        ? `上次雲端同步：${cfg.lastSyncAt}`
        : '選填項目：留空 Gist ID 首次上傳會自動建立私人 Gist 並記低 ID。',
      'var(--text-secondary)'
    );
    modal.classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('gistSyncModal')?.classList.add('hidden');
  }

  async function uploadToGist() {
    const token = (document.getElementById('gistTokenInput')?.value || '').trim();
    const existingId = (document.getElementById('gistIdInput')?.value || '').trim();
    if (!token) {
      setStatus('⚠️ 請先輸入具備 gist 權限嘅 GitHub Personal Access Token！', '#fda4af');
      return;
    }

    setStatus('☁️ 正在上傳完整存檔到 GitHub Gist...', '#7dd3fc');
    const payloadJson = JSON.stringify(persistSaveData(ctx.saveData), null, 2);

    const url = existingId
      ? `https://api.github.com/gists/${encodeURIComponent(existingId)}`
      : 'https://api.github.com/gists';
    const method = existingId ? 'PATCH' : 'POST';

    try {
      const resp = await fetch(url, {
        method,
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          description: 'PokeArena 寶可夢親子對戰 v4.0 雲端存檔備份',
          public: false,
          files: {
            [GIST_FILENAME]: { content: payloadJson }
          }
        })
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        throw new Error(`HTTP ${resp.status} ${errText.slice(0, 100)}`);
      }
      const data = await resp.json();
      const newId = data.id || existingId;
      const nowStr = new Date().toLocaleString('zh-HK');
      saveGistConfig({ token, gistId: newId, lastSyncAt: nowStr });
      const idEl = document.getElementById('gistIdInput');
      if (idEl) idEl.value = newId;
      playSound('win');
      setStatus(`✅ 雲端備份成功！Gist ID：${newId}（${nowStr}）`, '#6ee7b7');
      ctx.showToast('☁️ 已成功備份完整存檔到 GitHub Gist！');
    } catch (err) {
      setStatus(`❌ 上傳失敗：${err.message}`, '#fda4af');
    }
  }

  async function restoreFromGist() {
    const token = (document.getElementById('gistTokenInput')?.value || '').trim();
    const gistId = (document.getElementById('gistIdInput')?.value || '').trim();
    if (!gistId) {
      setStatus('⚠️ 請先輸入要還原嘅 GitHub Gist ID！', '#fda4af');
      return;
    }

    setStatus('📥 正在從 GitHub Gist 下載存檔...', '#7dd3fc');
    try {
      const headers = { Accept: 'application/vnd.github+json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const resp = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, { headers });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}（請檢查 Gist ID 或 Token 權限）`);
      }
      const data = await resp.json();
      const files = data.files || {};
      const targetFile = files[GIST_FILENAME] || Object.values(files).find((f) => f?.filename?.endsWith('.json'));
      if (!targetFile || !targetFile.content) {
        throw new Error('該 Gist 內搵唔到 PokeArena JSON 存檔');
      }
      ctx.importSaveFromText(targetFile.content);
      const nowStr = new Date().toLocaleString('zh-HK');
      saveGistConfig({ token, gistId, lastSyncAt: nowStr });
      playSound('win');
      setStatus(`✅ 已從 Gist 還原所有隊伍、閃卡、自訂招式、道具與親密度！（${nowStr}）`, '#6ee7b7');
    } catch (err) {
      setStatus(`❌ 還原失敗：${err.message}`, '#fda4af');
    }
  }

  function clearSavedCredentials() {
    playSound('click');
    try { localStorage.removeItem(GIST_CFG_KEY); } catch (e) {}
    const tokenEl = document.getElementById('gistTokenInput');
    const idEl = document.getElementById('gistIdInput');
    if (tokenEl) tokenEl.value = '';
    if (idEl) idEl.value = '';
    setStatus('🗑️ 已清除本機儲存嘅 GitHub Token 同 Gist ID。', '#fde047');
    ctx.showToast('🗑️ 已清除本機 Gist 設定');
  }

  function wireEvents() {
    ['btnOpenGistSync', 'btnWallGistSync', 'btnClsGistSync'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', openModal);
    });
    document.getElementById('btnCloseGistSync')?.addEventListener('click', closeModal);
    document.getElementById('gistSyncModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'gistSyncModal') closeModal();
    });
    document.getElementById('btnGistUpload')?.addEventListener('click', uploadToGist);
    document.getElementById('btnGistRestore')?.addEventListener('click', restoreFromGist);
    document.getElementById('btnGistClear')?.addEventListener('click', clearSavedCredentials);
  }

  return { openModal, closeModal, wireEvents };
}
