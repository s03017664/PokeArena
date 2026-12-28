/**
 * PokeArena v3.0 — Zero-Dependency Offline ISO 18004 QR Code Generator & Camera Scanner
 * Supports Versions 1–10 (Byte Mode, Error Correction Level L — up to 271 bytes)
 * Renders razor-sharp SVG QR Codes offline + supports Native Android Scanner & Web BarcodeDetector.
 */

// GF(256) lookup tables for Reed-Solomon ECC (primitive polynomial 0x11D)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const factor = res[i];
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }
  return res.slice(data.length);
}

// QR Version specs for EC Level L: [version, totalCodewords, ecPerBlock, numBlocks, alignPositions]
const QR_SPECS_L = [
  null,
  { v: 1,  total: 26,  ec: 7,  blocks: 1, align: [] },
  { v: 2,  total: 44,  ec: 10, blocks: 1, align: [6, 18] },
  { v: 3,  total: 70,  ec: 15, blocks: 1, align: [6, 22] },
  { v: 4,  total: 100, ec: 20, blocks: 1, align: [6, 26] },
  { v: 5,  total: 134, ec: 26, blocks: 1, align: [6, 30] },
  { v: 6,  total: 172, ec: 18, blocks: 2, align: [6, 34] },
  { v: 7,  total: 196, ec: 20, blocks: 2, align: [6, 22, 38] },
  { v: 8,  total: 242, ec: 24, blocks: 2, align: [6, 24, 42] },
  { v: 9,  total: 292, ec: 30, blocks: 2, align: [6, 26, 46] },
  { v: 10, total: 346, ec: 18, blocks: 4, align: [6, 28, 50] }
];

// Format info bits for EC Level L (01) and Mask 0..7
const FORMAT_BITS_L = [
  0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976
];

// Version info bits for V7..V10
const VERSION_BITS = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
  10: 0x0a4d3
};

function encodeQrMatrix(text) {
  const bytes = new TextEncoder().encode(text);
  let spec = null;
  for (let v = 1; v < QR_SPECS_L.length; v++) {
    const s = QR_SPECS_L[v];
    const dataCap = s.total - s.ec * s.blocks;
    const headerBytes = v >= 10 ? 3 : 2;
    if (bytes.length + headerBytes <= dataCap) {
      spec = s;
      break;
    }
  }
  if (!spec) {
    throw new Error('QR payload too large (max ~268 bytes)');
  }

  const v = spec.v;
  const size = v * 4 + 17;
  const dataCap = spec.total - spec.ec * spec.blocks;

  // Build bit buffer (Byte Mode 0100)
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, v >= 10 ? 16 : 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = dataCap * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    dataBytes.push(val);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataBytes.length < dataCap) {
    dataBytes.push(padBytes[padIdx++ % 2]);
  }

  // Split into RS blocks & interleave
  const numBlocks = spec.blocks;
  const shortLen = Math.floor(dataCap / numBlocks);
  const longCount = dataCap % numBlocks;
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let b = 0; b < numBlocks; b++) {
    const len = shortLen + (b >= numBlocks - longCount ? 1 : 0);
    const slice = Uint8Array.from(dataBytes.slice(offset, offset + len));
    offset += len;
    dataBlocks.push(slice);
    ecBlocks.push(rsEncode(slice, spec.ec));
  }

  const finalCodewords = [];
  const maxDataLen = shortLen + (longCount > 0 ? 1 : 0);
  for (let i = 0; i < maxDataLen; i++) {
    for (let b = 0; b < numBlocks; b++) {
      if (i < dataBlocks[b].length) finalCodewords.push(dataBlocks[b][i]);
    }
  }
  for (let i = 0; i < spec.ec; i++) {
    for (let b = 0; b < numBlocks; b++) {
      finalCodewords.push(ecBlocks[b][i]);
    }
  }

  // Initialize matrix & reserved map
  const mat = Array.from({ length: size }, () => new Uint8Array(size));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  const setMod = (r, c, dark) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    mat[r][c] = dark ? 1 : 0;
    reserved[r][c] = 1;
  };

  // Finder patterns + separators
  const drawFinder = (tr, tc) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = tr + dr;
        const c = tc + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setMod(r, c, inOuter && (isBorder || inCore));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns
  const align = spec.align;
  for (let i = 0; i < align.length; i++) {
    for (let j = 0; j < align.length; j++) {
      const ar = align[i];
      const ac = align[j];
      if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setMod(ar + dr, ac + dc, dark);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setMod(6, i, i % 2 === 0);
    setMod(i, 6, i % 2 === 0);
  }

  // Dark module & reserve format info areas
  setMod(size - 8, 8, true);
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = 1;
    if (!reserved[i][8]) reserved[i][8] = 1;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = 1;
    reserved[size - 1 - i][8] = 1;
  }

  // Reserve & write Version info (V7+)
  if (v >= 7 && VERSION_BITS[v]) {
    const vb = VERSION_BITS[v];
    for (let i = 0; i < 18; i++) {
      const bit = ((vb >> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setMod(a, b, bit);
      setMod(b, a, bit);
    }
  }

  // Place data bits in upward/downward zigzag
  let bitIdx = 0;
  const totalBits = finalCodewords.length * 8;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let rowStep = 0; rowStep < size; rowStep++) {
      const r = upward ? size - 1 - rowStep : rowStep;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (reserved[r][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (finalCodewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
        mat[r][c] = bit;
      }
    }
    upward = !upward;
  }

  // Apply Mask 0 ((r + c) % 2 === 0) — crisp, reliable, fast
  const maskId = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!reserved[r][c] && ((r + c) % 2 === 0)) {
        mat[r][c] ^= 1;
      }
    }
  }

  // Write format info bits
  const fmt = FORMAT_BITS_L[maskId];
  for (let i = 0; i < 15; i++) {
    const bit = ((fmt >> i) & 1) === 1;
    if (i < 6) mat[i][8] = bit ? 1 : 0;
    else if (i < 8) mat[i + 1][8] = bit ? 1 : 0;
    else mat[size - 15 + i][8] = bit ? 1 : 0;

    if (i < 8) mat[8][size - 1 - i] = bit ? 1 : 0;
    else if (i < 9) mat[8][15 - i] = bit ? 1 : 0;
    else mat[8][14 - i] = bit ? 1 : 0;
  }

  return mat;
}

/**
 * Render an inline crisp SVG QR Code string.
 */
export function renderQrSvg(text, sizePx = 220) {
  try {
    const mat = encodeQrMatrix(text);
    const n = mat.length;
    const quiet = 3;
    const full = n + quiet * 2;
    let rects = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c]) {
          rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`;
        }
      }
    }
    return `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges" style="display:block;border-radius:16px;background:#ffffff;box-shadow:0 8px 24px rgba(0,0,0,0.35);">
        <rect width="${full}" height="${full}" fill="#ffffff"/>
        <g fill="#090d1a">${rects}</g>
      </svg>
    `;
  } catch (e) {
    return `<div style="padding:16px;background:#fff;color:#090d1a;border-radius:14px;font-size:12px;font-weight:800;">QR 內容過長，請用複製代碼分享</div>`;
  }
}

export const generateQrSvg = renderQrSvg;

/**
 * Encode/Decode compact Team Share QR payloads (`PA3T:<base64url>`).
 */
export function encodeTeamSharePayload(label, members) {
  const compact = {
    v: 3,
    l: label,
    m: (members || []).slice(0, 6).map((x) => ({
      i: x.id,
      n: x.name,
      t: (x.types || ['normal']).slice(0, 2)
    }))
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return 'PA3T:' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeTeamSharePayload(raw) {
  const txt = (raw || '').trim();
  if (!txt.startsWith('PA3T:')) return null;
  try {
    let b64 = txt.slice(5).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || !Array.isArray(parsed.m)) return null;
    return {
      label: parsed.l || '分享隊伍',
      members: parsed.m.map((x) => ({
        id: Number(x.i),
        name: String(x.n || ''),
        types: Array.isArray(x.t) ? x.t : ['normal']
      })).filter((x) => x.id > 0 && x.name)
    };
  } catch (e) {
    return null;
  }
}

/**
 * Encode/Decode Zero-Install Room Invite URLs (Works with iPhone Safari & Android Chrome Native Camera!):
 * - Wi-Fi LAN Mode: http://<LAN_IP>:<HTTP_PORT>/?room=<CODE>&mode=lan&ws=ws://<LAN_IP>:<WS_PORT>
 * - Remote 4G/5G Mode: https://<github-pages-url>/?room=<CODE>&mode=remote
 * - Spectator Big-Screen Mode: appends &spectate=1
 */
export function encodeRoomInvitePayload({ roomCode, lanUrl = '', httpBase = '', mode = 'lan', spectate = false, remoteBase = '' }) {
  const params = new URLSearchParams();
  params.set('room', roomCode);
  params.set('mode', mode);
  if (lanUrl && mode === 'lan') params.set('ws', lanUrl);
  if (spectate) params.set('spectate', '1');

  if (mode === 'lan' && httpBase) {
    return `${httpBase.replace(/\/$/, '')}/?${params.toString()}`;
  }
  if (mode === 'remote' && remoteBase) {
    return `${remoteBase.replace(/\/$/, '')}/?${params.toString()}`;
  }
  if (typeof window !== 'undefined' && window.location && window.location.protocol.startsWith('http')) {
    const base = window.location.origin + window.location.pathname.replace(/index\.html$/, '');
    return `${base}?${params.toString()}`;
  }
  return `pokearena://join?${params.toString()}`;
}

export function parseRoomInvitePayload(raw) {
  const txt = (raw || '').trim();
  if (!txt) return null;
  if (/^\d{6}$/.test(txt)) {
    return { roomCode: txt, lanUrl: '', mode: 'lan', spectate: false };
  }
  try {
    if (txt.startsWith('http://') || txt.startsWith('https://') || txt.startsWith('pokearena://')) {
      const qIdx = txt.indexOf('?');
      const params = new URLSearchParams(qIdx >= 0 ? txt.slice(qIdx + 1) : '');
      const code = (params.get('room') || params.get('c') || '').replace(/\D/g, '').slice(0, 6);
      const lanUrl = params.get('ws') || params.get('lan') || '';
      const mode = params.get('mode') || (lanUrl ? 'lan' : 'remote');
      const spectate = params.get('spectate') === '1';
      if (code.length === 6) return { roomCode: code, lanUrl, mode, spectate };
    }
  } catch (e) {}
  return null;
}

/**
 * Start live webcam QR scanning using browser BarcodeDetector (PWA fallback when Android native scanner not present).
 */
export async function startBrowserQrScanner(videoEl, onDetected, onError) {
  let stream = null;
  let rafId = null;
  let stopped = false;

  const stop = () => {
    stopped = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (videoEl) videoEl.srcObject = null;
  };

  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('此裝置瀏覽器不支援直接開啟鏡頭，請直接輸入 6 位房號或貼上代碼！');
    }
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });
    videoEl.srcObject = stream;
    await videoEl.play();

    if (typeof window.BarcodeDetector === 'undefined') {
      onError?.('鏡頭已開啟，但此瀏覽器未內置 QR 識別器，請直接輸入 6 位房號或貼上分享碼！');
      return { stop };
    }

    const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
    const scanLoop = async () => {
      if (stopped) return;
      try {
        const codes = await detector.detect(videoEl);
        if (codes && codes.length > 0 && codes[0].rawValue) {
          stop();
          onDetected(codes[0].rawValue);
          return;
        }
      } catch (_) {}
      rafId = requestAnimationFrame(scanLoop);
    };
    rafId = requestAnimationFrame(scanLoop);
    return { stop };
  } catch (err) {
    stop();
    onError?.(err.message || '無法存取鏡頭，請改用手動輸入房號！');
    return { stop };
  }
}
