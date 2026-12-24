// One mate-in-two a day, the same for everybody. The answers were worked out in advance, so no engine is needed here.
(async () => {
const $ = s => document.querySelector(s), box = $('#pz'), say = t => $('#ps').textContent = t;
const G = {k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟'}, N = {k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn'};
const now = new Date(), day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
let P;
try { const r = await fetch(`/chess/puzzles/${day % box.dataset.n}.json`); if (!r.ok) throw 0; P = await r.json(); } catch { return say('The puzzle could not be loaded. Please reload the page.'); }
let fen, moves, sel, last, step, busy;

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
function reset() { fen = P.fen; moves = P.first; sel = null; last = ''; step = 0; busy = false; draw(); }
function pick(s) {
  if (busy) return;
  const all = sel ? moves.filter(m => m.startsWith(sel + s)) : [];
  if (!all.length) { sel = moves.some(m => m.startsWith(s)) && sel != s ? s : null; return draw(); }
  const right = step ? P.mates : [P.key], m = all.find(x => right.includes(x));
  sel = null;
  if (!m) { draw(); return say(step ? 'That is legal, but it is not mate. Look again.' : 'That move does not force mate. Look again.'); }
  play(m);
}
function play(m) {
  last = m; fen = after(fen, m); draw();
  busy = true;
  if (step) return say('Checkmate. Well played. Come back tomorrow for a new one.');
  say('Correct. Black is thinking...');
  setTimeout(() => {
    if (last != m) return;
    last = P.reply; fen = P.after; moves = P.second; step = 1; busy = false; draw();
    say(`Correct. Black answers ${P.rsan}. Now finish it.`);
  }, 700);
}
$('#ph').onclick = () => {
  if (busy) return;
  const m = step ? P.mates[0] : P.key;
  sel = m.slice(0, 2); draw();
  say(`Move the piece on ${m.slice(0, 2)} to ${m.slice(2, 4)}.`);
};
$('#pr').onclick = () => { reset(); say('Tap a white piece, then the square it should go to.'); };
reset();
})();
