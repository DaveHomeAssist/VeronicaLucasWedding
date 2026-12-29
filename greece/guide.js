import { ISLANDS, PLACES, ATHENS, THEMES, SHOTS } from './islands.js';
import { LAND } from './land.js';
import { makeTogether, LINES, packFor, toSort, arrivals, cleanDay, day } from './together.js';
import { undone } from './undo.js';

const $ = (id) => document.getElementById(id);
const byId = new Map(PLACES.map((i) => [i.id, i]));
const isIsland = (x) => ISLANDS.some((i) => i.id === x);
const PEOPLE = { v: 'Veronica', l: 'Lucas' };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** Small DOM builder: text only, never HTML strings. */
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || (v === false && !k.startsWith('aria-'))) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true && !k.startsWith('aria-') ? '' : v);
  }
  el.append(...kids.flat().filter((k) => k != null && k !== false));
  return el;
}
const link = ([label, url]) => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, label);

// ── Saved state: hearts, trip order, nights, film ticks ──────────────
const KEY = 'greece-guide';
const clampNights = (n) => Math.min(14, Math.max(1, Math.round(Number(n)) || 3));
const cleanIds = (a) => [...new Set(Array.isArray(a) ? a : [])].filter(isIsland);
function cleanRoute(r) {
  const seen = new Set();
  return (Array.isArray(r) ? r : []).filter((s) => s && isIsland(s.id) && !seen.has(s.id) && seen.add(s.id))
    .map((s) => ({ id: s.id, nights: clampNights(s.nights) }));
}
const cleanAthens = (a) => ({ at: ['first', 'off'].includes(a?.at) ? a.at : 'last', nights: clampNights(a?.nights) });
const isMoment = (x) => { const [id, k] = x.split('/'); return k !== 'go' && Object.hasOwn(byId.get(id)?.moments ?? {}, k ?? ''); };
const own = (a) => (Array.isArray(a) ? a : []).filter((m) => m && typeof m.id === 'string' && /^my\w+$/.test(m.id) && typeof m.name === 'string').slice(0, 100).map((m) => ({ id: m.id, name: m.name.slice(0, 60) }));
const isShot = (x) => SHOTS.some((p) => p.id === x);
const strings = (a) => [...new Set((Array.isArray(a) ? a : []).filter((x) => typeof x === 'string'))];
const texts = (o, ok, max) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, t]) => ok(k) && typeof t === 'string' && t.trim()).map(([k, t]) => [k, t.slice(0, max)]));
/** Saved data, share links and backup files all pass through here, so anything unknown is dropped. */
function clean(s) {
  s = s && typeof s === 'object' ? s : {};
  return {
    v: cleanIds(s.v), l: cleanIds(s.l), route: cleanRoute(s.route), film: strings(s.film).filter(isShot),
    notes: texts(s.notes, (k) => byId.has(k), 400), caps: texts(s.caps, isShot, 40),
    learnt: strings(s.learnt).filter((x) => LINES.some((l) => l.key === x)), packed: strings(s.packed).slice(0, 200),
    mine: own(s.mine), todo: own(s.todo), sorted: strings(s.sorted).slice(0, 300), want: strings(s.want).filter(isMoment), done: strings(s.done).filter(isMoment),
    start: cleanDay(s.start), here: byId.has(s.here) ? s.here : '',
    slow: s.slow === true, athens: cleanAthens(s.athens),
  };
}
function load() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return clean(); }
}
let state = load();
let saveFailed = false;
function save() {
  const picked = new Set([...state.v, ...state.l]);
  state.route = state.route.filter((s) => picked.has(s.id));
  for (const id of picked) if (!state.route.some((s) => s.id === id)) state.route.push({ id, nights: 3 });
  try { localStorage.setItem(KEY, JSON.stringify(state)); saveFailed = false; } catch { saveFailed = true; }
  const n = state.route.length;
  $('count').textContent = n; $('count').hidden = !n;
}

// ── Speaking Greek ───────────────────────────────────────────────────
let sayTimer, sayFrom;
const hush = () => { clearTimeout(sayTimer); $('say').classList.remove('on'); };
const linger = () => { clearTimeout(sayTimer); sayTimer = setTimeout(hush, 8000); };
/** A short message. `acts` are [label, what it does] buttons, such as Undo. */
function toast(kids, acts = []) {
  sayFrom = document.activeElement;
  $('saytext').replaceChildren(...[kids].flat());
  $('sayacts').replaceChildren(...acts.map(([label, fn]) => h('button', { type: 'button', onclick: fn }, label)), h('button', { type: 'button', 'aria-label': 'Close message', onclick: () => { hush(); if (sayFrom?.isConnected) sayFrom.focus(); } }, '×'));
  $('say').classList.add('on'); linger();
}
for (const e of ['pointerenter', 'focusin']) $('say').addEventListener(e, () => clearTimeout(sayTimer));
for (const e of ['pointerleave', 'focusout']) $('say').addEventListener(e, () => { if ($('say').classList.contains('on')) linger(); });
/** Offers to take back the change just made. Anything changed after it stays. `also` runs first, and can return true if it put something back. */
function undoable(message, before, also) {
  const after = snapshot();
  toast(message, [['Undo', async () => {
    hush();
    let more = false;
    try { more = await also?.(); } catch { toast('The photos could not be put back, so nothing was undone.'); return; }
    const now = snapshot();
    state = clean(undone(before, after, now)); save(); draw(); show(current, false);
    if (!more && JSON.stringify(state) === JSON.stringify(now)) toast('Nothing to undo. You have changed that since.');
  }]]);
}
const snapshot = () => JSON.parse(JSON.stringify(state));
function modal(label, ...kids) {
  const d = h('dialog', { class: 'modal', 'aria-label': label, onclick: (e) => { if (e.target === d) d.close(); } }, h('div', { class: 'inner' }, kids, h('button', { type: 'button', class: 'quiet end', onclick: () => d.close() }, 'Close')));
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
  return d;
}
const greekVoice = () => ('speechSynthesis' in window ? speechSynthesis.getVoices().find((v) => /^el\b/i.test(v.lang)) : null);
if ('speechSynthesis' in window) speechSynthesis.getVoices(); // starts the voice list loading
/** Says it aloud if this device has a Greek voice. */
function voice(gr) {
  const v = greekVoice();
  if (!v) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(gr.replace(/;/g, '?'));
  u.voice = v; u.lang = v.lang; u.rate = state.slow ? 0.55 : 0.85;
  speechSynthesis.speak(u);
  return true;
}
function showBig(gr, say, en) {
  hush();
  const d = modal('Show this to someone', h('p', { class: 'big', lang: 'el' }, gr), h('p', {}, `${say}: ${en}`), greekVoice() && h('button', { type: 'button', class: 'solid', onclick: () => voice(gr) }, 'Hear it'));
  d.classList.add('full');
}
function speak(gr, say, en, from) {
  document.querySelectorAll('.w.on').forEach((x) => x.classList.remove('on'));
  if (from?.classList.contains('w')) from.classList.add('on');
  const heard = voice(gr);
  const again = () => speak(gr, say, en, from);
  toast([h('b', { lang: 'el' }, gr), h('br'), `${say}: ${en}`, heard ? '' : h('small', {}, h('br'), 'No Greek voice on this device, so read it aloud.')], [
    ...(heard ? [['Again', again], [state.slow ? 'Normal speed' : 'Slower', () => { state.slow = !state.slow; save(); again(); }]] : []),
    ['Show it big', () => showBig(gr, say, en)]]);
}
const word = (gr, say, en) => h('button', { type: 'button', class: 'w', lang: 'el', 'aria-label': `${gr}, ${en}. Hear it.`, onclick: (e) => speak(gr, say, en, e.currentTarget) }, gr);
/** Turns "[[Greek|say|meaning]]" into a word you can tap, with its meaning beside it. */
function rich(text) {
  return text.split(/(\[\[.*?\]\])/).filter(Boolean).flatMap((part) => {
    if (!part.startsWith('[[')) return part;
    const [gr, say, en] = part.slice(2, -2).split('|');
    return [word(gr, say, en), ` (${en})`];
  });
}

// ── The chart ────────────────────────────────────────────────────────
const NS = 'http://www.w3.org/2000/svg';
const BOX = [19, 34.3, 29.2, 41]; // west, south, east, north: must match how land.js was made
const U = 1000 / (BOX[2] - BOX[0]);
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * (180 / Math.PI);
const project = (lon, lat) => [(lon - BOX[0]) * U, (merc(BOX[3]) - merc(lat)) * U];
const FULL = [project(20, 40)[0], project(20, 39.75)[1], project(28.2, 40)[0], project(20, 34.75)[1]];
const CYC = [project(24.0, 0)[0], project(0, 37.62)[1], project(25.9, 0)[0], project(0, 36.22)[1]];
const pinned = new Map();
const pickedBy = (id) => ['v', 'l'].filter((w) => state[w].includes(id)).map((w) => PEOPLE[w]);
let view = [...FULL], target = 'all', selected = null, raf = 0;
const filters = new Set();
const matches = (i) => [...filters].every((f) => i.moments[f]);
const svg = $('sea');
const s = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const routeLine = s('path', { class: 'route' });
{
  let grat = '';
  for (let lon = 16; lon <= 32; lon++) { const x = (lon - BOX[0]) * U; grat += `M${x} -900V1900`; }
  for (let lat = 30; lat <= 45; lat++) { const y = project(0, lat)[1]; grat += `M-900 ${y}H1900`; }
  svg.append(s('path', { class: 'grat', d: grat }), s('path', { class: 'land', d: LAND }), routeLine);
}
const cluster = h('button', { type: 'button', class: 'pin cluster', onclick: () => { zoom('cyclades'); $('zoomout').focus(); } }, h('span', {}, 'Cyclades'));
$('pins').append(cluster);
for (const i of PLACES) {
  const b = h('button', { type: 'button', class: `pin ${i.side}${i === ATHENS ? ' city' : ''}`, onclick: () => open(i.id) }, h('span', {}, i.name));
  pinned.set(i.id, b); $('pins').append(b);
}
/** Every stop in order, with Athens at its end of the trip, unless they left it out. */
function trip() {
  if (state.athens.at === 'off') return state.route;
  const a = { id: 'athens', nights: state.athens.nights };
  return state.athens.at === 'first' ? [a, ...state.route] : [...state.route, a];
}
function boxFor(t) {
  if (t === 'all') return FULL;
  if (t === 'cyclades') return CYC;
  const [x, y] = project(byId.get(t).lon, byId.get(t).lat);
  return [x - 150, y - 120, x + 150, y + 120];
}
function draw() {
  const { clientWidth: W, clientHeight: H } = $('chart');
  if (!W || !H) return;
  const pad = Math.min(24, W * 0.04);
  const k = Math.min((W - pad * 2) / (view[2] - view[0]), (H - pad * 2) / (view[3] - view[1]));
  let ox = (view[0] + view[2]) / 2 - W / 2 / k, oy = (view[1] + view[3]) / 2 - H / 2 / k;
  svg.setAttribute('viewBox', `${ox} ${oy} ${W / k} ${H / k}`);
  const place = (el, lon, lat, left) => {
    const [x, y] = project(lon, lat);
    const px = (x - ox) * k, py = (y - oy) * k;
    el.style.transform = left ? `translate(calc(${px + 22}px - 100%),${py - 22}px)` : `translate(${px - 22}px,${py - 22}px)`;
    el.style.visibility = px < 0 || py < 0 || px > W || py > H ? 'hidden' : '';
  };
  const near = target !== 'all';
  for (const i of PLACES) {
    const el = pinned.get(i.id);
    el.hidden = i.group === 'cyclades' && !near;
    el.classList.toggle('off', !matches(i));
    el.setAttribute('aria-current', selected === i.id);
    const by = pickedBy(i.id);
    el.firstChild.dataset.hearts = '\u2665\uFE0E'.repeat(by.length);
    if (by.length) el.setAttribute('aria-label', `${i.name}, picked by ${by.join(' and ')}`); else el.removeAttribute('aria-label');
    place(el, i.lon, i.lat, i.side === 'l');
  }
  const n = ISLANDS.filter((i) => i.group && matches(i)).length;
  cluster.hidden = near; cluster.dataset.n = n; cluster.classList.toggle('off', !n);
  const inside = ISLANDS.some((i) => i.group && pickedBy(i.id).length); // one heart says a pick is in there
  cluster.firstChild.dataset.hearts = inside ? '\u2665\uFE0E' : '';
  cluster.setAttribute('aria-label', `Cyclades, ${n} matching islands${inside ? ', some picked' : ''}. Zoom in.`);
  place(cluster, 25.0, 36.95);
  $('zoomout').hidden = !near;
  routeLine.setAttribute('d', state.route.length ? 'M' + trip().map((r) => project(byId.get(r.id).lon, byId.get(r.id).lat).join(' ')).join('L') : '');
}
function zoom(t) {
  target = t;
  const from = [...view], to = boxFor(t), t0 = performance.now();
  cancelAnimationFrame(raf);
  if (calm.matches) { view = [...to]; draw(); return; }
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / 450), e = 1 - (1 - p) ** 3;
    view = from.map((v, n) => v + (to[n] - v) * e);
    draw();
    if (p < 1) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}
$('zoomout').addEventListener('click', () => { if (selected) close(false); zoom('all'); cluster.hidden = false; cluster.focus(); });
new ResizeObserver(draw).observe($('chart'));

// ── Filters ──────────────────────────────────────────────────────────
for (const f of ['food', 'wild', 'film', 'slow']) {
  $('filters').append(h('button', { type: 'button', class: `c-${f}`, 'aria-pressed': 'false', onclick: (e) => {
    filters.has(f) ? filters.delete(f) : filters.add(f);
    e.currentTarget.setAttribute('aria-pressed', filters.has(f));
    if (!selected) renderSide();
    draw();
  } }, THEMES[f].label));
}

// ── Side panel: the island index, or one island ──────────────────────
let moment = 'food';
function renderSide() {
  $('map').classList.toggle('open', !!selected);
  $('side').replaceChildren(...(selected ? [islandPage(byId.get(selected))] : index()));
}
let query = '';
/** Accents, case and the final sigma should not get in the way of a search. */
const norm = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ς/g, 'σ');
/** Where an island matches the search: '' for its name or tagline, or the theme that mentions it. */
function hit(i) {
  const x = norm(query.trim());
  if (!x || norm(`${i.name} ${i.gr}`).includes(x)) return '';
  const theme = Object.keys(i.moments).find((k) => { const m = i.moments[k]; return norm([m.title, m.text.replace(/[[\]|]+/g, ' '), m.line.gr, m.line.en].join(' ')).includes(x); });
  return theme ?? (norm(i.tag).includes(x) ? '' : undefined);
}
function index() {
  const title = h('h2', { 'aria-live': 'polite' }), rows = h('ul', { class: 'scroll', tabindex: '0', 'aria-label': 'Islands' });
  const fill = () => {
    const found = PLACES.filter(matches).map((i) => [i, hit(i)]).filter(([, k]) => k !== undefined);
    const names = [...filters].map((f) => THEMES[f].label.toLowerCase());
    const what = [query.trim() && `“${query.trim()}”`, names.join(' + ')].filter(Boolean).join(' and ');
    title.textContent = what ? `${found.length} ${found.length === 1 ? 'place' : 'places'} for ${what}` : 'Where would you go first?';
    rows.replaceChildren(...found.map(([i, k]) => { const by = pickedBy(i.id); return h('li', {},
      h('button', { type: 'button', class: 'isle', 'data-isle': i.id, onclick: () => open(i.id, undefined, k) }, h('b', {}, i.name, by.length > 0 && h('span', { class: 'by' }, `\u2665\uFE0E ${by.length > 1 ? 'both' : by[0]}`)), h('span', { class: 'gr', lang: 'el' }, i.gr), h('small', {}, k ? `${THEMES[k].label}: ${i.moments[k].title}` : i.tag), h('span', { class: 'dots', 'aria-hidden': 'true' }, ['food', 'wild', 'film', 'slow'].filter((t) => i.moments[t]).map((t) => h('i', { class: `c-${t}` }))))); }));
    if (!found.length) rows.append(h('li', { class: 'empty' }, 'Nothing matches. Try a food, a bird or a Greek word.'));
  };
  fill();
  return [
    h('div', { class: 'intro' }, title,
      h('p', {}, 'Open an island, tap any Greek word to hear it, and each heart the ones you like.'),
      h('div', { class: 'find' }, h('input', { type: 'search', id: 'find', placeholder: 'Search food, birds, Greek', 'aria-label': 'Search the islands', autocomplete: 'off', value: query, oninput: (e) => { query = e.target.value; fill(); } }),
        h('button', { type: 'button', class: 'quiet', onclick: surprise }, 'Surprise us'))),
    rows,
  ];
}
function surprise() {
  const pool = ISLANDS.filter(matches), fresh = pool.filter((i) => i.id !== lastSurprise && pickedBy(i.id).length < 2), from = fresh.length ? fresh : pool;
  if (!from.length) { toast('No island has all of those. Turn a filter off first.'); return; }
  const i = from[Math.floor(Math.random() * from.length)];
  lastSurprise = i.id; open(i.id);
  toast([h('b', { lang: 'el' }, 'Γιατί όχι;'), h('br'), `ya-TEE O-khee: why not? How about ${i.name}.`]);
}
let lastSurprise = null;
function heart(i, who) {
  const icon = s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  icon.append(s('path', { d: 'M12 20.5S3.5 15.3 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.5c0 6-8.5 11.2-8.5 11.2Z' }));
  return h('button', { type: 'button', class: 'heart', 'aria-pressed': state[who].includes(i.id), 'aria-label': `${PEOPLE[who]} likes ${i.name}`, onclick: (e) => {
    const on = !state[who].includes(i.id), before = snapshot();
    state[who] = on ? [...state[who], i.id] : state[who].filter((x) => x !== i.id);
    e.currentTarget.setAttribute('aria-pressed', on);
    save(); draw();
    if (saveFailed) toast('This browser would not save that. It will be gone when you close the page.');
    else if (on && state.v.includes(i.id) && state.l.includes(i.id)) toast([h('b', { lang: 'el' }, 'Πάμε!'), h('br'), `PA-meh: let's go! You both picked ${i.name}.`]);
    else if (!on && !pickedBy(i.id).length) undoable(`${i.name} is off your list.`, before);
  } }, icon, PEOPLE[who]);
}
function putAthens(at) { state.athens.at = at; save(); draw(); }
/** Athens gets a place in the order instead of hearts, or no place at all. */
function ends() {
  const row = [['first', 'Start here'], ['last', 'End here'], ['off', 'Skip it']].map(([at, label]) => h('button', { type: 'button', class: 'heart', 'aria-pressed': state.athens.at === at, onclick: (e) => { putAthens(at); row.forEach((b) => b.setAttribute('aria-pressed', b === e.currentTarget)); } }, label));
  return row;
}
function islandPage(i) {
  const keys = Object.keys(i.moments);
  if (!i.moments[moment]) moment = keys[0];
  const pool = PLACES.filter(matches), at = pool.indexOf(i);
  const step = (d) => pool.length > 1 && h('button', { type: 'button', class: 'quiet', 'data-step': d, onclick: () => open(pool[((at < 0 ? 0 : at + d) + pool.length) % pool.length].id, `[data-step="${d}"]`) }, d < 0 ? 'Previous' : 'Next');
  const pick = (k, focus) => {
    moment = k;
    keys.forEach((x) => { const t = $(`m-${x}`), on = x === k; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $(`p-${x}`).hidden = !on; });
    if (focus) $(`m-${k}`).focus();
  };
  return h('article', { class: 'page', 'aria-label': i.name },
    h('div', { class: 'bar' }, h('button', { type: 'button', class: 'quiet', onclick: () => close() }, 'All islands'), h('div', {}, step(-1), step(1))),
    h('div', { class: 'name' }, h('h2', {}, i.name), word(i.gr, i.say, i.name)),
    h('div', { class: 'hearts' }, i === ATHENS ? ends() : [heart(i, 'v'), heart(i, 'l')],
      h('button', { type: 'button', class: 'quiet note-btn', 'aria-pressed': !!state.notes[i.id], onclick: () => editNote(i) }, 'Note')),
    h('div', { class: 'moments', role: 'tablist', 'aria-label': `${i.name} by theme` }, keys.map((k, n) => h('button', { type: 'button', role: 'tab', class: `c-${k}`, id: `m-${k}`, 'aria-controls': `p-${k}`, 'aria-selected': k === moment, tabindex: k === moment ? 0 : -1, onclick: () => pick(k), onkeydown: (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); pick(keys[(n + d + keys.length) % keys.length], true); }
    } }, THEMES[k].label))),
    h('div', { class: 'mwrap' }, keys.map((k) => {
      const m = i.moments[k], L = m.line;
      return h('section', { class: `moment c-${k}`, role: 'tabpanel', id: `p-${k}`, 'aria-labelledby': `m-${k}`, hidden: k !== moment },
        h('div', { class: 'mh' }, h('h3', {}, m.title), k !== 'go' && want(i, k)), h('p', {}, rich(m.text)),
        h('button', { type: 'button', class: 'scene', onclick: (e) => speak(L.gr, L.say, L.en, e.currentTarget) },
          h('small', {}, h('span', {}, L.who), h('span', {}, 'Hear it')), h('b', { lang: 'el' }, L.gr), h('i', {}, L.say), h('em', {}, L.en)),
        h('p', { class: 'src' }, 'Source: ', link(m.src), m.src2 ? [', ', link(m.src2)] : null, k === 'go' ? ['. ', link(['Open in Google Maps', `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${i.name}, Greece`)}`])] : null));
    })));
}
/** Marks an idea to do. It then leads the list on the Today page. */
function want(i, k) {
  const key = `${i.id}/${k}`;
  return h('button', { type: 'button', class: 'quiet want', 'aria-pressed': state.want.includes(key), 'aria-label': `Save idea: ${i.moments[k].title}`, onclick: (e) => {
    const on = !state.want.includes(key);
    state.want = on ? [...state.want, key] : state.want.filter((x) => x !== key); save();
    e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.textContent = on ? 'Saved' : 'Save';
    toast(on ? 'Saved. It will be first on the Today page when you get there.' : 'Not saved any more.');
  } }, state.want.includes(key) ? 'Saved' : 'Save');
}
function editNote(i) {
  const before = snapshot();
  const area = h('textarea', { id: 'note', rows: '5', maxlength: '400', placeholder: 'Where you are staying, the boat time, a taverna someone told you about…', oninput: () => { state.notes[i.id] = area.value; if (!area.value.trim()) delete state.notes[i.id]; save(); } }, state.notes[i.id] || '');
  const d = modal(`Note on ${i.name}`, h('h2', {}, h('label', { for: 'note' }, `Your note on ${i.name}`)), area, h('p', { class: 'src' }, 'Saved as you type, on this device only. Share links leave it out.'));
  d.addEventListener('close', () => { $('side').querySelector('.note-btn')?.setAttribute('aria-pressed', !!state.notes[i.id]); if (before.notes[i.id] && !state.notes[i.id]) undoable('Note removed.', before); });
  area.focus();
}
function open(id, focus = '.bar button', theme) {
  if (theme) moment = theme;
  selected = id; // before show(), which draws whatever is selected
  if (current !== 'map') show('map');
  renderSide();
  zoom(byId.get(id).group || id);
  setHash(id);
  $('side').querySelector(focus)?.focus();
}
function close(refocus = true) {
  const was = selected;
  selected = null; renderSide(); draw(); setHash('map');
  if (refocus) $('side').querySelector(`[data-isle="${was}"]`)?.focus();
}

// Swipe on a phone, or use the arrow keys, to move between islands. Escape goes back.
{
  let from = null;
  const turn = (d) => $('side').querySelector(`[data-step="${d}"]`)?.click();
  $('side').addEventListener('touchstart', (e) => { from = selected && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  $('side').addEventListener('touchend', (e) => {
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from[0], dy = e.changedTouches[0].clientY - from[1];
    from = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) turn(dx < 0 ? 1 : -1);
  }, { passive: true });
  addEventListener('keydown', (e) => {
    if (current !== 'map' || !selected || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || document.querySelector('dialog') || e.target.closest?.('[role=tablist],input,textarea,select')) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); turn(e.key === 'ArrowRight' ? 1 : -1); }
    if (e.key === 'Escape') close();
  });
}

// ── Our list ─────────────────────────────────────────────────────────
function km(a, b) {
  const r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(x)));
}
let incoming = null; // a route that arrived by link and is waiting for a yes
function shareUrl(who) {
  const p = new URLSearchParams({ from: who, picks: state[who].join('.'), route: state.route.map((r) => `${r.id}-${r.nights}`).join('.'), athens: `${state.athens.at}-${state.athens.nights}` }); // never dates or notes
  return `${location.origin}${location.pathname}#${p}`;
}
async function share(who) {
  const url = shareUrl(who);
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: `${PEOPLE[who]}'s Greek islands`, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast(`${PEOPLE[who]}'s link is copied. Open it on the other phone to combine your picks.`); }
  catch { toast(['Copy this link: ', h('span', { style: 'user-select:all;overflow-wrap:anywhere' }, url)]); }
}
function readShare() {
  const p = new URLSearchParams(location.hash.slice(1)), who = p.get('from');
  if (!Object.hasOwn(PEOPLE, who ?? '')) return false;
  const hadRoute = state.route.length > 0;
  const route = cleanRoute((p.get('route') || '').split('.').map((x) => { const [id, nights] = x.split('-'); return { id, nights }; }));
  state[who] = cleanIds((p.get('picks') || '').split('.'));
  const [at, stay] = (p.get('athens') || '').split('-'), athens = at ? cleanAthens({ at, nights: stay }) : { ...state.athens };
  if (!hadRoute) { state.route = route; state.athens = athens; }
  save();
  const key = (r) => r.map((x) => x.id + x.nights).join();
  // Only offer an order made of islands that are on this list.
  const usable = route.filter((r) => state.route.some((x) => x.id === r.id));
  if (hadRoute && usable.length && (key(usable) !== key(state.route) || athens.at !== state.athens.at || athens.nights !== state.athens.nights)) incoming = { who, route: usable, athens };
  toast(`${PEOPLE[who]}'s picks are on your list.`);
  return true;
}
/** The shortest straight line order through every island, with Athens at its end if it is on, trying each last stop for each group of stops. */
function shortest(ids) {
  const at = ids.map((x) => byId.get(x)), n = at.length, best = new Map();
  for (let i = 0; i < n; i++) best.set(`${1 << i},${i}`, [0, [i]]);
  for (let m = 1; m < 1 << n; m++) for (let i = 0; i < n; i++) {
    const cur = best.get(`${m},${i}`); if (!cur) continue;
    for (let j = 0; j < n; j++) if (!(m & (1 << j))) {
      const k = `${m | (1 << j)},${j}`, d = cur[0] + km(at[i], at[j]);
      if (!best.has(k) || d < best.get(k)[0]) best.set(k, [d, [...cur[1], j]]);
    }
  }
  const [d, path] = at.map((x, i) => { const [len, p] = best.get(`${(1 << n) - 1},${i}`); return [len + (state.athens.at === 'off' ? 0 : km(x, ATHENS)), [...p]]; }).sort((a, b) => a[0] - b[0])[0];
  if (state.athens.at === 'first') path.reverse();
  return { d, ids: path.map((i) => ids[i]) };
}
const total = (ids) => ids.slice(1).reduce((n, x, i) => n + km(byId.get(ids[i]), byId.get(x)), 0);
function tidy() {
  const ids = state.route.map((r) => r.id), was = total(trip().map((r) => r.id)), s = shortest(ids), before = snapshot();
  if (s.d >= was) { toast('This is already the shortest order.'); return; }
  state.route = s.ids.map((id) => state.route.find((r) => r.id === id)); save(); together.render('[data-k="tidy"]');
  undoable(`${was - s.d} km shorter in a straight line. Check that the ferries run that way.`, before);
}
/** The route: every stop in order. Lucas and Veronica set all of it; nothing here is fixed. */
function routeView() {
  const both = state.route.filter((r) => state.v.includes(r.id) && state.l.includes(r.id)).map((r) => byId.get(r.id).name);
  const all = trip(), nights = all.reduce((n, r) => n + r.nights, 0), dates = arrivals(all, state.start), off = state.athens.at === 'off';
  const move = (n, d) => { const r = state.route; [r[n], r[n + d]] = [r[n + d], r[n]]; save(); together.render(`[data-k="${r[n + d].id}${d}"]`); };
  const change = (r, d) => { const s = r.id === 'athens' ? state.athens : r; s.nights = clampNights(s.nights + d); save(); together.render(`[data-k="${r.id}n${d}"]`); };
  const athens = (at, focus) => { putAthens(at); together.render(focus); };
  const stops = all.map((r, pos) => {
    const i = byId.get(r.id), prev = pos && byId.get(all[pos - 1].id), city = i === ATHENS, n = state.route.indexOf(r);
    const who = city ? 'First, last or not at all' : ['v', 'l'].filter((w) => state[w].includes(r.id)).map((w) => PEOPLE[w]).join(' and ');
    return h('li', { class: 'stop' }, h('span', { class: 'n' }, pos + 1),
      h('button', { type: 'button', class: 'nm', onclick: () => open(i.id) }, h('b', {}, i.name), h('small', {}, `${dates ? `From ${day(dates[pos])}. ` : ''}${who}${prev ? `. ${km(prev, i)} km from ${prev.name}` : ''}`), state.notes[r.id] && h('small', { class: 'mynote' }, state.notes[r.id])),
      h('div', { class: 'step nt' }, h('button', { type: 'button', class: 'sq', 'data-k': `${r.id}n-1`, 'aria-label': `Fewer nights ${city ? 'in' : 'on'} ${i.name}`, disabled: r.nights <= 1, onclick: () => change(r, -1) }, '−'), h('span', {}, `${r.nights} ${r.nights === 1 ? 'night' : 'nights'}`), h('button', { type: 'button', class: 'sq', 'data-k': `${r.id}n1`, 'aria-label': `More nights ${city ? 'in' : 'on'} ${i.name}`, disabled: r.nights >= 14, onclick: () => change(r, 1) }, '+'),
        city && h('button', { type: 'button', class: 'quiet', onclick: () => { const before = snapshot(); athens('off', '[data-k="addathens"]'); undoable('Athens is off the route.', before); } }, 'Leave out')),
      city ? h('div', { class: 'step mv' }, [['first', '↑'], ['last', '↓']].map(([at, arrow]) => h('button', { type: 'button', class: 'sq', 'data-k': `athens${at}`, 'aria-label': `Put Athens ${at}`, disabled: state.athens.at === at || !state.route.length, onclick: () => athens(at, `[data-k="athens${at}"]`) }, arrow)))
      : h('div', { class: 'step mv' }, h('button', { type: 'button', class: 'sq', 'data-k': `${r.id}-1`, 'aria-label': `Move ${i.name} earlier`, disabled: n === 0, onclick: () => move(n, -1) }, '↑'), h('button', { type: 'button', class: 'sq', 'data-k': `${r.id}1`, 'aria-label': `Move ${i.name} later`, disabled: n === state.route.length - 1, onclick: () => move(n, 1) }, '↓')));
  });
  return [
    h('h2', { class: 'tight' }, both.length ? `You both picked ${new Intl.ListFormat('en').format(both)}` : 'Your route'),
    h('p', { class: 'lede' }, state.route.length ? `${nights} ${nights === 1 ? 'night' : 'nights'} so far. Every stop starts at 3, so change what you like. Distances are straight lines, not ferry routes.` : 'Heart an island and it joins the route, ready for you to put in order.'),
    incoming && h('div', { class: 'note' }, `${PEOPLE[incoming.who]} has a different order or number of nights.`, h('div', { class: 'row' },
      h('button', { type: 'button', class: 'solid', onclick: () => { const rest = state.route.filter((r) => !incoming.route.some((x) => x.id === r.id)); state.route = [...incoming.route, ...rest]; state.athens = incoming.athens; incoming = null; save(); together.render(); } }, 'Use it'),
      h('button', { type: 'button', class: 'quiet', onclick: () => { incoming = null; together.render(); } }, 'Keep ours'))),
    h('label', { class: 'row start' }, h('span', {}, 'First night in Greece'), h('input', { type: 'date', id: 'start', value: state.start, min: '2020-01-01', max: '2099-12-31', onchange: (e) => { state.start = cleanDay(e.target.value); save(); together.render('#start'); } })),
    h('ol', { class: 'scroll stops', tabindex: '0', 'aria-label': 'Stops in order' }, stops.length ? stops : h('li', { class: 'empty' }, 'Nothing on the route yet.')),
    h('div', { class: 'row' },
      state.route.length ? h('button', { type: 'button', class: 'solid', onclick: shareMenu }, 'Share') : h('button', { type: 'button', class: 'solid', onclick: () => show('map') }, 'See the islands'),
      state.route.length > 1 && h('button', { type: 'button', class: 'quiet', 'data-k': 'tidy', onclick: tidy }, 'Shortest order'),
      off && h('button', { type: 'button', class: 'quiet', 'data-k': 'addathens', onclick: () => athens('last', '[data-k="athensfirst"]') }, 'Add Athens'),
      all.length > 0 && h('button', { type: 'button', class: 'quiet', onclick: () => window.print() }, 'Print')),
  ];
}
function shareMenu() {
  const status = h('p', { role: 'status', class: 'src' });
  const d = modal('Share', h('h2', {}, 'Share'),
    h('p', {}, 'A link carries one person\'s hearts, the order and the nights. Dates and notes stay out of it.'),
    h('div', { class: 'row' }, ['v', 'l'].filter((w) => state[w].length).map((w) => h('button', { type: 'button', class: 'solid', onclick: () => { d.close(); share(w); } }, `Share ${PEOPLE[w]}'s picks`))),
    h('p', {}, 'To move the whole plan to the other phone, dates and notes included, save it as a file and open that there under More, Restore. It replaces the plan on that phone.'),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'quiet', onclick: async () => { try { await backup(); status.textContent = 'Saved to your downloads.'; } catch { status.textContent = 'The file could not be made.'; } } }, 'Save the whole plan')), status);
}

// ── Polaroids: photos stay in this browser (IndexedDB) ───────────────
const db = () => new Promise((ok, no) => { const r = indexedDB.open('greece-polaroids', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function store(mode, fn) {
  const d = await db();
  try { return await new Promise((ok, no) => { const t = d.transaction('p', mode), q = fn(t.objectStore('p')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); }
  finally { d.close(); }
}
const urls = new Map();
async function loadPhotos() {
  for (const p of SHOTS) {
    if (urls.has(p.id)) continue;
    try { const b = await store('readonly', (o) => o.get(p.id)); if (b) urls.set(p.id, URL.createObjectURL(b)); } catch { return; }
  }
}
async function shrink(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1200 / Math.max(img.width, img.height));
  const c = h('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
  if (!blob) throw new Error('no image');
  return blob;
}
async function addPhoto(id, file) {
  try {
    const blob = await shrink(file);
    await putPhoto(id, blob); renderShots(`[data-k="${id}"]`); return true;
  } catch { toast('That photo could not be added. Try a JPEG or PNG, or free up some space.'); return false; }
}
const getPhoto = (id) => store('readonly', (o) => o.get(id));
/** Writes [id, photo] pairs all together or not at all. No photo empties the slot. */
async function putPhotos(pairs) {
  if (!pairs.length) return;
  await store('readwrite', (o) => {
    try { return pairs.map(([id, b]) => (b ? o.put(b, id) : o.delete(id))).at(-1); }
    catch (e) { o.transaction.abort(); throw e; }
  });
  for (const [id, b] of pairs) {
    if (urls.has(id)) URL.revokeObjectURL(urls.get(id));
    if (b) urls.set(id, URL.createObjectURL(b)); else urls.delete(id);
  }
}
const putPhoto = (id, blob) => putPhotos([[id, blob]]);
async function samePhoto(a, b) {
  if (!a || !b || a.size !== b.size) return !a && !b;
  const [x, y] = (await Promise.all([a.arrayBuffer(), b.arrayBuffer()])).map((z) => new Uint8Array(z));
  return x.every((v, i) => v === y[i]);
}
/** Takes back photo changes, given [id, was, became], except in slots that have changed again since. */
async function undoPhotos(changes) {
  const back = [];
  for (const [id, was, became] of changes) if (await samePhoto(await getPhoto(id), became)) back.push([id, was]);
  await putPhotos(back);
  return back.length > 0;
}
/** Draws the photo in its white frame with the caption, ready to save or send. */
async function framed(p) {
  await Promise.all(['italic 500 64px Cormorant', '400 40px "Didot GFS"'].map((f) => document.fonts.load(f, 'aΑ')));
  const img = await createImageBitmap(await store('readonly', (o) => o.get(p.id)));
  const c = h('canvas', { width: 1080, height: 1300 }), g = c.getContext('2d'), side = Math.min(img.width, img.height);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 1080, 1300);
  g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 60, 60, 960, 960);
  g.textAlign = 'center'; g.fillStyle = '#0b2545'; g.font = 'italic 500 64px Cormorant, serif'; g.fillText(state.caps[p.id] || p.name, 540, 1135, 960);
  g.fillStyle = '#0d5eaf'; g.font = '400 40px "Didot GFS", serif'; g.fillText(p.gr, 540, 1210, 960);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
  if (!blob) throw new Error('no image');
  return blob;
}
function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function viewPhoto(p) {
  const status = h('p', { class: 'src', role: 'status' }), cap = h('input', { type: 'text', id: 'cap', maxlength: '40', autocomplete: 'off', placeholder: p.name, value: state.caps[p.id] || '', oninput: () => { state.caps[p.id] = cap.value; if (!cap.value.trim()) delete state.caps[p.id]; save(); } });
  const pick = h('input', { type: 'file', accept: 'image/*', 'aria-label': `Change photo: ${p.name}`, onchange: async () => { if (pick.files[0]) { d.close(); await addPhoto(p.id, pick.files[0]); } } });
  const d = modal(p.name, h('img', { class: 'photo', src: urls.get(p.id), alt: state.caps[p.id] || p.name }), h('label', { for: 'cap' }, 'Caption'), cap,
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'solid', onclick: async () => {
        try {
          const blob = await framed(p), file = new File([blob], `${p.id}-polaroid.jpg`, { type: 'image/jpeg' });
          if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
          else { saveFile(blob, file.name); status.textContent = 'Saved to your downloads.'; }
        } catch (e) { if (e.name !== 'AbortError') status.textContent = 'That picture could not be made.'; }
      } }, 'Save framed picture'),
      h('span', { class: 'quiet file' }, 'Change', pick),
      h('button', { type: 'button', class: 'quiet', onclick: async () => {
        try {
          const blob = await getPhoto(p.id);
          await putPhoto(p.id, null);
          d.close(); renderShots(`[data-k="${p.id}"]`);
          toast('Photo removed.', [['Undo', async () => { try { hush(); if (!(await undoPhotos([[p.id, blob, null]]))) { toast('A newer photo is there now, so it stays.'); return; } if (current === 'shots') renderShots(`[data-k="${p.id}"]`); } catch { toast('That photo could not be put back.'); } }]]);
        } catch { status.textContent = 'That photo could not be removed.'; }
      } }, 'Remove')), status);
  d.addEventListener('close', () => { if (current === 'shots') renderShots(`[data-k="${p.id}"]`); });
}
let shotPage = 0;
function layout() {
  const w = innerWidth, t = innerHeight;
  if (t <= 500) return w < 560 ? [2, 1] : [4, 1];
  return w >= 1100 ? [t > 1000 && w < 2200 ? 4 : 6, 2] : w >= 700 ? [3, 2] : [2, 2];
}
function renderShots(focus) {
  const [c, r] = layout(), per = c * r, pages = Math.ceil(SHOTS.length / per);
  shotPage = Math.min(shotPage, pages - 1);
  const done = SHOTS.filter((p) => urls.has(p.id) || state.film.includes(p.id)).length;
  const turn = (d) => h('button', { type: 'button', class: 'quiet', 'data-k': `t${d}`, disabled: shotPage + d < 0 || shotPage + d >= pages, onclick: () => { shotPage += d; renderShots(`[data-k="t${d}"]`); } }, d < 0 ? 'Previous' : 'Next');
  $('shots').replaceChildren(
    h('div', { class: 'bar' }, h('h2', {}, `${done} of ${SHOTS.length} taken`), pages > 1 && h('div', {}, turn(-1), turn(1))),
    h('p', { class: 'lede' }, 'Add a photo, or tick the ones you shot on real film. Photos stay in this browser on this device.'),
    h('div', { class: 'pgrid', style: `--c:${c};--r:${r}` }, SHOTS.slice(shotPage * per, (shotPage + 1) * per).map((p) => {
      const url = urls.get(p.id), film = state.film.includes(p.id);
      const input = url ? h('button', { type: 'button', class: 'view', 'data-k': p.id, 'aria-label': `Open photo: ${state.caps[p.id] || p.name}`, onclick: () => viewPhoto(p) })
        : h('input', { type: 'file', accept: 'image/*', 'aria-label': `Add photo: ${p.name}`, 'data-k': p.id, onchange: (e) => { if (e.target.files[0]) addPhoto(p.id, e.target.files[0]); } });
      return h('figure', { class: 'pola', style: 'margin:0' },
        h('div', { class: 'frame' }, url ? h('img', { src: url, alt: '' }) : h('span', {}, film ? 'On film' : 'Add photo'), input),
        h('figcaption', { class: 'cap' }, h('b', {}, (url && state.caps[p.id]) || p.name), word(p.gr, p.say, p.name.toLowerCase()),
          url ? null
            : h('label', { title: 'Shot on film' }, h('input', { type: 'checkbox', checked: film, 'data-k': `f${p.id}`, 'aria-label': `Shot on film: ${p.name}`, onchange: (e) => { state.film = e.target.checked ? [...state.film, p.id] : state.film.filter((x) => x !== p.id); save(); renderShots(`[data-k="f${p.id}"]`); } }))));
    })));
  if (focus) $('shots').querySelector(focus)?.focus();
}
let lastLayout = '';
addEventListener('resize', () => { const l = layout().join(); if (current === 'shots' && l !== lastLayout) renderShots(); lastLayout = l; });

// ── Printed plan ─────────────────────────────────────────────────────
addEventListener('beforeprint', () => {
  const all = trip(), ids = all.map((r) => r.id), nights = all.reduce((n, r) => n + r.nights, 0), count = state.route.length, dates = arrivals(all, state.start), left = toSort(state, all, km).filter((x) => !state.sorted.includes(x.id));
  $('sheet').replaceChildren(h('h1', {}, "Veronica and Lucas's Greek islands"),
    ...(all.length ? [h('p', {}, `${nights} ${nights === 1 ? 'night' : 'nights'}, ${[state.athens.at !== 'off' && 'Athens', count && `${count} ${count === 1 ? 'island' : 'islands'}`].filter(Boolean).join(' and ')}`),
      h('ol', {}, all.map((r, n) => { const i = byId.get(r.id); return h('li', {}, h('h2', {}, `${i.name}, ${r.nights} ${r.nights === 1 ? 'night' : 'nights'}${dates ? ` from ${day(dates[n])}` : ''}`), state.notes[i.id] && h('p', { class: 'mynote' }, state.notes[i.id]),
        Object.keys(i.moments).filter((k) => k !== 'go').map((k) => h('p', {}, h('b', {}, i.moments[k].title), '. ', h('span', { lang: 'el' }, i.moments[k].line.gr), ` ${i.moments[k].line.say}. ${i.moments[k].line.en}`))); })),
      left.length > 0 && h('h2', {}, 'Still to sort'), left.length > 0 && h('ul', { class: 'packs' }, left.map((x) => h('li', {}, x.name))),
      h('h2', {}, 'To pack'), h('ul', { class: 'packs' }, [...packFor(ids), ...state.mine].map((p) => h('li', {}, p.name)))] : [h('p', {}, 'Nothing on the route yet.')]).filter(Boolean));
});

// ── More: backup, restore, offline ───────────────────────────────────
const asData = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
function fromData(t) {
  const m = typeof t === 'string' && /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(t);
  return m ? new Blob([Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }) : null;
}
async function backup() {
  const photos = {};
  for (const p of SHOTS) { const b = await store('readonly', (o) => o.get(p.id)); if (b) photos[p.id] = await asData(b); }
  saveFile(new Blob([JSON.stringify({ app: KEY, version: 1, state, photos })], { type: 'application/json' }), 'greek-islands-backup.json');
}
async function offlineReady() {
  if (!('caches' in window)) return false;
  try { return !!(await navigator.serviceWorker?.getRegistration())?.active && !!(await caches.match('./')); } catch { return false; }
}
$('more').addEventListener('click', () => {
  const status = h('p', { role: 'status', class: 'src' }), off = h('p', {}, 'Checking offline use…');
  const file = h('input', { type: 'file', accept: '.json,application/json', 'aria-label': 'Restore a backup file', onchange: async () => {
    const picked = file.files[0]; file.value = '';
    if (!picked) return;
    try {
      const data = JSON.parse(await picked.text());
      if (data?.app !== KEY) throw new Error('not ours');
      const next = clean(data.state), photos = SHOTS.map((p) => [p.id, fromData(data.photos?.[p.id])]).filter(([, b]) => b);
      status.replaceChildren(`This backup has ${next.route.length} islands and ${photos.length} photos. It replaces the route, dates, notes and ticks on this device. `, h('button', { type: 'button', class: 'solid', onclick: async () => {
        const before = snapshot(), swaps = [];
        try { for (const [id, b] of photos) swaps.push([id, (await getPhoto(id)) ?? null, b]); await putPhotos(photos); } catch { status.textContent = 'The photos did not fit on this device, so your list was left alone.'; return; }
        state = next; save(); d.close(); show(current, false); undoable('Backup restored.', before, () => undoPhotos(swaps));
      } }, 'Replace'));
    } catch { status.textContent = 'That is not a backup from this guide.'; }
  } });
  const d = modal('More', h('h2', {}, 'More'), off,
    h('p', {}, 'Your route, dates, notes and photos live only in this browser. A backup file moves them to another device.'),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'solid', onclick: async () => { try { await backup(); status.textContent = 'Backup saved to your downloads.'; } catch { status.textContent = 'The backup could not be made.'; } } }, 'Save a backup'),
      h('span', { class: 'quiet file' }, 'Restore', file)), status);
  offlineReady().then((yes) => { off.textContent = yes ? 'Saved on this device. It opens with no signal.' : 'Not saved for offline use yet. Open it once with a good signal.'; });
});

// ── Sections, address bar and theme ──────────────────────────────────
let current = 'map';
const together = makeTogether({ h, link, boxes: { plan: $('plan'), there: $('there') }, speak, voice, open: (id, theme) => open(id, undefined, theme), get: () => state, save, km, trip, routeView, people: PEOPLE });
const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
function setHash(x) { if (location.hash !== `#${x}`) history.pushState(null, '', `#${x}`); }
function show(id, push = true) {
  current = id;
  for (const t of tabs) { const on = t.getAttribute('aria-controls') === id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $(t.getAttribute('aria-controls')).hidden = !on; }
  if (id === 'plan' || id === 'there') together.show(id);
  if (id === 'shots') { renderShots(); loadPhotos().then(() => { if (current === 'shots' && urls.size) renderShots(); }); }
  if (id === 'map') { renderSide(); draw(); }
  if (push) setHash(id === 'map' && selected ? selected : id);
}
tabs.forEach((t, n) => {
  t.addEventListener('click', () => show(t.getAttribute('aria-controls')));
  t.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const x = tabs[(n + d + tabs.length) % tabs.length]; x.focus(); show(x.getAttribute('aria-controls')); });
});
function route() {
  if (location.hash.includes('from=') && readShare()) { history.replaceState(null, '', '#plan'); together.pick('route'); show('plan', false); return; }
  const x = { list: 'plan', together: 'plan' }[location.hash.slice(1)] ?? location.hash.slice(1); // older addresses
  if (!x && together.away()) { show('there', false); return; } // on the trip, open on today
  if (byId.has(x)) { selected = x; target = byId.get(x).group || x; view = [...boxFor(target)]; show('map', false); return; }
  selected = null; if (target !== 'all') { target = 'all'; view = [...FULL]; }
  show(['plan', 'there', 'shots'].includes(x) ? x : 'map', false);
}
addEventListener('popstate', route);
addEventListener('hashchange', () => { if (location.hash.includes('from=')) route(); });
const root = document.documentElement;
function paintTheme() { const dark = root.dataset.theme === 'dark'; $('theme').setAttribute('aria-pressed', dark); document.querySelector('meta[name=theme-color]').content = dark ? '#0b4a8f' : '#0d5eaf'; }
$('theme').addEventListener('click', () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('greece-theme', root.dataset.theme); } catch {} paintTheme(); });
addEventListener('storage', (e) => { if (e.key === KEY) { state = load(); save(); show(current, false); } });
paintTheme(); save(); route();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
