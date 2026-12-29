// The Plan section (route, what is left to sort, comparing, months, packing) and the
// In Greece section (today, what to say, what to know, practice).
import { ISLANDS, PLACES, THEMES } from './islands.js';
import { SEASONS, TRAITS, FIT, QUESTIONS, PACK } from './play.js';
import { BEFORE, AFTER, FERRIES, GAP, PHRASES, KNOW, NEARBY } from './trip.js';

const byId = new Map(PLACES.map((i) => [i.id, i]));
const plain = (t) => t.replace(/\[\[(.*?)\|.*?\|(.*?)\]\]/g, '$1 ($2)');
const list = (a) => new Intl.ListFormat('en').format(a);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Every line you would say, once. Buying a ferry ticket is the same line on each island. */
export const LINES = PLACES.flatMap((i) => Object.entries(i.moments).filter(([k]) => k !== 'go' || i.id === 'naxos').map(([k, m]) => ({ key: `${i.id}/${k}`, isle: i, ...m.line })));
/** The packing list for a set of island ids. */
export const packFor = (ids) => PACK.map((p) => ({ ...p, hits: (p.on || []).filter((x) => ids.includes(x)) })).filter((p) => !p.on || p.hits.length);
/** Island scores for a list of picked traits, best first, with the traits that earned it. */
export function rank(picks) {
  return ISLANDS.map((i) => ({ i, n: picks.reduce((n, t) => n + (FIT[i.id][t] || 0), 0), why: [...new Set(picks)].filter((t) => (FIT[i.id][t] || 0) > 1).sort((a, b) => FIT[i.id][b] - FIT[i.id][a]) }))
    .sort((a, b) => b.n - a.n);
}

/** A day kept as yyyy-mm-dd, or '' when it is not a real one. */
export function cleanDay(x) {
  const m = typeof x === 'string' && /^(20\d\d)-(\d\d)-(\d\d)$/.exec(x);
  return m && new Date(+m[1], m[2] - 1, +m[3]).getMonth() === m[2] - 1 && +m[3] > 0 ? x : '';
}
const noon = (x) => { const [y, m, d] = x.split('-'); return new Date(+y, m - 1, +d, 12); };
export const day = (d) => d.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' });
/** The day each stop starts, or null with no first night set. */
export function arrivals(stops, start) {
  if (!start) return null;
  let n = 0;
  return stops.map((r) => { const d = noon(start); d.setDate(d.getDate() + n); n += r.nights; return d; });
}
/** Where the plan says they are: the stop, the day of the trip, and days until the next move. */
export function whereNow(stops, start, now = new Date()) {
  if (!start || !stops.length) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12), n = Math.round((today - noon(start)) / 864e5), total = stops.reduce((t, r) => t + r.nights, 0);
  if (n < 0) return { n, total, at: 0 };
  let end = 0;
  for (const [at, r] of stops.entries()) { end += r.nights; if (n < end) return { n, total, at, left: end - n }; }
  return { n, total, at: stops.length - 1, left: 0, over: n > total };
}
/** What this route leaves to sort. Lucas and Veronica do the booking; this only keeps track. */
export function toSort(st, stops, km) {
  const dates = arrivals(stops, st.start), out = [...BEFORE];
  stops.forEach((r, n) => {
    const i = byId.get(r.id), prev = n && byId.get(stops[n - 1].id), city = r.id === 'athens';
    if (prev) out.push({ id: `leg-${prev.id}-${i.id}`, name: `${prev.name} to ${i.name}`, why: `${dates ? `${day(dates[n])}. ` : ''}${km(prev, i)} km in a straight line.`, src: FERRIES, go: city ? prev.id : i.id });
    else if (!city) out.push({ id: `leg-in-${i.id}`, name: `Getting to ${i.name} when you land`, why: dates && day(dates[0]), src: FERRIES, go: i.id });
    out.push({ id: `stay-${i.id}`, name: `Somewhere to stay ${city ? 'in' : 'on'} ${i.name}`, why: `${r.nights} ${r.nights === 1 ? 'night' : 'nights'}${dates ? ` from ${day(dates[n])}` : ''}.` });
  });
  const last = stops.at(-1);
  if (last && last.id !== 'athens') out.push({ id: `leg-out-${last.id}`, name: `${byId.get(last.id).name} back to your flight`, ...GAP, go: last.id });
  return [...out, ...AFTER.filter((x) => !x.on || stops.some((r) => r.id === x.on)), ...st.todo.map((x) => ({ ...x, own: true }))];
}

export function makeTogether({ h, link, boxes, speak, voice, open, get, save, km, trip, routeView, people }) {
  const PANES = {
    plan: { label: 'Plan', sub: 'route', subs: { route: 'Route', sort: 'To sort', compare: 'Compare', when: 'When', pack: 'Packing' } },
    there: { label: 'In Greece', sub: 'today', subs: { today: 'Today', say: 'Say it', know: 'Good to know', greek: 'Practice' } },
  };
  let pane = 'plan', box = boxes.plan, month = 0, quiz = null, playing = false, card = null, pair = null, group = '';
  const q = (sel) => box.querySelector(sel);
  const solid = (label, onclick, more = {}) => h('button', { type: 'button', class: 'solid', onclick, ...more }, label);
  const quiet = (label, onclick, more = {}) => h('button', { type: 'button', class: 'quiet', onclick, ...more }, label);

  function match() {
    const leave = () => quiet('Back to compare', () => { playing = false; quiz = null; render('[data-k="quiz"]'); });
    if (!quiz) return [h('h2', {}, 'Which island are you two?'), h('p', { class: 'lede' }, 'Five quick questions each, then see where your answers meet. It is a game, not advice.'),
      h('div', { class: 'row' }, ['v', 'l'].map((w) => solid(`${people[w]} starts`, () => { quiz = { who: w, at: 0, v: [], l: [] }; render('.opt'); })), leave())];
    const other = quiz.who === 'v' ? 'l' : 'v', done = quiz.at >= QUESTIONS.length;
    if (done && !quiz[other].length && !quiz.alone) return [h('h2', {}, `Your turn, ${people[other]}`), h('p', { class: 'lede' }, `${people[quiz.who]} is done. Pass it over, no peeking.`),
      h('div', { class: 'row' }, solid('Start', () => { quiz.who = other; quiz.at = 0; render('.opt'); }), quiet('Skip to the answer', () => { quiz.alone = true; render('.result button'); }))];
    if (done) {
      const best = rank([...quiz.v, ...quiz.l]).slice(0, 3);
      const own = ['v', 'l'].filter((w) => quiz[w].length).map((w) => `${people[w]}: ${rank(quiz[w])[0].i.name}`);
      return [h('h2', {}, `Your answers meet on ${best[0].i.name}`), h('p', { class: 'lede' }, `Closest for each of you. ${own.join('. ')}.`),
        h('ol', { class: 'result' }, best.map(({ i, why }) => h('li', {}, h('button', { type: 'button', class: 'opt', onclick: () => open(i.id) }, h('b', {}, i.name), h('small', {}, why.length ? `For ${list(why.slice(0, 3).map((t) => TRAITS[t]))}` : i.tag))))),
        h('div', { class: 'row' }, quiet('Play again', () => { quiz = null; render('.solid'); }), leave())];
    }
    const [ask, opts] = QUESTIONS[quiz.at];
    return [h('p', { class: 'lede' }, `${people[quiz.who]}, ${quiz.at + 1} of ${QUESTIONS.length}`), h('h2', {}, ask),
      h('div', { class: 'opts' }, opts.map(([label, trait]) => h('button', { type: 'button', class: 'opt', onclick: () => { quiz[quiz.who].push(trait); quiz.at++; render('.opt, .solid'); } }, label)))];
  }

  function compare() {
    if (playing) return match();
    const st = get();
    if (!pair) { const r = st.route.map((x) => x.id); pair = [r[0] || 'naxos', r[1] || ISLANDS.find((i) => i.id !== (r[0] || 'naxos')).id]; }
    const [a, b] = pair.map((x) => byId.get(x));
    const pick = (n) => h('select', { 'aria-label': n ? 'Second island' : 'First island', 'data-k': `s${n}`, onchange: (e) => { const v = e.target.value; if (pair[1 - n] === v) pair[1 - n] = pair[n]; pair[n] = v; render(`[data-k="s${n}"]`); } },
      ISLANDS.map((i) => h('option', { value: i.id, selected: i.id === pair[n] }, i.name)));
    const row = (label, f) => h('tr', {}, h('th', { scope: 'row' }, label), h('td', {}, f(a)), h('td', {}, f(b)));
    const hearts = (i) => list(['v', 'l'].filter((w) => st[w].includes(i.id)).map((w) => people[w])) || 'Nobody yet';
    return [h('div', { class: 'bar' }, h('h2', { class: 'tight' }, `${a.name} or ${b.name}?`), quiet('Play the match game', () => { playing = true; render('.solid'); }, { 'data-k': 'quiz' })),
      h('div', { class: 'scroll sheet', tabindex: '0', 'aria-label': 'Comparison' }, h('table', { class: 'cmp' },
        h('thead', {}, h('tr', {}, h('td', {}), h('th', { scope: 'col' }, pick(0)), h('th', { scope: 'col' }, pick(1)))),
        h('tbody', {}, row('In short', (i) => i.tag), row('Hearts', hearts), Object.keys(THEMES).filter((k) => a.moments[k] || b.moments[k]).map((k) => row(THEMES[k].label, (i) => (i.moments[k] ? [h('button', { type: 'button', class: `lk c-${k}`, onclick: () => open(i.id, k) }, i.moments[k].title), k === 'go' && h('p', {}, plain(i.moments.go.text))] : 'Nothing in this guide'))),
          h('tr', {}, h('th', { scope: 'row' }, 'Apart'), h('td', { colspan: '2' }, `${km(a, b)} km in a straight line`)))))];
  }

  function when() {
    const rows = SEASONS.filter((x) => !month || x.months.includes(month));
    return [h('h2', { class: 'tight', 'aria-live': 'polite' }, month ? `${rows.length || 'Nothing'} in ${MONTHS[month - 1]}` : 'When to go'),
      h('div', { class: 'months', role: 'group', 'aria-label': 'Month' }, MONTHS.map((m, n) => h('button', { type: 'button', 'aria-pressed': month === n + 1, 'aria-label': m, 'data-k': `m${n}`, onclick: () => { month = month === n + 1 ? 0 : n + 1; render(`[data-k="m${n}"]`); } }, h('span', {}, m[0]), h('span', { class: 'rest' }, m.slice(1, 3))))),
      rows.length ? h('ul', { class: 'scroll sheet', tabindex: '0', 'aria-label': 'What happens when' }, rows.map((x) => h('li', {}, h('button', { type: 'button', class: `season c-${x.theme}`, onclick: () => open(x.id, x.theme) },
        h('b', {}, byId.get(x.id).name), h('span', {}, x.what), h('small', {}, x.when), h('span', { class: 'yr', 'aria-hidden': 'true' }, MONTHS.map((_, n) => h('i', { class: x.months.includes(n + 1) ? 'on' : null })))))))
        : h('p', { class: 'lede' }, 'This guide only lists dates it has a source for, and none fall in this month. The islands are still there.')];
  }

  function deal() {
    const st = get(), left = LINES.filter((l) => !st.learnt.includes(l.key) && l.key !== card?.line.key);
    const pool = left.length ? left : LINES, line = pool[Math.floor(Math.random() * pool.length)];
    const opts = [line, ...LINES.filter((l) => l.gr !== line.gr).sort(() => Math.random() - 0.5).slice(0, 2)].sort(() => Math.random() - 0.5);
    card = { line, opts, chosen: null };
  }
  function greek() {
    if (!card) deal();
    const { line, opts, chosen } = card, right = chosen === line.key;
    return [h('p', { class: 'lede' }, `${get().learnt.length} of ${LINES.length} learned. ${line.who}, ${line.isle.name}.`), h('h2', {}, `“${line.en}”`),
      h('div', { class: 'opts' }, opts.map((o) => h('button', { type: 'button', class: `opt${chosen && o === line ? ' yes' : chosen === o.key ? ' no' : ''}`, 'aria-disabled': !!chosen, onclick: () => {
        if (card.chosen) return;
        card.chosen = o.key; voice(line.gr);
        if (o === line && !get().learnt.includes(line.key)) { get().learnt.push(line.key); save(); }
        render('[data-k="next"]');
      } }, h('b', { lang: 'el' }, o.gr), h('small', {}, chosen ? `${o.say}: ${o.en}` : o.say)))),
      h('div', { class: 'row', role: 'status' }, chosen ? [solid('Next', () => { deal(); render('.opt'); }, { 'data-k': 'next' }), h('span', {}, right ? [h('b', { lang: 'el' }, 'Σωστά!'), ' (so-STA) Right.'] : 'Not that one. The right line is marked.')] : h('span', { class: 'lede' }, 'Which one would you say?'))];
  }

  function pack() {
    const st = get(), ids = trip().map((r) => r.id);
    const items = [...packFor(ids).map((p) => ({ id: p.id, name: p.name, why: p.why && `${list(p.hits.map((x) => byId.get(x).name))}, ${p.why}` })), ...st.mine.map((m) => ({ id: m.id, name: m.name, own: true }))];
    return [h('h2', { class: 'tight' }, `${items.filter((x) => st.packed.includes(x.id)).length} of ${items.length} packed`),
      h('p', { class: 'lede' }, st.route.length ? 'Ideas that follow the stops on your route. Add your own.' : 'Heart some islands and this list grows to match.'),
      ...checklist('Packing list', items, 'packed', 'mine')];
  }

  /** Rows to tick, with room to add your own. `ticks` and `mine` name where the state keeps them. */
  function checklist(label, items, ticks, mine) {
    const st = get(), keep = (fn, focus) => { const top = q('.scroll').scrollTop; fn(); save(); render(focus); q('.scroll').scrollTop = top; };
    const add = (e) => { e.preventDefault(); const name = q('#additem').value.trim().slice(0, 60); if (!name) return; st[mine].push({ id: `my${Date.now().toString(36)}`, name }); save(); render('#additem'); const s = q('.scroll'); s.scrollTop = s.scrollHeight; };
    return [h('ul', { class: 'scroll sheet', tabindex: '0', 'aria-label': label }, items.map((x) => h('li', { class: 'item' },
      h('label', {}, h('input', { type: 'checkbox', checked: st[ticks].includes(x.id), 'data-k': `p-${x.id}`, onchange: (e) => { const on = e.target.checked; keep(() => { st[ticks] = on ? [...st[ticks], x.id] : st[ticks].filter((y) => y !== x.id); }, `[data-k="p-${x.id}"]`); } }), h('span', {}, x.name, x.why && h('small', {}, x.why))),
      (x.go || x.src) && h('span', { class: 'links' }, x.go && h('button', { type: 'button', class: 'lk', 'aria-label': `Ways to get there: ${x.name}`, onclick: () => open(x.go, 'go') }, 'Ways'), x.src && link(x.src), x.src2 && link(x.src2)),
      x.own && h('button', { type: 'button', class: 'sq', 'aria-label': `Remove ${x.name}`, onclick: () => { st[mine] = st[mine].filter((y) => y.id !== x.id); st[ticks] = st[ticks].filter((y) => y !== x.id); save(); render('#additem'); } }, '×')))),
      h('form', { class: 'row add', onsubmit: add }, h('input', { id: 'additem', type: 'text', maxlength: '60', autocomplete: 'off', placeholder: 'Add your own', 'aria-label': 'Add your own item' }), h('button', { class: 'solid' }, 'Add'))];
  }
  function sort() {
    const st = get(), items = toSort(st, trip(), km);
    return [h('h2', { class: 'tight' }, `${items.filter((x) => st.sorted.includes(x.id)).length} of ${items.length} sorted`),
      h('p', { class: 'lede' }, 'You choose and book. This follows your route and keeps track of what is left.'),
      ...checklist('To sort', items, 'sorted', 'todo')];
  }

  // ── In Greece ──
  /** The stop to show: the one they chose, or the one the dates point to. */
  function here() {
    const st = get(), stops = trip(), now = whereNow(stops, st.start);
    return { stops, now, id: st.here || stops[now?.at ?? 0]?.id || 'athens' };
  }
  function today() {
    const st = get(), { stops, now, id } = here(), i = byId.get(id), planned = now && stops[now.at].id === id;
    const next = planned && now.n >= 0 && stops[now.at + 1] && byId.get(stops[now.at + 1].id);
    const line = !now ? 'Add your first night under Plan and this page follows your dates.'
      : now.n < 0 ? `${-now.n} ${now.n === -1 ? 'day' : 'days'} to go.`
      : now.over ? 'Welcome home. The Polaroids are waiting.'
      : `Day ${now.n + 1}.${next ? ` ${next.name} in ${now.left} ${now.left === 1 ? 'day' : 'days'}.${now.left === 1 ? ' Check the boat tonight.' : ''}` : ''}`;
    const month = new Date().getMonth() + 1, away = now && now.n >= 0 && !now.over;
    const keys = Object.keys(i.moments).filter((k) => k !== 'go'), rank = (k) => (st.done.includes(`${id}/${k}`) ? 2 : st.want.includes(`${id}/${k}`) ? 0 : 1);
    return [h('div', { class: 'bar' }, h('h2', {}, i.name), h('select', { id: 'here', 'aria-label': 'Where are you?', onchange: (e) => { st.here = e.target.value; save(); render('#here'); } },
        h('option', { value: '', selected: !st.here }, st.start ? 'Follow the dates' : 'Choose a place'), PLACES.map((x) => h('option', { value: x.id, selected: st.here === x.id }, x.name)))),
      h('p', { class: 'where' }, line),
      h('ul', { class: 'scroll sheet', tabindex: '0', 'aria-label': `Ideas for ${i.name}` },
        st.notes[id] && h('li', { class: 'pad mynote' }, st.notes[id]),
        keys.sort((a, b) => rank(a) - rank(b)).map((k) => { const key = `${id}/${k}`, m = i.moments[k], s = away && SEASONS.find((x) => x.id === id && x.theme === k); return h('li', { class: 'item' },
          h('label', {}, h('input', { type: 'checkbox', checked: st.done.includes(key), 'data-k': `d-${k}`, onchange: (e) => { st.done = e.target.checked ? [...st.done, key] : st.done.filter((x) => x !== key); save(); render(`[data-k="d-${k}"]`); } }),
            h('span', {}, m.title, h('small', {}, [st.done.includes(key) ? 'Done' : st.want.includes(key) && 'Saved', THEMES[k].label, s && (s.months.includes(month) ? 'in season now' : `best ${s.when[0].toLowerCase()}${s.when.slice(1)}`)].filter(Boolean).join(', ')))),
          quiet('Open', () => open(id, k), { 'aria-label': `Open ${m.title}` })); }),
        h('li', { class: 'pad' }, h('b', {}, 'Find near you'), h('p', { class: 'near' }, NEARBY.map((x) => link([x, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x)}`])))))];
  }
  function sayIt() {
    const { id } = here(), i = byId.get(id), g = group || 'basics';
    const lines = g === 'here' ? Object.values(i.moments).map((m) => m.line) : PHRASES[g].lines;
    return [h('div', { class: 'chips', role: 'group', 'aria-label': 'Situation' }, [...Object.entries(PHRASES).map(([k, x]) => [k, x.label]), ['here', i.name]].map(([k, label]) => h('button', { type: 'button', class: 'quiet', 'aria-pressed': k === g, 'data-k': `s-${k}`, onclick: () => { group = k; render(`[data-k="s-${k}"]`); } }, label))),
      h('ul', { class: 'scroll sheet', tabindex: '0', 'aria-label': 'Things to say' }, lines.map((L) => h('li', {}, h('button', { type: 'button', class: 'line', onclick: (e) => speak(L.gr, L.say, L.en, e.currentTarget) },
        h('small', {}, L.who), h('strong', {}, L.en), h('b', { lang: 'el' }, L.gr), h('i', {}, L.say)))))];
  }
  function know() {
    return [h('ul', { class: 'scroll sheet', tabindex: '0', 'aria-label': 'Good to know' }, KNOW.map((x) => h('li', { class: 'pad' }, h('h2', {}, x.title), h('p', {}, x.text),
      x.calls && h('p', { class: 'row' }, x.calls.map(([label, href]) => h('a', { class: 'solid call', href }, label))),
      h('p', { class: 'src' }, 'Source: ', link(x.src), x.src2 && [', ', link(x.src2)]))))];
  }

  const VIEWS = { route: routeView, sort, compare, when, pack, today, say: sayIt, know, greek };
  /** Opens a section, or one page in it. */
  function show(id) { if (id !== pane) { box.replaceChildren(); pane = id; box = boxes[id]; } render(); }
  function pick(sub) { for (const x of Object.values(PANES)) if (x.subs[sub]) x.sub = sub; }
  const away = () => { const { now } = here(); return !!now && now.n >= 0 && !now.over; };
  function render(focus) {
    const P = PANES[pane], keys = Object.keys(P.subs), go = (k) => { P.sub = k; render(`#g-${k}`); };
    box.replaceChildren(
      h('div', { class: 'subs', role: 'tablist', 'aria-label': P.label }, keys.map((k, n) => h('button', { type: 'button', role: 'tab', id: `g-${k}`, 'aria-controls': 'g-panel', 'aria-selected': k === P.sub, tabindex: k === P.sub ? 0 : -1, onclick: () => go(k), onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(keys[(n + d + keys.length) % keys.length]); } } }, P.subs[k]))),
      h('div', { class: `play ${P.sub === 'compare' && playing ? 'match' : P.sub === 'say' ? 'phrases' : P.sub}`, role: 'tabpanel', id: 'g-panel', 'aria-labelledby': `g-${P.sub}` }, VIEWS[P.sub]().filter(Boolean)));
    if (focus) { const f = q(focus); (f?.disabled ? f.parentElement.querySelector('button:not(:disabled)') : f)?.focus(); }
  }
  return { show, render, pick, away };
}
