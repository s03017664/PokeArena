/**
 * PokeArena v5.5 — Bidirectional Evolution Family Chain, Traditional Chinese Form Names & Pokémon Encyclopedia
 * - Fetches & caches to IndexedDB: full evolution chain (with branching & triggers), genus, generation/region,
 *   height/weight, official Traditional Chinese abilities & Pokédex flavor text, base stats & 18-type weakness chart!
 */

import { ALL_18_TYPES, TYPE_SUPER, TYPE_RESIST, getTypeMeta, pickZhName, renderPokemonImgHtml } from './data.js';
import { toTraditionalZh } from './fuzzySearch.js';
import { readEncyclopediaCache, writeEncyclopediaCache } from './dexCache.js';
import { GENERATION_GAME_SERIES } from './trainerLore.js';

const GENERATION_ZH = GENERATION_GAME_SERIES;

// Complete 18-type immunity chart for accurate defensive weakness / resistance calculation
const TYPE_IMMUNE_DEFENDER = {
  normal: ['ghost'],
  ghost: ['normal', 'fighting'],
  flying: ['ground'],
  ground: ['electric'],
  dark: ['psychic'],
  steel: ['poison'],
  fairy: ['dragon']
};

/**
 * Translate any PokéAPI form slug into friendly Traditional Chinese label (eliminates raw English like "(school)").
 */
export function translateFormSlugZh(slug, zhBaseName) {
  const s = (slug || '').toLowerCase();
  if (!s || !s.includes('-')) return zhBaseName;
  if (s.includes('-mega-x')) return `超級${zhBaseName} X`;
  if (s.includes('-mega-y')) return `超級${zhBaseName} Y`;
  if (s.includes('-mega')) return `超級${zhBaseName}`;
  if (s.includes('-gmax')) return `超極巨化${zhBaseName}`;
  if (s.includes('-eternamax')) return `無極巨化${zhBaseName}`;
  if (s.includes('-ash')) return `小智版${zhBaseName}`;
  if (s.includes('-primal')) return `原始${zhBaseName}`;
  if (s.includes('-totem')) return `霸主${s.includes('-alola') ? '阿羅拉' : ''}${zhBaseName} (阿羅拉霸主)`;
  if (s.includes('-alola')) return `阿羅拉${zhBaseName}`;
  if (s.includes('-galar')) return `伽勒爾${zhBaseName}`;
  if (s.includes('-hisui')) return `洗翠${zhBaseName}`;
  if (s.includes('-paldea')) return `帕底亞${zhBaseName}`;
  if (s.includes('-crowned')) return s.includes('zacian') ? `${zhBaseName} (劍之王)` : `${zhBaseName} (盾之王)`;
  if (s.includes('-school')) return `${zhBaseName} (魚群形態)`;
  if (s.includes('-solo')) return `${zhBaseName} (單獨形態)`;
  if (s.includes('-zen')) return `${zhBaseName} (達摩模式)`;
  if (s.includes('-baile')) return `${zhBaseName} (熱辣熱辣風格)`;
  if (s.includes('-pom-pom')) return `${zhBaseName} (啪滋啪滋風格)`;
  if (s.includes('-pau')) return `${zhBaseName} (呼拉呼拉風格)`;
  if (s.includes('-sensu')) return `${zhBaseName} (輕盈輕盈風格)`;
  if (s.includes('-terastal')) return `${zhBaseName} (太晶形態)`;
  if (s.includes('-stellar')) return `${zhBaseName} (星晶形態)`;
  if (s.includes('-wellspring')) return `${zhBaseName} (水井面具)`;
  if (s.includes('-hearthflame')) return `${zhBaseName} (火灶面具)`;
  if (s.includes('-cornerstone')) return `${zhBaseName} (礎石面具)`;
  if (s.includes('-origin')) return `${zhBaseName} (起源形態)`;
  if (s.includes('-therian')) return `${zhBaseName} (靈獸形態)`;
  if (s.includes('-incarnate')) return `${zhBaseName} (化身形態)`;
  if (s.includes('-sky')) return `${zhBaseName} (天空形態)`;
  if (s.includes('-blade')) return `${zhBaseName} (刀劍形態)`;
  if (s.includes('-shield')) return `${zhBaseName} (盾牌形態)`;
  if (s.includes('-complete')) return `${zhBaseName} (完全體)`;
  if (s.includes('-10')) return `${zhBaseName} (10% 形態)`;
  if (s.includes('-50')) return `${zhBaseName} (50% 形態)`;
  if (s.includes('-rapid-strike')) return `${zhBaseName} (連擊流)`;
  if (s.includes('-single-strike')) return `${zhBaseName} (一擊流)`;
  if (s.includes('-dusk')) return s.includes('necrozma') ? `${zhBaseName} (黃昏之鬃)` : `${zhBaseName} (黃昏形態)`;
  if (s.includes('-dawn')) return s.includes('necrozma') ? `${zhBaseName} (拂曉之翼)` : `${zhBaseName} (拂曉形態)`;
  if (s.includes('-midnight')) return `${zhBaseName} (黑夜形態)`;
  if (s.includes('-midday')) return `${zhBaseName} (白晝形態)`;
  if (s.includes('-ultra')) return `究極${zhBaseName}`;
  if (s.includes('-black')) return `暗黑${zhBaseName}`;
  if (s.includes('-white')) return `焰白${zhBaseName}`;
  if (s.includes('-ice')) return `${zhBaseName} (騎白馬)`;
  if (s.includes('-shadow')) return `${zhBaseName} (騎黑馬)`;
  if (s.includes('-hero')) return `${zhBaseName} (全能形態)`;
  if (s.includes('-bloodmoon')) return `${zhBaseName} (赫月)`;
  if (s.includes('-low-key')) return `${zhBaseName} (低調形態)`;
  if (s.includes('-amped')) return `${zhBaseName} (高調形態)`;
  if (s.includes('-limited') || s.includes('-sprinting') || s.includes('-swimming') || s.includes('-gliding') || s.includes('-drive') || s.includes('-aquatic') || s.includes('-glide') || s.includes('-low-power')) {
    return `${zhBaseName} (騎乘形態)`;
  }
  if (s.includes('-attack')) return `${zhBaseName} (攻擊形態)`;
  if (s.includes('-defense')) return `${zhBaseName} (防禦形態)`;
  if (s.includes('-speed')) return `${zhBaseName} (速度形態)`;
  if (s.includes('-heat')) return `加熱${zhBaseName}`;
  if (s.includes('-wash')) return `清洗${zhBaseName}`;
  if (s.includes('-frost')) return `結冰${zhBaseName}`;
  if (s.includes('-fan')) return `旋轉${zhBaseName}`;
  if (s.includes('-mow')) return `切割${zhBaseName}`;
  if (s.includes('-female')) return `${zhBaseName} (雌性)`;
  if (s.includes('-male')) return `${zhBaseName} (雄性)`;
  return `${zhBaseName} (特別形態)`;
}

/**
 * Compute full defensive matchup chart (4×, 2×, 0.5×, 0.25×, 0×) for a Pokémon's 1 or 2 types.
 */
export function computeTypeMatchups(defTypes) {
  const types = (Array.isArray(defTypes) && defTypes.length) ? defTypes : ['normal'];
  const weak4 = [];
  const weak2 = [];
  const resistHalf = [];
  const resistQuarter = [];
  const immune = [];

  ALL_18_TYPES.forEach((atk) => {
    let mult = 1;
    for (const dt of types) {
      if ((TYPE_IMMUNE_DEFENDER[dt] || []).includes(atk.key)) {
        mult = 0;
        break;
      }
      if ((TYPE_SUPER[atk.key] || []).includes(dt)) mult *= 2;
      else if ((TYPE_RESIST[atk.key] || []).includes(dt)) mult *= 0.5;
    }
    if (mult === 0) immune.push(atk);
    else if (mult >= 4) weak4.push(atk);
    else if (mult >= 2) weak2.push(atk);
    else if (mult <= 0.25) resistQuarter.push(atk);
    else if (mult <= 0.5) resistHalf.push(atk);
  });

  return { weak4, weak2, resistHalf, resistQuarter, immune };
}

function formatEvoConditionZh(ev) {
  if (!ev) return '';
  if (ev.min_level) return `Lv.${ev.min_level}`;
  if (ev.min_happiness) return '💖 親密度';
  if (ev.evolution_item_id) return '💎 進化道具';
  const trig = ev.evolutiontrigger?.name || '';
  if (trig === 'trade') return '🔄 連線交換';
  if (trig === 'use-item') return '💎 進化石';
  return '⬆️ 進化';
}

const memEncyclopedia = {};

/**
 * Fetch complete Pokémon Encyclopedia + Bidirectional Evolution Chain from PokéAPI GraphQL v1beta2
 * with IndexedDB caching and instant offline fallback.
 */
export async function fetchPokemonEncyclopedia(dexId, dexAllEntries = [], force = false) {
  const idNum = Number(dexId);
  if (!idNum) return null;

  if (!force && memEncyclopedia[idNum]) return memEncyclopedia[idNum];
  if (!force) {
    const cached = await readEncyclopediaCache(idNum);
    if (cached && cached.source === 'live') {
      memEncyclopedia[idNum] = cached;
      return cached;
    }
  }

  const gqlQuery = `
    query GetPokemonEncyclopediaV55($id: Int!) {
      pokemon(where: { id: { _eq: $id } }, limit: 1) {
        id
        name
        height
        weight
        pokemontypes(order_by: { slot: asc }) { type { name } }
        pokemonstats { base_stat stat { name } }
        pokemonabilities(order_by: { slot: asc }) {
          is_hidden
          ability {
            name
            abilitynames(where: { language_id: { _in: [4, 12, 9] } }) { name language_id }
          }
        }
        pokemonspecy {
          id
          generation_id
          is_legendary
          is_mythical
          pokemonspeciesnames(where: { language_id: { _in: [4, 12, 9] } }) { name genus language_id }
          pokemonspeciesflavortexts(where: { language_id: { _in: [4, 12, 9] } }, order_by: { version_id: desc }) {
            flavor_text
            language_id
          }
          evolutionchain {
            pokemonspecies(order_by: { id: asc }) {
              id
              name
              evolves_from_species_id
              pokemonspeciesnames(where: { language_id: { _in: [4, 12, 9] } }) { name language_id }
              pokemonevolutions(limit: 1) {
                min_level
                min_happiness
                evolution_item_id
                evolutiontrigger { name }
              }
            }
          }
          pokemons(order_by: { id: asc }) {
            id
            name
            is_default
            pokemontypes(order_by: { slot: asc }) { type { name } }
          }
        }
      }
    }
  `;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const resp = await fetch('https://graphql.pokeapi.co/v1beta2', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: gqlQuery, variables: { id: idNum } }),
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const json = await resp.json();
    const row = json.data?.pokemon?.[0];
    if (!row) throw new Error('Not found');

    const sp = row.pokemonspecy || {};
    const namesArr = sp.pokemonspeciesnames || [];
    const zhName = toTraditionalZh(pickZhName(namesArr, row.name));
    const genusObj = namesArr.find((n) => n.language_id === 4 && n.genus)
      || namesArr.find((n) => n.language_id === 12 && n.genus)
      || namesArr.find((n) => n.language_id === 9 && n.genus);
    const genus = toTraditionalZh(genusObj?.genus || '寶可夢');

    const fts = sp.pokemonspeciesflavortexts || [];
    const ftObj = fts.find((f) => f.language_id === 4 && f.flavor_text)
      || fts.find((f) => f.language_id === 12 && f.flavor_text)
      || fts.find((f) => f.language_id === 9 && f.flavor_text);
    const flavorText = toTraditionalZh((ftObj?.flavor_text || '').replace(/\s+/g, ' ').trim())
      || `${zhName}係深受訓練家喜愛嘅${genus}，喺對戰中能發揮獨特屬性與技能！`;

    const abilities = (row.pokemonabilities || []).map((pa) => ({
      name: toTraditionalZh(pickZhName(pa.ability?.abilitynames, pa.ability?.name || '')),
      isHidden: Boolean(pa.is_hidden)
    })).filter((a) => a.name);

    const stats = { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80, bst: 480 };
    if (Array.isArray(row.pokemonstats) && row.pokemonstats.length) {
      let sum = 0;
      row.pokemonstats.forEach((st) => {
        const v = st.base_stat || 70;
        sum += v;
        const k = st.stat?.name;
        if (k === 'hp') stats.hp = v;
        else if (k === 'attack') stats.atk = v;
        else if (k === 'defense') stats.def = v;
        else if (k === 'special-attack') stats.spa = v;
        else if (k === 'special-defense') stats.spd = v;
        else if (k === 'speed') stats.spe = v;
      });
      stats.bst = sum;
    }

    // Build bidirectional evolution stages (supports branching like Eevee / Ralts!)
    const rawSpecies = sp.evolutionchain?.pokemonspecies || [];
    const evoNodes = rawSpecies.map((s) => ({
      id: s.id,
      name: toTraditionalZh(pickZhName(s.pokemonspeciesnames, s.name)),
      fromId: s.evolves_from_species_id || null,
      cond: formatEvoConditionZh(s.pokemonevolutions?.[0])
    }));

    const stages = [];
    if (evoNodes.length) {
      const roots = evoNodes.filter((n) => !n.fromId || !evoNodes.some((x) => x.id === n.fromId));
      const placed = new Set();
      let currentLayer = roots.length ? roots : [evoNodes[0]];
      while (currentLayer.length) {
        stages.push(currentLayer);
        currentLayer.forEach((n) => placed.add(n.id));
        const nextLayer = evoNodes.filter((n) => !placed.has(n.id) && currentLayer.some((p) => p.id === n.fromId));
        currentLayer = nextLayer;
      }
      const leftovers = evoNodes.filter((n) => !placed.has(n.id));
      if (leftovers.length) stages.push(leftovers);
    }

    // Special forms of this species (Mega X/Y, G-Max, Ash, School, Regional, etc.)
    const forms = (sp.pokemons || [])
      .filter((fp) => {
        const s = (fp.name || '').toLowerCase();
        return !s.includes('-cap') && !s.includes('-cosplay');
      })
      .map((fp) => ({
        id: fp.id,
        name: fp.is_default && !fp.name.includes('-solo') ? zhName : translateFormSlugZh(fp.name, zhName),
        isDefault: Boolean(fp.is_default),
        types: (fp.pokemontypes || []).map((t) => t.type?.name).filter(Boolean)
      }));

    const payload = {
      source: 'live',
      id: idNum,
      speciesId: sp.id || idNum,
      generationId: sp.generation_id || 0,
      isLegendary: Boolean(sp.is_legendary),
      isMythical: Boolean(sp.is_mythical),
      name: zhName,
      displayName: row.name && row.name.includes('-') ? translateFormSlugZh(row.name, zhName) : zhName,
      genus,
      generation: GENERATION_ZH[sp.generation_id] || '全世代圖鑑',
      heightM: ((row.height || 10) / 10).toFixed(1),
      weightKg: ((row.weight || 100) / 10).toFixed(1),
      abilities,
      flavorText,
      types: (row.pokemontypes || []).map((t) => t.type?.name).filter(Boolean),
      stats,
      evoStages: stages,
      forms
    };

    memEncyclopedia[idNum] = payload;
    writeEncyclopediaCache(idNum, payload);
    return payload;
  } catch (e) {
    // Graceful offline fallback from dexAllEntries
    const entry = dexAllEntries.find((x) => x.id === idNum) || dexAllEntries.find((x) => x.speciesId === idNum);
    const spId = entry?.speciesId || idNum;
    const sameSpeciesForms = dexAllEntries
      .filter((x) => x.speciesId === spId)
      .map((x) => ({
        id: x.id,
        name: x.displayName || x.name,
        isDefault: x.id === spId,
        types: x.types || ['normal']
      }));

    return {
      source: 'fallback',
      id: idNum,
      speciesId: spId,
      name: entry?.name || `#${idNum}`,
      displayName: entry?.displayName || entry?.name || `#${idNum}`,
      genus: '寶可夢',
      generation: '全世代圖鑑',
      heightM: '—',
      weightKg: '—',
      abilities: [],
      flavorText: `${entry?.displayName || entry?.name || '此寶可夢'}已收錄於 PokeArena 全世代離線圖鑑，連線後自動載入完整官方背景故事與進化家族！`,
      types: entry?.types || ['normal'],
      stats: entry?.stats || { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80, bst: 480 },
      evoStages: [[{ id: spId, name: entry?.name || `#${spId}`, fromId: null, cond: '' }]],
      forms: sameSpeciesForms
    };
  }
}

/**
 * Render HTML for:
 * 1. 「🧬 進化家族與形態聯動」interactive horizontal chain + special forms
 * 2. 「📖 背景簡介與生態資料」collapsible card with Cantonese narration, 6-stat bars & 18-type weaknesses
 */
export function renderEncyclopediaAndEvoHtml(enc, { currentDexId, expanded = false } = {}) {
  if (!enc) return '';

  const matchups = computeTypeMatchups(enc.types);
  const specialForms = (enc.forms || []).filter((f) => !f.isDefault || enc.forms.length > 1);

  // Evolution Family Chain Nodes
  let evoHtml = '';
  if (enc.evoStages && enc.evoStages.length) {
    const stageCols = enc.evoStages.map((layer, sIdx) => {
      const nodes = layer.map((nd) => {
        const isCurrent = nd.id === currentDexId || nd.id === enc.speciesId;
        return `
          <button type="button" class="evo-node-btn ${isCurrent ? 'is-current' : ''}" data-evo-id="${nd.id}" data-evo-name="${nd.name}">
            ${nd.cond && sIdx > 0 ? `<span class="evo-cond-pill">${nd.cond}</span>` : ''}
            <div style="width:42px;height:42px;display:flex;align-items:center;justify-content:center;">
              ${renderPokemonImgHtml(nd.id, nd.name, 'w-full h-full')}
            </div>
            <span class="evo-node-name">${nd.name}</span>
            ${isCurrent ? '<span class="evo-now-tag">目前</span>' : ''}
          </button>
        `;
      }).join('');
      return `<div class="evo-stage-col">${nodes}</div>`;
    }).join('<div class="evo-arrow">➜</div>');

    const formsRow = specialForms.length > 1
      ? `
        <div style="margin-top:9px;padding-top:9px;border-top:1px dashed var(--border-subtle);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="font-size:11.5px;color:#f0abfc;">🖼️ 全部形態圖庫（共 ${specialForms.length} 種形態 · 點擊即換大圖與專屬數值）</strong>
          </div>
          <div class="forms-visual-gallery no-scrollbar">
            ${specialForms.map((fm) => {
              const fmActive = fm.id === currentDexId;
              const fmTypes = (fm.types && fm.types.length ? fm.types : enc.types || ['normal'])
                .map((tk) => `<span class="type-chip" style="background:${getTypeMeta(tk).grad};font-size:8.5px;padding:1px 5px;">${getTypeMeta(tk).icon}${getTypeMeta(tk).name}</span>`)
                .join('');
              return `
                <button type="button" class="form-gallery-card ${fmActive ? 'is-current' : ''}" data-evo-id="${fm.id}" data-evo-name="${fm.name}">
                  <div class="form-gallery-art">
                    ${renderPokemonImgHtml(fm.id, fm.name, 'w-full h-full')}
                  </div>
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

    evoHtml = `
      <div class="encyc-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
          <strong style="font-size:12px;color:var(--sw2-cyan);">🧬 進化家族與形態聯動</strong>
          <span style="font-size:10px;color:var(--text-muted);">點擊任何節點即跳轉</span>
        </div>
        <div class="evo-chain-scroll no-scrollbar">${stageCols}</div>
        ${formsRow}
      </div>
    `;
  }

  // Stat bars helper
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
    : '<span style="font-size:11px;color:var(--text-muted);">載入中...</span>';

  const loreHtml = `
    <div class="encyc-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <strong style="font-size:12px;color:#fde047;">📖 ${enc.displayName} · 專屬數值與背景小百科</strong>
          <span style="font-size:10.5px;color:var(--text-muted);">${enc.genus} · ${enc.generation}</span>
        </div>
        <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
          <button type="button" class="stage-mini-btn btn-deploy-form" data-deploy-id="${currentDexId}" data-deploy-name="${enc.displayName}" style="background:linear-gradient(135deg,#0ea5e9,#2563eb);border-color:rgba(125,211,252,0.85);color:#fff;font-weight:900;">⚔️ 派呢個形態上場</button>
          <button type="button" class="stage-mini-btn btn-speak-lore" data-lore-text="${(enc.displayName + '，' + enc.genus + '，' + enc.generation + '。' + enc.flavorText).replace(/"/g, '&quot;')}" style="border-color:rgba(250,204,21,0.65);color:#fef08a;">🔊 朗讀故事</button>
          <button type="button" class="stage-mini-btn btn-toggle-encyc">${expanded ? '收合 ▲' : '展開六圍／弱點 ▾'}</button>
        </div>
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:11px;margin-top:6px;">
        <span class="cost-pill">📏 身高 ${enc.heightM} m</span>
        <span class="cost-pill">⚖️ 體重 ${enc.weightKg} kg</span>
        <span class="cost-pill" style="border-color:#38bdf8;color:#7dd3fc;">📊 種族值 ${st.bst}</span>
        <span style="font-weight:800;color:var(--text-muted);">特性：</span>${abilitiesHtml}
      </div>

      <p style="margin:6px 0 0;font-size:12px;color:var(--text-secondary);line-height:1.55;">${enc.flavorText}</p>

      <div class="encyc-expanded-body ${expanded ? '' : 'hidden'}" style="margin-top:9px;padding-top:9px;border-top:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:8px;">
        <div>
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:900;margin-bottom:4px;">
            <span>📊 本形態六圍種族值</span>
            <span style="color:#fde047;">總和 BST ${st.bst}</span>
          </div>
          <div class="stat-mini-grid">${statRows}</div>
        </div>

        <div style="display:flex;flex-direction:column;gap:5px;">
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span style="font-size:11px;font-weight:900;color:#fb7185;min-width:58px;">🔥 怕被剋：</span>
            ${weakHtml}
          </div>
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span style="font-size:11px;font-weight:900;color:#34d399;min-width:58px;">🛡️ 抗性強：</span>
            ${resistHtml}
          </div>
        </div>
      </div>
    </div>
  `;

  return `${evoHtml}${loreHtml}`;
}
