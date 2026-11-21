// Pure TypeScript QR Code Version 3-L (29x29, up to 53 UTF-8 bytes) encoder
// with genuine GF(256) Reed-Solomon ECC so phone cameras scan invite links natively.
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
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]!;
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a]! + GF_LOG[b]!]!;
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly: Uint8Array = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i]!;
    for (let j = 0; j < poly.length; j++) {
      next[j] = (next[j] ?? 0) ^ poly[j]!;
      next[j + 1] = (next[j + 1] ?? 0) ^ gfMul(poly[j]!, factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i]! ^ res[0]!;
    for (let j = 0; j < ecCount - 1; j++) res[j] = res[j + 1]!;
    res[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        res[j] = (res[j] ?? 0) ^ gfMul(gen[j + 1]!, factor);
      }
    }
  }
  return res;
}

export function encodeQrMatrix(text: string): boolean[][] {
  const size = 29;
  const dataCap = 55;
  const ecCount = 15;

  const bytes: number[] = [];
  for (let i = 0; i < text.length && bytes.length < 53; i++) {
    bytes.push(text.charCodeAt(i) & 0xff);
  }

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  pushBits(0, Math.min(4, dataCap * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(dataCap);
  for (let i = 0; i < bits.length / 8; i++) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i * 8 + j]!;
    data[i] = byte;
  }
  const padBytes = [0xec, 0x11];
  for (let i = bits.length / 8, p = 0; i < dataCap; i++, p++) {
    data[i] = padBytes[p % 2]!;
  }

  const ecc = rsComputeEcc(data, ecCount);
  const codewords = new Uint8Array(dataCap + ecCount);
  codewords.set(data, 0);
  codewords.set(ecc, dataCap);

  const matrix: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const setMod = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    matrix[r]![c] = dark;
    reserved[r]![c] = true;
  };

  const drawFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const dark =
          r >= 0 &&
          r <= 6 &&
          c >= 0 &&
          c <= 6 &&
          (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setMod(top + r, left + c, dark);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const dark = Math.max(Math.abs(r), Math.abs(c)) !== 1;
      setMod(22 + r, 22 + c, dark);
    }
  }

  for (let i = 8; i < size - 8; i++) {
    setMod(6, i, i % 2 === 0);
    setMod(i, 6, i % 2 === 0);
  }

  for (let i = 0; i < 9; i++) {
    if (!reserved[8]![i]) reserved[8]![i] = true;
    if (!reserved[i]![8]) reserved[i]![8] = true;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8]![size - 1 - i] = true;
    reserved[size - 1 - i]![8] = true;
  }
  setMod(size - 8, 8, true);

  let bitIdx = 0;
  let up = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const r = up ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (reserved[r]![c]) continue;
        const byte = codewords[bitIdx >>> 3] ?? 0;
        const bit = ((byte >>> (7 - (bitIdx & 7))) & 1) === 1;
        bitIdx++;
        const mask = (r + c) % 2 === 0;
        matrix[r]![c] = bit !== mask;
      }
    }
    up = !up;
  }

  const fmt = 0b111011111000100;
  for (let i = 0; i < 15; i++) {
    const dark = ((fmt >>> i) & 1) === 1;
    if (i < 6) matrix[i]![8] = dark;
    else if (i < 8) matrix[i + 1]![8] = dark;
    else matrix[size - 15 + i]![8] = dark;
    if (i < 8) matrix[8]![size - 1 - i] = dark;
    else if (i < 9) matrix[8]![15 - i] = dark;
    else matrix[8]![14 - i] = dark;
  }

  return matrix;
}
