// Money OS — IITD Edition (v4)
// Zero-dependency ISO/IEC 18004 Byte-Mode QR Code SVG Generator (Versions 1–12, EC Level L)

// [totalDataCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data]
const EC_TABLES_L = {
  1: [19, 7, 1, 19, 0, 0],
  2: [34, 10, 1, 34, 0, 0],
  3: [55, 15, 1, 55, 0, 0],
  4: [80, 20, 1, 80, 0, 0],
  5: [108, 26, 1, 108, 0, 0],
  6: [136, 18, 2, 68, 0, 0],
  7: [156, 20, 2, 78, 0, 0],
  8: [194, 24, 2, 97, 0, 0],
  9: [232, 30, 2, 116, 0, 0],
  10: [274, 18, 2, 68, 2, 69],
  11: [324, 20, 4, 81, 0, 0],
  12: [370, 24, 2, 92, 2, 93],
};

const ALIGNMENT_CENTERS = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
  11: [6, 30, 54],
  12: [6, 32, 58],
};

// GF(256) with primitive polynomial 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecLen) {
  let poly = [1];
  for (let i = 0; i < ecLen; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEC(dataBytes, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < dataBytes.length; i += 1) {
    const factor = dataBytes[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j += 1) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return Array.from(rem);
}

function pickVersion(byteLen) {
  for (let v = 1; v <= 12; v += 1) {
    const totalData = EC_TABLES_L[v][0];
    const ccBits = v <= 9 ? 8 : 16;
    const totalBitsNeeded = 4 + ccBits + byteLen * 8;
    if (totalBitsNeeded <= totalData * 8) return v;
  }
  throw new Error(`QR payload too large (${byteLen} bytes; max 367 bytes at Version 12-L).`);
}

function buildCodewords(bytes, version) {
  const [totalData, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] = EC_TABLES_L[version];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };

  // Byte mode indicator (0100) + character count
  pushBits(0b0100, 4);
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (let i = 0; i < bytes.length; i += 1) {
    pushBits(bytes[i], 8);
  }

  // Terminator (up to 4 zero bits)
  const capBits = totalData * 8;
  const termLen = Math.min(4, capBits - bits.length);
  for (let i = 0; i < termLen; i += 1) bits.push(0);

  // Align to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  // Pack bytes + alternating pad bytes (0xEC, 0x11)
  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j += 1) b = (b << 1) | bits[i + j];
    data.push(b);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (data.length < totalData) {
    data.push(padBytes[padIdx % 2]);
    padIdx += 1;
  }

  // Split into RS blocks & compute EC codewords
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let b = 0; b < g1Blocks; b += 1) {
    const slice = data.slice(offset, offset + g1Data);
    offset += g1Data;
    dataBlocks.push(slice);
    ecBlocks.push(rsComputeEC(slice, ecPerBlock));
  }
  for (let b = 0; b < g2Blocks; b += 1) {
    const slice = data.slice(offset, offset + g2Data);
    offset += g2Data;
    dataBlocks.push(slice);
    ecBlocks.push(rsComputeEC(slice, ecPerBlock));
  }

  // Interleave data codewords, then EC codewords
  const out = [];
  const maxDataLen = Math.max(g1Data, g2Data);
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const blk of dataBlocks) {
      if (i < blk.length) out.push(blk[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i += 1) {
    for (const blk of ecBlocks) {
      if (i < blk.length) out.push(blk[i]);
    }
  }
  return out;
}

function computeFormatBits(mask) {
  // EC Level L = 0b01
  const data5 = (0b01 << 3) | (mask & 7);
  let rem = data5 << 10;
  for (let i = 4; i >= 0; i -= 1) {
    if ((rem >> (i + 10)) & 1) rem ^= 0x537 << i;
  }
  return ((data5 << 10) | rem) ^ 0x5412;
}

function computeVersionBits(version) {
  let rem = version << 12;
  for (let i = 5; i >= 0; i -= 1) {
    if ((rem >> (i + 12)) & 1) rem ^= 0x1f25 << i;
  }
  return (version << 12) | rem;
}

function createEmptyGrid(size, fill = 0) {
  return Array.from({ length: size }, () => new Uint8Array(size).fill(fill));
}

function placeFunctionPatterns(matrix, isFunc, version) {
  const size = matrix.length;
  const setFunc = (r, c, val) => {
    matrix[r][c] = val ? 1 : 0;
    isFunc[r][c] = 1;
  };

  // Finder patterns + white separators
  const drawFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        if (!inOuter) {
          setFunc(r, c, 0);
        } else {
          const border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const center = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, border || center ? 1 : 0);
        }
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0 ? 1 : 0);
    if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0 ? 1 : 0);
  }

  // Alignment patterns (v2–v12) — skip only the 3 finder-pattern corners (NOT timing line!)
  const centers = ALIGNMENT_CENTERS[version];
  for (const r0 of centers) {
    for (const c0 of centers) {
      const inFinderCorner =
        (r0 <= 7 && c0 <= 7) ||
        (r0 <= 7 && c0 >= size - 8) ||
        (r0 >= size - 8 && c0 <= 7);
      if (inFinderCorner) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(r0 + dr, c0 + dc, dark ? 1 : 0);
        }
      }
    }
  }

  // Dark module
  setFunc(4 * version + 9, 8, 1);

  // Reserve format info cells
  for (let i = 0; i <= 8; i += 1) {
    if (!isFunc[8][i]) setFunc(8, i, 0);
    if (!isFunc[i][8]) setFunc(i, 8, 0);
  }
  for (let i = 0; i < 8; i += 1) {
    if (!isFunc[8][size - 1 - i]) setFunc(8, size - 1 - i, 0);
  }
  for (let i = 0; i < 7; i += 1) {
    if (!isFunc[size - 1 - i][8]) setFunc(size - 1 - i, 8, 0);
  }

  // Version information (v7–v12)
  if (version >= 7) {
    const vBits = computeVersionBits(version);
    for (let i = 0; i < 18; i += 1) {
      const bit = (vBits >> i) & 1;
      const a = Math.floor(i / 3);
      const b = i % 3;
      setFunc(size - 11 + b, a, bit);
      setFunc(a, size - 11 + b, bit);
    }
  }
}

function writeFormatInfo(matrix, mask) {
  const size = matrix.length;
  const bits = computeFormatBits(mask);
  const getBit = (idx) => (bits >> idx) & 1;

  // Top-left copy (MSB at (8,0) -> LSB at (0,8))
  matrix[8][0] = getBit(14);
  matrix[8][1] = getBit(13);
  matrix[8][2] = getBit(12);
  matrix[8][3] = getBit(11);
  matrix[8][4] = getBit(10);
  matrix[8][5] = getBit(9);
  matrix[8][7] = getBit(8);
  matrix[8][8] = getBit(7);
  matrix[7][8] = getBit(6);
  matrix[5][8] = getBit(5);
  matrix[4][8] = getBit(4);
  matrix[3][8] = getBit(3);
  matrix[2][8] = getBit(2);
  matrix[1][8] = getBit(1);
  matrix[0][8] = getBit(0);

  // Split copy: bottom-left (14..8) + top-right (7..0)
  for (let i = 0; i < 7; i += 1) {
    matrix[size - 1 - i][8] = getBit(14 - i);
  }
  for (let i = 0; i < 8; i += 1) {
    matrix[8][size - 8 + i] = getBit(7 - i);
  }
}

function placeDataBits(matrix, isFunc, codewords) {
  const size = matrix.length;
  const totalBits = codewords.length * 8;
  let bitIdx = 0;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // skip vertical timing column
    for (let vert = 0; vert < size; vert += 1) {
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j += 1) {
        const c = right - j;
        if (!isFunc[r][c]) {
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
            bitIdx += 1;
          }
          matrix[r][c] = bit;
        }
      }
    }
    upward = !upward;
  }
}

function shouldFlip(mask, r, c) {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function evaluatePenalty(matrix) {
  const size = matrix.length;
  let penalty = 0;

  // Rule 1: 5+ consecutive same color in rows and columns
  const scoreLine = (getter) => {
    let runColor = getter(0);
    let runLen = 1;
    for (let i = 1; i < size; i += 1) {
      const val = getter(i);
      if (val === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = val;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  };
  for (let r = 0; r < size; r += 1) scoreLine((i) => matrix[r][i]);
  for (let c = 0; c < size; c += 1) scoreLine((i) => matrix[i][c]);

  // Rule 2: 2x2 same-color blocks
  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const v = matrix[r][c];
      if (v === matrix[r][c + 1] && v === matrix[r + 1][c] && v === matrix[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // Rule 3: Finder-like 1:1:3:1:1 patterns next to 4 light modules
  const matchPattern = (getter, start) => {
    let a = 0;
    let b = 0;
    for (let k = 0; k < 11; k += 1) {
      const bit = getter(start + k);
      a = (a << 1) | bit;
      b = (b << 1) | bit;
    }
    return a === 0b10111010000 || b === 0b00001011101;
  };
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c <= size - 11; c += 1) {
      if (matchPattern((i) => matrix[r][i], c)) penalty += 40;
    }
  }
  for (let c = 0; c < size; c += 1) {
    for (let r = 0; r <= size - 11; r += 1) {
      if (matchPattern((i) => matrix[i][c], r)) penalty += 40;
    }
  }

  // Rule 4: Dark/light ratio balance
  let dark = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) dark += matrix[r][c];
  }
  const pct = (dark * 100) / (size * size);
  penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;

  return penalty;
}

export function generateQRMatrix(text) {
  const bytes = new TextEncoder().encode(String(text ?? ''));
  const version = pickVersion(bytes.length);
  const size = 17 + version * 4;
  const codewords = buildCodewords(bytes, version);

  const base = createEmptyGrid(size, 0);
  const isFunc = createEmptyGrid(size, 0);
  placeFunctionPatterns(base, isFunc, version);
  placeDataBits(base, isFunc, codewords);

  let bestMatrix = null;
  let bestPenalty = Infinity;
  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = base.map((row) => new Uint8Array(row));
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!isFunc[r][c] && shouldFlip(mask, r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    writeFormatInfo(candidate, mask);
    const score = evaluatePenalty(candidate);
    if (score < bestPenalty) {
      bestPenalty = score;
      bestMatrix = candidate;
    }
  }

  return bestMatrix.map((row) => Array.from(row));
}

export function renderQRSVG(text, size = 220) {
  const matrix = generateQRMatrix(text);
  const count = matrix.length;
  const quiet = 4;
  const total = count + quiet * 2;
  const pxSize = Math.max(80, Math.round(Number(size) || 220));

  const parts = [];
  for (let r = 0; r < count; r += 1) {
    const row = matrix[r];
    let c = 0;
    while (c < count) {
      if (row[c] === 1) {
        let len = 1;
        while (c + len < count && row[c + len] === 1) len += 1;
        parts.push(`M${c + quiet},${r + quiet}h${len}v1h-${len}z`);
        c += len;
      } else {
        c += 1;
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${pxSize}" height="${pxSize}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="${total}" height="${total}" fill="#FFFFFF"/><path d="${parts.join('')}" fill="#141413"/></svg>`;
}
