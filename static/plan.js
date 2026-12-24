(() => {
const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

// one order, two ways
const HAND = [['The customer calls and waits', 3], ['The order is written on paper', 2], ['It is typed into a spreadsheet', 4], ['Stock is checked by hand', 5], ['The customer is called back', 3]];
const AUTO = [['The customer orders on a phone', 1], ['The order is saved', 0], ['Stock is updated', 0], ['A confirmation is sent', 0]];
const lane = (id, steps) => $(id).replaceChildren(...steps.map(([t, m]) => { const li = el('li'); li.append(el('span', t), el('small', m ? m + ' min' : 'At once')); return li; }));
lane('#l1', HAND); lane('#l2', AUTO);
const END = HAND.reduce((s, x) => s + x[1], 0), still = matchMedia('(prefers-reduced-motion:reduce)');
let frame;
function at(min) {
  let start = 0;
  HAND.forEach(([, m], i) => { const p = Math.max(0, Math.min(1, (min - start) / m)); $('#l1').children[i].style.setProperty('--p', p); $('#l1').children[i].classList.toggle('on', p == 1); start += m; });
  const n = Math.floor(min), part = min >= END ? 1 : min - n;
  [...$('#l2').children].forEach((li, i) => { const p = i ? +(n > 0 && (part < .55 || min >= END)) : part; li.style.setProperty('--p', p); li.classList.toggle('on', p == 1); });
  $('#rc b').textContent = n; [['#n1', +(min >= END)], ['#n2', n]].forEach(([q, k]) => { $(q).textContent = k; $(q).nextElementSibling.textContent = k == 1 ? 'order completed' : 'orders completed'; });
}
$('#rp').onclick = () => {
  cancelAnimationFrame(frame); $('#rr').textContent = '';
  const t0 = performance.now(), run = still.matches ? 1 : 11000;
  const step = t => {
    const min = Math.min(END, Math.max(0, t - t0) / run * END);
    at(min);
    if (min < END) return frame = requestAnimationFrame(step);
    $('#rr').textContent = `One order by hand took ${END} minutes. In the same time, the system completed ${END}, because nothing had to be written down twice.`;
    $('#rp').textContent = 'Run it again';
  };
  $('#rp').textContent = 'Start again'; frame = requestAnimationFrame(step);
};

// what manual work costs
const num = (id, most) => Math.max(0, Math.min(most, parseFloat($(id).value) || 0)), tidy = n => Math.round(n).toLocaleString('en-US');
let useCost = false;
function cost() {
  const cur = $('#c4').value, hours = num('#c1', 1e4) * num('#c2', 80) * 52, total = hours * num('#c3', 1000), share = +$('#c5').value / 100;
  $('#c6').textContent = share * 100 + '%';
  $('#s1').textContent = `${cur}${tidy(total)} a year`; $('#s2').textContent = `${tidy(hours)} hours of work`;
  $('#s3').textContent = `${cur}${tidy(total * share)} a year`; $('#s4').textContent = `${tidy(hours * share)} hours for other work`;
  return `About ${tidy(hours)} hours and ${cur}${tidy(total)} a year`;
}

// the brief
const picked = q => all(`[data-q=${q}] label`).filter(l => l.firstChild.checked).map(l => l.textContent);
const answers = () => [['Business', $('#q1').value.trim()], ['Who will use it', picked('users').join(', ')], ['How it is done today', picked('now').join(', ')], ['Cost of manual work', useCost ? cost() : ''], ['What it should do first', $('#q4').value.trim()], ['Where it should work', picked('where').join(', ')]].filter(a => a[1]);
function sheet() {
  const a = answers();
  $('#sl').replaceChildren(...(a.length ? a.flatMap(([k, v]) => [el('dt', k), el('dd', v)]) : [el('dd', 'Your answers will appear here as you type.', 'mut')]));
  $('#ps2').disabled = !a.length;
  try { sessionStorage.plan = JSON.stringify({t: all('#cc input,#cc select,#q1,#q4').map(e => e.value), c: all('.chips input').map(e => e.checked), useCost}); } catch {}
}
try {
  const s = JSON.parse(sessionStorage.plan);
  all('#cc input,#cc select,#q1,#q4').forEach((e, i) => e.value = s.t[i]); all('.chips input').forEach((e, i) => e.checked = s.c[i]); useCost = s.useCost;
} catch {}
const mark = () => $('#ca').textContent = useCost ? 'Remove from my brief' : 'Add this to my brief';
$('#sd').textContent = new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
$('#cc').oninput = () => { cost(); sheet(); };
$('#pf').oninput = sheet;
$('#cc').onsubmit = $('#pf').onsubmit = e => e.preventDefault();
$('#ca').onclick = () => { useCost = !useCost; mark(); sheet(); if (useCost) $('#brief').scrollIntoView({behavior: still.matches ? 'auto' : 'smooth'}); };
$('#ps1').onclick = () => { const a = answers(); if (a.length) try { sessionStorage.about = 'Project brief\n\n' + a.map(([k, v]) => `${k}: ${v}`).join('\n') + '\n'; } catch {} };
$('#ps2').onclick = () => { document.body.classList.add('sheet'); print(); };
addEventListener('afterprint', () => document.body.classList.remove('sheet'));
cost(); mark(); sheet(); at(0);
})();
