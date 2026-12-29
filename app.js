import * as core from './core.js';
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const rng = Math.random, say = (t) => { $('status').textContent = t; };
const secs = (ms) => (ms / 1000).toFixed(1) + ' s';
const store = {
  get(id) { try { const v = localStorage.getItem('sevenfun:' + id); return v === null ? NaN : Number(v); } catch { return NaN; } },
  set(id, v) { try { localStorage.setItem('sevenfun:' + id, v); } catch {} },
  clear() { try { for (const g of games) localStorage.removeItem('sevenfun:' + g.id); } catch {} },
};

// A run owns its timers, so leaving a game always stops it.
let run = null;
function newRun() {
  const timers = new Set(); let frame = 0, live = true;
  return {
    key: null,
    get live() { return live; },
    later(fn, ms) { const t = setTimeout(() => { timers.delete(t); if (live) fn(); }, ms); timers.add(t); return t; },
    drop(t) { clearTimeout(t); timers.delete(t); },
    loop(fn) { let last = performance.now(); const go = (now) => { if (!live) return; fn(now - last, now); last = now; if (live) frame = requestAnimationFrame(go); }; frame = requestAnimationFrame(go); },
    stop() { live = false; timers.forEach(clearTimeout); cancelAnimationFrame(frame); },
  };
}
function press(button, fn) { // reacts on touch-down, and still works for assistive technology clicks
  button.addEventListener('pointerdown', (e) => { if (e.button === 0) fn(); });
  button.addEventListener('click', (e) => { if (e.detail === 0) fn(); });
}
function gridKeys(grid, cols) {
  grid.addEventListener('keydown', (e) => {
    const all = [...grid.children], i = all.indexOf(e.target), d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
    if (!d || i < 0) return; e.preventDefault();
    if (Math.abs(d) === 1 && Math.floor((i + d) / cols) !== Math.floor(i / cols)) return;
    all[i + d]?.focus();
  });
}
function countdown(r, total, info, text, done) {
  const end = performance.now() + total;
  r.loop((_, now) => { const left = Math.max(0, end - now); info.textContent = `${Math.ceil(left / 1000)} s left, ${text()}`; if (!left) done(); });
}

const games = [
  { id: 'react', name: 'Quick press', color: '#ffd23f', low: true, show: (v) => `${Math.round(v)} ms`,
    how: 'Press when the panel turns dark and says Now. Five tries, and the middle time counts. Space or Enter also works.',
    play(r, board, end) {
      const pad = el('button', 'pad'), times = []; let state = 'idle', at = 0, timer;
      const wait = () => { state = 'wait'; pad.className = 'pad'; pad.textContent = 'Wait'; timer = r.later(() => { state = 'go'; pad.className = 'pad go'; pad.textContent = 'Now'; at = performance.now(); }, 1200 + rng() * 2600); };
      const hit = () => {
        if (state === 'wait') { r.drop(timer); state = 'rest'; pad.textContent = 'Too early'; say('Too early. That try starts again.'); r.later(wait, 1100); }
        else if (state === 'go') {
          const t = performance.now() - at; times.push(t); state = 'rest'; pad.className = 'pad'; pad.textContent = `${Math.round(t)} ms`;
          if (times.length === 5) return end(core.median(times));
          say(`Try ${times.length} of 5: ${Math.round(t)} ms`); r.later(wait, 1000);
        }
      };
      press(pad, hit); r.key = (e) => { if ((e.key === ' ' || e.key === 'Enter')) { if (!e.repeat) hit(); return true; } };
      board.append(pad); pad.focus(); wait();
    } },
  { id: 'echo', name: 'Echo', color: '#7cc6f5', show: (v) => `${v} long`,
    how: 'Watch the shapes light up, then repeat them. One more is added each round. Keys 1 to 4 also work.',
    play(r, board, end) {
      const shapes = [['Circle', 'M20 4a16 16 0 1 0 .1 0z'], ['Triangle', 'M20 4 37 35H3z'], ['Square', 'M6 6h28v28H6z'], ['Cross', 'M14 4h12v10h10v12H26v10H14V26H4V14h10z']];
      const grid = el('div', 'grid echo'); grid.style.gridTemplateColumns = '1fr 1fr'; let seq = [], step = 0, open = false;
      const pads = shapes.map(([n, d], i) => {
        const b = el('button'), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
        s.setAttribute('viewBox', '0 0 40 40'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); b.append(s, el('small', '', i + 1)); b.setAttribute('aria-label', `${n}, key ${i + 1}`); press(b, () => tap(i)); return b;
      });
      const flash = (i, ms) => { pads[i].classList.add('lit'); r.later(() => pads[i].classList.remove('lit'), ms); };
      const show = () => { open = false; seq = core.extend(seq, rng); step = 0; say(`Watch: ${seq.length}`); const gap = Math.max(330, 640 - seq.length * 25); seq.forEach((p, i) => r.later(() => flash(p, gap * 0.62), 600 + i * gap)); r.later(() => { open = true; say(`Your turn: ${seq.length} to repeat`); }, 600 + seq.length * gap); };
      const tap = (i) => {
        if (!open) return; flash(i, 160); const res = core.checkEcho(seq, step, i); step++;
        if (res === 'wrong') { open = false; pads[seq[step - 1]].classList.add('lit'); end(seq.length - 1, `It was the ${shapes[seq[step - 1]][0].toLowerCase()}.`); } else if (res === 'round') { open = false; r.later(show, 500); }
      };
      grid.append(...pads); gridKeys(grid, 2); board.append(grid); pads[0].focus(); r.key = (e) => { if (/^[1-4]$/.test(e.key)) { if (!e.repeat) tap(e.key - 1); return true; } }; show();
    } },
  { id: 'order', name: 'Number order', color: '#ff9d87', low: true, show: secs,
    how: 'Press 1 to 16 in order as fast as you can. A wrong press adds one second. Arrow keys move, Enter presses.',
    play(r, board, end) {
      const info = el('p', 'info'), grid = el('div', 'grid'); grid.style.gridTemplateColumns = 'repeat(4,1fr)'; let next = 1, penalty = 0; const t0 = performance.now();
      grid.append(...core.shuffle([...Array(16).keys()].map((i) => i + 1), rng).map((n) => { const b = el('button', '', n); press(b, () => {
        if (!r.live || n < next) return;
        if (n !== next) { penalty += 1000; say(`Look for ${next}. One second added.`); return; }
        b.className = 'done'; next++; say(''); if (next > 16) end(performance.now() - t0 + penalty);
      }); return b; }));
      gridKeys(grid, 4); board.append(info, grid); grid.firstChild.focus();
      r.loop((_, now) => { info.textContent = `Next: ${next}, time ${secs(now - t0 + penalty)}`; });
    } },
  { id: 'ink', name: 'Ink match', color: '#7fd8a4', show: (v) => `${v} right`,
    how: 'Does the ink match the word? You have 30 seconds, and a mistake costs one point. Left arrow is yes, right arrow is no. You need to tell four colours apart.',
    play(r, board, end) {
      const hex = { blue: '#1456d8', orange: '#d96500', black: '#111111', pink: '#d8198a' }, info = el('p', 'info'), word = el('div', 'word'), two = el('div', 'two'), yes = el('button', '', 'Yes, match'), no = el('button', '', 'No'); let q, score = 0;
      const ask = () => { q = core.inkRound(rng); word.textContent = q.word; word.style.color = hex[q.ink]; };
      const answer = (a) => { if (!r.live) return; const ok = a === q.match; score = Math.max(0, score + (ok ? 1 : -1)); say(ok ? 'Right' : `Wrong, the ink was ${q.ink}`); ask(); };
      press(yes, () => answer(true)); press(no, () => answer(false)); two.append(yes, no); board.append(info, word, two); yes.focus();
      r.key = (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (!e.repeat) answer(e.key === 'ArrowLeft'); return true; } };
      ask(); countdown(r, 30000, info, () => `score ${score}`, () => end(score));
    } },
  { id: 'slide', name: 'Slide', color: '#ffb657', low: true, show: (v) => `${v} moves`,
    how: 'Put 1 to 8 in order with the gap at the bottom right. Tap a tile beside the gap, or slide with the arrow keys. Every puzzle can be solved.',
    play(r, board, end) {
      let t = core.newSlide(rng), moves = 0; const info = el('p', 'info'), grid = el('div', 'grid'); grid.style.gridTemplateColumns = 'repeat(3,1fr)';
      const cells = t.map((_, i) => { const b = el('button'); b.onclick = () => go(i); return b; });
      const draw = () => { t.forEach((v, i) => { cells[i].textContent = v || ''; cells[i].className = v ? '' : 'gap'; }); info.textContent = `${moves} move${moves === 1 ? '' : 's'}`; };
      const go = (i) => { if (!r.live || i < 0) return; const n = core.slide(t, i), v = t[i]; if (!n) return; const held = document.activeElement === cells[i]; t = n; moves++; draw(); if (held) cells[t.indexOf(v)].focus(); if (core.isSolved(t)) end(moves); };
      r.key = (e) => { if (e.key.startsWith('Arrow')) { go(core.arrowIndex(t, e.key)); return true; } };
      grid.append(...cells); board.append(info, grid); draw(); cells.find((c) => !c.classList.contains('gap')).focus();
    } },
  { id: 'sum', name: 'Target sum', color: '#f9aed0', show: (v) => `${v} solved`,
    how: 'Pick tiles that add up to the target. You have 60 seconds. Keys 1 to 6 pick a tile by position, and S skips.',
    play(r, board, end) {
      const info = el('p', 'info'), goal = el('p', 'big'), now = el('p', 'info'), grid = el('div', 'grid'), skip = el('button', 'skip', 'Skip'); grid.style.gridTemplateColumns = 'repeat(3,1fr)'; let q, on, solved = 0, busy = false;
      const draw = () => { [...grid.children].forEach((b, i) => { b.textContent = q.tiles[i]; b.setAttribute('aria-pressed', on.has(i)); }); goal.textContent = q.target; now.textContent = `Picked: ${core.sumOf(q.tiles, on)}`; };
      const ask = () => { q = core.sumRound(rng); on = new Set(); busy = false; draw(); say(`Target ${q.target}`); };
      const pick = (i) => { if (!r.live || busy) return; on.has(i) ? on.delete(i) : on.add(i); draw(); if (core.sumOf(q.tiles, on) === q.target) { busy = true; solved++; say('Got it'); r.later(ask, 450); } };
      for (let i = 0; i < 6; i++) { const b = el('button'); press(b, () => pick(i)); grid.append(b); }
      const pass = () => { if (r.live && !busy) ask(); }; skip.onclick = pass;
      gridKeys(grid, 3); board.append(info, goal, now, grid, skip); ask(); grid.firstChild.focus();
      r.key = (e) => { if (/^[1-6]$/.test(e.key)) { if (!e.repeat) pick(e.key - 1); return true; } if (e.key.toLowerCase() === 's') { pass(); return true; } };
      countdown(r, 60000, info, () => `${solved} solved`, () => end(solved));
    } },
  { id: 'dodge', name: 'Dodge', color: '#62d2cf', show: (v) => `${v} rows`,
    how: 'Move between five lanes and slip through the gaps. Use the left and right arrows, or tap the left or right half. It speeds up.',
    play(r, board, end) {
      const s = core.dodgeStart(), info = el('p', 'info'), cv = el('canvas'); cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Dodge playing field'); board.append(info, cv); cv.focus();
      const W = cv.clientWidth, H = cv.clientHeight, k = Math.min(3, devicePixelRatio || 1), g = cv.getContext('2d'); cv.width = W * k; cv.height = H * k; g.scale(k, k); const L = W / core.LANES;
      const draw = () => {
        g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#d5e3ea'; for (let i = 1; i < core.LANES; i++) g.fillRect(i * L - 1, 0, 2, H);
        g.fillStyle = '#122a5c'; for (const row of s.rows) for (const b of row.blocks) g.fillRect(b * L + 3, row.y * H, L - 6, core.BLOCK_H * H);
        g.fillStyle = '#d43a1c'; g.beginPath(); g.arc((s.lane + 0.5) * L, (core.PLAYER_Y + 0.025) * H, Math.min(L * 0.32, 18), 0, 7); g.fill();
      };
      const move = (d) => { core.dodgeMove(s, d); draw(); };
      cv.onpointerdown = (e) => move(e.offsetX < cv.clientWidth / 2 ? -1 : 1);
      r.key = (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { move(e.key === 'ArrowLeft' ? -1 : 1); return true; } };
      r.loop((ms) => { core.dodgeStep(s, Math.min(ms, 50) / 1000, rng); draw(); info.textContent = `${s.passed} rows passed`; if (s.over) end(s.passed); });
    } },
];

let game;
const showBest = () => { const v = store.get(game.id); $('best').textContent = Number.isFinite(v) ? game.show(v) : 'None yet'; };
function select(g, focus) {
  run?.stop(); run = null; game = g;
  document.documentElement.style.setProperty('--c', g.color);
  $('name').textContent = g.name; $('how').textContent = g.how; $('start').textContent = 'Start'; $('start').hidden = false; say('');
  const n = el('div', 'idle', games.indexOf(g) + 1); n.setAttribute('aria-hidden', 'true'); $('board').replaceChildren(n);
  [...$('menu').querySelectorAll('button')].forEach((b, i) => b.setAttribute('aria-current', games[i] === g));
  showBest(); history.replaceState(null, '', '#' + g.id); if (focus) $('start').focus();
}
$('start').onclick = () => {
  run?.stop(); const r = run = newRun(); $('board').replaceChildren(); say(''); $('start').textContent = 'Restart';
  game.play(r, $('board'), (score, note = '') => {
    r.stop(); const isNew = core.isBetter(score, store.get(game.id), game.low); if (isNew) store.set(game.id, score);
    say(`${note} You got ${game.show(score)}.${isNew ? ' That is your best so far.' : ''}`.trim()); showBest(); $('start').textContent = 'Play again';
    setTimeout(() => { if (run === r) $('start').focus({ preventScroll: true }); }, 700); // delay so a held or repeated key does not restart at once
  });
};
games.forEach((g, i) => { const li = el('li'), b = el('button'); b.style.setProperty('--g', g.color); b.append(el('b', '', i + 1), el('span', '', g.name)); b.onclick = () => select(g); li.append(b); $('menu').append(li); });
$('clear').onclick = () => { store.clear(); showBest(); say('Best scores cleared.'); };
addEventListener('keydown', (e) => {
  if (!run?.live || !run.key || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('nav,footer,#start,.skip')) return;
  if (run.key(e)) e.preventDefault();
});
select(games.find((g) => '#' + g.id === location.hash) ?? games[0]);
