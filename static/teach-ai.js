// A small neural network, from scratch: 256 inputs, 16 hidden cells, 2 answers.
(() => {
const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
const G = 16, IN = G * G, HID = 16, NEED = 3, ROUNDS = 40;
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b), still = matchMedia('(prefers-reduced-motion:reduce)');

// Drawings are kept as lines and shrunk to 16 by 16 dots, centred, so size and place do not matter.
const tiny = Object.assign(document.createElement('canvas'), {width: G, height: G}).getContext('2d', {willReadFrequently: true});
function dots(lines, turn = 0, sx = 1, sy = 1, dx = 0, dy = 0) {
  const c = Math.cos(turn), s = Math.sin(turn), L = lines.map(l => l.map(([x, y]) => [(x * c - y * s) * sx, (x * s + y * c) * sy])), P = L.flat();
  const x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), y0 = Math.min(...P.map(p => p[1])), y1 = Math.max(...P.map(p => p[1]));
  const k = 11 / Math.max(x1 - x0, y1 - y0, .02), ox = G / 2 - (x0 + x1) / 2 * k + dx, oy = G / 2 - (y0 + y1) / 2 * k + dy;
  tiny.clearRect(0, 0, G, G); tiny.lineWidth = 1.7; tiny.lineCap = tiny.lineJoin = 'round'; tiny.beginPath();
  for (const l of L) { l.forEach(([x, y], i) => tiny[i ? 'lineTo' : 'moveTo'](x * k + ox, y * k + oy)); if (l.length == 1) tiny.lineTo(l[0][0] * k + ox + .01, l[0][1] * k + oy); }
  tiny.stroke();
  const d = tiny.getImageData(0, 0, G, G).data, v = new Float32Array(IN);
  for (let i = 0; i < IN; i++) v[i] = d[i * 4 + 3] / 255;
  return v;
}

function network() {
  const f = n => Float32Array.from({length: n}, () => (Math.random() + Math.random() - 1) * .02);
  return {w: f(IN * HID), b: new Float32Array(HID), v: Float32Array.from({length: HID * 2}, () => rnd(.5, -.5)), c: new Float32Array(2), m: [new Float32Array(IN * HID), new Float32Array(HID), new Float32Array(HID * 2), new Float32Array(2)]};
}
function think(n, x) {
  const h = new Float32Array(HID), o = [n.c[0], n.c[1]];
  for (let j = 0; j < HID; j++) { let s = n.b[j]; for (let i = 0; i < IN; i++) if (x[i]) s += x[i] * n.w[j * IN + i]; h[j] = Math.tanh(s); o[0] += h[j] * n.v[j * 2]; o[1] += h[j] * n.v[j * 2 + 1]; }
  const p = 1 / (1 + Math.exp(o[0] - o[1]));
  return {h, p: [1 - p, p]};
}
// One look at one picture, then a small correction.
function learn(n, x, y, rate) {
  const {h, p} = think(n, x), e = [p[0] - (y == 0), p[1] - (y == 1)], keep = .8, step = (a, m, i, g) => { m[i] = keep * m[i] - rate * g; a[i] += m[i]; };
  for (let j = 0; j < HID; j++) {
    const g = (e[0] * n.v[j * 2] + e[1] * n.v[j * 2 + 1]) * (1 - h[j] * h[j]);
    for (let i = 0; i < IN; i++) step(n.w, n.m[0], j * IN + i, g * x[i] + 8e-4 * n.w[j * IN + i]);
    step(n.b, n.m[1], j, g); step(n.v, n.m[2], j * 2, e[0] * h[j]); step(n.v, n.m[2], j * 2 + 1, e[1] * h[j]);
  }
  step(n.c, n.m[3], 0, e[0]); step(n.c, n.m[3], 1, e[1]);
  return p[y];
}

const sets = [[], []], names = all('.sets input'), name = i => names[i].value.trim() || ['First', 'Second'][i];
let brain = null, lines = [], drawing = false, teaching = 0;
const pad = $('#ap'), pen = pad.getContext('2d');
const ink = () => getComputedStyle(pad).color;
function paint(ctx, L, size, width, colour) {
  ctx.clearRect(0, 0, size, size); ctx.lineWidth = width; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = colour; ctx.beginPath();
  for (const l of L) { l.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * size, y * size)); if (l.length == 1) ctx.lineTo(l[0][0] * size + .1, l[0][1] * size); }
  ctx.stroke();
}
const show = () => paint(pen, lines, 640, 22, ink());
const say = (title, text, extra) => { const h = document.createElement('h3'), p = document.createElement('p'); h.textContent = title; p.textContent = text; $('#as').replaceChildren(h, p, ...(extra ? [extra] : [])); };
const hint = () => {
  const l = sets.map(s => s.length), i = l[0] < NEED ? 0 : l[1] < NEED ? 1 : -1;
  $('#ah').textContent = lines.length ? 'What is it?' : brain ? 'Draw either one and it will guess.' : i < 0 ? 'Ready. Press Teach it, or add more drawings.' : `Draw: ${name(i)} (${l[i] + 1} of ${NEED}).`;
};

function guess() {
  hint();
  if (!brain || teaching || !lines.length) return;
  const {p} = think(brain, dots(lines)), i = p[1] > p[0] ? 1 : 0, sure = Math.round(p[i] * 100), bar = document.createElement('div');
  bar.className = 'bars'; bar.append(...p.map((v, k) => { const d = document.createElement('div'), s = document.createElement('span'), t = document.createElement('i'); s.textContent = name(k); d.append(s, t); t.style.setProperty('--w', v); d.className = 'k' + k; return d; }));
  say(sure < 75 ? 'I am not sure' : `I think it is: ${name(i)}`, sure < 75 ? 'It could be either. Tell me which, and I will learn from it.' : `I am ${Math.min(sure, 99)}% sure. If I am wrong, tell me what it is.`, bar);
}
function gallery() {
  sets.forEach((s, k) => all('.set')[k].replaceChildren(...s.map((L, i) => {
    const b = document.createElement('button'), c = document.createElement('canvas'); b.type = 'button'; c.width = c.height = 80; b.append(c);
    b.setAttribute('aria-label', `Remove ${name(k)} ${i + 1}`); b.title = 'Remove'; b.onclick = () => { if (teaching) return; s.splice(i, 1); if (brain && s.length < NEED) forget(); gallery(); };
    paint(c.getContext('2d'), L, 80, 6, ink()); return b;
  })));
  names.forEach((_, i) => { all('#ab button')[i].textContent = 'It is: ' + name(i); all('.n' + i).forEach(b => b.textContent = name(i)); });
  $('#at').disabled = !!teaching || sets.some(s => s.length < NEED); $('#at').textContent = brain ? 'Teach it again' : 'Teach it';
  $('#aq').hidden = !brain; $('#ae').hidden = !!brain; $('#ar').hidden = !brain && !sets[0].length && !sets[1].length;
  hint();
}
function memory() {
  $('#aw').hidden = false;
  // Adds up what all the cells say about each dot.
  const sum = Array.from({length: IN}, (_, i) => { let t = 0; for (let j = 0; j < HID; j++) t += brain.w[j * IN + i] * (brain.v[j * 2 + 1] - brain.v[j * 2]); return t; }), top = Math.max(...sum.map(Math.abs)), x = $('#am').getContext('2d');
  x.clearRect(0, 0, G, G);
  sum.forEach((v, i) => { v /= top; x.fillStyle = v > 0 ? `rgba(216,80,63,${v})` : `rgba(47,114,214,${-v})`; x.fillRect(i % G, i / G | 0, 1, 1); });
}
// Every drawing is also shown slightly turned, stretched and moved, so a few are enough.
async function teach() {
  if (teaching || sets.some(s => s.length < NEED)) return;
  const id = teaching = Math.random();
  brain = null; gallery(); $('#aw').hidden = true;
  const net = network(), copies = Math.max(8, Math.ceil(110 / (sets[0].length + sets[1].length))), data = [];
  sets.forEach((s, y) => { const n = Math.round(copies * Math.max(sets[0].length, sets[1].length) / s.length); s.forEach(L => { for (let k = 0; k < n; k++) data.push([k ? dots(L, rnd(.35, -.35), rnd(1.2, .8), rnd(1.2, .8), rnd(1, -1), rnd(1, -1)) : dots(L), y]); }); });
  const bar = document.createElement('div'); bar.className = 'prog'; bar.append(document.createElement('i'));
  for (let r = 1; r <= ROUNDS; r++) {
    for (let i = data.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [data[i], data[j]] = [data[j], data[i]]; }
    let sure = 0; for (const [x, y] of data) sure += learn(net, x, y, .008 * Math.min(1, r / 15));
    bar.firstChild.style.setProperty('--w', r / ROUNDS);
    say('Learning...', `Round ${r} of ${ROUNDS}. It is ${Math.round(Math.min(.99, sure / data.length) * 100)}% sure of the right answers.`, bar);
    await new Promise(f => setTimeout(f, still.matches ? 0 : r < 16 ? 90 : 25));
    if (teaching != id) return;
  }
  brain = net; teaching = 0; gallery(); memory();
  if (lines.length) guess(); else say('Ready. Test me.', `I practised on ${data.length} versions of your ${sets[0].length + sets[1].length} drawings. Draw either one and I will guess.`);
}
// Without enough drawings behind it, what it learned no longer means anything.
function forget() {
  brain = null; teaching = 0; $('#aw').hidden = true;
  if (sets[0].length + sets[1].length) say('It has forgotten', `It needs at least ${NEED} drawings of each to learn again.`); else say('It knows nothing yet', 'Give it at least three drawings of each.');
}
// A new version of one of the visitor's own drawings: turned, stretched and a little unsteady.
function vary(L) {
  const a = rnd(.3, -.3), c = Math.cos(a), s = Math.sin(a), sx = rnd(1.15, .8), sy = rnd(1.15, .8), w = () => rnd(.008, -.008);
  const M = L.map(l => l.map(([x, y]) => [((x - .5) * c - (y - .5) * s) * sx + w(), ((x - .5) * s + (y - .5) * c) * sy + w()])), P = M.flat();
  const mid = k => (Math.min(...P.map(p => p[k])) + Math.max(...P.map(p => p[k]))) / 2, mx = mid(0), my = mid(1), k = Math.min(1, .42 / Math.max(...P.map(([x, y]) => Math.max(Math.abs(x - mx), Math.abs(y - my))), .01));
  return M.map(l => l.map(([x, y]) => [(x - mx) * k + .5, (y - my) * k + .5]));
}
function save(k) {
  if (!lines.length || teaching) return;
  sets[k].push(lines); lines = []; show(); gallery();
  if (brain) return teach();
  const left = sets.map(s => Math.max(0, NEED - s.length));
  if (left[0] + left[1]) say('Watching', `It still needs ${left.map((n, i) => n ? `${n} more: ${name(i)}` : '').filter(Boolean).join(', and ')}.`); else say('Enough to start', 'Press Teach it. More drawings make it better.');
}

// Wobbly examples, so nobody has to draw to see it work.
function sample(k) {
  const x = rnd(.55, .45), y = rnd(.55, .45), r = rnd(.36, .24), w = () => rnd(.018, -.018), t = rnd(6.28), q = rnd(1.15, .85);
  if (!k) return [Array.from({length: 34}, (_, i) => [x + Math.cos(t + i / 32 * 6.28) * r * q + w(), y + Math.sin(t + i / 32 * 6.28) * r + w()])];
  const a = rnd(.2, -.2) + Math.PI / 4, line = a => Array.from({length: 12}, (_, i) => [x + Math.cos(a) * r * (i / 5.5 - 1) * 1.2 + w(), y + Math.sin(a) * r * (i / 5.5 - 1) * 1.2 + w()]);
  return [line(a), line(a + Math.PI / 2 + rnd(.2, -.2))];
}
const point = e => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
pad.onpointerdown = e => { if (teaching || e.button) return; e.preventDefault(); if (pad.dataset.test) lines = []; delete pad.dataset.test; pad.setPointerCapture?.(e.pointerId); drawing = true; lines.push([point(e)]); show(); };
pad.onpointermove = e => { if (!drawing) return; for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) lines.at(-1).push(point(p)); show(); };
pad.onpointerup = pad.onpointercancel = () => { if (drawing) { drawing = false; guess(); } };
all('#ab button').slice(0, 2).forEach((b, i) => b.onclick = () => save(i));
$('#ac').onclick = () => { lines = []; show(); hint(); if (brain) say('Ready. Test me.', 'Draw either one and I will guess.'); };
$('#at').onclick = teach;
$('#ae').onclick = () => { if (teaching) return; names[0].value = 'Circle'; names[1].value = 'Cross'; for (const k of [0, 1]) while (sets[k].length < 5) sets[k].push(sample(k)); gallery(); say('Enough to start', 'Press Teach it.'); };
$('#aq').onclick = () => { if (!brain || teaching) return; const s = sets[Math.random() < .5 ? 0 : 1]; lines = vary(s[Math.random() * s.length | 0]); pad.dataset.test = 1; show(); guess(); };
$('#ar').onclick = () => { sets[0] = []; sets[1] = []; lines = []; drawing = false; names[0].value = 'Circle'; names[1].value = 'Cross'; delete pad.dataset.test; forget(); show(); gallery(); };
names.forEach(n => n.oninput = () => { all('#ab button').slice(0, 2).forEach((b, i) => b.textContent = 'It is: ' + name(i)); all('.n0').forEach(b => b.textContent = name(0)); all('.n1').forEach(b => b.textContent = name(1)); guess(); });
new MutationObserver(() => { show(); gallery(); }).observe(document.documentElement, {attributes: true, attributeFilter: ['data-t']});
gallery();
})();
