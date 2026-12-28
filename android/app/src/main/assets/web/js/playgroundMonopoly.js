/**
 * PokeArena v5.0 — Playground Mode 5: Pokémon Parent-Kid 18-Type Gym Monopoly Adventure
 * - 24-Tile 18-Type Gym Board + Wild Grass + Pokémon Center + Legendary Chance Cards
 * - Local 2P (Dad vs Kid) or 1P vs CPU AI
 * - Buy/Claim Gyms, collect tolls, 1-Turn Mini Quick-Battle to steal opponent's Gym!
 * - First to 5 Gyms or highest net worth after 15 rounds wins & earns real Gym Coins!
 */

import { ALL_18_TYPES, getEffectiveness } from './data.js';
import { playSound, speakText } from './audio.js';
import { playPokemonCry } from './pokemonCry.js';
import { awardGymCoins } from './rewardsVault.js';
import { triggerHaptic } from './storage.js';

function buildBoardTiles() {
  const specials = {
    0:  { kind: 'start',  name: '起點中心', icon: '🏥', color: '#22c55e', cost: 0 },
    6:  { kind: 'grass',  name: '野生草叢', icon: '🌿', color: '#10b981', cost: 0 },
    12: { kind: 'center', name: '寶可夢中心', icon: '💖', color: '#f472b6', cost: 0 },
    18: { kind: 'chance', name: '神獸奇遇', icon: '🌟', color: '#facc15', cost: 0 }
  };
  const tiles = [];
  let typeIdx = 0;
  for (let i = 0; i < 24; i++) {
    if (specials[i]) {
      tiles.push({ idx: i, ...specials[i], owner: 0 });
    } else if (typeIdx < ALL_18_TYPES.length) {
      const tm = ALL_18_TYPES[typeIdx++];
      tiles.push({
        idx: i,
        kind: 'gym',
        typeKey: tm.key,
        name: `${tm.name}道館`,
        icon: tm.icon,
        color: tm.hex,
        cost: 120 + (i % 4) * 30,
        toll: 70 + (i % 3) * 25,
        owner: 0
      });
    } else {
      tiles.push({ idx: i, kind: 'chance', name: '幸運補給', icon: '🎁', color: '#38bdf8', cost: 0, owner: 0 });
    }
  }
  return tiles;
}

export function createPlaygroundMonopolyController({ saveData, syncSave, showToast }) {
  let vsAi = false;
  let tiles = buildBoardTiles();
  let players = [];
  let turn = 0; // 0 = Dad (P1), 1 = Kid/AI (P2)
  let round = 1;
  const maxRounds = 15;
  let lastDice = 6;
  let lastLog = '準備好出發！率先集齊 5 個道館或者 15 回合後最多金幣勝出！';
  let pendingMiniDuel = null; // { tileIdx, challengerIdx, ownerIdx }
  let gameOver = false;

  function resetGame(aiMode = vsAi) {
    vsAi = aiMode;
    tiles = buildBoardTiles();
    players = [
      { id: 1, name: '爸爸 P1', token: '💙', pos: 0, money: 500, gyms: 0 },
      { id: 2, name: vsAi ? '電腦對手' : '仔仔 P2', token: '❤️', pos: 0, money: 500, gyms: 0 }
    ];
    turn = 0;
    round = 1;
    lastDice = 6;
    pendingMiniDuel = null;
    gameOver = false;
    lastLog = '🎲 冒險開始！爸爸先擲骰仔！';
    render();
  }

  function finishGame(winnerIdx, reason) {
    gameOver = true;
    const winner = players[winnerIdx];
    playSound('win');
    triggerHaptic('evolve');
    awardGymCoins(saveData, 80, '親子大富翁完賽獎勵', { syncSave, showToast });
    lastLog = `🏆 ${winner.name} 勝出！（${reason}）齊齊獲得 +80 🪙 道館金幣！`;
    speakText(`恭喜${winner.name}贏咗寶可夢大富翁！`);
    render();
  }

  function checkVictory() {
    for (let i = 0; i < 2; i++) {
      if (players[i].gyms >= 5) {
        finishGame(i, '率先集齊 5 個屬性道館');
        return true;
      }
    }
    if (round > maxRounds) {
      const score0 = players[0].money + players[0].gyms * 180;
      const score1 = players[1].money + players[1].gyms * 180;
      finishGame(score0 >= score1 ? 0 : 1, `15 回合總資產結算 ${score0} vs ${score1}`);
      return true;
    }
    return false;
  }

  function advanceTurn() {
    if (checkVictory()) return;
    if (turn === 1) round += 1;
    turn = turn === 0 ? 1 : 0;
    if (checkVictory()) return;
    render();
    if (vsAi && turn === 1 && !gameOver && !pendingMiniDuel) {
      setTimeout(() => rollDice(), 750);
    }
  }

  function resolveMiniDuel(chosenType) {
    if (!pendingMiniDuel) return;
    const { tileIdx, challengerIdx, ownerIdx } = pendingMiniDuel;
    const tile = tiles[tileIdx];
    const challenger = players[challengerIdx];
    const owner = players[ownerIdx];
    const eff = getEffectiveness(chosenType, tile.typeKey);
    const won = eff.mult > 1.0 || (eff.mult === 1.0 && Math.random() < 0.45);
    pendingMiniDuel = null;

    if (won) {
      tile.owner = challenger.id;
      challenger.gyms += 1;
      owner.gyms = Math.max(0, owner.gyms - 1);
      playSound('ult');
      triggerHaptic('crit');
      lastLog = `⚔️ 迷你快打大成功！${challenger.name} 成功搶佔「${tile.name}」！`;
    } else {
      const paid = Math.min(challenger.money, tile.toll);
      challenger.money -= paid;
      owner.money += paid;
      playSound('hit');
      lastLog = `💸 搶地失敗！${challenger.name} 支付過路費 ${paid} 給 ${owner.name}！`;
    }
    advanceTurn();
  }

  function rollDice() {
    if (gameOver || pendingMiniDuel) return;
    playSound('dice');
    triggerHaptic('tap');
    const roll = 1 + Math.floor(Math.random() * 6);
    lastDice = roll;

    const p = players[turn];
    const prevPos = p.pos;
    p.pos = (p.pos + roll) % 24;
    if (p.pos < prevPos) {
      p.money += 150;
      lastLog = `🎲 ${p.name} 擲出 ${roll} 點，經過起點獲得 +150 盤內金幣！`;
    } else {
      lastLog = `🎲 ${p.name} 擲出 ${roll} 點！`;
    }

    const tile = tiles[p.pos];
    if (tile.kind === 'gym') {
      if (tile.owner === 0) {
        if (p.money >= tile.cost) {
          p.money -= tile.cost;
          tile.owner = p.id;
          p.gyms += 1;
          playSound('switch_ok');
          lastLog += ` 佔領了「${tile.icon} ${tile.name}」（-${tile.cost}）！`;
        } else {
          lastLog += ` 到達「${tile.name}」，但盤內金幣未夠買起。`;
        }
      } else if (tile.owner !== p.id) {
        if (vsAi && turn === 1) {
          const paid = Math.min(p.money, tile.toll);
          p.money -= paid;
          players[0].money += paid;
          lastLog += ` 踩中爸爸嘅「${tile.name}」，支付過路費 ${paid}！`;
        } else {
          pendingMiniDuel = { tileIdx: tile.idx, challengerIdx: turn, ownerIdx: turn === 0 ? 1 : 0 };
          lastLog += ` 踩中對手嘅「${tile.name}」！發動 1 回合迷你快打搶地！`;
          render();
          return;
        }
      } else {
        p.money += 40;
        lastLog += ` 返到自己嘅「${tile.name}」，收租 +40！`;
      }
    } else if (tile.kind === 'grass') {
      const bonus = 80;
      p.money += bonus;
      playPokemonCry(25);
      lastLog += ` 🌿 野生草叢遇到寶可夢，收服獎勵 +${bonus}！`;
    } else if (tile.kind === 'center') {
      p.money += 100;
      playSound('heal');
      lastLog += ` 💖 寶可夢中心全隊回復，領取補助 +100！`;
    } else if (tile.kind === 'chance') {
      const r = Math.random();
      if (r < 0.65) {
        p.money += 160;
        playSound('shiny');
        playPokemonCry(384);
        lastLog += ` 🌟 神獸烈空坐祝福！獲得 +160 巨額獎勵！`;
      } else {
        p.money = Math.max(0, p.money - 60);
        lastLog += ` 💨 遇上火箭隊搗亂，跌咗 60 金幣！`;
      }
    }

    advanceTurn();
  }

  function render() {
    const body = document.getElementById('playgroundModalBody');
    if (!body) return;

    const currentP = players[turn];
    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
          <div style="display:flex;gap:6px;">
            <button type="button" id="btnMono2P" class="filter-pill ${!vsAi ? 'is-active' : ''}">👨‍👦 雙人同玩</button>
            <button type="button" id="btnMonoAi" class="filter-pill ${vsAi ? 'is-active' : ''}">🤖 單人對電腦</button>
          </div>
          <span class="version-pill">回合 ${Math.min(round, maxRounds)} / ${maxRounds}</span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
          ${players.map((pl, i) => `
            <div class="glass-panel" style="padding:10px;border-color:${turn === i && !gameOver ? (i === 0 ? '#38bdf8' : '#fb7185') : 'var(--border-subtle)'};">
              <div style="font-size:13px;font-weight:900;">${pl.token} ${pl.name} ${turn === i && !gameOver ? '◀ 輪到你' : ''}</div>
              <div style="font-size:12px;color:#fde047;margin-top:3px;">💰 ${pl.money} · 🏰 道館 ${pl.gyms}/5</div>
            </div>
          `).join('')}
        </div>

        <div class="glass-panel" style="padding:9px 12px;font-size:12px;font-weight:800;color:#7dd3fc;">
          ${lastLog}
        </div>

        ${pendingMiniDuel ? `
          <div class="glass-panel" style="padding:12px;border:2px solid #facc15;text-align:center;">
            <div style="font-size:13.5px;font-weight:900;color:#fde047;margin-bottom:8px;">
              ⚔️ 1 回合迷你快打搶「${tiles[pendingMiniDuel.tileIdx].icon} ${tiles[pendingMiniDuel.tileIdx].name}」！揀選剋制屬性出招：
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
              ${['fire', 'water', 'grass', 'electric', 'fighting', 'dragon'].map((tk) => {
                const tm = ALL_18_TYPES.find((x) => x.key === tk);
                return `<button type="button" class="sw2-btn-primary" style="background:${tm.grad};padding:8px 6px;font-size:12px;" data-duel-type="${tk}">${tm.icon} ${tm.name}系</button>`;
              }).join('')}
            </div>
          </div>
        ` : `
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" id="btnMonoRoll" class="sw2-btn-gold" style="flex:1;padding:13px;font-size:15px;" ${gameOver ? 'disabled' : ''}>
              🎲 ${currentP.name} 擲骰仔！（上次：${lastDice} 點）
            </button>
            <button type="button" id="btnMonoRestart" class="hud-pill-btn" style="padding:12px 14px;">🔁 新局</button>
          </div>
        `}

        <div class="monopoly-board-grid">
          ${tiles.map((t) => {
            const p0Here = players[0].pos === t.idx;
            const p1Here = players[1].pos === t.idx;
            const ownerCls = t.owner === 1 ? 'owner-p1' : (t.owner === 2 ? 'owner-p2' : '');
            return `
              <div class="monopoly-cell ${ownerCls}" style="border-top:3px solid ${t.color};">
                <div class="monopoly-tokens">${p0Here ? '💙' : ''}${p1Here ? '❤️' : ''}</div>
                <span style="font-size:17px;">${t.icon}</span>
                <span style="line-height:1.15;">${t.name}</span>
                ${t.kind === 'gym' ? `<span style="font-size:9px;color:var(--text-muted);">${t.owner ? (t.owner === 1 ? '爸' : '仔') : `$${t.cost}`}</span>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    body.querySelector('#btnMono2P')?.addEventListener('click', () => { playSound('switch_nav'); resetGame(false); });
    body.querySelector('#btnMonoAi')?.addEventListener('click', () => { playSound('switch_nav'); resetGame(true); });
    body.querySelector('#btnMonoRoll')?.addEventListener('click', rollDice);
    body.querySelector('#btnMonoRestart')?.addEventListener('click', () => { playSound('click'); resetGame(vsAi); });
    body.querySelectorAll('[data-duel-type]').forEach((b) => {
      b.addEventListener('click', () => resolveMiniDuel(b.dataset.duelType));
    });
  }

  function open() {
    resetGame(false);
  }

  function close() {
    pendingMiniDuel = null;
  }

  return { open, close };
}
