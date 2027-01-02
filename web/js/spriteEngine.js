/**
 * PokeArena v4.0 — Stage 1 True Animated Multi-Frame Pokémon Sprite Engine
 * - Dual CDN Showdown 3D Animated GIFs (Front, Back, Shiny, Back-Shiny)
 * - Seamless zero-broken-image fallback chain to HOME -> Official Artwork -> Classic Sprite
 * - Automatic multi-axis elastic squash-and-stretch breathing + periodic idle hops for static fallbacks
 * - Dynamic grounded foot shadow + ambient elemental aura particles + body-size scaling
 */

const SHOWDOWN_CDN_1 = 'https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown';
const SHOWDOWN_CDN_2 = 'https://raw.githubusercontent.com/PokeAPI/sprites@master/sprites/pokemon/other/showdown';
const HOME_CDN = 'https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/home';
const ART_CDN_1 = 'https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork';
const ART_CDN_2 = 'https://raw.githubusercontent.com/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork';

// Body scale adjustments so legendaries/tanks look imposing and starters feel nimble
const LARGE_SPECIES = new Set([3, 6, 9, 68, 130, 131, 143, 149, 150, 376, 382, 383, 384, 812, 887, 888, 1007, 1008]);
const SMALL_SPECIES = new Set([1, 4, 7, 25, 133, 147, 172, 447, 656, 810, 813, 906, 909, 912]);

export function getScaleClassForPokemon(dexId, formCategory = null, transformForm = null) {
  const idNum = Number(dexId);
  if (transformForm === 'gmax' || formCategory === 'gmax') return 'sprite-scale-giant';
  if (transformForm === 'mega' || formCategory === 'mega' || LARGE_SPECIES.has(idNum)) return 'sprite-scale-lg';
  if (SMALL_SPECIES.has(idNum) || formCategory === 'basic') return 'sprite-scale-sm';
  return 'sprite-scale-md';
}

/**
 * Build ordered multi-CDN URL chain for Battle Sprites.
 * Supports:
 * - visualMode: 'animated' | 'artwork'
 * - facing: 'front' | 'back'
 * - isShiny: boolean
 */
export function getBattleSpriteChain(dexId, { visualMode = 'animated', facing = 'front', isShiny = false } = {}) {
  const idNum = Number(dexId);
  if (!idNum || idNum <= 0) return [];

  const shinySeg = isShiny ? 'shiny/' : '';
  const staticChain = [];

  staticChain.push(`${HOME_CDN}/${shinySeg}${idNum}.png`);
  if (!isShiny && idNum >= 1 && idNum <= 1025) {
    const pad3 = String(idNum).padStart(3, '0');
    staticChain.push(`https://assets.pokemon.com/assets/cms2/img/pokedex/full/${pad3}.png`);
  }
  staticChain.push(`${ART_CDN_1}/${shinySeg}${idNum}.png`);
  staticChain.push(`${ART_CDN_2}/${shinySeg}${idNum}.png`);
  staticChain.push(`https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${shinySeg}${idNum}.png`);
  if (isShiny) {
    staticChain.push(`${ART_CDN_1}/${idNum}.png`);
  }

  if (visualMode === 'artwork') {
    return staticChain;
  }

  // Animated Showdown 3D GIF priority chain!
  const animatedChain = [];
  if (facing === 'back') {
    animatedChain.push(`${SHOWDOWN_CDN_1}/back/${shinySeg}${idNum}.gif`);
    animatedChain.push(`${SHOWDOWN_CDN_2}/back/${shinySeg}${idNum}.gif`);
    // Fallback to front animated GIF before dropping to static
    animatedChain.push(`${SHOWDOWN_CDN_1}/${shinySeg}${idNum}.gif`);
    animatedChain.push(`${SHOWDOWN_CDN_2}/${shinySeg}${idNum}.gif`);
  } else {
    animatedChain.push(`${SHOWDOWN_CDN_1}/${shinySeg}${idNum}.gif`);
    animatedChain.push(`${SHOWDOWN_CDN_2}/${shinySeg}${idNum}.gif`);
  }

  return [...animatedChain, ...staticChain];
}

/**
 * Global image error handler upgraded for v4.0:
 * Steps through CDN fallback chain and activates multi-axis elastic animation automatically
 * whenever a Pokémon drops from animated .gif to static .png!
 */
export function installSpriteFallbackHandler() {
  window.handlePokeImgError = function (imgEl) {
    const urls = (imgEl.dataset.urls || '').split('|').filter(Boolean);
    const nextIdx = Number(imgEl.dataset.fb || '0') + 1;
    if (nextIdx < urls.length) {
      const nextUrl = urls[nextIdx];
      imgEl.dataset.fb = String(nextIdx);
      imgEl.src = nextUrl;
      const isGif = nextUrl.toLowerCase().endsWith('.gif');
      imgEl.dataset.isAnimatedGif = isGif ? '1' : '0';
      if (!isGif && imgEl.dataset.battleSprite === '1') {
        imgEl.classList.remove('sprite-gif-alive');
        imgEl.classList.add('sprite-elastic-alive');
      }
    } else {
      imgEl.style.display = 'none';
      if (imgEl.nextElementSibling) imgEl.nextElementSibling.style.display = 'block';
    }
  };
}

/**
 * Render ambient elemental particles HTML around a battling Pokémon.
 */
function renderAmbientParticlesHtml(typeKey) {
  const map = {
    fire:     { cls: 'amb-fire',     char: '•' },
    electric: { cls: 'amb-electric', char: '⚡' },
    water:    { cls: 'amb-water',    char: '○' },
    grass:    { cls: 'amb-grass',    char: '🍃' },
    ice:      { cls: 'amb-ice',      char: '❄' },
    dragon:   { cls: 'amb-dragon',   char: '✦' },
    psychic:  { cls: 'amb-psychic',  char: '✧' },
    ghost:    { cls: 'amb-ghost',    char: '●' },
    fairy:    { cls: 'amb-fairy',    char: '✦' }
  };
  const cfg = map[typeKey] || { cls: 'amb-generic', char: '✦' };
  let html = '<div class="sprite-ambient-layer">';
  for (let i = 0; i < 4; i++) {
    const left = 14 + i * 24;
    const delay = (i * 0.75).toFixed(2);
    html += `<span class="amb-particle ${cfg.cls}" style="left:${left}%;animation-delay:${delay}s;">${cfg.char}</span>`;
  }
  html += '</div>';
  return html;
}

/**
 * Render full Battle Stage Pokémon Avatar (with Showdown animated sprite, mirror/back view,
 * grounded scaling shadow, ambient elemental particles, and elastic fallback!).
 */
export function renderBattleStageAvatarHtml(pkmn, fighterState, opts = {}) {
  const {
    visualMode = 'animated',
    isPlayerSide = false,
    playerBackView = false,
    typeGrad = 'linear-gradient(135deg,#334155,#0f172a)',
    typeIcon = '💎'
  } = opts;

  const form = fighterState && fighterState.transformForm;
  const artId = (fighterState && fighterState.overrideDexId) || pkmn.dexId;
  const isFainted = Boolean(fighterState && fighterState.hp <= 0);
  const isShiny = Boolean(fighterState && fighterState.isShiny);

  const facing = (visualMode === 'animated' && isPlayerSide && playerBackView) ? 'back' : 'front';
  const chain = getBattleSpriteChain(artId, { visualMode, facing, isShiny });
  const firstUrl = chain[0] || '';
  const startsAsGif = firstUrl.toLowerCase().endsWith('.gif');

  // Mirror front-facing player sprite so our Pokémon faces RIGHT toward the opponent!
  const shouldFlipX = isPlayerSide && facing === 'front';
  const scaleCls = getScaleClassForPokemon(artId, pkmn.formCategory, form);

  const auraCls = isFainted
    ? ''
    : (form === 'mega' ? 'aura-mega'
      : (form === 'gmax' ? 'aura-gmax'
        : (form === 'tera' ? 'aura-tera'
          : (isShiny ? 'aura-shiny' : ''))));

  const motionCls = isFainted
    ? 'pkmn-fainted'
    : (startsAsGif ? 'sprite-gif-alive' : 'sprite-elastic-alive');

  const ballSvg = `<svg viewBox="0 0 100 100" class="poke-art-img" aria-label="${pkmn.name}"><circle cx="50" cy="50" r="44" fill="#e11d48" stroke="#0f172a" stroke-width="6"/><path d="M6 50 H94 A44 44 0 0 1 6 50 Z" fill="#f8fafc"/><line x1="6" y1="50" x2="94" y2="50" stroke="#0f172a" stroke-width="7"/><circle cx="50" cy="50" r="14" fill="#ffffff" stroke="#0f172a" stroke-width="6"/></svg>`;

  const imgTag = chain.length
    ? `<img src="${firstUrl}" data-urls="${chain.join('|')}" data-fb="0" data-battle-sprite="1" data-is-animated-gif="${startsAsGif ? '1' : '0'}" alt="${pkmn.name}" class="poke-art-img battle-sprite-img ${motionCls} ${scaleCls}" loading="eager" decoding="async" onerror="window.handlePokeImgError(this)" /><span style="display:none">${ballSvg}</span>`
    : ballSvg;

  const teraCrownHtml = (!isFainted && form === 'tera')
    ? `<div class="tera-crown-jewel" style="background:${typeGrad};" title="💎 太晶化王冠"><span class="tera-crown-gem">${typeIcon}</span></div>`
    : '';

  return `
    <div class="avatar-ring battle-sprite-pedestal ${auraCls}" style="background:${typeGrad};">
      ${teraCrownHtml}
      ${!isFainted ? renderAmbientParticlesHtml(pkmn.type) : ''}
      <div class="sprite-ground-shadow ${isFainted ? 'is-fainted' : ''}"></div>
      <div class="sprite-flip-wrap ${shouldFlipX ? 'is-flipped' : ''}">
        ${imgTag}
      </div>
    </div>
  `;
}

/**
 * Periodic subtle idle hop/pulse for static-fallback sprites every 4.5–6s so 100% of Pokémon feel alive!
 */
let idleHopTimer = null;
export function startIdleSpriteHopper() {
  if (idleHopTimer) return;
  idleHopTimer = setInterval(() => {
    const statics = document.querySelectorAll('img.sprite-elastic-alive');
    statics.forEach((img) => {
      if (Math.random() < 0.55) {
        img.classList.add('sprite-idle-hop');
        setTimeout(() => img.classList.remove('sprite-idle-hop'), 650);
      }
    });
  }, 4800);
}
