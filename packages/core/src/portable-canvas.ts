import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from './png.ts';

export class PortableImageData {
  width: number;
  height: number;
  data: Uint8ClampedArray;

  constructor(dataOrWidth: Uint8ClampedArray | number, widthOrHeight: number, maybeHeight?: number) {
    if (typeof dataOrWidth === 'number') {
      this.width = Math.max(1, Math.floor(dataOrWidth));
      this.height = Math.max(1, Math.floor(widthOrHeight));
      this.data = new Uint8ClampedArray(this.width * this.height * 4);
    } else {
      this.data = dataOrWidth;
      this.width = Math.max(1, Math.floor(widthOrHeight));
      this.height = Math.max(1, Math.floor(maybeHeight ?? dataOrWidth.length / (4 * this.width)));
    }
  }
}

const NAMED_COLORS: Record<string, [number, number, number, number]> = {
  transparent: [0, 0, 0, 0],
  black: [0, 0, 0, 255],
  white: [255, 255, 255, 255],
  red: [255, 0, 0, 255],
  green: [0, 128, 0, 255],
  blue: [0, 0, 255, 255]
};

export function parseCssColor(input: unknown): [number, number, number, number] {
  if (typeof input !== 'string') return [0, 0, 0, 255];
  const s = input.trim().toLowerCase();
  if (NAMED_COLORS[s]) return NAMED_COLORS[s];
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
        255
      ];
    }
    if (hex.length === 4) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
        parseInt(hex[3] + hex[3], 16)
      ];
    }
    if (hex.length === 6) {
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
        255
      ];
    }
    if (hex.length === 8) {
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
        parseInt(hex.slice(6, 8), 16)
      ];
    }
  }
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/.exec(s);
  if (rgb) {
    return [
      Math.max(0, Math.min(255, Math.round(Number(rgb[1])))),
      Math.max(0, Math.min(255, Math.round(Number(rgb[2])))),
      Math.max(0, Math.min(255, Math.round(Number(rgb[3])))),
      rgb[4] !== undefined ? Math.max(0, Math.min(255, Math.round(Number(rgb[4]) * 255))) : 255
    ];
  }
  return [0, 0, 0, 255];
}

class PortableGradient {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  stops: { offset: number; color: [number, number, number, number] }[] = [];

  constructor(x0: number, y0: number, x1: number, y1: number) {
    this.x0 = x0;
    this.y0 = y0;
    this.x1 = x1;
    this.y1 = y1;
  }

  addColorStop(offset: number, color: string) {
    this.stops.push({ offset: Math.max(0, Math.min(1, offset)), color: parseCssColor(color) });
    this.stops.sort((a, b) => a.offset - b.offset);
  }

  sample(px: number, py: number): [number, number, number, number] {
    if (!this.stops.length) return [0, 0, 0, 255];
    if (this.stops.length === 1) return this.stops[0].color;
    const dx = this.x1 - this.x0;
    const dy = this.y1 - this.y0;
    const denom = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - this.x0) * dx + (py - this.y0) * dy) / denom));
    let left = this.stops[0];
    let right = this.stops[this.stops.length - 1];
    for (let i = 0; i < this.stops.length - 1; i++) {
      if (t >= this.stops[i].offset && t <= this.stops[i + 1].offset) {
        left = this.stops[i];
        right = this.stops[i + 1];
        break;
      }
    }
    const span = right.offset - left.offset || 1;
    const f = Math.max(0, Math.min(1, (t - left.offset) / span));
    return [
      Math.round(left.color[0] + (right.color[0] - left.color[0]) * f),
      Math.round(left.color[1] + (right.color[1] - left.color[1]) * f),
      Math.round(left.color[2] + (right.color[2] - left.color[2]) * f),
      Math.round(left.color[3] + (right.color[3] - left.color[3]) * f)
    ];
  }
}

type Matrix2D = [number, number, number, number, number, number]; // a, b, c, d, e, f
type ClipBox = { x0: number; y0: number; x1: number; y1: number } | null;

interface ContextState {
  m: Matrix2D;
  globalAlpha: number;
  fillStyle: string | PortableGradient;
  strokeStyle: string | PortableGradient;
  imageSmoothingEnabled: boolean;
  clipBox: ClipBox;
}

function multiplyMatrix(m1: Matrix2D, m2: Matrix2D): Matrix2D {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
  ];
}

function transformPoint(m: Matrix2D, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function invertMatrix(m: Matrix2D): Matrix2D | null {
  const det = m[0] * m[3] - m[1] * m[2];
  if (Math.abs(det) < 1e-10) return null;
  const invDet = 1 / det;
  return [
    m[3] * invDet,
    -m[1] * invDet,
    -m[2] * invDet,
    m[0] * invDet,
    (m[2] * m[5] - m[3] * m[4]) * invDet,
    (m[1] * m[4] - m[0] * m[5]) * invDet
  ];
}

export class PortableContext2D {
  canvas: PortableCanvas;
  globalAlpha = 1;
  fillStyle: string | PortableGradient = '#000000';
  strokeStyle: string | PortableGradient = '#000000';
  imageSmoothingEnabled = false;
  lineWidth = 1;
  font = '10px monospace';

  private m: Matrix2D = [1, 0, 0, 1, 0, 0];
  private clipBox: ClipBox = null;
  private stack: ContextState[] = [];
  private pathRects: { x: number; y: number; w: number; h: number }[] = [];
  private pathPoints: [number, number][] = [];

  constructor(canvas: PortableCanvas) {
    this.canvas = canvas;
  }

  save() {
    this.stack.push({
      m: [...this.m] as Matrix2D,
      globalAlpha: this.globalAlpha,
      fillStyle: this.fillStyle,
      strokeStyle: this.strokeStyle,
      imageSmoothingEnabled: this.imageSmoothingEnabled,
      clipBox: this.clipBox ? { ...this.clipBox } : null
    });
  }

  restore() {
    const prev = this.stack.pop();
    if (!prev) return;
    this.m = prev.m;
    this.globalAlpha = prev.globalAlpha;
    this.fillStyle = prev.fillStyle;
    this.strokeStyle = prev.strokeStyle;
    this.imageSmoothingEnabled = prev.imageSmoothingEnabled;
    this.clipBox = prev.clipBox;
  }

  resetTransform() {
    this.m = [1, 0, 0, 1, 0, 0];
  }

  setTransform(a: number, b: number, c: number, d: number, e: number, f: number) {
    this.m = [a, b, c, d, e, f];
  }

  translate(tx: number, ty: number) {
    this.m = multiplyMatrix(this.m, [1, 0, 0, 1, tx, ty]);
  }

  scale(sx: number, sy: number) {
    this.m = multiplyMatrix(this.m, [sx, 0, 0, sy, 0, 0]);
  }

  rotate(angle: number) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    this.m = multiplyMatrix(this.m, [c, s, -s, c, 0, 0]);
  }

  createLinearGradient(x0: number, y0: number, x1: number, y1: number) {
    return new PortableGradient(x0, y0, x1, y1);
  }

  beginPath() {
    this.pathRects = [];
    this.pathPoints = [];
  }

  closePath() {}

  moveTo(x: number, y: number) {
    this.pathPoints.push(transformPoint(this.m, x, y));
  }

  lineTo(x: number, y: number) {
    this.pathPoints.push(transformPoint(this.m, x, y));
  }

  rect(x: number, y: number, w: number, h: number) {
    this.pathRects.push({ x, y, w, h });
  }

  clip() {
    if (!this.pathRects.length) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const r of this.pathRects) {
      for (const [cx, cy] of [
        [r.x, r.y],
        [r.x + r.w, r.y],
        [r.x, r.y + r.h],
        [r.x + r.w, r.y + r.h]
      ]) {
        const [tx, ty] = transformPoint(this.m, cx, cy);
        if (tx < minX) minX = tx;
        if (ty < minY) minY = ty;
        if (tx > maxX) maxX = tx;
        if (ty > maxY) maxY = ty;
      }
    }
    const next: ClipBox = {
      x0: Math.max(0, Math.floor(minX)),
      y0: Math.max(0, Math.floor(minY)),
      x1: Math.min(this.canvas.width, Math.ceil(maxX)),
      y1: Math.min(this.canvas.height, Math.ceil(maxY))
    };
    if (this.clipBox) {
      this.clipBox = {
        x0: Math.max(this.clipBox.x0, next.x0),
        y0: Math.max(this.clipBox.y0, next.y0),
        x1: Math.min(this.clipBox.x1, next.x1),
        y1: Math.min(this.clipBox.y1, next.y1)
      };
    } else {
      this.clipBox = next;
    }
  }

  fill() {
    for (const r of this.pathRects) {
      this.fillRect(r.x, r.y, r.w, r.h);
    }
    if (this.pathPoints.length >= 3) {
      let minY = Infinity;
      let maxY = -Infinity;
      for (const [, py] of this.pathPoints) {
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
      const y0 = Math.max(0, Math.floor(minY));
      const y1 = Math.min(this.canvas.height - 1, Math.ceil(maxY));
      for (let y = y0; y <= y1; y++) {
        const nodes: number[] = [];
        const py = y + 0.5;
        for (let i = 0, j = this.pathPoints.length - 1; i < this.pathPoints.length; j = i++) {
          const [xi, yi] = this.pathPoints[i];
          const [xj, yj] = this.pathPoints[j];
          if ((yi < py && yj >= py) || (yj < py && yi >= py)) {
            nodes.push(xi + ((py - yi) / (yj - yi)) * (xj - xi));
          }
        }
        nodes.sort((a, b) => a - b);
        for (let k = 0; k < nodes.length - 1; k += 2) {
          const xStart = Math.max(0, Math.round(nodes[k]));
          const xEnd = Math.min(this.canvas.width, Math.round(nodes[k + 1]));
          for (let x = xStart; x < xEnd; x++) this.blendPixel(x, y, this.resolveFill(x, y));
        }
      }
    }
  }

  stroke() {}

  private resolveFill(px: number, py: number): [number, number, number, number] {
    if (this.fillStyle instanceof PortableGradient) {
      return this.fillStyle.sample(px, py);
    }
    return parseCssColor(this.fillStyle);
  }

  private blendPixel(px: number, py: number, rgba: [number, number, number, number]) {
    if (px < 0 || py < 0 || px >= this.canvas.width || py >= this.canvas.height) return;
    if (this.clipBox) {
      if (px < this.clipBox.x0 || py < this.clipBox.y0 || px >= this.clipBox.x1 || py >= this.clipBox.y1) return;
    }
    const alpha = Math.max(0, Math.min(1, (rgba[3] / 255) * this.globalAlpha));
    if (alpha <= 0) return;
    const dst = this.canvas.data;
    const idx = (py * this.canvas.width + px) * 4;
    if (alpha >= 0.999 && dst[idx + 3] === 255) {
      dst[idx] = rgba[0];
      dst[idx + 1] = rgba[1];
      dst[idx + 2] = rgba[2];
      dst[idx + 3] = 255;
      return;
    }
    const dstA = dst[idx + 3] / 255;
    const outA = alpha + dstA * (1 - alpha);
    if (outA <= 0) return;
    dst[idx] = Math.round((rgba[0] * alpha + dst[idx] * dstA * (1 - alpha)) / outA);
    dst[idx + 1] = Math.round((rgba[1] * alpha + dst[idx + 1] * dstA * (1 - alpha)) / outA);
    dst[idx + 2] = Math.round((rgba[2] * alpha + dst[idx + 2] * dstA * (1 - alpha)) / outA);
    dst[idx + 3] = Math.round(outA * 255);
  }

  clearRect(x: number, y: number, w: number, h: number) {
    if (w <= 0 || h <= 0) return;
    if (
      this.m[0] === 1 &&
      this.m[1] === 0 &&
      this.m[2] === 0 &&
      this.m[3] === 1 &&
      this.m[4] === 0 &&
      this.m[5] === 0 &&
      x <= 0 &&
      y <= 0 &&
      w >= this.canvas.width &&
      h >= this.canvas.height &&
      !this.clipBox
    ) {
      this.canvas.data.fill(0);
      return;
    }
    const [x0f, y0f] = transformPoint(this.m, x, y);
    const [x1f, y1f] = transformPoint(this.m, x + w, y + h);
    const x0 = Math.max(this.clipBox?.x0 ?? 0, Math.round(Math.min(x0f, x1f)));
    const y0 = Math.max(this.clipBox?.y0 ?? 0, Math.round(Math.min(y0f, y1f)));
    const x1 = Math.min(this.clipBox?.x1 ?? this.canvas.width, Math.round(Math.max(x0f, x1f)));
    const y1 = Math.min(this.clipBox?.y1 ?? this.canvas.height, Math.round(Math.max(y0f, y1f)));
    const dst = this.canvas.data;
    const cw = this.canvas.width;
    for (let py = y0; py < y1; py++) {
      dst.fill(0, (py * cw + x0) * 4, (py * cw + x1) * 4);
    }
  }

  fillRect(x: number, y: number, w: number, h: number) {
    if (w === 0 || h === 0 || this.globalAlpha <= 0) return;
    const axisAligned = Math.abs(this.m[1]) < 1e-7 && Math.abs(this.m[2]) < 1e-7;
    if (axisAligned) {
      const [ax, ay] = transformPoint(this.m, x, y);
      const [bx, by] = transformPoint(this.m, x + w, y + h);
      const x0 = Math.max(this.clipBox?.x0 ?? 0, Math.round(Math.min(ax, bx)));
      const y0 = Math.max(this.clipBox?.y0 ?? 0, Math.round(Math.min(ay, by)));
      const x1 = Math.min(this.clipBox?.x1 ?? this.canvas.width, Math.round(Math.max(ax, bx)));
      const y1 = Math.min(this.clipBox?.y1 ?? this.canvas.height, Math.round(Math.max(ay, by)));
      const isGrad = this.fillStyle instanceof PortableGradient;
      const flat = isGrad ? null : parseCssColor(this.fillStyle);
      for (let py = y0; py < y1; py++) {
        for (let px = x0; px < x1; px++) {
          this.blendPixel(px, py, flat ?? this.resolveFill(px, py));
        }
      }
      return;
    }

    const inv = invertMatrix(this.m);
    if (!inv) return;
    const rx0 = Math.min(x, x + w);
    const ry0 = Math.min(y, y + h);
    const rx1 = Math.max(x, x + w);
    const ry1 = Math.max(y, y + h);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [cx, cy] of [
      [rx0, ry0],
      [rx1, ry0],
      [rx0, ry1],
      [rx1, ry1]
    ]) {
      const [tx, ty] = transformPoint(this.m, cx, cy);
      if (tx < minX) minX = tx;
      if (ty < minY) minY = ty;
      if (tx > maxX) maxX = tx;
      if (ty > maxY) maxY = ty;
    }
    const px0 = Math.max(this.clipBox?.x0 ?? 0, Math.floor(minX));
    const py0 = Math.max(this.clipBox?.y0 ?? 0, Math.floor(minY));
    const px1 = Math.min(this.clipBox?.x1 ?? this.canvas.width, Math.ceil(maxX));
    const py1 = Math.min(this.clipBox?.y1 ?? this.canvas.height, Math.ceil(maxY));
    for (let py = py0; py < py1; py++) {
      for (let px = px0; px < px1; px++) {
        const [lx, ly] = transformPoint(inv, px + 0.5, py + 0.5);
        if (lx >= rx0 && lx < rx1 && ly >= ry0 && ly < ry1) {
          this.blendPixel(px, py, this.resolveFill(px, py));
        }
      }
    }
  }

  strokeRect(x: number, y: number, w: number, h: number) {
    const prev = this.fillStyle;
    this.fillStyle = this.strokeStyle;
    this.fillRect(x, y, w, 1);
    this.fillRect(x, y + h - 1, w, 1);
    this.fillRect(x, y, 1, h);
    this.fillRect(x + w - 1, y, 1, h);
    this.fillStyle = prev;
  }

  createImageData(w: number, h: number) {
    return new PortableImageData(w, h);
  }

  getImageData(sx: number, sy: number, sw: number, sh: number) {
    const w = Math.max(1, Math.floor(sw));
    const h = Math.max(1, Math.floor(sh));
    const out = new PortableImageData(w, h);
    const ix = Math.floor(sx);
    const iy = Math.floor(sy);
    for (let y = 0; y < h; y++) {
      const py = iy + y;
      if (py < 0 || py >= this.canvas.height) continue;
      for (let x = 0; x < w; x++) {
        const px = ix + x;
        if (px < 0 || px >= this.canvas.width) continue;
        const sIdx = (py * this.canvas.width + px) * 4;
        const dIdx = (y * w + x) * 4;
        out.data[dIdx] = this.canvas.data[sIdx];
        out.data[dIdx + 1] = this.canvas.data[sIdx + 1];
        out.data[dIdx + 2] = this.canvas.data[sIdx + 2];
        out.data[dIdx + 3] = this.canvas.data[sIdx + 3];
      }
    }
    return out;
  }

  putImageData(im: PortableImageData, dx: number, dy: number) {
    const ix = Math.round(dx);
    const iy = Math.round(dy);
    for (let y = 0; y < im.height; y++) {
      const py = iy + y;
      if (py < 0 || py >= this.canvas.height) continue;
      for (let x = 0; x < im.width; x++) {
        const px = ix + x;
        if (px < 0 || px >= this.canvas.width) continue;
        const sIdx = (y * im.width + x) * 4;
        const dIdx = (py * this.canvas.width + px) * 4;
        this.canvas.data[dIdx] = im.data[sIdx];
        this.canvas.data[dIdx + 1] = im.data[sIdx + 1];
        this.canvas.data[dIdx + 2] = im.data[sIdx + 2];
        this.canvas.data[dIdx + 3] = im.data[sIdx + 3];
      }
    }
  }

  drawImage(
    img: PortableCanvas | PortableImage,
    a1: number,
    a2: number,
    a3?: number,
    a4?: number,
    a5?: number,
    a6?: number,
    a7?: number,
    a8?: number
  ) {
    const srcData = img.data;
    const srcW = img.width;
    const srcH = img.height;
    if (!srcData || srcW <= 0 || srcH <= 0) return;

    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;
    let dx = a1;
    let dy = a2;
    let dw = srcW;
    let dh = srcH;

    if (a5 !== undefined && a6 !== undefined && a7 !== undefined && a8 !== undefined) {
      sx = a1;
      sy = a2;
      sw = a3!;
      sh = a4!;
      dx = a5;
      dy = a6;
      dw = a7;
      dh = a8;
    } else if (a3 !== undefined && a4 !== undefined) {
      dw = a3;
      dh = a4;
    }
    if (sw === 0 || sh === 0 || dw === 0 || dh === 0) return;

    const inv = invertMatrix(this.m);
    if (!inv) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [cx, cy] of [
      [dx, dy],
      [dx + dw, dy],
      [dx, dy + dh],
      [dx + dw, dy + dh]
    ]) {
      const [tx, ty] = transformPoint(this.m, cx, cy);
      if (tx < minX) minX = tx;
      if (ty < minY) minY = ty;
      if (tx > maxX) maxX = tx;
      if (ty > maxY) maxY = ty;
    }
    const px0 = Math.max(this.clipBox?.x0 ?? 0, Math.floor(minX));
    const py0 = Math.max(this.clipBox?.y0 ?? 0, Math.floor(minY));
    const px1 = Math.min(this.clipBox?.x1 ?? this.canvas.width, Math.ceil(maxX));
    const py1 = Math.min(this.clipBox?.y1 ?? this.canvas.height, Math.ceil(maxY));

    const rx0 = Math.min(dx, dx + dw);
    const ry0 = Math.min(dy, dy + dh);
    const rx1 = Math.max(dx, dx + dw);
    const ry1 = Math.max(dy, dy + dh);

    for (let py = py0; py < py1; py++) {
      for (let px = px0; px < px1; px++) {
        const [lx, ly] = transformPoint(inv, px + 0.5, py + 0.5);
        if (lx < rx0 || lx >= rx1 || ly < ry0 || ly >= ry1) continue;
        const u = (lx - dx) / dw;
        const v = (ly - dy) / dh;
        const spx = Math.floor(sx + u * sw);
        const spy = Math.floor(sy + v * sh);
        if (spx < 0 || spx >= srcW || spy < 0 || spy >= srcH) continue;
        const sIdx = (spy * srcW + spx) * 4;
        const sa = srcData[sIdx + 3];
        if (sa === 0) continue;
        this.blendPixel(px, py, [srcData[sIdx], srcData[sIdx + 1], srcData[sIdx + 2], sa]);
      }
    }
  }
}

export class PortableCanvas {
  private _width: number;
  private _height: number;
  data: Uint8ClampedArray;
  private ctx: PortableContext2D;
  style: Record<string, string> = {};

  constructor(width = 128, height = 128) {
    this._width = Math.max(1, Math.floor(width));
    this._height = Math.max(1, Math.floor(height));
    this.data = new Uint8ClampedArray(this._width * this._height * 4);
    this.ctx = new PortableContext2D(this);
  }

  get width() {
    return this._width;
  }

  set width(v: number) {
    this._width = Math.max(1, Math.floor(v || 1));
    this.data = new Uint8ClampedArray(this._width * this._height * 4);
    this.ctx.resetTransform();
  }

  get height() {
    return this._height;
  }

  set height(v: number) {
    this._height = Math.max(1, Math.floor(v || 1));
    this.data = new Uint8ClampedArray(this._width * this._height * 4);
    this.ctx.resetTransform();
  }

  getContext(type: string): PortableContext2D | null {
    if (type === '2d') return this.ctx;
    return null;
  }

  toPngBytes(): Uint8Array {
    return encodePng(this._width, this._height, this.data);
  }

  toDataURL(): string {
    const bytes = this.toPngBytes();
    return `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`;
  }

  toBlob(cb: (blob: Blob) => void) {
    const bytes = this.toPngBytes();
    cb(new Blob([bytes], { type: 'image/png' }));
  }
}

export class PortableImage {
  width = 0;
  height = 0;
  data = new Uint8ClampedArray(0);
  private _src = '';
  onload: (() => void) | null = null;
  onerror: ((err: unknown) => void) | null = null;

  get src() {
    return this._src;
  }

  set src(value: string) {
    this._src = value;
    try {
      let bytes: Uint8Array;
      if (value.startsWith('data:image/png;base64,')) {
        bytes = new Uint8Array(Buffer.from(value.slice('data:image/png;base64,'.length), 'base64'));
      } else if (value.startsWith('file://')) {
        bytes = new Uint8Array(readFileSync(fileURLToPath(value)));
      } else {
        bytes = new Uint8Array(readFileSync(value));
      }
      const decoded = decodePng(bytes);
      this.width = decoded.width;
      this.height = decoded.height;
      this.data = decoded.data;
      if (this.onload) queueMicrotask(() => this.onload && this.onload());
    } catch (err) {
      if (this.onerror) queueMicrotask(() => this.onerror && this.onerror(err));
    }
  }

  async decode(): Promise<void> {
    if (this.width > 0 && this.height > 0) return;
    throw new Error(`Image failed to decode: ${this._src}`);
  }
}

export function createPortableCanvas(width = 128, height = 128): PortableCanvas {
  if (typeof globalThis.document !== 'undefined' && typeof (globalThis as Record<string, unknown>).window !== 'undefined') {
    const el = globalThis.document.createElement('canvas') as unknown as PortableCanvas;
    el.width = width;
    el.height = height;
    return el;
  }
  return new PortableCanvas(width, height);
}

export function installDomCanvasShim() {
  const g = globalThis as Record<string, unknown>;
  if (typeof g.window !== 'undefined' && typeof g.document !== 'undefined') return;
  if (!g.ImageData) g.ImageData = PortableImageData;
  if (!g.Image) g.Image = PortableImage;
  if (!g.document) {
    g.document = {
      createElement(tag: string) {
        if (tag === 'canvas') return new PortableCanvas(128, 128);
        return { style: {}, append() {}, setAttribute() {} };
      }
    };
  }
}

installDomCanvasShim();
