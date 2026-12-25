export function hashSeed(seed: string | number = 1): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (Math.imul(Math.trunc(seed) ^ 0x9e3779b9, 0x85ebca6b) >>> 0) || 1;
  }
  const str = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

export interface SeededRng {
  next(): number;
  float(min?: number, max?: number): number;
  int(min: number, maxInclusive: number): number;
  pick<T>(items: readonly T[]): T;
  chance(probability: number): boolean;
  fork(label: string | number): SeededRng;
}

export function createRng(seed: string | number = 1): SeededRng {
  let state = hashSeed(seed);
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    float(min = 0, max = 1) {
      return min + next() * (max - min);
    },
    int(min: number, maxInclusive: number) {
      const lo = Math.ceil(Math.min(min, maxInclusive));
      const hi = Math.floor(Math.max(min, maxInclusive));
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    pick<T>(items: readonly T[]): T {
      if (!items.length) throw new Error('Cannot pick from an empty array');
      return items[Math.floor(next() * items.length)];
    },
    chance(probability: number) {
      return next() < probability;
    },
    fork(label: string | number) {
      return createRng(`${seed}:${label}`);
    }
  };
}
