/**
 * PokeArena v2.0 — Stage 3 Multi-Track Tense Battle BGM, Elemental SFX & Cantonese Announcer
 * Tracks:
 * - auto      : 🤖 智能切歌（神獸上場自動轉神獸決戰曲，殘血 < 28% 自動加速危機模式！）
 * - normal    : ⚔️ 普通對戰曲（154 BPM 熱血經典風格）
 * - gym       : 🔥 道館激戰曲（164 BPM 緊張節奏＋鼓點）
 * - legendary : 👑 傳說神獸決戰曲（174 BPM 史詩交響電音）
 */

export const BGM_TRACKS = [
  { id: 'auto',      icon: '🤖', name: '智能切歌' },
  { id: 'normal',    icon: '⚔️', name: '普通對戰曲' },
  { id: 'gym',       icon: '🔥', name: '道館激戰曲' },
  { id: 'legendary', icon: '👑', name: '神獸決戰曲' }
];

const TRACK_SEQUENCES = {
  normal: {
    baseMs: 190,
    leadWave: 'square',
    bassWave: 'triangle',
    melody: [
      659.25, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
      587.33, 659.25, 739.99, 880.0, 987.77, 0, 880.0, 783.99,
      659.25, 0, 783.99, 880.0, 1046.5, 0, 987.77, 880.0,
      783.99, 739.99, 659.25, 587.33, 659.25, 0, 493.88, 0
    ],
    bass: [
      164.81, 164.81, 246.94, 164.81, 196.0, 196.0, 293.66, 196.0,
      146.83, 146.83, 220.0, 146.83, 185.0, 185.0, 246.94, 196.0,
      164.81, 164.81, 246.94, 164.81, 220.0, 220.0, 329.63, 220.0,
      196.0, 185.0, 164.81, 146.83, 164.81, 196.0, 246.94, 146.83
    ]
  },
  gym: {
    baseMs: 174,
    leadWave: 'sawtooth',
    bassWave: 'square',
    melody: [
      587.33, 739.99, 880.0, 0, 1174.66, 1108.73, 880.0, 739.99,
      659.25, 783.99, 987.77, 0, 1174.66, 987.77, 880.0, 783.99,
      739.99, 880.0, 1108.73, 1174.66, 1318.51, 0, 1174.66, 1108.73,
      987.77, 880.0, 783.99, 739.99, 880.0, 0, 587.33, 0
    ],
    bass: [
      146.83, 293.66, 146.83, 293.66, 146.83, 220.0, 293.66, 220.0,
      164.81, 329.63, 164.81, 329.63, 196.0, 293.66, 196.0, 246.94,
      185.0, 369.99, 185.0, 369.99, 220.0, 329.63, 220.0, 293.66,
      196.0, 185.0, 164.81, 146.83, 146.83, 220.0, 293.66, 146.83
    ]
  },
  legendary: {
    baseMs: 162,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    melody: [
      440.0, 523.25, 659.25, 880.0, 830.61, 659.25, 587.33, 523.25,
      493.88, 587.33, 739.99, 987.77, 880.0, 783.99, 659.25, 587.33,
      880.0, 0, 1046.5, 987.77, 880.0, 783.99, 659.25, 783.99,
      880.0, 987.77, 1174.66, 1318.51, 1174.66, 1046.5, 987.77, 880.0
    ],
    bass: [
      110.0, 110.0, 220.0, 110.0, 103.83, 103.83, 207.65, 103.83,
      123.47, 123.47, 246.94, 123.47, 130.81, 130.81, 196.0, 164.81,
      110.0, 164.81, 220.0, 164.81, 146.83, 220.0, 293.66, 220.0,
      130.81, 146.83, 164.81, 196.0, 220.0, 196.0, 164.81, 110.0
    ]
  }
};

let audioCtx = null;
let bgmTimer = null;
let bgmStep = 0;
let activeResolvedTrack = 'normal';
let crisisModeActive = false;

export const audioSettings = {
  soundOn: true,
  bgmOn: false,
  bgmTrack: 'auto', // 'auto' | 'normal' | 'gym' | 'legendary'
  bgmVolume: 0.45,
  sfxVolume: 0.85
};

function getAudioCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playSound(kind, moveType = null) {
  if (!audioSettings.soundOn) return;
  const ctx = getAudioCtx();
  if (!ctx) return;

  const vol = Math.max(0, Math.min(1, audioSettings.sfxVolume));
  if (vol <= 0.005) return;
  const now = ctx.currentTime;

  if (kind === 'hit') {
    // Elemental flavor SFX
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (moveType === 'electric') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.16);
    } else if (moveType === 'water' || moveType === 'ice') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.18);
    } else if (moveType === 'psychic' || moveType === 'ghost' || moveType === 'fairy') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.16);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(82, now + 0.16);
    }
    gain.gain.setValueAtTime(0.28 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.008, now + 0.19);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  } else if (kind === 'ult') {
    [180, 360, 540, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.035);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.28, now + 0.46);
      gain.gain.setValueAtTime(0.14 * vol, now + i * 0.035);
      gain.gain.exponentialRampToValueAtTime(0.004, now + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.035);
      osc.stop(now + 0.5);
    });
  } else if (kind === 'heal') {
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.18 * vol, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.005, now + i * 0.07 + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.22);
    });
  } else if (kind === 'ko') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.42);
    gain.gain.setValueAtTime(0.24 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.44);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  } else if (kind === 'transform') {
    [329.63, 440.0, 587.33, 880.0, 1174.66].forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, now + idx * 0.07);
      gain.gain.setValueAtTime(0.2 * vol, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.006, now + idx * 0.07 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.27);
    });
  } else if (kind === 'win') {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, now + idx * 0.1);
      gain.gain.setValueAtTime(0.22 * vol, now + idx * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.01, now + idx * 0.1 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.1);
      osc.stop(now + idx * 0.1 + 0.3);
    });
  } else if (kind === 'evolve') {
    [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99, 1046.5].forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx > 5 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(n, now + idx * 0.13);
      gain.gain.setValueAtTime(0.18 * vol, now + idx * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.008, now + idx * 0.13 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.13);
      osc.stop(now + idx * 0.13 + 0.3);
    });
  } else if (kind === 'shiny') {
    // Classic glittering Shiny Pokémon entrance chime!
    [1046.5, 1318.51, 1567.98, 2093.0, 2637.02].forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n, now + idx * 0.065);
      gain.gain.setValueAtTime(0.18 * vol, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.004, now + idx * 0.065 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.34);
    });
  } else if (kind === 'click' || kind === 'switch_nav') {
    // Crisp Nintendo Switch 2 Joy-Con hover / tab click!
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(kind === 'switch_nav' ? 740 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(kind === 'switch_nav' ? 1120 : 920, now + 0.045);
    gain.gain.setValueAtTime(0.11 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.004, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  } else if (kind === 'switch_ok') {
    // Signature Switch 2 double-snap confirm chime
    [880, 1318.51].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.045);
      gain.gain.setValueAtTime(0.14 * vol, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.004, now + i * 0.045 + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.095);
    });
  } else if (kind === 'coin') {
    [987.77, 1318.51].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.075);
      gain.gain.setValueAtTime(0.16 * vol, now + i * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.004, now + i * 0.075 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.24);
    });
  } else if (kind === 'tear') {
    // Tactile paper/foil pack rip noise burst
    const bufSize = Math.floor(ctx.sampleRate * 0.22);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, now);
    bp.frequency.exponentialRampToValueAtTime(4200, now + 0.2);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.22);
    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  } else if (kind === 'pokeball') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.18);
    gain.gain.setValueAtTime(0.18 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  } else if (kind === 'dice') {
    [420, 580, 490, 720].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.04);
      gain.gain.setValueAtTime(0.13 * vol, now + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.004, now + i * 0.04 + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.055);
    });
  }
}

export function stopBgm() {
  if (bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
}

/**
 * Dynamically updates active BGM track & Low-HP Crisis Speed-Up tempo!
 */
export function updateBgmContext({ hasLegendary = false, is3v3 = false, lowHpCrisis = false } = {}) {
  const desiredTrack =
    audioSettings.bgmTrack !== 'auto'
      ? audioSettings.bgmTrack
      : (hasLegendary ? 'legendary' : (is3v3 ? 'gym' : 'normal'));

  const changed = desiredTrack !== activeResolvedTrack || lowHpCrisis !== crisisModeActive;
  activeResolvedTrack = desiredTrack;
  crisisModeActive = lowHpCrisis;
  if (changed && audioSettings.bgmOn) {
    startBgm();
  }
  return { track: activeResolvedTrack, crisis: crisisModeActive };
}

export function getBgmRuntimeStatus() {
  return { track: activeResolvedTrack, crisis: crisisModeActive };
}

export function startBgm() {
  stopBgm();
  const ctx = getAudioCtx();
  if (!ctx) return;

  const seq = TRACK_SEQUENCES[activeResolvedTrack] || TRACK_SEQUENCES.normal;
  const intervalMs = Math.round(crisisModeActive ? seq.baseMs * 0.82 : seq.baseMs);

  bgmTimer = setInterval(() => {
    if (!audioSettings.bgmOn || audioSettings.bgmVolume <= 0.005) return;
    const c = getAudioCtx();
    if (!c) return;
    const now = c.currentTime;
    const idx = bgmStep % seq.melody.length;
    bgmStep += 1;

    const leadFreq = seq.melody[idx];
    const bassFreq = seq.bass[idx];
    const v = audioSettings.bgmVolume;

    // Lead Synth
    if (leadFreq > 0) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = seq.leadWave;
      osc.frequency.setValueAtTime(crisisModeActive ? leadFreq * 1.059 : leadFreq, now);
      gain.gain.setValueAtTime(0.052 * v, now);
      gain.gain.exponentialRampToValueAtTime(0.003, now + 0.14);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    // Driving Bassline
    if (bassFreq > 0) {
      const osc2 = c.createOscillator();
      const gain2 = c.createGain();
      osc2.type = seq.bassWave;
      osc2.frequency.setValueAtTime(bassFreq, now);
      gain2.gain.setValueAtTime(0.072 * v, now);
      gain2.gain.exponentialRampToValueAtTime(0.003, now + 0.14);
      osc2.connect(gain2);
      gain2.connect(c.destination);
      osc2.start(now);
      osc2.stop(now + 0.15);
    }

    // Punchy Percussive Pulse on strong beats (and rapid crisis tick!)
    if (idx % 4 === 0 || (crisisModeActive && idx % 2 === 0)) {
      const kick = c.createOscillator();
      const kg = c.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(crisisModeActive && idx % 4 === 2 ? 960 : 120, now);
      kick.frequency.exponentialRampToValueAtTime(42, now + 0.07);
      kg.gain.setValueAtTime(0.06 * v, now);
      kg.gain.exponentialRampToValueAtTime(0.002, now + 0.08);
      kick.connect(kg);
      kg.connect(c.destination);
      kick.start(now);
      kick.stop(now + 0.09);
    }
  }, intervalMs);
}

export function speakText(text) {
  if (!text) return;
  if (window.PokeArenaNative && typeof window.PokeArenaNative.speak === 'function') {
    try {
      window.PokeArenaNative.speak(text);
      return;
    } catch (e) {}
  }
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-HK';
    utter.rate = 1.08;
    window.speechSynthesis.speak(utter);
  } catch (e) {}
}
