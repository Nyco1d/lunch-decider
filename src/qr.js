// 极简 QR 编码器（零依赖）：Byte mode，纠错等级 L，版本 4–6 自适应。
// 输出 { version, size, modules } 供 DOM 渲染。规格来源 ISO/IEC 18004。
//
// 关键设计：用独立的 reserved 矩阵标记「功能模块」，掩码只作用于数据区。
// 上一版用坐标白名单判断功能模块，会漏掉右下角对齐图案（V4–V6 在 (size-7,size-7)），
// 导致对齐图案被掩码破坏、码扫不出来。

const SPEC = {
  4: { size: 33, dataCodewords: 80, ecCodewords: 20, blocks: 1, align: [6, 26] },
  5: { size: 37, dataCodewords: 108, ecCodewords: 26, blocks: 1, align: [6, 30] },
  6: { size: 41, dataCodewords: 136, ecCodewords: 36, blocks: 2, align: [6, 34] },
};

const CAPACITY = { 4: 78, 5: 106, 6: 134 };

/* ── GF(256) 与 Reed–Solomon ─────────────────────── */

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(function initGF() {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) EXP[i] = EXP[i - 255];
})();

function gmul(a, b) {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

function genPoly(n) {
  let poly = [1];
  for (let i = 0; i < n; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gmul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecCount) {
  const gen = genPoly(ecCount);
  const res = new Array(ecCount).fill(0);
  for (let k = 0; k < data.length; k += 1) {
    const factor = data[k] ^ res[0];
    res.shift();
    res.push(0);
    if (factor !== 0) {
      for (let i = 0; i < ecCount; i += 1) res[i] ^= gmul(gen[i + 1], factor);
    }
  }
  return res;
}

/* ── 数据编码 ───────────────────────────────────── */

function utf8(text) {
  if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(text));
  const out = [];
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}

function buildCodewords(bytes, version) {
  const bits = [];
  const push = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, 8);
  for (let i = 0; i < bytes.length; i += 1) push(bytes[i], 8);

  const spec = SPEC[version];
  const totalBits = spec.dataCodewords * 8;
  for (let i = 0; i < Math.min(4, totalBits - bits.length); i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const words = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j += 1) v = (v << 1) | bits[i + j];
    words.push(v);
  }
  const pad = [0xec, 0x11];
  let p = 0;
  while (words.length < spec.dataCodewords) {
    words.push(pad[p % 2]);
    p += 1;
  }
  return words;
}

function splitBlocks(words, blocks) {
  const per = words.length / blocks;
  const out = [];
  for (let b = 0; b < blocks; b += 1) out.push(words.slice(b * per, (b + 1) * per));
  return out;
}

function interleave(blocksData, blocksEc) {
  const out = [];
  const maxData = Math.max(...blocksData.map((b) => b.length));
  for (let i = 0; i < maxData; i += 1) {
    for (let b = 0; b < blocksData.length; b += 1) {
      if (i < blocksData[b].length) out.push(blocksData[b][i]);
    }
  }
  const maxEc = Math.max(...blocksEc.map((b) => b.length));
  for (let i = 0; i < maxEc; i += 1) {
    for (let b = 0; b < blocksEc.length; b += 1) {
      if (i < blocksEc[b].length) out.push(blocksEc[b][i]);
    }
  }
  return out;
}

/* ── 矩阵构建 ───────────────────────────────────── */

function makeGrid(size, fill) {
  return Array.from({ length: size }, () => new Array(size).fill(fill));
}

// 统一写入：同时标 reserved（功能模块）
function put(grid, reserved, r, c, v) {
  const size = grid.length;
  if (r < 0 || c < 0 || r >= size || c >= size) return;
  grid[r][c] = v;
  reserved[r][c] = true;
}

function placeFinderAt(grid, reserved, r0, c0) {
  for (let r = 0; r < 7; r += 1) {
    for (let c = 0; c < 7; c += 1) {
      const edge = r === 0 || r === 6 || c === 0 || c === 6;
      const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      put(grid, reserved, r0 + r, c0 + c, edge || core ? 1 : 0);
    }
  }
  // 分隔白边：finder 外一圈，只填空位
  const size = grid.length;
  for (let i = -1; i <= 7; i += 1) {
    const pts = [[r0 - 1, c0 + i], [r0 + 7, c0 + i], [r0 + i, c0 - 1], [r0 + i, c0 + 7]];
    for (let k = 0; k < pts.length; k += 1) {
      const r = pts[k][0];
      const c = pts[k][1];
      if (r < 0 || c < 0 || r >= size || c >= size) continue;
      if (grid[r][c] === null) put(grid, reserved, r, c, 0);
    }
  }
}

function placeAlignmentAt(grid, reserved, cr, cc) {
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const on = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
      put(grid, reserved, cr + dr, cc + dc, on ? 1 : 0);
    }
  }
}

function placeTiming(grid, reserved) {
  const size = grid.length;
  for (let i = 8; i <= size - 9; i += 1) {
    const v = i % 2 === 0 ? 1 : 0;
    if (grid[6][i] === null) put(grid, reserved, 6, i, v);
    if (grid[i][6] === null) put(grid, reserved, i, 6, v);
  }
}

function reserveFormatArea(grid, reserved) {
  const size = grid.length;
  for (let i = 0; i <= 8; i += 1) {
    if (grid[8][i] === null) put(grid, reserved, 8, i, 0);
    if (grid[i][8] === null) put(grid, reserved, i, 8, 0);
  }
  for (let i = 0; i < 8; i += 1) {
    if (grid[8][size - 1 - i] === null) put(grid, reserved, 8, size - 1 - i, 0);
    if (grid[size - 1 - i][8] === null) put(grid, reserved, size - 1 - i, 8, 0);
  }
}

function placeData(grid, reserved, codewords) {
  const size = grid.length;
  const totalBits = codewords.length * 8;
  let bitIdx = 0;
  let upward = true;

  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col = 5; // 跳过竖直 timing 列
    for (let step = 0; step < size; step += 1) {
      const row = upward ? size - 1 - step : step;
      for (let k = 0; k < 2; k += 1) {
        const c = col - k;
        if (c < 0) continue;
        if (reserved[row][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
        }
        grid[row][c] = bit;
        bitIdx += 1;
      }
    }
    upward = !upward;
  }
}

function maskFn(mask) {
  switch (mask) {
    case 0: return (r, c) => (r + c) % 2 === 0;
    case 1: return (r) => r % 2 === 0;
    case 2: return (r, c) => c % 3 === 0;
    case 3: return (r, c) => (r + c) % 3 === 0;
    case 4: return (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

// 格式信息：EC 等级 L = 01，拼 3 位掩码，BCH(15,5) 后异或 0x5412
function formatBits(mask) {
  const data = (0b01 << 3) | mask;
  let v = data << 10;
  const g = 0b10100110111;
  for (let i = 14; i >= 10; i -= 1) {
    if ((v >> i) & 1) v ^= g << (i - 10);
  }
  return ((data << 10) | (v & 0x3ff)) ^ 0b101010000010010;
}

function applyFormat(grid, mask) {
  const size = grid.length;
  const bits = formatBits(mask);
  const get = (i) => (bits >> i) & 1;

  // 15 位格式信息放两处副本，位置按 ISO 18004 / qrcode.js 的 setupTypeInfo：
  //   垂直列（col 8）：i<6 → (i,8)；i=6 → (7,8)；i=7 → (8,8)；i>=8 → (size-15+i, 8)
  //   水平行（row 8）：i<8 → (8,size-1-i)；i=8 → (8,7)；i>8 → (8,14-i)
  // 上一版把行和列写反了，导致扫不出。
  for (let i = 0; i < 15; i += 1) {
    const mod = get(i);

    let r;
    if (i < 6) r = i;
    else if (i < 8) r = i + 1;
    else r = size - 15 + i;
    grid[r][8] = mod;

    let c;
    if (i < 8) c = size - 1 - i;
    else if (i === 8) c = 7;
    else c = 14 - i;
    grid[8][c] = mod;
  }

  // 固定深色模块
  grid[size - 8][8] = 1;
}

function penalty(grid) {
  const size = grid.length;
  let score = 0;

  const scanLine = (getAt) => {
    let run = 1;
    let last = getAt(0);
    for (let i = 1; i < size; i += 1) {
      const v = getAt(i);
      if (v === last) run += 1;
      else {
        if (run >= 5) score += 3 + (run - 5);
        last = v;
        run = 1;
      }
    }
    if (run >= 5) score += 3 + (run - 5);
  };
  for (let r = 0; r < size; r += 1) scanLine((c) => grid[r][c]);
  for (let c = 0; c < size; c += 1) scanLine((r) => grid[r][c]);

  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const v = grid[r][c];
      if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) score += 3;
    }
  }

  const P1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const P2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c <= size - 11; c += 1) {
      let a = true;
      let b = true;
      for (let k = 0; k < 11; k += 1) {
        if (grid[r][c + k] !== P1[k]) a = false;
        if (grid[r][c + k] !== P2[k]) b = false;
      }
      if (a) score += 40;
      if (b) score += 40;
    }
  }
  for (let c = 0; c < size; c += 1) {
    for (let r = 0; r <= size - 11; r += 1) {
      let a = true;
      let b = true;
      for (let k = 0; k < 11; k += 1) {
        if (grid[r + k][c] !== P1[k]) a = false;
        if (grid[r + k][c] !== P2[k]) b = false;
      }
      if (a) score += 40;
      if (b) score += 40;
    }
  }

  let dark = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) if (grid[r][c] === 1) dark += 1;
  }
  const pct = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;

  return score;
}

function buildOnce(version, codewords, mask) {
  const spec = SPEC[version];
  const size = spec.size;
  const grid = makeGrid(size, null);
  const reserved = makeGrid(size, false);

  placeFinderAt(grid, reserved, 0, 0);
  placeFinderAt(grid, reserved, 0, size - 7);
  placeFinderAt(grid, reserved, size - 7, 0);

  // 对齐图案：排除与三个定位图案重叠的中心
  const al = spec.align;
  for (let i = 0; i < al.length; i += 1) {
    for (let j = 0; j < al.length; j += 1) {
      const cr = al[i];
      const cc = al[j];
      const hit =
        (cr === 6 && cc === 6) ||
        (cr === 6 && cc === size - 7) ||
        (cr === size - 7 && cc === 6);
      if (hit) continue;
      placeAlignmentAt(grid, reserved, cr, cc);
    }
  }

  placeTiming(grid, reserved);
  reserveFormatArea(grid, reserved);
  placeData(grid, reserved, codewords);

  // 掩码只作用于未被 reserved 标记的格子
  const fn = maskFn(mask);
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (reserved[r][c]) continue;
      if (fn(r, c)) grid[r][c] ^= 1;
    }
  }

  applyFormat(grid, mask);
  return grid;
}

export function makeQr(text) {
  const bytes = utf8(String(text));
  let version = 0;
  for (const v of [4, 5, 6]) {
    if (bytes.length <= CAPACITY[v]) { version = v; break; }
  }
  if (!version) return null;

  const spec = SPEC[version];
  const dataWords = buildCodewords(bytes, version);
  const blocks = splitBlocks(dataWords, spec.blocks);
  const ecPerBlock = spec.ecCodewords / spec.blocks;
  const ecBlocks = blocks.map((b) => rsEncode(b, ecPerBlock));
  const codewords = interleave(blocks, ecBlocks);

  let best = null;
  let bestScore = Infinity;
  let bestMask = 0;
  for (let mask = 0; mask < 8; mask += 1) {
    const grid = buildOnce(version, codewords, mask);
    const s = penalty(grid);
    if (s < bestScore) {
      bestScore = s;
      bestMask = mask;
      best = grid;
    }
  }

  return { version, size: spec.size, modules: best, mask: bestMask };
}

export function qrToHtml(qr) {
  if (!qr) return '';
  const { size, modules } = qr;
  let cells = '';
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      cells += modules[r][c] === 1 ? '<i class="on"></i>' : '<i></i>';
    }
  }
  return `<div class="os-qr-grid" style="--n:${size}">${cells}</div>`;
}
