import { ISLANDS, THEMES, SHOTS } from './islands.js';
import { LAND } from './land.js';

const $ = (id) => document.getElementById(id);
const byId = new Map(ISLANDS.map((i) => [i.id, i]));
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
const cleanIds = (a) => [...new Set(Array.isArray(a) ? a : [])].filter((x) => byId.has(x));
function cleanRoute(r) {
  const seen = new Set();
  return (Array.isArray(r) ? r : []).filter((s) => s && byId.has(s.id) && !seen.has(s.id) && seen.add(s.id))
    .map((s) => ({ id: s.id, nights: clampNights(s.nights) }));
}
function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  return { v: cleanIds(s.v), l: cleanIds(s.l), route: cleanRoute(s.route), film: (Array.isArray(s.film) ? s.film : []).filter((x) => SHOTS.some((p) => p.id === x)) };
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
let sayTimer;
function toast(...kids) {
  const box = $('say');
  box.replaceChildren(...kids); box.classList.add('on');
  clearTimeout(sayTimer); sayTimer = setTimeout(() => box.classList.remove('on'), 6000);
}
const greekVoice = () => ('speechSynthesis' in window ? speechSynthesis.getVoices().find((v) => /^el\b/i.test(v.lang)) : null);
if ('speechSynthesis' in window) speechSynthesis.getVoices(); // starts the voice list loading
function speak(gr, say, en, from) {
  document.querySelectorAll('.w.on').forEach((x) => x.classList.remove('on'));
  if (from?.classList.contains('w')) from.classList.add('on');
  const voice = greekVoice();
  if (voice) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(gr.replace(/;/g, '?'));
    u.voice = voice; u.lang = voice.lang; u.rate = 0.85;
    speechSynthesis.speak(u);
  }
  toast(h('b', { lang: 'el' }, gr), h('br'), `${say}: ${en}`, voice ? '' : h('small', {}, h('br'), 'No Greek voice on this device, so read it aloud.'));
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
for (const i of ISLANDS) {
  const b = h('button', { type: 'button', class: `pin ${i.side}`, onclick: () => open(i.id) }, h('span', {}, i.name));
  pinned.set(i.id, b); $('pins').append(b);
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
  for (const i of ISLANDS) {
    const el = pinned.get(i.id);
    el.hidden = i.group === 'cyclades' && !near;
    el.classList.toggle('off', !matches(i));
    el.setAttribute('aria-current', selected === i.id);
    place(el, i.lon, i.lat, i.side === 'l');
  }
  const n = ISLANDS.filter((i) => i.group && matches(i)).length;
  cluster.hidden = near; cluster.dataset.n = n; cluster.classList.toggle('off', !n);
  cluster.setAttribute('aria-label', `Cyclades, ${n} matching islands. Zoom in.`);
  place(cluster, 25.0, 36.95);
  $('zoomout').hidden = !near;
  routeLine.setAttribute('d', state.route.length > 1 ? 'M' + state.route.map((r) => project(byId.get(r.id).lon, byId.get(r.id).lat).join(' ')).join('L') : '');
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
  $('filters').append(h('button', { type: 'button', 'aria-pressed': 'false', onclick: (e) => {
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
function index() {
  const found = ISLANDS.filter(matches);
  const names = [...filters].map((f) => THEMES[f].label.toLowerCase());
  return [
    h('div', { class: 'intro' },
      h('h2', {}, names.length ? `${found.length} ${found.length === 1 ? 'island' : 'islands'} for ${names.join(' + ')}` : 'Where would you go first?'),
      h('p', {}, 'Open an island, tap any Greek word to hear it, and each heart the ones you like.')),
    h('ul', { class: 'scroll', tabindex: '0', 'aria-label': 'Islands' }, found.map((i) => h('li', {},
      h('button', { type: 'button', class: 'isle', 'data-isle': i.id, onclick: () => open(i.id) }, h('b', {}, i.name), h('span', { class: 'gr', lang: 'el' }, i.gr), h('small', {}, i.tag))))),
  ];
}
function heart(i, who) {
  const icon = s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  icon.append(s('path', { d: 'M12 20.5S3.5 15.3 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.5c0 6-8.5 11.2-8.5 11.2Z' }));
  return h('button', { type: 'button', class: 'heart', 'aria-pressed': state[who].includes(i.id), 'aria-label': `${PEOPLE[who]} likes ${i.name}`, onclick: (e) => {
    const on = !state[who].includes(i.id);
    state[who] = on ? [...state[who], i.id] : state[who].filter((x) => x !== i.id);
    e.currentTarget.setAttribute('aria-pressed', on);
    save(); draw();
    if (saveFailed) toast('This browser would not save that. It will be gone when you close the page.');
    else if (on && state.v.includes(i.id) && state.l.includes(i.id)) toast(h('b', { lang: 'el' }, 'Πάμε!'), h('br'), `PA-meh: let's go! You both picked ${i.name}.`);
  } }, icon, PEOPLE[who]);
}
function islandPage(i) {
  const keys = Object.keys(THEMES).filter((k) => i.moments[k]);
  if (!i.moments[moment]) moment = keys[0];
  const pool = ISLANDS.filter(matches), at = pool.indexOf(i);
  const step = (d) => pool.length > 1 && h('button', { type: 'button', class: 'quiet', 'data-step': d, onclick: () => open(pool[((at < 0 ? 0 : at + d) + pool.length) % pool.length].id, `[data-step="${d}"]`) }, d < 0 ? 'Previous' : 'Next');
  const pick = (k, focus) => {
    moment = k;
    keys.forEach((x) => { const t = $(`m-${x}`), on = x === k; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $(`p-${x}`).hidden = !on; });
    if (focus) $(`m-${k}`).focus();
  };
  return h('article', { class: 'page', 'aria-label': i.name },
    h('div', { class: 'bar' }, h('button', { type: 'button', class: 'quiet', onclick: () => close() }, 'All islands'), h('div', {}, step(-1), step(1))),
    h('div', { class: 'name' }, h('h2', {}, i.name), word(i.gr, i.say, i.name)),
    h('div', { class: 'hearts' }, heart(i, 'v'), heart(i, 'l')),
    h('div', { class: 'moments', role: 'tablist', 'aria-label': `${i.name} by theme` }, keys.map((k, n) => h('button', { type: 'button', role: 'tab', id: `m-${k}`, 'aria-controls': `p-${k}`, 'aria-selected': k === moment, tabindex: k === moment ? 0 : -1, onclick: () => pick(k), onkeydown: (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); pick(keys[(n + d + keys.length) % keys.length], true); }
    } }, THEMES[k].label))),
    h('div', { class: 'mwrap' }, keys.map((k) => {
      const m = i.moments[k], L = m.line;
      return h('section', { class: 'moment', role: 'tabpanel', id: `p-${k}`, 'aria-labelledby': `m-${k}`, hidden: k !== moment },
        h('h3', {}, m.title), h('p', {}, rich(m.text)),
        h('button', { type: 'button', class: 'scene', onclick: (e) => speak(L.gr, L.say, L.en, e.currentTarget) },
          h('small', {}, h('span', {}, L.who), h('span', {}, 'Hear it')), h('b', { lang: 'el' }, L.gr), h('i', {}, L.say), h('em', {}, L.en)),
        h('p', { class: 'src' }, 'Source: ', link(m.src), m.src2 ? [', ', link(m.src2)] : null));
    })));
}
function open(id, focus = '.bar button') {
  if (current !== 'map') show('map');
  selected = id;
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

// ── Our list ─────────────────────────────────────────────────────────
function km(a, b) {
  const r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(x)));
}
let incoming = null; // a route that arrived by link and is waiting for a yes
function shareUrl(who) {
  const p = new URLSearchParams({ from: who, picks: state[who].join('.'), route: state.route.map((r) => `${r.id}-${r.nights}`).join('.') });
  return `${location.origin}${location.pathname}#${p}`;
}
async function share(who) {
  const url = shareUrl(who);
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: `${PEOPLE[who]}'s Greek islands`, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast(`${PEOPLE[who]}'s link is copied. Open it on the other phone to combine your picks.`); }
  catch { toast('Copy this link: ', h('span', { style: 'user-select:all;overflow-wrap:anywhere' }, url)); $('say').style.pointerEvents = 'auto'; }
}
function readShare() {
  const p = new URLSearchParams(location.hash.slice(1)), who = p.get('from');
  if (!Object.hasOwn(PEOPLE, who ?? '')) return false;
  const hadRoute = state.route.length > 0;
  const route = cleanRoute((p.get('route') || '').split('.').map((x) => { const [id, nights] = x.split('-'); return { id, nights }; }));
  state[who] = cleanIds((p.get('picks') || '').split('.'));
  if (!hadRoute) state.route = route;
  save();
  const key = (r) => r.map((x) => x.id + x.nights).join();
  // Only offer an order made of islands that are on this list.
  const usable = route.filter((r) => state.route.some((x) => x.id === r.id));
  if (hadRoute && usable.length && key(usable) !== key(state.route)) incoming = { who, route: usable };
  toast(`${PEOPLE[who]}'s picks are on your list.`);
  return true;
}
function renderList(focus) {
  const both = state.route.filter((r) => state.v.includes(r.id) && state.l.includes(r.id)).map((r) => byId.get(r.id).name);
  const nights = state.route.reduce((n, r) => n + r.nights, 0);
  const move = (n, d) => { const r = state.route; [r[n], r[n + d]] = [r[n + d], r[n]]; save(); renderList(`[data-k="${r[n + d].id}${d}"]`); };
  const change = (r, d) => { r.nights = clampNights(r.nights + d); save(); renderList(`[data-k="${r.id}n${d}"]`); };
  const stops = state.route.map((r, n) => {
    const i = byId.get(r.id), prev = n && byId.get(state.route[n - 1].id);
    const who = ['v', 'l'].filter((w) => state[w].includes(r.id)).map((w) => PEOPLE[w]).join(' and ');
    return h('li', { class: 'stop' }, h('span', { class: 'n' }, n + 1),
      h('button', { type: 'button', class: 'nm', onclick: () => open(i.id) }, h('b', {}, i.name), h('small', {}, `${who}${prev ? `. ${km(prev, i)} km from ${prev.name}` : ''}`)),
      h('div', { class: 'step nt' }, h('button', { type: 'button', class: 'sq', 'data-k': `${r.id}n-1`, 'aria-label': `Fewer nights on ${i.name}`, disabled: r.nights <= 1, onclick: () => change(r, -1) }, '−'), h('span', {}, `${r.nights} ${r.nights === 1 ? 'night' : 'nights'}`), h('button', { type: 'button', class: 'sq', 'data-k': `${r.id}n1`, 'aria-label': `More nights on ${i.name}`, disabled: r.nights >= 14, onclick: () => change(r, 1) }, '+')),
      h('div', { class: 'step mv' }, h('button', { type: 'button', class: 'sq', 'data-k': `${r.id}-1`, 'aria-label': `Move ${i.name} earlier`, disabled: n === 0, onclick: () => move(n, -1) }, '↑'), h('button', { type: 'button', class: 'sq', 'data-k': `${r.id}1`, 'aria-label': `Move ${i.name} later`, disabled: n === state.route.length - 1, onclick: () => move(n, 1) }, '↓')));
  });
  $('list').replaceChildren(...[
    h('h2', {}, both.length ? `You both picked ${new Intl.ListFormat('en').format(both)}` : 'Our list'),
    h('p', { class: 'lede' }, stops.length ? `${nights} ${nights === 1 ? 'night' : 'nights'} so far. Distances are straight lines, so check the ferries before you fix an order.` : 'Every island either of you hearts lands here, ready to put in order.'),
    incoming && h('div', { class: 'note' }, `${PEOPLE[incoming.who]} has a different order or number of nights.`, h('div', { class: 'row' },
      h('button', { type: 'button', class: 'solid', onclick: () => { const rest = state.route.filter((r) => !incoming.route.some((x) => x.id === r.id)); state.route = [...incoming.route, ...rest]; incoming = null; save(); renderList(); } }, 'Use it'),
      h('button', { type: 'button', class: 'quiet', onclick: () => { incoming = null; renderList(); } }, 'Keep ours'))),
    stops.length ? h('ol', { class: 'scroll stops', tabindex: '0', 'aria-label': 'Islands in order' }, stops)
      : h('div', { class: 'scroll stops empty' }, h('p', {}, 'Nothing here yet. Open an island and press a heart.')),
    h('div', { class: 'row' }, stops.length ? ['v', 'l'].filter((w) => state[w].length).map((w) => h('button', { type: 'button', class: 'solid', onclick: () => share(w) }, `Share ${PEOPLE[w]}'s picks`)) : h('button', { type: 'button', class: 'solid', onclick: () => show('map') }, 'See the islands')),
  ].filter(Boolean));
  if (focus) { const f = $('list').querySelector(focus); (f?.disabled ? f.parentElement.querySelector('button:not(:disabled)') : f)?.focus(); }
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
      const input = h('input', { type: 'file', accept: 'image/*', 'aria-label': `${url ? 'Change' : 'Add'} photo: ${p.name}`, 'data-k': p.id, onchange: async (e) => {
        const file = e.target.files[0]; if (!file) return;
        try {
          const blob = await shrink(file);
          await store('readwrite', (o) => o.put(blob, p.id));
          if (urls.has(p.id)) URL.revokeObjectURL(urls.get(p.id));
          urls.set(p.id, URL.createObjectURL(blob)); renderShots(`[data-k="${p.id}"]`);
        } catch { toast('That photo could not be added. Try a JPEG or PNG, or free up some space.'); }
      } });
      return h('figure', { class: 'pola', style: 'margin:0' },
        h('div', { class: 'frame' }, url ? h('img', { src: url, alt: p.name }) : h('span', {}, film ? 'On film' : 'Add photo'), input),
        h('figcaption', { class: 'cap' }, h('b', {}, p.name), word(p.gr, p.say, p.name.toLowerCase()),
          url ? h('button', { type: 'button', class: 'rm', 'aria-label': `Remove photo: ${p.name}`, onclick: async () => {
            if (removeArmed !== p.id) { removeArmed = p.id; toast('Press × again to remove this photo.'); return; }
            removeArmed = null;
            try { await store('readwrite', (o) => o.delete(p.id)); URL.revokeObjectURL(url); urls.delete(p.id); renderShots(`[data-k="${p.id}"]`); } catch { toast('That photo could not be removed.'); }
          } }, '×')
            : h('label', { title: 'Shot on film' }, h('input', { type: 'checkbox', checked: film, 'data-k': `f${p.id}`, 'aria-label': `Shot on film: ${p.name}`, onchange: (e) => { state.film = e.target.checked ? [...state.film, p.id] : state.film.filter((x) => x !== p.id); save(); renderShots(`[data-k="f${p.id}"]`); } }))));
    })));
  if (focus) $('shots').querySelector(focus)?.focus();
}
let removeArmed = null;
let lastLayout = '';
addEventListener('resize', () => { const l = layout().join(); if (current === 'shots' && l !== lastLayout) renderShots(); lastLayout = l; });

// ── Sections, address bar and theme ──────────────────────────────────
let current = 'map';
const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
function setHash(x) { if (location.hash !== `#${x}`) history.pushState(null, '', `#${x}`); }
function show(id, push = true) {
  current = id;
  for (const t of tabs) { const on = t.getAttribute('aria-controls') === id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $(t.getAttribute('aria-controls')).hidden = !on; }
  if (id === 'list') renderList();
  if (id === 'shots') { renderShots(); loadPhotos().then(() => { if (current === 'shots' && urls.size) renderShots(); }); }
  if (id === 'map') { renderSide(); draw(); }
  if (push) setHash(id === 'map' && selected ? selected : id);
}
tabs.forEach((t, n) => {
  t.addEventListener('click', () => show(t.getAttribute('aria-controls')));
  t.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const x = tabs[(n + d + tabs.length) % tabs.length]; x.focus(); show(x.getAttribute('aria-controls')); });
});
function route() {
  if (location.hash.includes('from=') && readShare()) { history.replaceState(null, '', '#list'); show('list', false); return; }
  const x = location.hash.slice(1);
  if (byId.has(x)) { selected = x; target = byId.get(x).group || x; view = [...boxFor(target)]; show('map', false); return; }
  selected = null; if (target !== 'all') { target = 'all'; view = [...FULL]; }
  show(['list', 'shots'].includes(x) ? x : 'map', false);
}
addEventListener('popstate', route);
addEventListener('hashchange', () => { if (location.hash.includes('from=')) route(); });
const root = document.documentElement;
function paintTheme() { const dark = root.dataset.theme === 'dark'; $('theme').setAttribute('aria-pressed', dark); document.querySelector('meta[name=theme-color]').content = dark ? '#1b1d18' : '#f3ecdd'; }
$('theme').addEventListener('click', () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('greece-theme', root.dataset.theme); } catch {} paintTheme(); });
addEventListener('storage', (e) => { if (e.key === KEY) { state = load(); save(); show(current, false); } });
paintTheme(); save(); route();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
