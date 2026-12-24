// The Together section: a match quiz, comparing two islands, months, Greek practice and packing.
import { ISLANDS, PLACES, THEMES } from './islands.js';
import { SEASONS, TRAITS, FIT, QUESTIONS, PACK } from './play.js';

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

export function makeTogether({ h, box, word, voice, open, get, save, km, people }) {
  const SUBS = { match: 'Match', compare: 'Compare', when: 'When', greek: 'Greek', pack: 'Packing' };
  let sub = 'match', month = 0, quiz = null, card = null, pair = null;
  const q = (sel) => box.querySelector(sel);
  const solid = (label, onclick, more = {}) => h('button', { type: 'button', class: 'solid', onclick, ...more }, label);
  const quiet = (label, onclick, more = {}) => h('button', { type: 'button', class: 'quiet', onclick, ...more }, label);

  function match() {
    if (!quiz) return [h('h2', {}, 'Which island are you two?'), h('p', { class: 'lede' }, 'Five quick questions each, then see where your answers meet. It is a playful guess, not advice.'),
      h('div', { class: 'row' }, ['v', 'l'].map((w) => solid(`${people[w]} starts`, () => { quiz = { who: w, at: 0, v: [], l: [] }; render('.opt'); })))];
    const other = quiz.who === 'v' ? 'l' : 'v', done = quiz.at >= QUESTIONS.length;
    if (done && !quiz[other].length && !quiz.alone) return [h('h2', {}, `Your turn, ${people[other]}`), h('p', { class: 'lede' }, `${people[quiz.who]} is done. Pass it over, no peeking.`),
      h('div', { class: 'row' }, solid('Start', () => { quiz.who = other; quiz.at = 0; render('.opt'); }), quiet('Skip to the answer', () => { quiz.alone = true; render('.result button'); }))];
    if (done) {
      const best = rank([...quiz.v, ...quiz.l]).slice(0, 3);
      const own = ['v', 'l'].filter((w) => quiz[w].length).map((w) => `${people[w]}: ${rank(quiz[w])[0].i.name}`);
      return [h('h2', {}, `It's ${best[0].i.name}`), h('p', { class: 'lede' }, `Best match for each of you. ${own.join('. ')}.`),
        h('ol', { class: 'result' }, best.map(({ i, why }) => h('li', {}, h('button', { type: 'button', class: 'opt', onclick: () => open(i.id) }, h('b', {}, i.name), h('small', {}, why.length ? `For ${list(why.slice(0, 3).map((t) => TRAITS[t]))}` : i.tag))))),
        h('div', { class: 'row' }, quiet('Play again', () => { quiz = null; render('.solid'); }))];
    }
    const [ask, opts] = QUESTIONS[quiz.at];
    return [h('p', { class: 'lede' }, `${people[quiz.who]}, ${quiz.at + 1} of ${QUESTIONS.length}`), h('h2', {}, ask),
      h('div', { class: 'opts' }, opts.map(([label, trait]) => h('button', { type: 'button', class: 'opt', onclick: () => { quiz[quiz.who].push(trait); quiz.at++; render('.opt, .solid'); } }, label)))];
  }

  function compare() {
    const st = get();
    if (!pair) { const r = st.route.map((x) => x.id); pair = [r[0] || 'naxos', r[1] || ISLANDS.find((i) => i.id !== (r[0] || 'naxos')).id]; }
    const [a, b] = pair.map((x) => byId.get(x));
    const pick = (n) => h('select', { 'aria-label': n ? 'Second island' : 'First island', 'data-k': `s${n}`, onchange: (e) => { const v = e.target.value; if (pair[1 - n] === v) pair[1 - n] = pair[n]; pair[n] = v; render(`[data-k="s${n}"]`); } },
      ISLANDS.map((i) => h('option', { value: i.id, selected: i.id === pair[n] }, i.name)));
    const row = (label, f) => h('tr', {}, h('th', { scope: 'row' }, label), h('td', {}, f(a)), h('td', {}, f(b)));
    const hearts = (i) => list(['v', 'l'].filter((w) => st[w].includes(i.id)).map((w) => people[w])) || 'Nobody yet';
    return [h('h2', { class: 'tight' }, `${a.name} or ${b.name}?`),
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
    const st = get(), ids = [...st.route.map((r) => r.id), 'athens'];
    const items = [...packFor(ids).map((p) => ({ id: p.id, name: p.name, why: p.why && `${list(p.hits.map((x) => byId.get(x).name))}, ${p.why}` })), ...st.mine.map((m) => ({ id: m.id, name: m.name, own: true }))];
    const add = (e) => { e.preventDefault(); const name = q('#additem').value.trim().slice(0, 60); if (!name) return; st.mine.push({ id: `my${Date.now().toString(36)}`, name }); save(); render('#additem'); const s = q('.scroll'); s.scrollTop = s.scrollHeight; };
    return [h('h2', { class: 'tight' }, `${items.filter((x) => st.packed.includes(x.id)).length} of ${items.length} packed`),
      h('p', { class: 'lede' }, st.route.length ? 'This list follows Athens and the islands on your list.' : 'Ready for Athens. Heart some islands and it will grow to match.'),
      h('ul', { class: 'scroll sheet', tabindex: '0', 'aria-label': 'Packing list' }, items.map((x) => h('li', { class: 'item' },
        h('label', {}, h('input', { type: 'checkbox', checked: st.packed.includes(x.id), 'data-k': `p-${x.id}`, onchange: (e) => { const top = q('.scroll').scrollTop; st.packed = e.target.checked ? [...st.packed, x.id] : st.packed.filter((y) => y !== x.id); save(); render(`[data-k="p-${x.id}"]`); q('.scroll').scrollTop = top; } }), h('span', {}, x.name, x.why && h('small', {}, x.why))),
        x.own && h('button', { type: 'button', class: 'sq', 'aria-label': `Remove ${x.name}`, onclick: () => { st.mine = st.mine.filter((y) => y.id !== x.id); st.packed = st.packed.filter((y) => y !== x.id); save(); render('#additem'); } }, '×')))),
      h('form', { class: 'row add', onsubmit: add }, h('input', { id: 'additem', type: 'text', maxlength: '60', autocomplete: 'off', placeholder: 'Add your own', 'aria-label': 'Add your own item' }), h('button', { class: 'solid' }, 'Add'))];
  }

  const VIEWS = { match, compare, when, greek, pack };
  function go(k, focus) { sub = k; render(focus); }
  function render(focus) {
    const keys = Object.keys(SUBS);
    box.replaceChildren(
      h('div', { class: 'subs', role: 'tablist', 'aria-label': 'Together' }, keys.map((k, n) => h('button', { type: 'button', role: 'tab', id: `g-${k}`, 'aria-controls': 'g-panel', 'aria-selected': k === sub, tabindex: k === sub ? 0 : -1, onclick: () => go(k, `#g-${k}`), onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const x = keys[(n + d + keys.length) % keys.length]; go(x, `#g-${x}`); } } }, SUBS[k]))),
      h('div', { class: `play ${sub}`, role: 'tabpanel', id: 'g-panel', 'aria-labelledby': `g-${sub}` }, VIEWS[sub]().filter(Boolean)));
    if (focus) q(focus)?.focus();
  }
  return { render };
}
