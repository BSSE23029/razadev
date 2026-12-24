// A small restaurant, shop or salon that works. The phone and the office share one state.
(() => {
const KINDS = {
  restaurant: {label: 'Restaurant', name: "Bella's Kitchen", hello: 'Good evening', act: 'Order now', thing: 'order', things: 'Orders', stock: 'Stock', left: 'left', low: 'Running low',
    made: 'Your order is being prepared', ready: 'Your order is ready', items: [['Margherita pizza', 'Tomato, basil, mozzarella', 9, 14], ['Grilled salmon', 'Lemon, greens, potatoes', 16, 6], ['House salad', 'Leaves, seeds, olive oil', 7, 11], ['Lemon cake', 'Baked this morning', 5, 4]]},
  shop: {label: 'Shop', name: 'Northside Clothing', hello: 'New this week', act: 'Buy now', thing: 'order', things: 'Orders', stock: 'Stock', left: 'left', low: 'Running low',
    made: 'Your order is being packed', ready: 'Your order is ready to collect', items: [['Linen shirt', 'White, all sizes', 38, 12], ['Denim jacket', 'Classic blue', 72, 5], ['Canvas bag', 'Natural', 24, 9], ['Wool scarf', 'Charcoal', 29, 4]]},
  salon: {label: 'Salon', name: 'Studio Nine', hello: 'Book your visit', act: 'Book now', thing: 'booking', things: 'Bookings', stock: 'Free slots', left: 'slots', low: 'Nearly full',
    made: 'Your booking has been received', ready: 'Your booking is confirmed', items: [['Haircut', '45 minutes', 25, 6], ['Colour', '2 hours', 60, 3], ['Blow-dry', '30 minutes', 20, 8], ['Beard trim', '20 minutes', 15, 5]]},
};
const COLOURS = [['Blue', '#1f4fa8'], ['Green', '#14713a'], ['Red', '#a8322a'], ['Purple', '#6b3fa0'], ['Brown', '#8a4614']];
const $ = s => document.querySelector(s), money = n => '$' + n.toLocaleString('en-US');
const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const k in props) k == 'class' ? e.className = props[k] : k.startsWith('on') ? e[k] = props[k] : props[k] !== false && e.setAttribute(k, props[k] === true ? '' : props[k]);
  e.append(...kids.filter(k => k != null));
  return e;
};
const q = new URLSearchParams(location.search);
let kind = KINDS[q.get('t')] ? q.get('t') : 'restaurant', colour = Math.max(0, COLOURS.findIndex(c => c[0].toLowerCase() == q.get('c')));
let S;
$('#yn').value = (q.get('n') || '').slice(0, 28);
const K = () => KINDS[kind], name = () => $('#yn').value.trim() || K().name;

function reset() {
  const i = K().items;
  S = {tab: 0, cart: {}, mine: null, fresh: null, stock: i.map(x => x[3]), next: 104, orders: [
    {no: 103, who: 'Amara', lines: [[0, 1], [2, 1]], done: false}, {no: 102, who: 'Jonas', lines: [[1, 1]], done: true}, {no: 101, who: 'Mei', lines: [[3, 2]], done: true}]};
}
const total = lines => lines.reduce((s, [i, n]) => s + K().items[i][2] * n, 0);
const words = lines => lines.map(([i, n]) => (n > 1 ? n + ' x ' : '') + K().items[i][0]).join(', ');

function add(i, n) {
  S.cart[i] = Math.max(0, Math.min(S.stock[i], (S.cart[i] || 0) + n));
  phone();
  ($(`#phone [data-i="${i}"][data-n="${n}"]:not(:disabled)`) || $(`#phone [data-i="${i}"]:not(:disabled)`))?.focus();
}
function order() {
  const lines = Object.entries(S.cart).filter(x => x[1]).map(([i, n]) => [+i, n]);
  if (!lines.length) return;
  lines.forEach(([i, n]) => S.stock[i] -= n);
  S.mine = {no: S.next++, who: 'You', lines, done: false};
  S.orders.unshift(S.mine);
  S.cart = {}; S.tab = 0; S.fresh = S.mine.no;
  draw();
  $('#ys').textContent = `New ${K().thing} ${S.mine.no} for ${money(total(lines))} has reached the office screen.`;
  $('#phone .next')?.focus({preventScroll: true});
}
function finish(o) {
  o.done = true; S.fresh = null;
  draw();
  $('#ys').textContent = o == S.mine ? `The phone now says: ${K().ready}.` : `${K().thing} ${o.no} is done.`;
  $('#office .tabs button')?.focus({preventScroll: true});
}

function phone() {
  const k = K(), lines = Object.entries(S.cart).filter(x => x[1]).map(([i, n]) => [+i, n]);
  const top = el('div', {class: 'bar'}, el('b', {}, name()));
  if (S.mine) {
    return $('#phone').replaceChildren(top, el('div', {class: 'sent'}, el('div', {class: 'tick' + (S.mine.done ? ' full' : '')}), el('b', {}, S.mine.done ? k.ready : k.made),
      el('p', {}, words(S.mine.lines)), el('p', {}, `${k.thing[0].toUpperCase() + k.thing.slice(1)} ${S.mine.no}, ${money(total(S.mine.lines))}`),
      el('button', {type: 'button', class: 'see', onclick: () => $('.lp').scrollIntoView({behavior: 'smooth', block: 'center'})}, 'See it on the office screen'),
      el('button', {type: 'button', class: 'next', onclick: () => { S.mine = null; phone(); }}, `Make another ${k.thing}`)));
  }
  $('#phone').replaceChildren(top, el('div', {class: 'cover', style: `background-image:url(/img/app/${kind}.webp)`}, el('span', {}, k.hello)),
    el('ul', {}, ...k.items.map(([t, d, p], i) => {
      const n = S.cart[i] || 0, left = S.stock[i] - n;
      return el('li', {}, el('div', {}, el('b', {}, t), el('small', {}, S.stock[i] ? d : 'Not available today'), el('span', {}, money(p))),
        el('div', {class: 'qty'}, n ? el('button', {type: 'button', 'data-i': i, 'data-n': -1, 'aria-label': `One fewer ${t}`, onclick: () => add(i, -1)}, '\u2212') : null, n ? el('i', {}, n) : null,
          el('button', {type: 'button', 'data-i': i, 'data-n': 1, 'aria-label': `Add ${t}`, disabled: left < 1, onclick: () => add(i, 1)}, '+')));
    })), el('button', {type: 'button', class: 'pay', disabled: !lines.length, onclick: order}, lines.length ? `${k.act}, ${money(total(lines))}` : `Tap + to start`));
}

function office() {
  const k = K(), sales = S.orders.reduce((s, o) => s + total(o.lines), 0), low = S.stock.filter(n => n < 5).length;
  const tabs = [k.things, k.stock, 'Customers'];
  const head = (...h) => el('tr', {}, ...h.map(x => el('th', {scope: 'col'}, x)));
  const body = [
    () => el('table', {}, head('No.', 'Customer', 'Details', 'Total', 'Status'), ...S.orders.map(o => el('tr', {class: o.no == S.fresh ? 'fresh' : ''}, el('td', {}, o.no), el('td', {}, o.who), el('td', {}, words(o.lines)), el('td', {}, money(total(o.lines))),
      el('td', {}, o.done ? el('span', {class: 'ok'}, 'Done') : el('button', {type: 'button', onclick: () => finish(o), 'aria-label': `Mark ${k.thing} ${o.no} ready`}, 'Mark ready'))))),
    () => el('table', {}, head('Item', 'Price', k.stock, ''), ...k.items.map((x, i) => el('tr', {}, el('td', {}, x[0]), el('td', {}, money(x[2])), el('td', {}, S.stock[i]), el('td', {}, S.stock[i] < 5 ? el('span', {class: 'low'}, k.low) : '')))),
    () => el('table', {}, head('Customer', k.things, 'Spent'), ...Object.entries(S.orders.reduce((m, o) => ((m[o.who] ||= [0, 0])[0]++, m[o.who][1] += total(o.lines), m), {})).map(([w, [n, t]]) => el('tr', {}, el('td', {}, w), el('td', {}, n), el('td', {}, money(t))))),
  ][S.tab]();
  $('#office').replaceChildren(
    el('div', {class: 'side'}, el('b', {}, name()), el('div', {class: 'tabs'}, ...tabs.map((t, i) => el('button', {type: 'button', 'aria-pressed': String(i == S.tab), onclick: () => { S.tab = i; office(); $$tab(i); }}, t)))),
    el('div', {class: 'main'}, el('b', {class: 'day'}, 'Today'), el('div', {class: 'tiles'}, ...[['Sales', money(sales)], [k.things, S.orders.length], [k.low, low]].map(([a, b]) => el('div', {}, el('span', {}, a), el('b', {}, b)))), el('div', {class: 'tab'}, body)));
}
const $$tab = i => document.querySelectorAll('#office .tabs button')[i].focus();

function draw() {
  $('#stage').style.setProperty('--b', COLOURS[colour][1]);
  phone(); office();
  $('#yn').placeholder = K().name;
}
const link = () => `${location.origin}/your-app/?${new URLSearchParams({n: name(), t: kind, c: COLOURS[colour][0].toLowerCase()})}`;

const choice = (group, value, on, pick, label, extra = {}) => el('label', extra, el('input', {type: 'radio', name: group, value, checked: on, onchange: pick}), label);
$('#yt').append(...Object.entries(KINDS).map(([k, v]) => choice('t', k, k == kind, () => { kind = k; reset(); draw(); }, el('span', {}, v.label))));
$('#yc').append(...COLOURS.map(([n, c], i) => choice('c', n, i == colour, () => { colour = i; draw(); }, el('span', {class: 'vh'}, n), {style: `--b:${c}`, title: n})));
$('#yn').oninput = draw;
$('#ya').onsubmit = e => { e.preventDefault(); $('#stage').scrollIntoView({behavior: 'smooth', block: 'center'}); };
$('#yl').onclick = async () => {
  try { await navigator.clipboard.writeText(link()); $('#yl').textContent = 'Link copied'; } catch { history.replaceState(null, '', link()); $('#yl').textContent = 'The link is in the address bar'; }
  setTimeout(() => $('#yl').textContent = 'Copy a link to it', 2500);
};
$('#yd').onclick = () => { try { sessionStorage.about = `I tried the example app on your website for ${name()} (${K().label.toLowerCase()}). I would like to discuss something like this for my business.\n\n${link()}\n`; } catch {} };
reset(); $('#stage').hidden = false; draw();
})();
