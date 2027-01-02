/**
 * PokeArena v5.7 — Fullscreen Switch 2 Magazine-Grade "📖 寶可夢超級百科詳情頁"
 * Includes:
 * - 6-Style Official Photo Carousel (Official Art / HOME 3D / Showdown Front GIF / Showdown Back GIF / Dream World SVG / Gen-5 Animated Pixel) + Shiny toggle + Auto-skip broken slides + Swipe
 * - Fullscreen Lightbox ("🔍 放大全身") with 1x–3x zoom, pinch zoom, slide switch & "💾 儲存收藏海報" HD PNG export
 * - 1-Tap "📷 同佢合照" direct handoff to AR Photo Booth (preserving form, shiny & selected art style!)
 * - History stack ("← 上一隻"), Series origin, Height Comparison Bar, 150+ Trainer Capture Lore,
 *   Bidirectional Evolution Chain, Visual Big-Art Forms Gallery, 6-Stat Bars, Weaknesses & Real Moves Table
 */

import { getTypeMeta, renderPokemonImgHtml } from './data.js';
import { ARCHETYPES, resolveArchetype } from './battleEngine.js';
import { fetchPokemonEncyclopedia, computeTypeMatchups } from './pokemonEncyclopedia.js';
import { getTrainerLoreForPokemon } from './trainerLore.js';
import { playSound, speakText } from './audio.js';
import { playPokemonCry } from './pokemonCry.js';

const FAV_KEY = 'pokearena_favorites_v57';
const CDN_BASE = 'https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon';

function loadFavorites() {
  try {
    const arr = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
    return new Set(Array.isArray(arr) ? arr.map(Number) : []);
  } catch {
    return new Set();
  }
}

function saveFavorites(set) {
  try { localStorage.setItem(FAV_KEY, JSON.stringify([...set])); } catch {}
}

/**
 * Build all 6 official art/motion slides for a Pokémon (auto-hides any unavailable source on error).
 */
export function buildOfficialPhotoSlides(dexId, isShiny = false) {
  const id = Number(dexId);
  const sh = isShiny ? 'shiny/' : '';
  const slides = [
    { key: 'official', label: '官方立繪', icon: '🖼️', url: `${CDN_BASE}/other/official-artwork/${sh}${id}.png` },
    { key: 'home',     label: 'HOME 3D',  icon: '✨', url: `${CDN_BASE}/other/home/${sh}${id}.png` },
    { key: 'front3d',  label: '3D 動態正面', icon: '🎬', url: `${CDN_BASE}/other/showdown/${sh}${id}.gif` },
    { key: 'back3d',   label: '3D 動態背面', icon: '🕹️', url: `${CDN_BASE}/other/showdown/back/${sh}${id}.gif` }
  ];
  if (!isShiny && id <= 649) {
    slides.push({ key: 'dream', label: '夢世界插畫', icon: '🎨', url: `${CDN_BASE}/other/dream-world/${id}.svg` });
  }
  if (id <= 649) {
    slides.push({ key: 'pixel', label: '經典動態像素', icon: '👾', url: `${CDN_BASE}/versions/generation-v/black-white/animated/${sh}${id}.gif` });
  }
  return slides;
}

async function loadCorsSafeImage(url) {
  try {
    const resp = await fetch(url, { mode: 'cors' });
    if (!resp.ok) throw new Error('fetch failed');
    const blob = await resp.blob();
    const objUrl = URL.createObjectURL(blob);
    return await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => { URL.revokeObjectURL(objUrl); resolve(im); };
      im.onerror = () => { URL.revokeObjectURL(objUrl); reject(new Error('decode failed')); };
      im.src = objUrl;
    });
  } catch {
    return null;
  }
}

export function createSuperEncyclopediaController({
  getDexAllEntries,
  getBattle6MovesForDexId,
  getPkmnMovesCache,
  loadPokemonMovesForEncyc,
  deployToPlayer,
  jumpToMoveLookup,
  openArPhotoWithPokemon,
  showToast
}) {
  const favorites = loadFavorites();
  const historyStack = [];
  let currentId = null;
  let currentEnc = null;
  let isShiny = false;
  let slides = [];
  let activeSlideIdx = 0;
  let brokenKeys = new Set();
  let movesExpanded = false;
  let lbZoom = 1.0;

  function getActiveSlide() {
    const valid = slides.filter((s) => !brokenKeys.has(s.key));
    if (!valid.length) return slides[0] || { key: 'official', label: '官方立繪', url: `${CDN_BASE}/other/official-artwork/${currentId}.png` };
    return valid[activeSlideIdx % valid.length] || valid[0];
  }

  function stepSlide(delta) {
    const valid = slides.filter((s) => !brokenKeys.has(s.key));
    if (valid.length <= 1) return;
    activeSlideIdx = (activeSlideIdx + delta + valid.length) % valid.length;
    playSound('click');
    updateHeroSlideDom();
    updateLightboxDom();
  }

  function updateHeroSlideDom() {
    const imgEl = document.getElementById('seHeroMainImg');
    const capEl = document.getElementById('seHeroSlideCaption');
    const active = getActiveSlide();
    if (imgEl && active) {
      imgEl.src = active.url;
      imgEl.alt = `${currentEnc?.displayName || ''} ${active.label}`;
    }
    if (capEl && active) {
      capEl.textContent = `${active.icon} ${active.label}${isShiny ? ' · ✨異色' : ''}`;
    }
    document.querySelectorAll('.se-thumb-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.slideKey === active.key);
    });
  }

  function updateLightboxDom() {
    const modal = document.getElementById('superLightboxModal');
    if (!modal || modal.classList.contains('hidden')) return;
    const active = getActiveSlide();
    const lbImg = document.getElementById('seLightboxImg');
    const lbTitle = document.getElementById('seLightboxTitle');
    const lbZoomTxt = document.getElementById('seLightboxZoomTxt');
    if (lbImg && active) {
      lbImg.src = active.url;
      lbImg.style.transform = `scale(${lbZoom.toFixed(2)})`;
    }
    if (lbTitle && currentEnc && active) {
      lbTitle.textContent = `${currentEnc.displayName} #${String(currentId).padStart(4, '0')} · ${active.label}${isShiny ? ' ✨異色' : ''}`;
    }
    if (lbZoomTxt) lbZoomTxt.textContent = `${Math.round(lbZoom * 100)}%`;
  }

  function openLightbox() {
    const modal = document.getElementById('superLightboxModal');
    if (!modal || !currentEnc) return;
    lbZoom = 1.0;
    const primaryType = getTypeMeta((currentEnc.types && currentEnc.types[0]) || 'normal');
    const stage = document.getElementById('seLightboxStage');
    if (stage) {
      stage.style.background = `radial-gradient(circle at 50% 45%, ${primaryType.glow || 'rgba(56,189,248,0.4)'}, rgba(7,11,24,0.96) 72%)`;
    }
    modal.classList.remove('hidden');
    updateLightboxDom();
  }

  async function saveCollectiblePoster() {
    if (!currentEnc) return;
    const active = getActiveSlide();
    const primaryType = getTypeMeta((currentEnc.types && currentEnc.types[0]) || 'normal');
    showToast('🎨 正在合成高清收藏海報...');

    const w = 900;
    const h = 1200;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // Soft elemental gradient background
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0b1224');
    bg.addColorStop(0.5, primaryType.hex || '#2563eb');
    bg.addColorStop(1, '#050812');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle Pokéball watermark ring
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(w / 2, 490, 290, 0, Math.PI * 2);
    ctx.stroke();

    // Load full-body Pokémon art (fallback to official artwork if GIF/SVG)
    const artUrl = active.url.endsWith('.gif')
      ? `${CDN_BASE}/other/official-artwork/${isShiny ? 'shiny/' : ''}${currentId}.png`
      : active.url;
    const img = await loadCorsSafeImage(artUrl) || await loadCorsSafeImage(`${CDN_BASE}/other/official-artwork/${currentId}.png`);
    if (img) {
      const box = 620;
      const ratio = Math.min(box / img.width, box / img.height);
      const dw = img.width * ratio;
      const dh = img.height * ratio;
      ctx.drawImage(img, (w - dw) / 2, 170 + (box - dh) / 2, dw, dh);
    }

    // Top badge
    ctx.fillStyle = 'rgba(7, 11, 24, 0.72)';
    ctx.fillRect(46, 46, 260, 56);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(`#${String(currentId).padStart(4, '0')} · ${isShiny ? '✨ 異色版' : '官方典藏'}`, 64, 84);

    // Bottom info card
    ctx.fillStyle = 'rgba(7, 11, 24, 0.84)';
    ctx.fillRect(46, 860, w - 92, 280);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 62px sans-serif';
    ctx.fillText(currentEnc.displayName, 84, 950);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 28px sans-serif';
    const typeNames = (currentEnc.types || ['normal']).map((tk) => `${getTypeMeta(tk).icon} ${getTypeMeta(tk).name}`).join('  /  ');
    ctx.fillText(`${typeNames}   ·   ${currentEnc.genus}`, 84, 1006);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`${currentEnc.generation}   ·   身高 ${currentEnc.heightM}m / 體重 ${currentEnc.weightKg}kg / BST ${currentEnc.stats?.bst || ''}`, 84, 1058);

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('PokeArena v5.7 · 寶可夢親子超級百科收藏海報', 84, 1110);

    try {
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `PokeArena-海報-${currentEnc.displayName}-${currentId}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      playSound('win');
      showToast(`💾 已儲存「${currentEnc.displayName}」高清收藏海報！`);
    } catch {
      showToast('⚠️ 瀏覽器限制匯出，可直接截圖收藏！');
    }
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

    if (backBtn) backBtn.classList.toggle('hidden', historyStack.length === 0);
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

    const activeSlide = getActiveSlide();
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
        <!-- LEFT COLUMN: 6-Style Photo Carousel + Lightbox + AR Photo + Series/Ecology + Height Comparison -->
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div class="se-hero-stage" style="background:${primaryType.grad};">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="type-chip" style="background:rgba(9,13,26,0.55);font-size:11px;">#${String(currentId).padStart(4, '0')} · ${enc.genus}</span>
              <div style="display:flex;align-items:center;gap:5px;">
                <button id="btnSeShinyToggle" type="button" class="stage-mini-btn ${isShiny ? 'is-active' : ''}" style="font-size:10.5px;">✨ 異色${isShiny ? ':開' : ''}</button>
                <button id="btnSeOpenLightbox" type="button" class="stage-mini-btn" style="background:rgba(9,13,26,0.68);border-color:rgba(255,255,255,0.55);color:#fff;font-size:10.5px;">🔍 放大全身</button>
              </div>
            </div>

            <!-- Interactive Multi-Style Carousel Stage -->
            <div class="se-carousel-stage" id="seCarouselStage">
              <button id="btnSePrevSlide" type="button" class="se-carousel-arrow" title="上一款官方動作圖">◀</button>
              <div class="se-hero-art-box" id="seHeroArtBox" title="點擊全屏放大全身寫真">
                <img id="seHeroMainImg" src="${activeSlide.url}" alt="${enc.displayName}" class="poke-art-img" style="width:100%;height:100%;object-fit:contain;" />
              </div>
              <button id="btnSeNextSlide" type="button" class="se-carousel-arrow" title="下一款官方動作圖">▶</button>
            </div>

            <div style="text-align:center;">
              <div id="seHeroSlideCaption" style="font-size:10.5px;font-weight:900;color:rgba(255,255,255,0.92);margin-bottom:3px;">${activeSlide.icon} ${activeSlide.label}${isShiny ? ' · ✨異色' : ''}</div>
              <h2 style="margin:0;font-size:22px;font-weight:900;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,0.45);">${enc.displayName}</h2>
              <div style="display:flex;justify-content:center;gap:5px;margin-top:4px;flex-wrap:wrap;align-items:center;">
                ${(enc.types || ['normal']).map((tk) => `<span class="type-chip" style="background:rgba(9,13,26,0.52);font-size:10.5px;padding:2px 9px;">${getTypeMeta(tk).icon} ${getTypeMeta(tk).name}</span>`).join('')}
                <span class="archetype-pill-sm" style="background:rgba(9,13,26,0.55);color:#fef08a;border-color:rgba(255,255,255,0.3);">${arch.icon} ${arch.short}</span>
              </div>
            </div>

            <!-- Clickable Multi-Style Thumbnail Strip (Auto-hides unavailable sources) -->
            <div class="se-thumb-strip no-scrollbar" id="seThumbStrip">
              ${slides.map((s) => `
                <button type="button" class="se-thumb-btn ${s.key === activeSlide.key ? 'is-active' : ''} ${brokenKeys.has(s.key) ? 'hidden' : ''}" data-slide-key="${s.key}">
                  <img src="${s.url}" alt="${s.label}" class="se-thumb-img" data-thumb-key="${s.key}" />
                  <span>${s.label}</span>
                </button>
              `).join('')}
            </div>

            <!-- Quick Hero CTA: Lightbox Poster & AR Photo Booth -->
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
              <button id="btnSeHeroArPhoto" type="button" class="sw2-btn-gold" style="padding:8px 10px;font-size:12px;">📷 同佢合照影相</button>
              <button id="btnSeHeroPoster" type="button" class="stage-mini-btn" style="padding:8px 10px;font-size:12px;background:rgba(9,13,26,0.62);border-color:rgba(255,255,255,0.45);color:#fff;border-radius:14px;">💾 儲存收藏海報</button>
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

    // Wire thumbnail auto-skip on broken image & click selection
    body.querySelectorAll('.se-thumb-img').forEach((im) => {
      im.addEventListener('error', () => {
        const k = im.dataset.thumbKey;
        brokenKeys.add(k);
        im.closest('.se-thumb-btn')?.classList.add('hidden');
        if (getActiveSlide().key === k) {
          stepSlide(1);
        }
      });
    });

    body.querySelector('#seHeroMainImg')?.addEventListener('error', () => {
      const cur = getActiveSlide();
      if (cur && !brokenKeys.has(cur.key)) {
        brokenKeys.add(cur.key);
        body.querySelector(`.se-thumb-btn[data-slide-key="${cur.key}"]`)?.classList.add('hidden');
        stepSlide(1);
      }
    });

    body.querySelectorAll('.se-thumb-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const valid = slides.filter((s) => !brokenKeys.has(s.key));
        const idx = valid.findIndex((s) => s.key === btn.dataset.slideKey);
        if (idx >= 0) {
          activeSlideIdx = idx;
          playSound('click');
          updateHeroSlideDom();
        }
      });
    });

    // Touch horizontal swipe on carousel stage
    const stage = body.querySelector('#seCarouselStage');
    if (stage) {
      let sx = null;
      stage.addEventListener('touchstart', (e) => { sx = e.touches?.[0]?.clientX ?? null; }, { passive: true });
      stage.addEventListener('touchend', (e) => {
        if (sx === null) return;
        const ex = e.changedTouches?.[0]?.clientX ?? sx;
        if (ex - sx > 38) stepSlide(-1);
        else if (sx - ex > 38) stepSlide(1);
        sx = null;
      }, { passive: true });
    }

    body.querySelector('#btnSePrevSlide')?.addEventListener('click', () => stepSlide(-1));
    body.querySelector('#btnSeNextSlide')?.addEventListener('click', () => stepSlide(1));
    body.querySelector('#btnSeOpenLightbox')?.addEventListener('click', () => { playSound('click'); openLightbox(); });
    body.querySelector('#seHeroArtBox')?.addEventListener('click', () => { playSound('click'); openLightbox(); });
    body.querySelector('#btnSeHeroPoster')?.addEventListener('click', saveCollectiblePoster);
    body.querySelector('#btnSeHeroArPhoto')?.addEventListener('click', launchArPhoto);

    body.querySelector('#btnSeShinyToggle')?.addEventListener('click', () => {
      playSound('click');
      isShiny = !isShiny;
      slides = buildOfficialPhotoSlides(currentId, isShiny);
      brokenKeys = new Set();
      activeSlideIdx = 0;
      renderBody();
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

  function launchArPhoto() {
    if (!currentId || !currentEnc) return;
    const active = getActiveSlide();
    playSound('switch_ok');
    close();
    openArPhotoWithPokemon?.({
      dexId: currentId,
      name: currentEnc.displayName,
      isShiny,
      imgUrl: active?.url || ''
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
    slides = buildOfficialPhotoSlides(idNum, isShiny);
    brokenKeys = new Set();
    activeSlideIdx = 0;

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
    document.getElementById('superLightboxModal')?.classList.add('hidden');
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
    document.getElementById('btnSeArPhoto')?.addEventListener('click', launchArPhoto);

    // Lightbox controls + pinch zoom
    document.getElementById('btnSeLbClose')?.addEventListener('click', () => {
      document.getElementById('superLightboxModal')?.classList.add('hidden');
    });
    document.getElementById('superLightboxModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'superLightboxModal') document.getElementById('superLightboxModal')?.classList.add('hidden');
    });
    document.getElementById('btnSeLbPrev')?.addEventListener('click', () => stepSlide(-1));
    document.getElementById('btnSeLbNext')?.addEventListener('click', () => stepSlide(1));
    document.getElementById('btnSeLbZoomOut')?.addEventListener('click', () => {
      lbZoom = Math.max(1.0, Number((lbZoom - 0.35).toFixed(2)));
      updateLightboxDom();
    });
    document.getElementById('btnSeLbZoomReset')?.addEventListener('click', () => {
      lbZoom = 1.0;
      updateLightboxDom();
    });
    document.getElementById('btnSeLbZoomIn')?.addEventListener('click', () => {
      lbZoom = Math.min(3.0, Number((lbZoom + 0.35).toFixed(2)));
      updateLightboxDom();
    });
    document.getElementById('btnSeLbSavePoster')?.addEventListener('click', saveCollectiblePoster);

    const lbStage = document.getElementById('seLightboxStage');
    if (lbStage) {
      let pinchStartDist = null;
      let pinchStartZoom = 1;
      lbStage.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          pinchStartDist = Math.hypot(dx, dy);
          pinchStartZoom = lbZoom;
        }
      }, { passive: true });
      lbStage.addEventListener('touchmove', (e) => {
        if (e.touches.length === 2 && pinchStartDist) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          lbZoom = Math.max(1.0, Math.min(3.0, Number((pinchStartZoom * (dist / pinchStartDist)).toFixed(2))));
          updateLightboxDom();
        }
      }, { passive: true });
      lbStage.addEventListener('touchend', () => { pinchStartDist = null; }, { passive: true });
    }
  }

  return { open, close, wireEvents, getCurrentId: () => currentId };
}
