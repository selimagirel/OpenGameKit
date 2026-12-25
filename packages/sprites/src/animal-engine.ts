export type Point = { x: number; y: number };
export type Pose = number[];
export type Species = 'cat' | 'fox';

export const parents = [0, 0, 1, 1, 3, 4, 5, 1, 7, 8, 9, 0, 11, 12, 13, 0, 15, 16, 17];
export const animalParents = [...parents, 0, 19, 20, 21];

export const animalRest: Point[] = [
  [62, 66],
  [99, 65],
  [112, 58],
  [99, 66],
  [94, 78],
  [99, 90],
  [104, 91],
  [96, 66],
  [90, 78],
  [94, 90],
  [99, 91],
  [64, 66],
  [72, 78],
  [63, 90],
  [68, 91],
  [60, 66],
  [68, 78],
  [57, 90],
  [62, 91]
].map(([x, y]) => ({ x, y }));

export const span = 124;

const rest = (): Pose => Array(25).fill(0);
const clamp = (n: number, l = 0, h = 1) => Math.max(l, Math.min(h, n));
const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

function cycle(f: number, values: number[]): number {
  const n = values.length;
  const u = ((f % 1) + 1) % 1;
  const x = u * n;
  const i = Math.floor(x);
  const t = x - i;
  const s = t * t * (3 - 2 * t);
  return values[i % n] * (1 - s) + values[(i + 1) % n] * s;
}

export function solve(r: Point[], p: Pose, h: number): Point[] {
  const xy = [{ x: r[0].x + p[0] * h, y: r[0].y + p[1] * h }];
  for (let i = 1; i < r.length; i++) {
    const j = parents[i];
    const a = r[i].x - r[j].x;
    const b = r[i].y - r[j].y;
    const t = i === 1 ? p[19] : [3, 7, 11, 15].includes(i) ? p[19] + p[i] : p[i];
    xy.push({
      x: xy[j].x + a * Math.cos(t) - b * Math.sin(t),
      y: xy[j].y + a * Math.sin(t) + b * Math.cos(t)
    });
  }
  return xy;
}

function reach(r: Point[], p: Pose, elbow: number, dx: number, dy: number, bend: number) {
  const sh = elbow - 1;
  const wr = elbow + 1;
  const l1 = distance(r[sh], r[elbow]);
  const l2 = distance(r[elbow], r[wr]);
  const d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx);
  const c1 = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const a1 = base - bend * Math.acos(c1);
  const ex = Math.cos(a1) * l1;
  const ey = Math.sin(a1) * l1;
  const a2 = Math.atan2(dy - ey, dx - ex);
  p[elbow] = a1 - angle(r[sh], r[elbow]) - p[19];
  p[wr] = a2 - angle(r[elbow], r[wr]);
}

export function animalPoints(r: Point[], p: Pose): Point[] {
  const q = solve(r, p, span);
  for (let i = 19; i < 23; i++) {
    const a = q[animalParents[i]];
    const t = p[i + 2] ?? 0;
    q.push({ x: a.x - 11 * Math.cos(t), y: a.y - 11 * Math.sin(t) });
  }
  return q;
}

export function animalPose(name: string, f: number): Pose {
  const t = f * 2 * Math.PI;
  const p = rest();
  const run = name === 'Run';
  const walk = name === 'Walk';
  const jump = name === 'Jump';
  const pounce = name === 'Pounce';
  const air = jump || pounce ? cycle(f, [0, 0, 0, 0.15, 0.63, 0.92, 1, 0.87, 0.51, 0.06, 0, 0]) : 0;
  const coil = jump || pounce ? cycle(f, [0, 0.45, 1, 0, 0, 0, 0, 0, 0, 0.9, 0.5, 0]) : 0;
  p[20] = t;
  const rise = run ? cycle(f, [1, 4, -2, -6, -5, -2, 1, 3]) : 0;
  const tilt = run ? cycle(f, [0, -0.1, -0.12, 0, 0.13, 0.1, 0, -0.03]) : 0;
  p[0] = (pounce ? cycle(f, [0, -3, -7, -3, 5, 13, 16, 14, 11, 8, 5, 2]) : 0) / span;
  p[1] =
    (run ? rise : walk ? 1.35 + 1.2 * Math.sin(2 * t) : 2 + Math.sin(t) + 7 * coil - (jump ? 31 : 15) * air) /
    span;
  p[19] =
    tilt +
    (walk ? 0.04 * Math.cos(2 * t) : 0.026 * Math.sin(t - 1.1)) +
    0.075 * coil -
    0.32 * Math.sin(t - Math.PI * 0.85) * air;
  p[2] = 0.07 * Math.sin(t - 0.7) - 0.08 * air + 0.12 * coil;
  const q = solve(animalRest, p, span);
  for (const [leg, i] of [4, 8, 12, 16].entries()) {
    const front = leg < 2;
    const near = leg % 2 === 0;
    let x = front ? 0 : -2;
    let lift = 0;
    let curl = 0;
    if (walk) {
      const s = f + (near ? 0 : 0.5) + (front ? 0 : 0.21);
      x += cycle(s, [10, 7, 3, -1, -5, -9, -11, -6, 3, 9]);
      lift = cycle(s, [0, 0, 0, 0, 0, 0, 2, 7, 6, 2]);
      curl = cycle(s, [0, 0, 0, 0, 0, 0, 0.45, 0.77, 0.15, 0]);
    } else if (run) {
      const s = f + (near ? 0 : 0.09);
      x += cycle(s, front ? [-12, -7, 5, 16, 20, 11, 3, -6] : [13, 5, -7, -20, -23, -14, 0, 11]);
      lift = cycle(s, front ? [7, 13, 15, 12, 3, 0, 0, 1] : [2, 0, 0, 6, 12, 13, 11, 8]);
      curl = cycle(s, front ? [1.1, 1.4, 0.8, 0, 0, 0, 0, 0.2] : [0, 0, 0, 0.6, 1.2, 0.9, 0.5, 0.2]);
    } else if (jump || pounce) {
      x += air * (front ? 18 : -17) * (near ? 1 : 0.62);
      lift = air * (front ? 10 : 6) + (near ? 0 : 2) * air;
      curl = air * (front ? 0.25 : 0.75);
    }
    const ground = 90 - (jump ? 31 : 15) * air;
    reach(animalRest, p, i, x, ground - q[i - 1].y - lift, front ? 1 : -1);
    p[i + 2] = curl;
  }
  for (let i = 0; i < 4; i++) {
    p[21 + i] =
      (run
        ? 0.12 + 0.34 * Math.sin(t - 1.25 - i * 0.65)
        : 0.45 + 0.35 * Math.sin(t - i * 0.53) + 0.32 * Math.sin(i * 1.72 + 0.3 * t) * air) +
      (run ? 0 : 0.36 * Math.sin(i * 1.6)) +
      0.16 * coil;
  }
  return p;
}

export function paintAnimal(
  ctx: CanvasRenderingContext2D,
  species: Species,
  q: Point[],
  phase: number,
  scale: number,
  ox: number,
  oy: number,
  paletteOverride?: string[]
) {
  const tile = globalThis.document.createElement('canvas');
  tile.width = tile.height = 160;
  const c = tile.getContext('2d')!;
  c.clearRect(0, 0, 160, 160);
  const fox = species === 'fox';
  const [ink, shade, body, light, rim, mask, eye] =
    paletteOverride && paletteOverride.length >= 7
      ? paletteOverride
      : fox
        ? ['#271b32', '#8d392d', '#e36229', '#ff993c', '#ffcc64', '#ffe2af', '#30203c']
        : ['#100e22', '#231d3e', '#352d55', '#4c517f', '#7196b3', '#86c9cf', '#61ffdb'];
  const a = q[0];
  const b = q[1];
  const head = q[2];
  const rotate = angle(b, head) - angle(animalRest[1], animalRest[2]);
  const point = (x: number, y: number) => ({
    x: head.x + x * Math.cos(rotate) - y * Math.sin(rotate),
    y: head.y + x * Math.sin(rotate) + y * Math.cos(rotate)
  });
  const gx = Math.round(a.x) - 80;
  const gy = Math.round(a.y) - 80;
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x - gx), Math.round(y - gy), w, h);
  };
  function oval(p: Point, rx: number, ry: number, col: string) {
    for (let j = -ry; j <= ry; j++) {
      const k = Math.round(rx * Math.sqrt(1 - (j * j) / (ry + 0.35) ** 2));
      box(p.x - k, p.y + j, k * 2 + 1, 1, col);
    }
  }
  function stroke(p1: Point, p2: Point, r: number, s: number, col: string) {
    const n = Math.max(1, Math.ceil(Math.hypot(p1.x - p2.x, p1.y - p2.y)));
    for (let j = 0; j <= n; j++) {
      const u = j / n;
      const w = Math.round(r + (s - r) * u);
      box(p1.x + (p2.x - p1.x) * u - w, p1.y + (p2.y - p1.y) * u - w, 2 * w + 1, 2 * w + 1, col);
    }
  }
  function leg(i: number, near: boolean) {
    const k = q[i];
    const ankle = q[i + 1];
    const toe = q[i + 2];
    const start = q[i - 1];
    const fur = near ? body : shade;
    stroke(start, k, i >= 12 ? 7 : 5, 3, ink);
    stroke(k, ankle, 3, 2, ink);
    stroke(ankle, toe, 2, 2, ink);
    stroke(start, k, i >= 12 ? 6 : 4, 2, fur);
    stroke(k, ankle, 2, 1, fox ? ink : fur);
    stroke(ankle, toe, 1, 1, fox ? shade : near ? light : body);
    if (near) box(toe.x, toe.y - 1, 2, 2, fox ? mask : rim);
  }
  leg(8, false);
  leg(16, false);
  const widths = fox ? [3, 6, 7, 5, 1] : [3, 2, 2, 2, 1];
  for (const outline of [1, 0]) {
    for (let i = 19; i < 23; i++) {
      stroke(
        q[animalParents[i]],
        q[i],
        widths[i - 19] + outline,
        widths[i - 18] + outline,
        outline ? ink : fox && i === 22 ? mask : i === 21 ? light : body
      );
    }
  }
  if (!fox) box(q[22].x - 1, q[22].y - 1, 3, 3, mask);
  const spine = (u: number) => ({
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u - 3.5 * Math.sin(Math.PI * u)
  });
  for (const o of [1, 0]) {
    for (let j = 0; j <= 9; j++) {
      const u = j / 9;
      oval(spine(u), 10 + o, Math.round(10 - 2 * Math.sin(Math.PI * u) + Math.cos(u * 6)) + o, o ? ink : body);
    }
    stroke(b, head, 8 + o, 7 + o, o ? ink : body);
  }
  leg(12, true);
  leg(4, true);
  oval(a, 9, 9, body);
  oval(b, 8, 9, body);
  for (let i = 0; i < 7; i++) {
    const pt = spine(i / 7);
    box(pt.x - 2, pt.y - 9, 6, 2, light);
    if (i % 2 === 0) box(pt.x + 1, pt.y - 8, 3, 4, fox ? light : rim);
  }
  box(a.x - 7, a.y - 8, 5, 2, rim);
  oval({ x: b.x + 4, y: b.y + 1 }, 3, 5, fox ? mask : light);
  for (const side of [-1, 1]) {
    const start = point(side * 5, -5);
    const tip = point(side * 7 - 1, fox ? -17 : -14);
    stroke(start, tip, 5, 0, ink);
    stroke(start, point(side * 7 - 1, fox ? -14 : -11), 4, 0, body);
    stroke(point(side * 5, -6), point(side * 7 - 1, fox ? -12 : -10), 2, 0, fox ? shade : rim);
  }
  oval(head, 11, 9, ink);
  oval(head, 10, 8, body);
  oval(point(fox ? 9 : 7, 3), fox ? 7 : 4, 3, ink);
  oval(point(fox ? 9 : 7, 3), fox ? 6 : 4, 2, fox ? mask : light);
  oval(point(fox ? 15 : 11, 1), 1, 1, ink);
  oval(point(-3, -5), 5, 1, light);
  oval(point(-5, 2), 2, 1, fox ? mask : rim);
  const e = point(5, -1);
  box(e.x - 2, e.y - 2, 5, 5, ink);
  if (Math.cos(phase - 4.5) < 0.995) {
    box(e.x - 1, e.y - 2, 3, 4, eye);
    box(e.x - 1, e.y - 2, 2, 1, '#efffff');
  } else box(e.x - 2, e.y - 1, 5, 2, body);
  const x = Math.round(ox + gx * scale);
  const y = Math.round(oy + gy * scale);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tile, x, y, 160 * scale, 160 * scale);
  ctx.restore();
}
