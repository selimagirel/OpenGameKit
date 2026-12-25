import { deflateSync, inflateSync } from 'node:zlib';

const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crc, false);
  return out;
}

export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export function encodePng(width: number, height: number, rgba: Uint8Array | Uint8ClampedArray): Uint8Array {
  if (width <= 0 || height <= 0) throw new Error(`Invalid PNG dimensions: ${width}x${height}`);
  if (rgba.length < width * height * 4) {
    throw new Error(`RGBA buffer too small (${rgba.length} < ${width * height * 4})`);
  }
  const ihdr = new Uint8Array(13);
  const iv = new DataView(ihdr.buffer);
  iv.setUint32(0, width, false);
  iv.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter: None
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), rowStart + 1);
  }
  const compressed = deflateSync(raw, { level: 6 });

  const cIhdr = makeChunk('IHDR', ihdr);
  const cIdat = makeChunk('IDAT', new Uint8Array(compressed));
  const cIend = makeChunk('IEND', new Uint8Array(0));

  const total = PNG_SIGNATURE.length + cIhdr.length + cIdat.length + cIend.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of [PNG_SIGNATURE, cIhdr, cIdat, cIend]) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

export function decodePng(pngBytes: Uint8Array): RgbaImage {
  for (let i = 0; i < 8; i++) {
    if (pngBytes[i] !== PNG_SIGNATURE[i]) throw new Error('Invalid PNG signature');
  }
  const view = new DataView(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength);
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 8;
  let colorType = 6;
  let palette: Uint8Array | null = null;
  let trns: Uint8Array | null = null;
  const idatParts: Uint8Array[] = [];

  while (offset + 8 <= pngBytes.length) {
    const length = view.getUint32(offset, false);
    const type = String.fromCharCode(
      pngBytes[offset + 4],
      pngBytes[offset + 5],
      pngBytes[offset + 6],
      pngBytes[offset + 7]
    );
    const chunkData = pngBytes.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      const cv = new DataView(chunkData.buffer, chunkData.byteOffset, chunkData.byteLength);
      width = cv.getUint32(0, false);
      height = cv.getUint32(4, false);
      bitDepth = chunkData[8];
      colorType = chunkData[9];
      if (chunkData[12] !== 0) throw new Error('Interlaced PNG is not supported');
    } else if (type === 'PLTE') {
      palette = chunkData;
    } else if (type === 'tRNS') {
      trns = chunkData;
    } else if (type === 'IDAT') {
      idatParts.push(chunkData);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }

  const totalIdat = idatParts.reduce((s, p) => s + p.length, 0);
  const idat = new Uint8Array(totalIdat);
  let pos = 0;
  for (const part of idatParts) {
    idat.set(part, pos);
    pos += part.length;
  }

  const inflated = new Uint8Array(inflateSync(idat));
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : 1;
  const bpp = Math.max(1, Math.ceil((channels * bitDepth) / 8));
  const rowBytes = Math.ceil((width * channels * bitDepth) / 8);
  const recon = new Uint8Array(height * rowBytes);

  for (let y = 0; y < height; y++) {
    const srcRow = y * (rowBytes + 1);
    const filter = inflated[srcRow];
    const dstRow = y * rowBytes;
    const prevRow = (y - 1) * rowBytes;
    for (let x = 0; x < rowBytes; x++) {
      const raw = inflated[srcRow + 1 + x];
      const left = x >= bpp ? recon[dstRow + x - bpp] : 0;
      const up = y > 0 ? recon[prevRow + x] : 0;
      const upLeft = y > 0 && x >= bpp ? recon[prevRow + x - bpp] : 0;
      let val = raw;
      if (filter === 1) val = (raw + left) & 0xff;
      else if (filter === 2) val = (raw + up) & 0xff;
      else if (filter === 3) val = (raw + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) val = (raw + paethPredictor(left, up, upLeft)) & 0xff;
      recon[dstRow + x] = val;
    }
  }

  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowBytes;
    for (let x = 0; x < width; x++) {
      const outIdx = (y * width + x) * 4;
      if (colorType === 6 && bitDepth === 8) {
        const s = rowOffset + x * 4;
        rgba[outIdx] = recon[s];
        rgba[outIdx + 1] = recon[s + 1];
        rgba[outIdx + 2] = recon[s + 2];
        rgba[outIdx + 3] = recon[s + 3];
      } else if (colorType === 2 && bitDepth === 8) {
        const s = rowOffset + x * 3;
        rgba[outIdx] = recon[s];
        rgba[outIdx + 1] = recon[s + 1];
        rgba[outIdx + 2] = recon[s + 2];
        rgba[outIdx + 3] = 255;
      } else if (colorType === 3 && palette) {
        let idx = 0;
        if (bitDepth === 8) idx = recon[rowOffset + x];
        else if (bitDepth === 4) {
          const b = recon[rowOffset + (x >> 1)];
          idx = x & 1 ? b & 0x0f : b >> 4;
        } else if (bitDepth === 2) {
          const b = recon[rowOffset + (x >> 2)];
          idx = (b >> (6 - (x & 3) * 2)) & 0x03;
        } else if (bitDepth === 1) {
          const b = recon[rowOffset + (x >> 3)];
          idx = (b >> (7 - (x & 7))) & 0x01;
        }
        rgba[outIdx] = palette[idx * 3] ?? 0;
        rgba[outIdx + 1] = palette[idx * 3 + 1] ?? 0;
        rgba[outIdx + 2] = palette[idx * 3 + 2] ?? 0;
        rgba[outIdx + 3] = trns && idx < trns.length ? trns[idx] : 255;
      } else if (colorType === 4 && bitDepth === 8) {
        const s = rowOffset + x * 2;
        rgba[outIdx] = rgba[outIdx + 1] = rgba[outIdx + 2] = recon[s];
        rgba[outIdx + 3] = recon[s + 1];
      } else if (colorType === 0 && bitDepth === 8) {
        const g = recon[rowOffset + x];
        rgba[outIdx] = rgba[outIdx + 1] = rgba[outIdx + 2] = g;
        rgba[outIdx + 3] = 255;
      }
    }
  }

  return { width, height, data: rgba };
}
