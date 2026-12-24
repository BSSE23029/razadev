(() => {
const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const k in props) k == 'class' ? e.className = props[k] : k.startsWith('on') ? e[k] = props[k] : e.setAttribute(k, props[k]);
  e.append(...kids.filter(k => k != null));
  return e;
};
const table = (head, rows) => el('div', {class: 'scroll', tabindex: 0}, el('table', {}, el('tr', {}, ...head.map(h => el('th', {scope: 'col'}, h))), ...rows.map(r => el('tr', {}, ...r.map(c => el('td', {}, c))))));

// tabs
const tabs = [$('#t1'), $('#t2')], show = i => tabs.forEach((t, n) => { t.setAttribute('aria-selected', n == i); t.tabIndex = n == i ? 0 : -1; $('#' + t.getAttribute('aria-controls')).hidden = n != i; });
tabs.forEach((t, i) => { t.onclick = () => { show(i); history.replaceState(null, '', i ? '#torrent' : location.pathname); }; t.onkeydown = e => { if (/^Arrow(Left|Right)$/.test(e.key)) { show(1 - i); tabs[1 - i].focus(); } }; });
if (location.hash == '#torrent') show(1);

// a web request
const pass = (o => [{alg: 'HS256', typ: 'JWT'}, o].map(x => btoa(JSON.stringify(x)).replace(/=+$/, '')).join('.') + '.ZXhhbXBsZS1vbmx5')({userId: 42, name: 'Sam', role: 'customer', exp: 1767225600});
const EXAMPLES = [
  ['Sign in', `POST /login HTTP/1.1\nHost: shop.example\nUser-Agent: Mozilla/5.0 (iPhone)\nContent-Type: application/json\n\n{"email": "sam@example.com", "password": "Summer2026!"}`],
  ['Secret in a link', `GET /report?month=march&token=k7Qm29xvLp4T HTTP/1.1\nHost: shop.example\nUser-Agent: Mozilla/5.0 (Macintosh)\nReferer: https://mail.example/inbox\nAccept: text/html`],
  ['Login pass', `GET /account HTTP/1.1\nHost: shop.example\nAuthorization: Bearer ${pass}\nAccept-Language: en-GB\nAccept: application/json`],
  ['Ordinary page', `GET /menu HTTP/1.1\nHost: cafe.example\nAccept: text/html\nAccept-Language: en-GB`],
];
const MEANS = {host: 'The website being asked', 'user-agent': 'Your browser and device', accept: 'What kind of answer the browser wants', 'accept-language': 'The languages you read', 'accept-encoding': 'How the answer may be compressed', 'content-type': 'What kind of data is being sent', 'content-length': 'How much data is being sent',
  cookie: 'Notes the site saved earlier, often your login', authorization: 'Proof of who you are', referer: 'The page you came from', origin: 'The site that made this request', connection: 'Whether to keep the line open', 'cache-control': 'Whether a saved copy is acceptable'};
const DOES = {GET: 'Asks for something', POST: 'Sends something', PUT: 'Replaces something', PATCH: 'Changes part of something', DELETE: 'Removes something', HEAD: 'Asks only for the details', OPTIONS: 'Asks what is allowed'};
const LAYERS = [['Local network', 'Which device passes it to which.'], ['Internet address', 'Which computer it comes from and which one it is for.'], ['Connection', 'Keeps the pieces in order and notices if one goes missing.'], ['The request', 'The message itself, as shown above.']];

function card(level, title, ...text) { return el('div', {class: 'find ' + level}, el('b', {}, title), ...text.map(t => typeof t == 'string' ? el('p', {}, t) : t)); }
function findings(r) {
  const out = [], query = new Set(r.query?.map(x => x.name));
  for (const f of r.findings || []) {
    if (f.analyzer == 'secrets') {
      const items = f.detail.split('  \u2014 ')[0].split('  |  ').sort(), inside = items.filter(x => !query.has(x.split(' = ')[0])), address = items.filter(x => query.has(x.split(' = ')[0]));
      if (inside.length) out.push(card('high', 'Readable secret', el('code', {}, inside.join(', ')), 'Without HTTPS, anyone on the same network can read this. With HTTPS, only the website can.'));
      if (address.length) out.push(card('high', 'Secret in the address', el('code', {}, address.join(', ')), 'Addresses are kept in browser history and server records, so a secret here can leak even with HTTPS.'));
    } else if (f.title == 'token expired') out.push(card('med', 'The login pass has expired', 'A careful website will refuse it and ask you to sign in again.'));
  }
  if (r.claims) out.push(card('info', 'A login pass that anyone can read', el('code', {}, JSON.stringify(JSON.parse(r.claims), null, 2)), 'This kind of pass is signed, not locked. Nobody can change it unnoticed, but whoever holds it can read it.'));
  return out.length ? out : [card('good', 'No readable secrets found', 'Nothing here looks like a password, key or login pass.')];
}
function bytes(r) {
  const ends = []; let at = 0;
  for (const b of r.blocks || []) ends.push(at += b.len);
  const layer = i => { const n = ends.findIndex(e => i < e); return n < 0 ? ends.length : n; };
  const grid = el('div', {class: 'hex', 'aria-hidden': 'true'}, ...r.frame.map((b, i) => el('span', {class: 'l' + layer(i), title: b > 32 && b < 127 ? String.fromCharCode(b) : ''}, b.toString(16).padStart(2, '0'))));
  const info = el('div', {class: 'info', role: 'status'});
  const pick = i => {
    keys.forEach((k, n) => k.setAttribute('aria-pressed', n == i)); grid.dataset.on = i;
    const fields = r.blocks[i]?.fields;
    info.replaceChildren(el('p', {}, LAYERS[i][1]), fields ? table(['Part', 'Value'], fields.map(f => [f.name, f.value])) : '');
  };
  const keys = LAYERS.map(([t], i) => el('button', {type: 'button', onclick: () => pick(i)}, t));
  pick(1);
  return [el('h3', {}, 'How it travels'), el('p', {class: 'mut'}, 'On the wire your request is wrapped in three more layers. The addresses here are examples, not yours. Choose a layer to see its bytes.'), el('div', {class: 'seg keys', role: 'group', 'aria-label': 'Layers'}, ...keys), grid, info];
}
function report(r) {
  if (r.error) return $('#ro').replaceChildren(card('med', 'This does not look like a web request', r.error));
  const rows = [[r.method, r.path, DOES[r.method] || 'A less common kind of request']];
  for (const q of r.query || []) rows.push(['Address detail', `${q.name} = ${q.value}`, 'Extra information in the address']);
  for (const h of r.headers || []) rows.push([h.name, h.value, MEANS[h.name.toLowerCase()] || 'Extra information for this website']);
  if (r.body?.trim()) rows.push(['Content', r.body.trim(), r.json ? 'The data being sent, in a common format called JSON' : 'The data being sent']);
  $('#ro').replaceChildren(el('div', {class: 'finds'}, ...findings(r)), el('h3', {}, 'What each part says'), table(['Part', 'Value', 'Meaning'], rows), ...bytes(r));
}
let W, ready;
function look() {
  if (ready) return W.postMessage($('#rq').value);
  if (W) return;
  $('#rs').textContent = 'Loading netscope...';
  const fail = () => { $('#rs').textContent = 'netscope could not start in this browser.'; W?.terminate(); W = null; };
  W = new Worker('/look-inside/worker.js');
  W.onerror = fail;
  W.onmessage = ({data: d}) => {
    if (d.failed) return fail();
    if (d.ready) { ready = true; $('#rs').textContent = ''; if ($('#rq').value.trim()) look(); return; }
    report(JSON.parse(d));
  };
  W.postMessage(null);
}
const own = EXAMPLES.length;
const mark = i => picks.forEach((b, n) => b.setAttribute('aria-pressed', n == i));
let mineText = '';
const picks = [...EXAMPLES, ['Your own']].map(([t, v], i) => el('button', {type: 'button', onclick: () => {
  $('#rq').value = i == own ? mineText : v; mark(i); $('#ro').replaceChildren();
  if (i == own) $('#rq').focus(); else if (ready) look();
}}, t));
$('#ex').append(...picks);
$('#rq').value = EXAMPLES[0][1]; mark(0);
$('#rq').oninput = () => { mineText = $('#rq').value; mark(own); };
$('#ri').onclick = look;

// a torrent file
const size = n => { const u = ['bytes', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (n >= 1000 && i < 4) { n /= 1000; i++; } return (i ? n.toFixed(n < 10 ? 1 : 0) : n) + ' ' + u[i]; };
let T;
const parser = () => T ||= fetch('/look-inside/torrent_reader.wasm').then(r => r.arrayBuffer()).then(b => WebAssembly.instantiate(b, {})).then(m => m.instance.exports).catch(e => { T = null; throw e; });
let turn = 0;
async function open(get, label) {
  const mine = ++turn;
  $('#ts').textContent = 'Reading...';
  try {
    const [x, buf] = await Promise.all([parser(), get()]);
    if (mine != turn) return;
    const b = new Uint8Array(buf);
    if (b.length > 8 << 20) { $('#ts').textContent = ''; return $('#to').replaceChildren(card('med', 'This file is too large', 'Torrent files are usually under 1 MB. This looks like something else.')); }
    const at = x.torrent_room(b.length); new Uint8Array(x.memory.buffer, at, b.length).set(b);
    const n = BigInt.asUintN(64, x.torrent_read(at, b.length));
    const r = JSON.parse(new TextDecoder().decode(new Uint8Array(x.memory.buffer, Number(n & 0xffffffffn), Number(n >> 32n))));
    const id = r.error ? '' : [...new Uint8Array(await crypto.subtle.digest('SHA-1', b.slice(...r.info)))].map(v => v.toString(16).padStart(2, '0')).join('');
    if (mine != turn) return;
    $('#ts').textContent = label;
    if (r.error) return $('#to').replaceChildren(card('med', 'This is not a torrent file I can read', `The parser stopped here: ${r.error}.`));
    const rows = [['Name', r.name], ['Total size', `${size(r.total)} in ${r.count.toLocaleString('en-US')} file${r.count == 1 ? '' : 's'}`], ['Pieces', `${r.pieces.toLocaleString('en-US')} pieces of ${size(r.piece)}, each with its own fingerprint`],
      ['Fingerprint', id], ['Trackers', r.trackers.length ? r.trackers.join('\n') : 'None listed'], ['Private', r.private ? 'Yes, only the listed trackers may be used' : 'No']];
    if (r.created > 0 && r.created < 8e12) rows.push(['Created', new Date(r.created * 1000).toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'})]);
    if (r.by) rows.push(['Made with', r.by]);
    if (r.comment) rows.push(['Comment', r.comment]);
    $('#to').replaceChildren(table(['Part', 'Value'], rows), el('h3', {}, 'Files'), table(['File', 'Size'], r.files.map(f => [f.path, size(f.size)])), r.count > r.files.length ? el('p', {class: 'mut'}, `Showing the first ${r.files.length} files.`) : '',
      el('p', {class: 'mut'}, 'Trackers introduce people who share the same files. The fingerprint identifies this exact torrent, so changing one byte changes it completely.'));
  } catch { if (mine == turn) $('#ts').textContent = 'The file could not be read in this browser.'; }
}
const mineFile = f => f && open(() => f.size > 8 << 20 ? new ArrayBuffer((8 << 20) + 1) : f.arrayBuffer(), f.name);
$('#tf').onchange = e => { mineFile(e.target.files[0]); e.target.value = ''; };
$('#td').onclick = () => open(() => fetch('/look-inside/debian.torrent').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }), 'The official Debian Linux installer');
const dz = $('#dz');
['dragenter', 'dragover'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.add('over'); }));
['dragleave', 'drop'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.remove('over'); }));
dz.addEventListener('drop', e => mineFile(e.dataTransfer.files[0]));
})();
