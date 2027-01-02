/**
 * PokeArena v5.7 — Fullscreen Switch 2 Magazine-Grade "📖 寶可夢超級百科詳情頁"
 * Features:
 * - Visual Hero Stage with 1-tap toggle: 🎬 動態 3D / 🖼️ 官方大圖 / ✨ 異色 Shiny + 🔊 Official Cry + ⭐ Favorite
 * - History stack ("← 上一隻") for smooth in-modal evolution & form navigation
 * - Series origin (Gen 1–9 + Game Title), Genus, Abilities, 5-Archetype Role & Cantonese Lore Narration
 * - Dynamic Visual Height Comparison Bar (Pokémon height vs 1.2m Kid silhouette)
 * - Famous Anime & Game Trainer Capture Records ("邊個收服過佢？") via trainerLore.js
 * - Bidirectional Evolution Chain + Visual Big-Art Forms Gallery
 * - 6 Base Stat Bars + 18-Type Weakness/Resistance + Expandable In-Modal Real Moves Table
 * - Fixed Bottom Quick Action Bar (💙 派爸爸上場 / ❤️ 派仔仔上場 / ⚡ 去招式速查)
 */

import { getTypeMeta, renderPokemonImgHtml } from './data.js';
import { getBattleSpriteChain } from './spriteEngine.js';
import { ARCHETYPES, resolveArchetype } from './battleEngine.js';
import { fetchPokemonEncyclopedia, computeTypeMatchups } from './pokemonEncyclopedia.js';
import { getTrainerLoreForPokemon } from './trainerLore.js';
import { playSound, speakText } from './audio.js';
import { playPokemonCry } from './pokemonCry.js';

const FAV_KEY = 'pokearena_favorites_v57';

function loadFavorites() {
  try {
    const arr = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
    return new Set(Array.isArray(arr) ? arr.map(Number) : []);
  } catch {
    return new Set();
  }
}

function saveFavorites(set) {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify([...set]));
  } catch {}
}

export function createSuperEncyclopediaController({
  getDexAllEntries,
  getBattle6MovesForDexId,
  getPkmnMovesCache,
  loadPokemonMovesForEncyc,
  deployToPlayer,
  jumpToMoveLookup,
  showToast
}) {
  const favorites = loadFavorites();
  const historyStack = [];
  let currentId = null;
  let currentEnc = null;
  let viewMode = 'animated'; // 'animated' | 'artwork' | 'shiny'
  let movesExpanded = false;

  function renderHeroArt(dexId, name) {
    if (viewMode === 'animated') {
      const chain = getBattleSpriteChain(dexId, { visualMode: 'animated', facing: 'front', isShiny: false });
      return `<img src="${chain[0]}" data-urls="${chain.join('|')}" data-fb="0" data-battle-sprite="1" alt="${name}" class="poke-art-img sprite-gif-alive" style="width:100%;height:100%;object-fit:contain;" onerror="window.handlePokeImgError(this)" />`;
    }
    if (viewMode === 'shiny') {
      return renderPokemonImgHtml(dexId, name, 'w-full h-full pkmn-alive', true);
    }
    return renderPokemonImgHtml(dexId, name, 'w-full h-full pkmn-alive', false);
  }

  function renderHeightCompareHtml(enc) {
    const pkmnH = parseFloat(enc.heightM);
    const validH = !Number.isNaN(pkmnH) && pkmnH > 0 ? pkmnH : 1.0;
    const kidH = 1.2;
    const maxH = Math.max(validH, kidH, 1.5);
    const kidPct = Math.max(16, Math.round((kidH / maxH) * 100));
    const pkmnPct = Math.max(14, Math.round((validH / maxH) * 100));
    const ratioTxt = validH >= kidH
      ? `比小朋友高 ${(validH / kidH).toFixed(1)} 倍！`
      : `約係小朋友嘅 ${Math.round((validH / kidH) * 100)}% 高！`;

    return `
      <div class="se-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
          <strong style="font-size:12.5px;color:var(--sw2-cyan);">📏 趣味身高對比（vs 小朋友 1.2m）</strong>
          <span style="font-size:11px;font-weight:900;color:#fde047;">${enc.heightM} m · ${enc.weightKg} kg（${ratioTxt}）</span>
        </div>
        <div class="height-compare-stage">
          <div class="height-col">
            <div class="height-bar-wrap">
              <div class="height-silhouette kid-sil" style="height:${kidPct}%;">
                <span class="height-emoji">🧒</span>
              </div>
            </div>
            <span class="height-lbl">小朋友</span>
            <span class="height-num">1.2 m</span>
          </div>
          <div class="height-col">
            <div class="height-bar-wrap">
              <div class="height-silhouette pkmn-sil" style="height:${pkmnPct}%;">
                <span class="height-emoji">⚡</span>
              </div>
            </div>
            <span class="height-lbl">${enc.displayName}</span>
            <span class="height-num">${enc.heightM} m</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderBody() {
    const body = document.getElementById('superEncycBody');
    const backBtn = document.getElementById('btnSuperEncycBack');
    const favBtn = document.getElementById('btnSuperEncycFav');
    if (!body || !currentEnc) return;

    if (backBtn) {
      backBtn.classList.toggle('hidden', historyStack.length === 0);
    }
    if (favBtn) {
      const isFav = favorites.has(currentId);
      favBtn.textContent = isFav ? '⭐ 已收藏' : '☆ 收藏最愛';
      favBtn.classList.toggle('active-gold', isFav);
    }

    const enc = currentEnc;
    const primaryType = getTypeMeta((enc.types && enc.types[0]) || 'normal');
    const dexEntry = getDexAllEntries().find((e) => e.id === currentId) || { id: currentId, types: enc.types, stats: enc.stats };
    const archId = dexEntry.archetype || resolveArchetype(dexEntry);
    const arch = ARCHETYPES[archId] || ARCHETYPES.speedster;

    const trainerLore = getTrainerLoreForPokemon(currentId, enc.speciesId, {
      generationId: enc.generationId,
      types: enc.types,
      isLegendary: enc.isLegendary || dexEntry.isLegendary,
      isMythical: enc.isMythical || dexEntry.isMythical
    });

    const matchups = computeTypeMatchups(enc.types);
    const st = enc.stats || { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80, bst: 480 };
    const statRows = [
      ['HP', st.hp, '#22c55e'],
      ['攻擊', st.atk, '#f97316'],
      ['防禦', st.def, '#eab308'],
      ['特攻', st.spa, '#38bdf8'],
      ['特防', st.spd, '#a855f7'],
      ['速度', st.spe, '#ec4899']
    ].map(([lbl, val, col]) => {
      const pct = Math.min(100, Math.round((val / 180) * 100));
      return `
        <div class="stat-mini-row">
          <span class="stat-mini-lbl">${lbl}</span>
          <span class="stat-mini-val">${val}</span>
          <div class="stat-mini-track"><div class="stat-mini-fill" style="width:${pct}%;background:${col};"></div></div>
        </div>
      `;
    }).join('');

    const pillList = (arr, prefix) => arr.map((t) =>
      `<span class="type-chip" style="background:${t.grad};font-size:9.5px;">${t.icon}${t.name}${prefix ? ` ${prefix}` : ''}</span>`
    ).join('');
    const weakHtml = [pillList(matchups.weak4, '4×'), pillList(matchups.weak2, '2×')].filter(Boolean).join('') || '<span style="font-size:11px;color:var(--text-muted);">無</span>';
    const resistHtml = [pillList(matchups.immune, '0×'), pillList(matchups.resistQuarter, '0.25×'), pillList(matchups.resistHalf, '0.5×')].filter(Boolean).join('') || '<span style="font-size:11px;color:var(--text-muted);">無</span>';

    const abilitiesHtml = (enc.abilities || []).length
      ? enc.abilities.map((a) => `<span class="ability-pill">${a.name}${a.isHidden ? ' (隱藏)' : ''}</span>`).join(' ')
      : '<span style="font-size:11px;color:var(--text-muted);">—</span>';

    // Evolution Chain
    const stageCols = (enc.evoStages || []).map((layer, sIdx) => {
      const nodes = layer.map((nd) => {
        const isCur = nd.id === currentId || nd.id === enc.speciesId;
        return `
          <button type="button" class="evo-node-btn ${isCur ? 'is-current' : ''}" data-se-jump="${nd.id}">
            ${nd.cond && sIdx > 0 ? `<span class="evo-cond-pill">${nd.cond}</span>` : ''}
            <div style="width:46px;height:46px;display:flex;align-items:center;justify-content:center;">
              ${renderPokemonImgHtml(nd.id, nd.name, 'w-full h-full')}
            </div>
            <span class="evo-node-name">${nd.name}</span>
            ${isCur ? '<span class="evo-now-tag">目前</span>' : ''}
          </button>
        `;
      }).join('');
      return `<div class="evo-stage-col">${nodes}</div>`;
    }).join('<div class="evo-arrow">➜</div>');

    // Visual Forms Gallery
    const specialForms = (enc.forms || []).filter((f) => !f.isDefault || enc.forms.length > 1);
    const formsGalleryHtml = specialForms.length > 1
      ? `
        <div style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--border-subtle);">
          <div style="font-size:11.5px;font-weight:900;color:#f0abfc;margin-bottom:6px;">🖼️ 全部形態大圖切換（共 ${specialForms.length} 種）</div>
          <div class="forms-visual-gallery no-scrollbar">
            ${specialForms.map((fm) => {
              const fmActive = fm.id === currentId;
              const fmTypes = (fm.types && fm.types.length ? fm.types : enc.types || ['normal'])
                .map((tk) => `<span class="type-chip" style="background:${getTypeMeta(tk).grad};font-size:8.5px;padding:1px 5px;">${getTypeMeta(tk).icon}${getTypeMeta(tk).name}</span>`)
                .join('');
              return `
                <button type="button" class="form-gallery-card ${fmActive ? 'is-current' : ''}" data-se-jump="${fm.id}">
                  <div class="form-gallery-art">${renderPokemonImgHtml(fm.id, fm.name, 'w-full h-full')}</div>
                  <span class="form-gallery-name">${fm.name}</span>
                  <div style="display:flex;gap:3px;flex-wrap:wrap;justify-content:center;">${fmTypes}</div>
                  ${fmActive ? '<span class="evo-now-tag">檢視中</span>' : ''}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `
      : '';

    // In-modal Real Moves Table
    const battle6 = getBattle6MovesForDexId(currentId, enc.displayName, enc.types);
    const cachedMoves = getPkmnMovesCache(currentId);
    const apiMoves = cachedMoves?.moves || [];
    const movesListHtml = movesExpanded
      ? `
        <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;">
          <div style="font-size:11px;font-weight:900;color:#fde047;">⚔️ 本作實戰 6 招</div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
            ${battle6.map((m) => `
              <div style="padding:7px 9px;border-radius:11px;background:var(--surface);border:1px solid var(--border-subtle);display:flex;justify-content:space-between;align-items:center;gap:4px;">
                <div>
                  <div style="font-size:12px;font-weight:900;color:${m.kind === 'ult' ? '#f59e0b' : 'var(--text-primary)'};">${m.kind === 'ult' ? '★ ' : ''}${m.name}</div>
                  <div style="font-size:10px;color:var(--text-muted);">威力 ${m.power}</div>
                </div>
                <button type="button" class="hud-icon-btn se-speak-mv" data-mv-phrase="${m.name}，威力${m.power}" style="width:26px;height:26px;font-size:12px;">🔊</button>
              </div>
            `).join('')}
          </div>
          ${apiMoves.length > 6 ? `
            <div style="font-size:11px;font-weight:900;color:#7dd3fc;margin-top:4px;">📚 PokéAPI 真實可學招式（顯示前 20 招／共 ${apiMoves.length} 招）</div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              ${apiMoves.slice(0, 20).map((m) => `
                <button type="button" class="filter-pill se-speak-mv" data-mv-phrase="${m.name}${m.power > 0 ? '，威力' + m.power : ''}" style="font-size:10.5px;padding:4px 8px;">
                  ${getTypeMeta(m.typeKey).icon} ${m.name}${m.power > 0 ? ` (${m.power})` : ''}
                </button>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `
      : '';

    body.innerHTML = `
      <div class="se-magazine-grid">
        <!-- LEFT COLUMN: Hero Stage + Series/Ecology + Height Comparison -->
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div class="se-hero-stage" style="background:${primaryType.grad};">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="type-chip" style="background:rgba(9,13,26,0.55);font-size:11px;">#${String(currentId).padStart(4, '0')} · ${enc.genus}</span>
              <span class="archetype-pill-sm" style="background:rgba(9,13,26,0.62);color:#fef08a;border-color:rgba(255,255,255,0.35);">${arch.icon} ${arch.name}</span>
            </div>

            <div class="se-hero-art-box" id="seHeroArtBox">
              ${renderHeroArt(currentId, enc.displayName)}
            </div>

            <div style="text-align:center;">
              <h2 style="margin:0;font-size:23px;font-weight:900;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,0.45);">${enc.displayName}</h2>
              <div style="display:flex;justify-content:center;gap:6px;margin-top:5px;flex-wrap:wrap;">
                ${(enc.types || ['normal']).map((tk) => `<span class="type-chip" style="background:rgba(9,13,26,0.52);font-size:11px;padding:3px 10px;">${getTypeMeta(tk).icon} ${getTypeMeta(tk).name}</span>`).join('')}
              </div>
            </div>

            <div class="se-view-mode-pills">
              <button type="button" class="se-mode-btn ${viewMode === 'animated' ? 'is-active' : ''}" data-se-vmode="animated">🎬 動態 3D</button>
              <button type="button" class="se-mode-btn ${viewMode === 'artwork' ? 'is-active' : ''}" data-se-vmode="artwork">🖼️ 官方大圖</button>
              <button type="button" class="se-mode-btn ${viewMode === 'shiny' ? 'is-active' : ''}" data-se-vmode="shiny">✨ 異色 Shiny</button>
            </div>
          </div>

          <div class="se-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
              <div>
                <div style="font-size:10.5px;font-weight:900;color:var(--sw2-cyan);">🌍 系列出身與生態背景</div>
                <div style="font-size:13px;font-weight:900;color:#fde047;">${enc.generation}</div>
              </div>
              <button id="btnSeSpeakStory" type="button" class="hud-pill-btn active-gold" style="padding:6px 11px;font-size:11px;">🔊 廣東話朗讀簡介</button>
            </div>
            <p style="margin:4px 0 8px;font-size:12.5px;color:var(--text-secondary);line-height:1.6;">${enc.flavorText}</p>
            <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:11px;">
              <span style="font-weight:900;color:var(--text-muted);">官方特性：</span>${abilitiesHtml}
            </div>
          </div>

          ${renderHeightCompareHtml(enc)}
        </div>

        <!-- RIGHT COLUMN: Trainer Lore + Evo Chain & Forms Gallery + Stats/Weakness + Moves -->
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div class="se-card" style="border-color:rgba(250,204,21,0.45);background:linear-gradient(155deg,rgba(250,204,21,0.08),var(--surface-inset));">
            <div style="font-size:12.5px;font-weight:900;color:#fde047;margin-bottom:6px;">🌟 知名訓練家收服紀錄（「邊個收服過佢？」）</div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px;">
              ${trainerLore.trainers.map((tr) => `<span class="sig-gold-pill" style="font-size:11px;padding:3px 9px;">🧢 ${tr}</span>`).join('')}
            </div>
            <p style="margin:0;font-size:12.5px;color:var(--text-secondary);line-height:1.6;">${trainerLore.story}</p>
          </div>

          <div class="se-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong style="font-size:12.5px;color:var(--sw2-cyan);">🧬 雙向互動進化鏈與全形態大圖</strong>
              <span style="font-size:10px;color:var(--text-muted);">點擊即頁內平滑切換</span>
            </div>
            <div class="evo-chain-scroll no-scrollbar">${stageCols}</div>
            ${formsGalleryHtml}
          </div>

          <div class="se-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong style="font-size:12.5px;color:var(--sw2-cyan);">📊 六圍種族值與屬性相剋</strong>
              <span class="cost-pill" style="font-size:11px;">總和 BST ${st.bst}</span>
            </div>
            <div class="stat-mini-grid">${statRows}</div>
            <div style="margin-top:9px;display:flex;flex-direction:column;gap:5px;">
              <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                <span style="font-size:11px;font-weight:900;color:#fb7185;min-width:58px;">🔥 怕被剋：</span>${weakHtml}
              </div>
              <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                <span style="font-size:11px;font-weight:900;color:#34d399;min-width:58px;">🛡️ 抗性強：</span>${resistHtml}
              </div>
            </div>
          </div>

          <div class="se-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong style="font-size:12.5px;color:#facc15;">⚡ 本精靈真實招式表</strong>
              <button id="btnSeToggleMoves" type="button" class="stage-mini-btn" style="border-color:rgba(250,204,21,0.65);color:#fef08a;">
                ${movesExpanded ? '收合招式表 ▲' : '⚡ 展開／查看真實招式表 ▾'}
              </button>
            </div>
            ${movesListHtml}
          </div>
        </div>
      </div>
    `;

    // Wire inside-body interactions
    body.querySelectorAll('.se-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSound('click');
        viewMode = btn.dataset.seVmode;
        renderBody();
      });
    });

    body.querySelector('#seHeroArtBox')?.addEventListener('click', () => {
      playPokemonCry(currentId);
    });

    body.querySelector('#btnSeSpeakStory')?.addEventListener('click', () => {
      playPokemonCry(currentId);
      speakText(`${enc.displayName}，${enc.genus}，登場於${enc.generation}。${enc.flavorText}`);
    });

    body.querySelectorAll('[data-se-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextId = Number(btn.dataset.seJump);
        if (nextId && nextId !== currentId) {
          playSound('switch_ok');
          open(nextId, { pushHistory: true });
        }
      });
    });

    body.querySelector('#btnSeToggleMoves')?.addEventListener('click', () => {
      playSound('click');
      movesExpanded = !movesExpanded;
      if (movesExpanded && !getPkmnMovesCache(currentId)?.moves?.length) {
        loadPokemonMovesForEncyc(currentId, enc.displayName).then(() => {
          if (currentId === enc.id && movesExpanded) renderBody();
        });
      }
      renderBody();
    });

    body.querySelectorAll('.se-speak-mv').forEach((btn) => {
      btn.addEventListener('click', () => speakText(btn.dataset.mvPhrase || ''));
    });
  }

  async function open(dexId, { pushHistory = false } = {}) {
    const idNum = Number(dexId);
    if (!idNum) return;
    if (pushHistory && currentId && currentId !== idNum) {
      historyStack.push(currentId);
    } else if (!pushHistory) {
      historyStack.length = 0;
    }
    currentId = idNum;
    movesExpanded = false;

    const modal = document.getElementById('superEncycModal');
    const body = document.getElementById('superEncycBody');
    if (!modal || !body) return;

    modal.classList.remove('hidden');
    body.innerHTML = `<div style="padding:48px 16px;text-align:center;color:var(--text-muted);font-weight:900;">📖 載入 #${String(idNum).padStart(4, '0')} 超級百科檔案中...</div>`;
    playPokemonCry(idNum);

    const enc = await fetchPokemonEncyclopedia(idNum, getDexAllEntries(), false);
    if (currentId !== idNum) return;
    currentEnc = enc;
    renderBody();
  }

  function close() {
    document.getElementById('superEncycModal')?.classList.add('hidden');
  }

  function wireEvents() {
    document.getElementById('btnSuperEncycClose')?.addEventListener('click', close);
    document.getElementById('superEncycModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'superEncycModal') close();
    });
    document.getElementById('btnSuperEncycBack')?.addEventListener('click', () => {
      if (!historyStack.length) return;
      playSound('click');
      const prevId = historyStack.pop();
      open(prevId, { pushHistory: false });
    });
    document.getElementById('btnSuperEncycCry')?.addEventListener('click', () => {
      if (currentId) playPokemonCry(currentId);
    });
    document.getElementById('btnSuperEncycFav')?.addEventListener('click', () => {
      if (!currentId) return;
      playSound('click');
      if (favorites.has(currentId)) {
        favorites.delete(currentId);
        showToast('已從最愛清單移除');
      } else {
        favorites.add(currentId);
        showToast(`⭐ 已將「${currentEnc?.displayName || ''}」加入最愛收藏！`);
      }
      saveFavorites(favorites);
      renderBody();
    });
    document.getElementById('btnSeDeployP1')?.addEventListener('click', () => {
      if (!currentId || !currentEnc) return;
      deployToPlayer(1, currentId, currentEnc);
      close();
    });
    document.getElementById('btnSeDeployP2')?.addEventListener('click', () => {
      if (!currentId || !currentEnc) return;
      deployToPlayer(2, currentId, currentEnc);
      close();
    });
    document.getElementById('btnSeGoMoves')?.addEventListener('click', () => {
      if (!currentId || !currentEnc) return;
      jumpToMoveLookup(currentId, currentEnc.displayName);
      close();
    });
  }

  return { open, close, wireEvents, getCurrentId: () => currentId };
}
