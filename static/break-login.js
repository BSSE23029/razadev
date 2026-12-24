// A pretend login with two sets of rules. Nothing here talks to a server, but the checks are real.
(async () => {
const $ = s => document.querySelector(s);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const USERS = [{name: 'admin', password: 'Tq7-violet-anchor-92', role: 'owner'}, {name: 'sam', password: 'sunshine', role: 'customer'}, {name: 'visitor', password: 'seashell', role: 'customer'}];
const te = new TextEncoder(), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const secret = n => b64(crypto.getRandomValues(new Uint8Array(n))), sha = async s => b64(await crypto.subtle.digest('SHA-256', te.encode(s)));
const key = await crypto.subtle.generateKey({name: 'HMAC', hash: 'SHA-256'}, false, ['sign', 'verify']);
let careful = false, misses = {};

// The careless login pastes what you type into its question to the database. This answers such questions.
function database(where) {
  const t = []; let m, rest = where;
  while ((rest = rest.trimStart())) {
    if (rest.startsWith('--')) break;
    if ((m = /^'((?:[^']|'')*)'/.exec(rest))) t.push({text: m[1].replace(/''/g, "'")});
    else if ((m = /^(\d+)/.exec(rest))) t.push({text: m[1]});
    else if ((m = /^(name|password|and|or)\b/i.exec(rest))) t.push(m[1].toLowerCase());
    else if ((m = /^[=()]/.exec(rest))) t.push(m[0]);
    else throw Error('unreadable');
    rest = rest.slice(m[0].length);
  }
  return USERS.find(u => {
    let i = 0;
    const value = () => { const x = t[i++]; if (x == 'name' || x == 'password') return u[x]; if (x?.text != null) return x.text; throw Error('unreadable'); };
    const test = () => { if (t[i] == '(') { i++; const r = either(); if (t[i++] != ')') throw Error('unreadable'); return r; } const a = value(); if (t[i] != '=') return a != '0' && /^\d/.test(a); i++; return a == value(); };
    const both = () => { let r = test(); while (t[i] == 'and') { i++; const n = test(); r = r && n; } return r; };
    const either = () => { let r = both(); while (t[i] == 'or') { i++; const n = both(); r = r || n; } return r; };
    const r = either(); if (i < t.length) throw Error('unreadable'); return r;
  });
}
const ask = (n, p) => `SELECT * FROM customers WHERE name = '${n}' AND password = '${p}'`;
function signIn(n, p) {
  if (!careful) return {user: database(ask(n, p).replace(/^.*? WHERE /, ''))};
  if ((misses[n] || 0) >= 5) return {locked: true};
  const user = USERS.find(u => u.name === n && u.password === p);
  misses[n] = user ? 0 : (misses[n] || 0) + 1;
  return {user};
}
const issue = async data => { const body = b64(te.encode(JSON.stringify(data))); return body + '.' + b64(await crypto.subtle.sign('HMAC', key, te.encode(body))); };
async function open(pass) {
  const [body, sig] = pass.split('.');
  if (careful && !await crypto.subtle.verify('HMAC', key, raw(sig), te.encode(body))) return null;
  return JSON.parse(new TextDecoder().decode(raw(body)));
}

const TRICKS = [
  ['Trick the database', 'Type code where a name should go', async () => {
    const n = "admin' --", p = 'anything'; $('#bn').value = n; $('#bp').value = p;
    return typed(n, p);
  }],
  ['Guess the password', 'Try the most common ones, quickly', async () => {
    const list = ['123456', 'password', 'qwerty', 'letmein', 'football', 'dragon', 'sunshine', 'iloveyou']; let r, k = 0;
    for (const p of list) { $('#bn').value = 'sam'; $('#bp').value = p; r = signIn('sam', p); if (r.locked) break; k++; if (r.user) break; await new Promise(f => setTimeout(f, 160)); }
    return r.user ? [true, `sam, on guess ${k}: ${$('#bp').value}`, 'The login allowed unlimited guesses, and the password was a common one. A program can try thousands in a minute.']
      : [false, `sam, ${k} guesses, then blocked`, 'After five wrong guesses the account stops answering for a while. The right password was only two guesses away.'];
  }],
  ['Edit your login pass', 'Change "customer" to "owner"', async () => {
    const real = await issue({name: 'visitor', role: 'customer'}), fake = b64(te.encode(JSON.stringify({name: 'visitor', role: 'owner'}))) + '.' + real.split('.')[1], got = await open(fake);
    return got ? [true, '{"name":"visitor","role":"owner"}', 'The shop believed whatever the pass said. Anyone can edit the text of a pass, so it must never be trusted on its own.']
      : [false, '{"name":"visitor","role":"owner"}', 'Every pass carries a signature made with a key only the shop has. Changing one word made the signature wrong.'];
  }],
  ['Redirect the login', 'Send the customer to a lookalike address', async () => {
    const home = 'https://books.example/welcome', to = 'https://books.example.thief.example/welcome', ok = careful ? to === home : to.startsWith('https://books.example');
    return ok ? [true, to, 'The shop only checked how the address begins. The end is what counts, and this one belongs to thief.example, which now receives the login code.']
      : [false, to, 'The address must match the registered one exactly, letter for letter. A lookalike is refused before any code is sent.'];
  }],
  ['Steal the login code', 'Use a copied one-time code', async () => {
    const verifier = secret(32), codes = new Map([[secret(16), await sha(verifier)]]), [stolen] = codes.keys(), thief = secret(32);
    const proof = codes.get(stolen); codes.delete(stolen);
    const ok = !careful || await sha(thief) === proof;
    return ok ? [true, stolen, 'The code alone was enough, so whoever holds a copy can sign in as the customer.']
      : [false, stolen, 'The real app keeps a second secret that never travels with the code. The thief could not produce it, and the failed attempt used the code up.'];
  }],
];

function typed(n, p) {
  let r;
  try { r = signIn(n, p); } catch { return [null, ask(n, p), 'The database could not read the question. A careless login that breaks like this tells an attacker that the name box reaches the database.']; }
  if (r.locked) return [false, n, 'Too many wrong guesses. This account has stopped answering for now.'];
  const fair = USERS.some(u => u.name === n && u.password === p);
  if (fair) return [null, n, 'That is the correct name and password, so both logins let you in. No trick needed.', 'Signed in'];
  if (r.user) return [true, ask(n, p), `The login pasted your text into its own question, and you changed what it asks. You are now signed in as ${r.user.name}, without the password.`];
  return [false, careful ? n : ask(n, p), careful ? 'Your text was treated only as a name and never as part of the question, so there was nothing to trick.' : 'No customer matched. That one did not change the question enough.'];
}

const score = [{}, {}], items = TRICKS.map(([t, d, go], i) => {
  const li = el('li'), b = el('button'); b.type = 'button'; b.append(el('b', t), el('small', d), el('span')); li.append(b);
  b.onclick = () => act(async () => { const r = await go(); score[+careful][i] = r[0]; return r; }, t);
  return b;
});
$('#bt').append(...items.map(b => b.parentNode));
let busy;
async function act(go, title) {
  if (busy) return;
  busy = true; misses = title ? {} : misses;
  try { show(await go(), title); } finally { busy = false; marks(); }
}
function show([won, tried, why, head], title) {
  const h = el('h3', head || (won ? 'You got in' : won === false ? 'Stopped' : 'Something broke'), won ? 'bad' : won === false ? 'good' : '');
  $('#br').replaceChildren(h, ...(title ? [el('p', title, 'mut')] : []), el('code', tried), el('p', why));
  if (innerWidth < 900) $('#br').scrollIntoView({behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'center'});
}
function marks() {
  const s = score[+careful];
  items.forEach((b, i) => { const m = b.lastChild; m.textContent = s[i] == null ? '' : s[i] ? 'Got in' : 'Stopped'; m.className = s[i] ? 'bad' : 'good'; });
  const n = Object.keys(s).length, w = Object.values(s).filter(Boolean).length;
  $('#bs').textContent = !n ? '' : `${w} of ${n} got in.` + (n == TRICKS.length ? (careful ? ' The careful login held.' : ' Now try the careful login.') : '');
}
[...$('#bm').children].forEach((b, i) => b.onclick = () => {
  if (busy) return;
  careful = !!i; misses = {}; [...$('#bm').children].forEach((x, n) => x.setAttribute('aria-pressed', n == i));
  $('#bn').value = $('#bp').value = '';
  $('#br').replaceChildren(el('h3', careful ? 'Now the careful login' : 'Now the careless login'), el('p', 'Pick a trick, or type your own into the form.')); marks();
});
$('#bf').onsubmit = e => { e.preventDefault(); act(async () => typed($('#bn').value, $('#bp').value)); };
})();
