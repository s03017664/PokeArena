/**
 * PokeArena v5.0 — Playground Mode 4: Pokémon Parent-Kid Camping Meadow & Curry/Sandwich Cooking
 * - 2.5D Green Meadow with up to 6 favorite Pokémon roaming freely
 * - Tap to pet (hearts + Official Cry + Bond XP), Toss Toy Ball to play together
 * - Parent-Kid Cooking Mini-Game (Curry Pot Stirring / Sandwich Stacking) -> grades Normal/Delicious/Legendary!
 * - Feeding Pokémon boosts Bond XP, awards Gym Coins & random Bond Berries!
 */

import { POKEMON_LIST } from './data.js';
import { getBattleSpriteChain } from './spriteEngine.js';
import { addBondXp, adjustBondBerries } from './itemsBondEngine.js';
import { playSound, speakText } from './audio.js';
import { playPokemonCry } from './pokemonCry.js';
import { awardGymCoins } from './rewardsVault.js';
import { triggerHaptic } from './storage.js';

const INGREDIENTS = [
  { id: 'oran',   icon: '🫐', name: '橙橙果', bonus: 15 },
  { id: 'sitrus', icon: '🍋', name: '文柚果', bonus: 22 },
  { id: 'spicy',  icon: '🌶️', name: '辣味香料', bonus: 25 },
  { id: 'cheese', icon: '🧀', name: '香濃芝士', bonus: 20 },
  { id: 'apple',  icon: '🍎', name: '甜甜蜜果', bonus: 18 },
  { id: 'gold',   icon: '🌟', name: '秘傳調味料', bonus: 35 }
];

export function createPlaygroundCampController({ saveData, syncSave, showToast, getPokemon }) {
  let roamTimer = null;
  let cookMode = false;
  let dishType = 'curry'; // 'curry' | 'sandwich'
  let chosenIngredients = ['oran', 'cheese'];
  let cookProgress = 0;
  let cookActive = false;
  let cookResult = null;
  let positions = [];

  function getCampTeam() {
    const ids = Array.isArray(saveData.campRoster) && saveData.campRoster.length
      ? saveData.campRoster.slice(0, 6)
      : ['pikachu', 'charizard', 'greninja', 'lucario'];
    return ids.map((id) => (typeof getPokemon === 'function' ? getPokemon(id) : null) || POKEMON_LIST.find((p) => p.id === id) || POKEMON_LIST[0]);
  }

  function initPositions(count) {
    positions = Array.from({ length: count }, (_, i) => ({
      left: 14 + (i % 3) * 32 + Math.random() * 8,
      top: 42 + Math.floor(i / 3) * 28 + Math.random() * 8
    }));
  }

  function startRoaming() {
    stopRoaming();
    roamTimer = setInterval(() => {
      if (cookMode) return;
      document.querySelectorAll('.camp-pkmn-actor').forEach((el, idx) => {
        const nl = 10 + Math.random() * 74;
        const nt = 38 + Math.random() * 44;
        if (positions[idx]) {
          positions[idx].left = nl;
          positions[idx].top = nt;
        }
        el.style.left = `${nl}%`;
        el.style.top = `${nt}%`;
      });
    }, 2800);
  }

  function stopRoaming() {
    if (roamTimer) {
      clearInterval(roamTimer);
      roamTimer = null;
    }
  }

  function petPokemon(pkmn, actorEl) {
    playPokemonCry(pkmn.dexId);
    playSound('heal');
    triggerHaptic('tap');
    addBondXp(saveData, pkmn.dexId, 8);
    syncSave();

    if (actorEl) {
      const heart = document.createElement('span');
      heart.className = 'camp-heart-pop';
      heart.textContent = '💖';
      actorEl.appendChild(heart);
      setTimeout(() => heart.remove(), 950);
    }
    showToast(`💖 摸咗「${pkmn.name}」嘅頭！佢好開心（親密度 +8）`);
  }

  function tossBallPlay() {
    const team = getCampTeam();
    playSound('pokeball');
    triggerHaptic('hit');
    team.forEach((p) => addBondXp(saveData, p.dexId, 5));
    awardGymCoins(saveData, 15, '露營掟波同樂', { syncSave, showToast });
    if (team[0]) playPokemonCry(team[0].dexId);
    document.querySelectorAll('.camp-pkmn-actor').forEach((el) => {
      el.style.left = `${40 + Math.random() * 18}%`;
      el.style.top = `${52 + Math.random() * 16}%`;
    });
  }

  function finishCooking() {
    cookActive = false;
    const ingScore = chosenIngredients.reduce((acc, id) => {
      const found = INGREDIENTS.find((x) => x.id === id);
      return acc + (found ? found.bonus : 10);
    }, 0);
    const totalScore = Math.min(100, Math.round(cookProgress * 0.55 + ingScore * 0.65));
    let grade = '😋 美味級料理';
    let xpGain = 22;
    let coinGain = 35;
    let berryDrop = 1;
    if (totalScore >= 86) {
      grade = '👑 傳說級絕品美味！';
      xpGain = 40;
      coinGain = 65;
      berryDrop = 2;
    } else if (totalScore < 55) {
      grade = '🙂 暖心家常味';
      xpGain = 14;
      coinGain = 20;
      berryDrop = 1;
    }

    const team = getCampTeam();
    team.forEach((p) => addBondXp(saveData, p.dexId, xpGain));
    adjustBondBerries(saveData, berryDrop);
    awardGymCoins(saveData, coinGain, '親子露營料理', { syncSave, showToast });
    playSound('win');
    triggerHaptic('evolve');
    const dishName = dishType === 'curry' ? '秘製寶可夢咖哩' : '超級彩虹三文治';
    cookResult = { grade, dishName, xpGain, coinGain, berryDrop };
    speakText(`完成！${grade}！全隊親密度大幅提升！`);
    render();
  }

  function render() {
    const body = document.getElementById('playgroundModalBody');
    if (!body) return;
    const team = getCampTeam();
    if (positions.length !== team.length) initPositions(team.length);

    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
          <button type="button" class="filter-pill ${!cookMode ? 'is-active' : ''}" id="btnCampTabMeadow">🏕️ 2.5D 親子營地</button>
          <button type="button" class="filter-pill ${cookMode ? 'is-active' : ''}" id="btnCampTabCook">🍛 煮咖哩／整三文治</button>
        </div>

        ${!cookMode ? `
          <div class="camp-meadow-stage">
            <div style="position:absolute;top:10px;left:12px;font-size:12px;font-weight:900;color:#0f172a;background:rgba(255,255,255,0.82);padding:4px 10px;border-radius:999px;">
              ☀️ 點擊精靈摸頭聽原版叫聲！
            </div>
            <div style="position:absolute;top:18%;right:12%;font-size:32px;opacity:.9;">⛺</div>
            ${team.map((p, idx) => {
              const urls = getBattleSpriteChain(p.dexId, { visualMode: 'animated' });
              const pos = positions[idx] || { left: 20 + idx * 14, top: 55 };
              return `
                <div class="camp-pkmn-actor" data-camp-idx="${idx}" style="left:${pos.left}%;top:${pos.top}%;">
                  <img src="${urls[0]}" data-urls="${urls.join('|')}" data-fb="0" onerror="window.handlePokeImgError(this)" style="width:68px;height:68px;object-fit:contain;filter:drop-shadow(0 6px 6px rgba(0,0,0,0.45));" alt="${p.name}" />
                  <span style="font-size:10px;font-weight:900;background:rgba(7,11,24,0.72);color:#fff;padding:1px 6px;border-radius:999px;">${p.name}</span>
                </div>
              `;
            }).join('')}
          </div>

          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
            <button type="button" id="btnCampTossBall" class="sw2-btn-primary">⚽ 同精靈掟波玩耍</button>
            <button type="button" id="btnCampGoCook" class="sw2-btn-gold">🍛 齊齊開爐煮大餐！</button>
          </div>
        ` : `
          <div class="glass-panel" style="padding:14px;display:flex;flex-direction:column;gap:10px;">
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
              <button type="button" class="filter-pill ${dishType === 'curry' ? 'is-active' : ''}" data-dish="curry">🍛 親子熱血咖哩</button>
              <button type="button" class="filter-pill ${dishType === 'sandwich' ? 'is-active' : ''}" data-dish="sandwich">🥪 彩虹層層三文治</button>
            </div>

            <div style="font-size:12px;font-weight:800;">挑選 3 款樹果／食材（已選 ${chosenIngredients.length}/3）：</div>
            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
              ${INGREDIENTS.map((ing) => {
                const picked = chosenIngredients.includes(ing.id);
                return `
                  <button type="button" class="filter-pill ${picked ? 'is-active' : ''}" data-ing="${ing.id}" style="text-align:center;">
                    ${ing.icon} ${ing.name}
                  </button>
                `;
              }).join('')}
            </div>

            ${cookActive ? `
              <div style="text-align:center;padding:10px;border-radius:16px;background:var(--surface-inset);">
                <div style="font-size:13px;font-weight:900;color:#fde047;margin-bottom:8px;">
                  ${dishType === 'curry' ? '🔥 快速連撳「攪拌大鑊」煮出完美火候！' : '🥪 快速連撳「疊高食材」砌出傳說三文治！'}
                </div>
                <div class="offline-progress-track" style="height:16px;margin-bottom:10px;">
                  <div id="cookMeterFill" class="offline-progress-fill" style="width:${cookProgress}%;"></div>
                </div>
                <button type="button" id="btnCookTapAction" class="sw2-btn-coral" style="width:100%;padding:16px;font-size:16px;">
                  ${dishType === 'curry' ? '🥄 攪拌攪拌！' : '🥪 疊高一層！'} (${cookProgress}%)
                </button>
              </div>
            ` : `
              ${cookResult ? `
                <div style="padding:12px;border-radius:16px;background:linear-gradient(135deg,rgba(250,204,21,0.2),rgba(52,211,153,0.18));border:1.5px solid #fde047;text-align:center;">
                  <div style="font-size:17px;font-weight:900;color:#fde047;">${cookResult.grade}</div>
                  <div style="font-size:12.5px;margin-top:4px;">完成「${cookResult.dishName}」！全隊親密度 +${cookResult.xpGain} · 🪙 +${cookResult.coinGain} · 🍒 樹果 +${cookResult.berryDrop}</div>
                </div>
              ` : ''}
              <button type="button" id="btnStartCookGame" class="sw2-btn-gold" style="width:100%;padding:13px;font-size:14.5px;">
                🔥 開始親子料理小遊戲！
              </button>
            `}
          </div>
        `}
      </div>
    `;

    body.querySelector('#btnCampTabMeadow')?.addEventListener('click', () => { playSound('switch_nav'); cookMode = false; render(); });
    body.querySelector('#btnCampTabCook')?.addEventListener('click', () => { playSound('switch_nav'); cookMode = true; render(); });
    body.querySelector('#btnCampGoCook')?.addEventListener('click', () => { playSound('switch_ok'); cookMode = true; render(); });
    body.querySelector('#btnCampTossBall')?.addEventListener('click', tossBallPlay);

    body.querySelectorAll('[data-camp-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const p = team[Number(el.dataset.campIdx)];
        if (p) petPokemon(p, el);
      });
    });

    body.querySelectorAll('[data-dish]').forEach((b) => {
      b.addEventListener('click', () => { playSound('switch_nav'); dishType = b.dataset.dish; render(); });
    });

    body.querySelectorAll('[data-ing]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.ing;
        playSound('click');
        if (chosenIngredients.includes(id)) {
          chosenIngredients = chosenIngredients.filter((x) => x !== id);
        } else if (chosenIngredients.length < 3) {
          chosenIngredients.push(id);
        } else {
          chosenIngredients.shift();
          chosenIngredients.push(id);
        }
        render();
      });
    });

    body.querySelector('#btnStartCookGame')?.addEventListener('click', () => {
      if (!chosenIngredients.length) {
        showToast('請至少揀 1 款食材！');
        return;
      }
      cookProgress = 0;
      cookResult = null;
      cookActive = true;
      playSound('switch_ok');
      render();
    });

    body.querySelector('#btnCookTapAction')?.addEventListener('click', () => {
      cookProgress = Math.min(100, cookProgress + 12);
      playSound('click');
      triggerHaptic('tap');
      if (cookProgress >= 100) {
        finishCooking();
      } else {
        const fill = document.getElementById('cookMeterFill');
        const btn = document.getElementById('btnCookTapAction');
        if (fill) fill.style.width = `${cookProgress}%`;
        if (btn) btn.textContent = `${dishType === 'curry' ? '🥄 攪拌攪拌！' : '🥪 疊高一層！'} (${cookProgress}%)`;
      }
    });
  }

  function open() {
    cookMode = false;
    cookActive = false;
    cookResult = null;
    render();
    startRoaming();
  }

  function close() {
    stopRoaming();
    cookActive = false;
  }

  return { open, close };
}
