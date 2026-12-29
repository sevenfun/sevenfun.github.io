// Game rules with no DOM access. Every random choice goes through an injected rng() in [0, 1).
export function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const int = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
export function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = int(rng, 0, i); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Best scores. "low" games are won by the smaller number.
export function isBetter(score, best, lowWins) {
  if (!Number.isFinite(score)) return false;
  return !Number.isFinite(best) || (lowWins ? score < best : score > best);
}
export function median(values) {
  if (!values.length) return NaN;
  const a = [...values].sort((x, y) => x - y), m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

// Echo: the sequence keeps its start and grows by one.
export const extend = (seq, rng, pads = 4) => [...seq, int(rng, 0, pads - 1)];
export function checkEcho(seq, step, pad) {
  if (seq[step] !== pad) return 'wrong';
  return step === seq.length - 1 ? 'round' : 'ok';
}

// Slide: 0 is the gap. Solved is 1..n with the gap last.
export const solved = (size = 3) => [...Array(size * size - 1).keys()].map((i) => i + 1).concat(0);
export const isSolved = (t) => t.every((v, i) => v === (i + 1) % t.length);
export function isSolvable(t) {
  const size = Math.sqrt(t.length), nums = t.filter(Boolean);
  let inv = 0;
  for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (nums[i] > nums[j]) inv++;
  if (size % 2) return inv % 2 === 0;
  const rowFromBottom = size - Math.floor(t.indexOf(0) / size);
  return (inv + rowFromBottom) % 2 === 1;
}
export function newSlide(rng, size = 3) {
  for (;;) {
    const t = shuffle(solved(size), rng);
    if (!isSolvable(t)) { // swapping any two numbered tiles flips the parity
      const [a, b] = t.map((v, i) => (v ? i : -1)).filter((i) => i >= 0); [t[a], t[b]] = [t[b], t[a]];
    }
    if (!isSolved(t)) return t;
  }
}
export function slide(t, index) {
  const size = Math.sqrt(t.length), gap = t.indexOf(0);
  const near = Math.abs((index % size) - (gap % size)) + Math.abs(Math.floor(index / size) - Math.floor(gap / size)) === 1;
  if (!near) return null;
  const n = [...t]; n[gap] = n[index]; n[index] = 0; return n;
}
// An arrow moves a tile in that direction, so the tile comes from the opposite side of the gap.
export function arrowIndex(t, key) {
  const size = Math.sqrt(t.length), g = t.indexOf(0), x = g % size, y = Math.floor(g / size);
  if (key === 'ArrowLeft') return x < size - 1 ? g + 1 : -1;
  if (key === 'ArrowRight') return x > 0 ? g - 1 : -1;
  if (key === 'ArrowUp') return y < size - 1 ? g + size : -1;
  if (key === 'ArrowDown') return y > 0 ? g - size : -1;
  return -1;
}

// Ink: half the rounds match.
export const INKS = ['blue', 'orange', 'black', 'pink'];
export function inkRound(rng) {
  const word = INKS[int(rng, 0, 3)];
  if (rng() < 0.5) return { word, ink: word, match: true };
  const others = INKS.filter((c) => c !== word);
  return { word, ink: others[int(rng, 0, 2)], match: false };
}

// Target: the target is the sum of 2 to 4 of the tiles, so an answer always exists.
export function sumRound(rng, count = 6) {
  const tiles = shuffle([...Array(19).keys()].map((i) => i + 1), rng).slice(0, count);
  const use = shuffle(tiles.map((_, i) => i), rng).slice(0, int(rng, 2, 4));
  return { tiles, target: use.reduce((s, i) => s + tiles[i], 0), answer: use };
}
export const sumOf = (tiles, picked) => [...picked].reduce((s, i) => s + tiles[i], 0);

// Dodge: five lanes. Each row leaves a gap at most one lane from the previous gap.
export const LANES = 5, ROW_GAP = 0.34, PLAYER_Y = 0.88, BLOCK_H = 0.08;
export function dodgeStart() { return { lane: 2, gap: 2, rows: [], time: 0, next: 0, passed: 0, over: false }; }
export const dodgeSpeed = (time) => Math.min(0.38 + time * 0.011, 1.05); // screen heights per second
export function dodgeRow(gap, time, rng) {
  const safe = Math.max(0, Math.min(LANES - 1, gap + int(rng, -1, 1)));
  const others = shuffle([...Array(LANES).keys()].filter((l) => l !== safe), rng);
  return { y: -BLOCK_H, safe, blocks: others.slice(0, Math.min(4, 2 + Math.floor(time / 12))), counted: false };
}
export function dodgeStep(s, dt, rng) {
  if (s.over) return s;
  const move = dodgeSpeed(s.time) * dt;
  s.time += dt; s.next -= move;
  for (const r of s.rows) r.y += move;
  if (s.next <= 0) { const r = dodgeRow(s.gap, s.time, rng); s.gap = r.safe; s.rows.push(r); s.next += ROW_GAP; }
  for (const r of s.rows) {
    if (r.blocks.includes(s.lane) && r.y < PLAYER_Y + 0.05 && r.y + BLOCK_H > PLAYER_Y) s.over = true;
    if (!r.counted && r.y > PLAYER_Y + 0.05) { r.counted = true; if (!s.over) s.passed++; }
  }
  s.rows = s.rows.filter((r) => r.y < 1.1);
  return s;
}
export const dodgeMove = (s, d) => { if (!s.over) s.lane = Math.max(0, Math.min(LANES - 1, s.lane + d)); return s; };
