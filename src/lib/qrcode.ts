/**
 * Minimal QR Code encoder (byte mode, error-correction level M), written
 * from the QR specification (ISO/IEC 18004) so the entrance poster needs
 * no CDN script and no npm dependency. Supports versions 1–10, which
 * covers URLs up to ~213 bytes — far more than the check-in link.
 *
 * encodeQr(text) returns the module matrix (true = dark module), without
 * quiet zone; the renderer adds the 4-module quiet zone.
 */

export interface QrMatrix {
  size: number;
  modules: boolean[][]; // modules[y][x], true = dark
}

// Error-correction codewords per block / number of blocks, level M, v1..v10.
const ECC_PER_BLOCK_M = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const NUM_BLOCKS_M = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const MAX_VERSION = 10;

function numRawDataModules(ver: number): number {
  let result = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const numAlign = Math.floor(ver / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (ver >= 7) result -= 36;
  }
  return result;
}

function dataCodewords(ver: number): number {
  return Math.floor(numRawDataModules(ver) / 8) - ECC_PER_BLOCK_M[ver] * NUM_BLOCKS_M[ver];
}

function charCountBits(ver: number): number {
  return ver <= 9 ? 8 : 16; // byte mode
}

// ---- GF(256) arithmetic, primitive polynomial 0x11D, generator 2 ----
function gfMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    if (((y >>> i) & 1) !== 0) z ^= x;
  }
  return z & 0xff;
}

function reedSolomonDivisor(degree: number): number[] {
  const result = new Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = gfMultiply(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

function reedSolomonRemainder(data: number[], divisor: number[]): number[] {
  const result = new Array<number>(divisor.length).fill(0);
  for (const b of data) {
    const factor = b ^ result.shift()!;
    result.push(0);
    divisor.forEach((coef, i) => { result[i] ^= gfMultiply(coef, factor); });
  }
  return result;
}

// ---- Bit stream ----
class BitBuffer {
  bits: number[] = [];
  append(value: number, length: number) {
    for (let i = length - 1; i >= 0; i--) this.bits.push((value >>> i) & 1);
  }
}

function buildDataCodewords(bytes: Uint8Array, ver: number): number[] {
  const capacityBits = dataCodewords(ver) * 8;
  const bb = new BitBuffer();
  bb.append(0x4, 4); // byte mode
  bb.append(bytes.length, charCountBits(ver));
  for (const b of bytes) bb.append(b, 8);
  // Terminator + pad to byte boundary + alternating pad bytes.
  bb.append(0, Math.min(4, capacityBits - bb.bits.length));
  bb.append(0, (8 - (bb.bits.length % 8)) % 8);
  for (let pad = 0xec; bb.bits.length < capacityBits; pad ^= 0xec ^ 0x11) bb.append(pad, 8);
  const out: number[] = [];
  for (let i = 0; i < bb.bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bb.bits[i + j];
    out.push(byte);
  }
  return out;
}

function addEccAndInterleave(data: number[], ver: number): number[] {
  const numBlocks = NUM_BLOCKS_M[ver];
  const eccLen = ECC_PER_BLOCK_M[ver];
  const rawCodewords = Math.floor(numRawDataModules(ver) / 8);
  const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
  const shortBlockLen = Math.floor(rawCodewords / numBlocks);
  const divisor = reedSolomonDivisor(eccLen);
  const blocks: Array<{ dat: number[]; ecc: number[] }> = [];
  let k = 0;
  for (let i = 0; i < numBlocks; i++) {
    const datLen = shortBlockLen - eccLen + (i >= numShortBlocks ? 1 : 0);
    const dat = data.slice(k, k + datLen);
    k += datLen;
    blocks.push({ dat, ecc: reedSolomonRemainder(dat, divisor) });
  }
  // Interleave data codewords block-by-block, then ECC codewords likewise.
  const result: number[] = [];
  const maxDatLen = Math.max(...blocks.map((b) => b.dat.length));
  for (let i = 0; i < maxDatLen; i++) {
    for (const block of blocks) if (i < block.dat.length) result.push(block.dat[i]);
  }
  for (let i = 0; i < eccLen; i++) {
    for (const block of blocks) result.push(block.ecc[i]);
  }
  return result;
}

// ---- Matrix construction ----
function alignmentPositions(ver: number, size: number): number[] {
  if (ver === 1) return [];
  const num = Math.floor(ver / 7) + 2;
  const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (num * 2 - 2)) * 2;
  const result = [6];
  for (let pos = size - 7, i = 0; i < num - 1; i++, pos -= step) result.splice(1, 0, pos);
  return result;
}

interface Canvas {
  size: number;
  modules: boolean[][];
  isFunction: boolean[][];
}

function drawFunctionModules(ver: number): Canvas {
  const size = ver * 4 + 17;
  const modules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const isFunction = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const set = (x: number, y: number, dark: boolean) => {
    if (0 <= x && x < size && 0 <= y && y < size) {
      modules[y][x] = dark;
      isFunction[y][x] = true;
    }
  };
  // Timing patterns.
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  // Finder patterns with separators.
  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, dist !== 2 && dist !== 4);
      }
    }
  };
  finder(3, 3);
  finder(size - 4, 3);
  finder(3, size - 4);
  // Alignment patterns.
  const align = alignmentPositions(ver, size);
  for (const cy of align) {
    for (const cx of align) {
      if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }
  // Reserve format information (drawn later, once the mask is chosen).
  for (let i = 0; i < 6; i++) set(8, i, true);
  set(8, 7, true);
  set(8, 8, true);
  set(7, 8, true);
  for (let i = 9; i < 15; i++) set(14 - i, 8, true);
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, true);
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, true);
  set(8, size - 8, true); // dark module
  // Version information (v7+).
  if (ver >= 7) {
    let rem = ver;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) !== 0;
      set(size - 11 + (i % 3), Math.floor(i / 3), dark);
      set(Math.floor(i / 3), size - 11 + (i % 3), dark);
    }
  }
  return { size, modules, isFunction };
}

function drawFormatBits(c: Canvas, mask: number) {
  const size = c.size;
  const data = (0b00 << 3) | mask; // EC level M format indicator = 00
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const bits = ((data << 10) | rem) ^ 0x5412;
  const get = (i: number) => ((bits >>> i) & 1) !== 0;
  for (let i = 0; i <= 5; i++) c.modules[i][8] = get(i);
  c.modules[7][8] = get(6);
  c.modules[8][8] = get(7);
  c.modules[8][7] = get(8);
  for (let i = 9; i < 15; i++) c.modules[8][14 - i] = get(i);
  for (let i = 0; i < 8; i++) c.modules[8][size - 1 - i] = get(i);
  for (let i = 8; i < 15; i++) c.modules[size - 15 + i][8] = get(i);
  c.modules[size - 8][8] = true; // dark module
}

const MASK_CONDITIONS: Array<(x: number, y: number) => boolean> = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function placeData(c: Canvas, codewords: number[], mask: number) {
  const { size, modules, isFunction } = c;
  const totalBits = codewords.length * 8;
  let i = 0; // bit index; remainder bits beyond totalBits stay light
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunction[y][x]) {
          let dark = i < totalBits && ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0;
          if (MASK_CONDITIONS[mask](x, y)) dark = !dark;
          modules[y][x] = dark;
          i++;
        }
      }
    }
  }
}

// Mask penalty scoring (spec rules 1–4, simplified rule 2 via 2x2 blocks).
function penaltyScore(modules: boolean[][]): number {
  const size = modules.length;
  let score = 0;
  const lines: boolean[][] = [];
  for (let y = 0; y < size; y++) lines.push(modules[y]);
  for (let x = 0; x < size; x++) lines.push(modules.map((row) => row[x]));
  for (const line of lines) {
    // Rule 1: runs of >=5 same-colour modules.
    let runColor = line[0];
    let runLen = 1;
    for (let i = 1; i <= size; i++) {
      if (i < size && line[i] === runColor) { runLen++; continue; }
      if (runLen >= 5) score += 3 + (runLen - 5);
      if (i < size) { runColor = line[i]; runLen = 1; }
    }
    // Rule 3: finder-like pattern with 4-module light surround.
    for (let i = 0; i + 11 <= size; i++) {
      const w = line.slice(i, i + 11);
      const pat = (a: boolean[]) => a.every((v, j) => v === w[j]);
      if (pat([true, false, true, true, true, false, true, false, false, false, false]) ||
          pat([false, false, false, false, true, false, true, true, true, false, true])) score += 40;
    }
  }
  // Rule 2: 2x2 same-colour blocks.
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const c = modules[y][x];
      if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) score += 3;
    }
  }
  // Rule 4: dark-module proportion.
  const dark = modules.flat().filter(Boolean).length;
  const total = size * size;
  const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
  score += Math.max(0, k) * 10;
  return score;
}

/** Encode text as a QR matrix (byte mode, EC level M, smallest fitting version). */
export function encodeQr(text: string): QrMatrix {
  const bytes = new TextEncoder().encode(text);
  let ver = 0;
  for (let v = 1; v <= MAX_VERSION; v++) {
    if (4 + charCountBits(v) + bytes.length * 8 <= dataCodewords(v) * 8) { ver = v; break; }
  }
  if (ver === 0) throw new Error(`Text too long for QR version ${MAX_VERSION} (level M)`);
  const codewords = addEccAndInterleave(buildDataCodewords(bytes, ver), ver);
  let best: Canvas | null = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const canvas = drawFunctionModules(ver);
    placeData(canvas, codewords, mask);
    drawFormatBits(canvas, mask);
    const score = penaltyScore(canvas.modules);
    if (score < bestScore) { bestScore = score; best = canvas; }
  }
  return { size: best!.size, modules: best!.modules };
}
