// One mate-in-two a day, the same for everybody. The answers were worked out in advance, so no engine is needed here.
(() => {
const $ = s => document.querySelector(s), box = $('#pz'), say = t => $('#ps').textContent = t;
const G = {k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟'}, N = {k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn'};
const START = 20812; // 25 December 2026, the first puzzle in the list
const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
const date = d => new Date(d * 864e5).toLocaleDateString('en-GB', {day: 'numeric', month: 'long', timeZone: 'UTC'});
const still = matchMedia('(prefers-reduced-motion:reduce)');
let P, day, fen, moves, sel, last, step, busy, misses, hint, loading;

// What this browser remembers: the last day solved, how, and how many days in a row.
const saved = () => { try { return JSON.parse(localStorage.mate) || {}; } catch { return {}; } };
const run = m => m.day >= day - 1 ? m.run : 0;

async function load() {
  const d = today();
  if (loading == d) return;
  loading = d;
  try {
    const n = +box.dataset.n, r = await fetch(`/chess/puzzles/${((d - START) % n + n) % n}.json`);
    if (!r.ok) throw 0;
    const p = await r.json();
    if (loading != d) return;
    P = p; day = d;
    $('#pn').textContent = date(d);
    misses = 0; hint = false; reset();
    if (saved().day == d) done(true); else say(START_TEXT);
    clock();
  } catch { loading = null; if (!P) say('The puzzle could not be loaded. Please check your connection.'); }
}
// A page left open moves on to the new puzzle by itself.
function clock() {
  if (today() != day) return load();
  const m = Math.ceil((new Date().setHours(24, 0, 0, 0) - Date.now()) / 6e4), h = Math.floor(m / 60);
  $('#pd').textContent = `Next puzzle in ${h ? h + ' h ' : ''}${m % 60} min.`;
}
const START_TEXT = 'Tap a white piece, then the square it should go to.';

function draw() {
  const g = fen.split(' ')[0].replace(/\d/g, d => '.'.repeat(d)).replace(/\//g, ''), f = document.activeElement?.closest('#pz') && document.activeElement.dataset.s;
  box.replaceChildren(...[...g].map((c, i) => {
    const s = 'abcdefgh'[i % 8] + (8 - (i >> 3)), w = c != c.toLowerCase(), b = document.createElement('button');
    b.type = 'button'; b.dataset.s = s; b.onclick = () => pick(s);
    b.className = [(i + (i >> 3)) % 2 ? 'k' : '', c == '.' ? '' : w ? 'w' : 'b', last.includes(s) && last ? 'last' : '', sel == s ? 'sel' : '', sel && moves.some(m => m.startsWith(sel + s)) ? 'to' : ''].join(' ');
    b.setAttribute('aria-label', s + (c == '.' ? '' : ` ${w ? 'white' : 'black'} ${N[c.toLowerCase()]}`));
    b.textContent = c == '.' ? '' : G[c.toLowerCase()] + '\uFE0E';
    return b;
  }));
  if (f) box.querySelector(`[data-s=${f}]`)?.focus();
}
// Enough of the rules to show a move that is already known to be legal.
function after(from, m) {
  const p = from.split(' '), b = [...p[0].replace(/\d/g, d => '.'.repeat(d)).replace(/\//g, '')], at = s => s.charCodeAt(0) - 97 + (8 - s[1]) * 8, a = at(m), z = at(m.slice(2)), c = b[a];
  if (/p/i.test(c) && m[0] != m[2] && b[z] == '.') b[at(m[2] + m[1])] = '.';
  if (/k/i.test(c) && Math.abs(a - z) == 2) { b[(a + z) / 2] = b[z > a ? a + 3 : a - 4]; b[z > a ? a + 3 : a - 4] = '.'; }
  b[z] = m[4] ? (c == 'P' ? m[4].toUpperCase() : m[4]) : c; b[a] = '.';
  return [0, 1, 2, 3, 4, 5, 6, 7].map(r => b.slice(r * 8, r * 8 + 8).join('')).join('/') + ' ' + (p[1] == 'w' ? 'b' : 'w');
}
function reset() { tidy(); fen = P.fen; moves = P.first; sel = null; last = ''; step = 0; busy = false; draw(); }
function pick(s) {
  if (busy) return;
  const all = sel ? moves.filter(m => m.startsWith(sel + s)) : [];
  if (!all.length) { sel = moves.some(m => m.startsWith(s)) && sel != s ? s : null; return draw(); }
  const right = step ? P.mates : [P.key], m = all.find(x => right.includes(x));
  sel = null;
  if (!m) { misses++; draw(); shake(); return say(step ? 'That is legal, but it is not mate. Look again.' : 'That move does not force mate. Look again.'); }
  play(m);
}
function play(m) {
  last = m; fen = after(fen, m); draw();
  busy = true;
  if (step) return win(m);
  say('Correct. Black is thinking...');
  setTimeout(() => {
    if (last != m) return;
    last = P.reply; fen = P.after; moves = P.second; step = 1; busy = false; draw();
    say(`Correct. Black answers ${P.rsan}. Now finish it.`);
  }, 700);
}

function shake() { if (!still.matches) box.animate([0, -6, 6, -4, 4, 0].map(x => ({transform: `translateX(${x}px)`})), 260); }
function tidy() {
  clearTimeout(tidy.t); box.classList.remove('won'); box.querySelectorAll('.bit').forEach(b => b.remove());
  $('#ph').hidden = false; $('#px').hidden = true; $('#pr').textContent = 'Start again';
}
const how = m => m.hint ? 'with a hint' : m.misses ? `after ${m.misses} wrong ${m.misses == 1 ? 'try' : 'tries'}` : 'on the first try';
function done(before) {
  const m = saved(), n = run(m);
  $('#ps').replaceChildren(Object.assign(document.createElement('strong'), {textContent: before ? 'Solved today' : 'Checkmate!'}),
    `You found it ${how(m)}.` + (n > 1 ? ` That is ${n} days in a row.` : ' Come back tomorrow to start a streak.'));
  $('#px').hidden = false;
  if (before) $('#pr').textContent = 'Play it again';
}
function win(m) {
  const s = saved();
  if (s.day != day) try { localStorage.mate = JSON.stringify({day, run: run(s) + 1, misses, hint}); } catch {}
  const at = q => box.querySelector(`[data-s=${q}]`), king = [...box.children].find(b => /black king/.test(b.getAttribute('aria-label')));
  const from = at(m.slice(2, 4)), xy = b => { const i = [...box.children].indexOf(b); return [i % 8, i >> 3]; }, [fx, fy] = xy(from), [kx, ky] = xy(king);
  // The wave starts where the last piece landed.
  [...box.children].forEach((b, i) => b.style.setProperty('--d', Math.round(Math.hypot(i % 8 - fx, (i >> 3) - fy) * 55) + 'ms'));
  const k = document.createElement('span'); k.className = 'fall'; k.textContent = king.textContent; king.replaceChildren(k); king.classList.add('mated');
  box.classList.add('won');
  if (!still.matches) {
    const u = box.clientWidth / 8;
    for (let i = 0; i < 28; i++) {
      const b = document.createElement('span'), a = Math.random() * 6.28, d = u * (1.6 + Math.random() * 3.4), x = Math.cos(a) * d, y = Math.sin(a) * d - u;
      b.className = 'bit c' + i % 4; b.textContent = '♛♜♝♞♟'[i % 5] + '\uFE0E'; b.setAttribute('aria-hidden', 'true');
      b.style.left = (kx + .5) * u + 'px'; b.style.top = (ky + .5) * u + 'px'; b.style.fontSize = u * (.5 + Math.random() * .5) + 'px';
      box.append(b);
      b.animate([{transform: 'translate(-50%,-50%) scale(.2)', opacity: 0}, {opacity: 1, offset: .12}, {transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) rotate(${Math.random() * 360 - 180}deg)`, opacity: 1, offset: .55, easing: 'ease-in'},
        {transform: `translate(calc(-50% + ${x * 1.25}px),calc(-50% + ${y + u * 3}px)) rotate(${Math.random() * 720 - 360}deg)`, opacity: 0}], {duration: 1900 + Math.random() * 800, delay: 450, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both'});
    }
    tidy.t = setTimeout(() => box.querySelectorAll('.bit').forEach(b => b.remove()), 3300);
  }
  $('#ph').hidden = true;
  done(false);
}
$('#ph').onclick = () => {
  if (busy || !P) return;
  const m = step ? P.mates[0] : P.key;
  hint = true; sel = null; last = m; draw();
  say(`Move the piece on ${m.slice(0, 2)} to ${m.slice(2, 4)}.`);
};
$('#pr').onclick = () => { if (P) { reset(); say(START_TEXT); } };
$('#px').onclick = async () => {
  const m = saved(), n = run(m), url = location.origin + '/chess/#puzzle', text = `Mate in two, ${date(day)}: solved ${how(m)}${n > 1 ? `, ${n} days in a row` : ''}. Can you?`;
  try {
    if (navigator.share && matchMedia('(pointer:coarse)').matches) return await navigator.share({text, url});
    await navigator.clipboard.writeText(`${text} ${url}`); $('#px').textContent = 'Copied, now paste it';
  } catch (e) { if (e.name == 'AbortError') return; $('#px').textContent = 'Could not copy'; }
  setTimeout(() => $('#px').textContent = 'Challenge a friend', 2500);
};
setInterval(clock, 15e3);
document.addEventListener('visibilitychange', () => document.hidden || clock());
load();
})();
