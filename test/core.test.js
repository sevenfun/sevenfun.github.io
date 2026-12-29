import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../core.js';

test('shuffle keeps every item and does not change its input', () => {
  const a = [1, 2, 3, 4, 5], b = c.shuffle(a, c.seeded(1));
  assert.deepEqual([...b].sort(), a); assert.deepEqual(a, [1, 2, 3, 4, 5]);
});
test('slide puzzles are always solvable and never start solved', () => {
  for (const size of [3, 4]) for (let i = 0; i < 500; i++) {
    const t = c.newSlide(c.seeded(i), size);
    assert.ok(c.isSolvable(t)); assert.ok(!c.isSolved(t)); assert.equal(new Set(t).size, size * size);
  }
});
test('solvability check agrees with a full search of the 3x3 puzzle', () => {
  const seen = new Set([c.solved().join('')]), queue = [c.solved()];
  for (let i = 0; i < queue.length; i++) for (let k = 0; k < 9; k++) {
    const n = c.slide(queue[i], k); if (n && !seen.has(n.join(''))) { seen.add(n.join('')); queue.push(n); }
  }
  assert.equal(seen.size, 181440);
  for (let i = 0; i < 300; i++) { const t = c.shuffle(c.solved(), c.seeded(i)); assert.equal(c.isSolvable(t), seen.has(t.join(''))); }
});
test('slides reject far tiles, diagonals and row wrapping', () => {
  const t = [1, 2, 3, 0, 4, 5, 6, 7, 8];
  assert.equal(c.slide(t, 2), null); assert.equal(c.slide(t, 1), null); assert.equal(c.slide(t, 3), null);
  assert.deepEqual(c.slide(t, 4), [1, 2, 3, 4, 0, 5, 6, 7, 8]);
  assert.equal(c.arrowIndex(t, 'ArrowLeft'), 4); assert.equal(c.arrowIndex(t, 'ArrowRight'), -1); assert.equal(c.arrowIndex(t, 'ArrowUp'), 6);
});
test('echo reports ok, finished round and mistakes', () => {
  assert.equal(c.checkEcho([1, 2], 0, 1), 'ok'); assert.equal(c.checkEcho([1, 2], 1, 2), 'round'); assert.equal(c.checkEcho([1, 2], 0, 3), 'wrong');
  assert.deepEqual(c.extend([3, 1], c.seeded(2)).slice(0, 2), [3, 1]);
});
test('ink rounds label matches truthfully and are roughly balanced', () => {
  const rng = c.seeded(9); let m = 0;
  for (let i = 0; i < 2000; i++) { const r = c.inkRound(rng); assert.equal(r.match, r.word === r.ink); m += r.match; }
  assert.ok(m > 900 && m < 1100);
});
test('every target can be reached with its tiles', () => {
  for (let i = 0; i < 500; i++) { const r = c.sumRound(c.seeded(i)); assert.equal(c.sumOf(r.tiles, r.answer), r.target); assert.equal(new Set(r.tiles).size, 6); }
});
test('dodge always has a gap within one lane of the last', () => {
  const rng = c.seeded(4); let gap = 2;
  for (let i = 0; i < 2000; i++) { const r = c.dodgeRow(gap, i / 10, rng); assert.ok(!r.blocks.includes(r.safe)); assert.ok(Math.abs(r.safe - gap) <= 1); gap = r.safe; }
});
test('a player who follows the gap survives two minutes', () => {
  const rng = c.seeded(7), s = c.dodgeStart();
  for (let i = 0; i < 120 * 60; i++) {
    const ahead = s.rows.find((r) => r.y <= c.PLAYER_Y + 0.05);
    if (ahead && ahead.safe !== s.lane) c.dodgeMove(s, Math.sign(ahead.safe - s.lane));
    c.dodgeStep(s, 1 / 60, rng);
  }
  assert.equal(s.over, false); assert.ok(s.passed > 100);
});
test('dodge ends on a hit and then stays still', () => {
  const s = c.dodgeStart(); s.rows = [{ y: c.PLAYER_Y - 0.02, safe: 0, blocks: [2], counted: false }];
  c.dodgeStep(s, 0.01, c.seeded(1)); assert.ok(s.over); const t = s.time; c.dodgeStep(s, 1, c.seeded(1)); assert.equal(s.time, t);
});
test('best scores respect direction and bad stored values', () => {
  assert.ok(c.isBetter(5, NaN, true)); assert.ok(c.isBetter(5, 6, true)); assert.ok(!c.isBetter(5, 6, false)); assert.ok(!c.isBetter(5, 5, false)); assert.ok(!c.isBetter(NaN, 3, false));
  assert.equal(c.median([5, 1, 9]), 5); assert.equal(c.median([1, 3]), 2);
});
