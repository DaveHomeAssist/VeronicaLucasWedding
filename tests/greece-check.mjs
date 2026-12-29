/**
 * Static checks for the Greece guide. No dependencies: node tests/greece-check.mjs
 * Every fact keeps a source, every Greek phrase keeps its pronunciation,
 * and every file the guide loads is there and saved for offline use.
 */
import { readFileSync, existsSync } from 'node:fs';
import { ISLANDS, PLACES, SHOTS, THEMES } from '../greece/islands.js';
import { SEASONS, TRAITS, FIT, QUESTIONS, PACK } from '../greece/play.js';
import { LINES, packFor, rank, toSort, arrivals, whereNow, cleanDay } from '../greece/together.js';
import { undone } from '../greece/undo.js';
import { BEFORE, AFTER, PHRASES, KNOW, GAP, FERRIES } from '../greece/trip.js';

const dir = new URL('../greece/', import.meta.url);
const read = (f) => readFileSync(new URL(f, dir), 'utf8');
const fails = [];
const need = (ok, msg) => { if (!ok) fails.push(msg); };
const greek = (t) => /^[\u0370-\u03ff\s.,;!]+$/.test(t);

need(new Set(PLACES.map((i) => i.id)).size === PLACES.length, 'Place ids repeat.');
for (const i of PLACES) {
  need(greek(i.gr) && i.say && i.tag, `${i.id}: name, pronunciation or tagline missing.`);
  need(i.lon > 19 && i.lon < 29.2 && i.lat > 34.3 && i.lat < 41, `${i.id}: outside the map.`);
  need(i.moments.go && (i.moments.food || i.id === 'athens'), `${i.id}: needs food and getting there.`);
  for (const [k, m] of Object.entries(i.moments)) {
    const at = `${i.id}/${k}`;
    need(THEMES[k], `${at}: unknown theme.`);
    need(m.src?.[0] && /^https:\/\//.test(m.src[1]), `${at}: no source.`);
    need(!m.src2 || /^https:\/\//.test(m.src2[1]), `${at}: second source is not a link.`);
    need(greek(m.line.gr) && m.line.say && m.line.en && m.line.who, `${at}: phrase incomplete, or not all Greek letters.`);
    const words = [...m.text.matchAll(/\[\[(.*?)\]\]/g)].map((w) => w[1].split('|'));
    need(words.length > 0, `${at}: no Greek in the text.`);
    for (const w of words) need(w.length === 3 && greek(w[0]) && w[1] && w[2], `${at}: bad word ${w[0]}`);
  }
}
for (const s of SHOTS) need(greek(s.gr) && s.say, `Shot ${s.id}: Greek or pronunciation missing.`);

const island = new Map(PLACES.map((i) => [i.id, i]));
for (const x of SEASONS) {
  need(island.get(x.id)?.moments[x.theme], `Season ${x.id}/${x.theme}: no moment, so no source.`);
  need(x.when && x.months.length && x.months.every((m) => m >= 1 && m <= 12), `Season ${x.what}: months missing.`);
}
for (const i of ISLANDS) need(Object.keys(FIT[i.id] || {}).length && Object.keys(FIT[i.id]).every((t) => TRAITS[t]), `${i.id}: quiz traits missing or unknown.`);
for (const [ask, opts] of QUESTIONS) for (const [, t] of opts) need(TRAITS[t] && ISLANDS.some((i) => FIT[i.id][t]), `Quiz "${ask}": ${t} leads nowhere.`);
need(rank(['wild', 'quiet', 'wild', 'quiet', 'quiet'])[0].i.id === 'tilos', 'The quiz does not put the quiet bird island first.');
need(new Set(PACK.map((p) => p.id)).size === PACK.length, 'Packing ids repeat.');
for (const p of PACK) need(!p.on || (p.why && p.on.every((x) => island.has(x))), `Packing ${p.id}: unknown island or no reason.`);
need(!packFor([]).some((p) => p.on) && packFor(['sifnos']).some((p) => p.id === 'room'), 'The packing list does not follow the islands.');
need(new Set(LINES.map((l) => l.gr)).size > 30 && LINES.every((l) => LINES.filter((x) => x.en === l.en).every((x) => x.gr === l.gr)), 'Greek practice could mark a right answer wrong.');

// Practical help: phrases read as Greek, facts keep a source, and the to sort list follows the route.
for (const [g, x] of Object.entries(PHRASES)) for (const l of x.lines) need(greek(l.gr) && l.who && l.say && l.en, `Phrase ${g}/${l.en}: incomplete, or not all Greek letters.`);
for (const x of [...KNOW, ...BEFORE.filter((b) => b.id !== 'flights'), ...AFTER, GAP]) need(/^https:\/\//.test(x.src?.[1]) && (!x.src2 || /^https:\/\//.test(x.src2[1])), `${x.title || x.name || 'Gap'}: no source.`);
need(/^https:/.test(FERRIES[1]), 'Ferry link missing.');
const stops = [{ id: 'naxos', nights: 3 }, { id: 'milos', nights: 2 }, { id: 'athens', nights: 2 }], none = { start: '', todo: [] };
const ids = (r, st = none) => toSort(st, r, () => 1).map((x) => x.id);
need(['leg-in-naxos', 'stay-naxos', 'leg-naxos-milos', 'leg-milos-athens', 'stay-athens', 'acropolis'].every((x) => ids(stops).includes(x)) && !ids(stops).some((x) => x.startsWith('leg-out')), 'To sort does not follow the route.');
need(ids(stops.slice(0, 2)).includes('leg-out-milos') && !ids(stops.slice(0, 2)).includes('acropolis'), 'Leaving Athens out should drop its jobs.');
need(new Set(ids(stops)).size === ids(stops).length, 'To sort ids repeat.');
need(cleanDay('2027-02-30') === '' && cleanDay('<b>') === '' && cleanDay('2027-05-04') === '2027-05-04', 'Bad dates get through.');
need(arrivals(stops, '') === null && arrivals(stops, '2027-03-27')[1].getDate() === 30, 'Arrival days are wrong across the clock change.');
const at = (y, m, d) => { const x = whereNow(stops, '2027-05-04', new Date(y, m - 1, d, 23, 30)); return [x.n, x.at, x.left, !!x.over].join(); };
need(at(2027, 5, 4) === '0,0,3,false' && at(2027, 5, 7) === '3,1,2,false' && at(2027, 5, 11) === '7,2,0,false' && at(2027, 5, 12) === '8,2,0,true' && at(2027, 5, 1) === '-3,0,,false', 'Today does not follow the dates.');

// Undo takes back one change and keeps later ones.
{
  const base = { v: ['naxos', 'crete', 'syros'], l: ['crete'], route: ['naxos', 'crete', 'syros'].map((id) => ({ id, nights: 3 })), notes: { naxos: 'a' }, packed: [], mine: [], athens: { at: 'last', nights: 3 }, start: '' };
  const copy = (x) => JSON.parse(JSON.stringify(x)), make = (from, fn) => { const x = copy(from); fn(x); return x; }, eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const cases = {
    'right away, it is exactly as before': [(x) => { x.v = ['naxos']; x.route = [x.route[1]]; x.notes = {}; x.start = '2027-05-04'; x.athens = { at: 'off', nights: 5 }; x.packed = ['sun']; }, () => {}, (x) => eq(x, base)],
    'nights and ticks after a new order': [(x) => x.route.reverse(), (x) => { x.route[0].nights = 7; x.packed.push('sun'); }, (x) => x.route.map((r) => r.id + r.nights).join() === 'naxos3,crete3,syros7' && x.packed.join() === 'sun'],
    'a stop added after a new order': [(x) => x.route.reverse(), (x) => { x.v.push('milos'); x.route.push({ id: 'milos', nights: 2 }); }, (x) => x.v.includes('milos') && x.route.length === 4 && x.route.filter((r) => r.id !== 'milos').map((r) => r.id).join() === 'naxos,crete,syros'],
    'an order set by hand since': [(x) => x.route.reverse(), (x) => { x.route = [x.route[1], x.route[0], x.route[2]]; }, (x) => x.route.map((r) => r.id).join() === 'crete,syros,naxos'],
    'a heart, back in its place with its nights': [(x) => { x.v = ['naxos', 'syros']; x.route.splice(1, 1); }, (x) => { x.l.push('naxos'); x.route[0].nights = 9; }, (x) => x.v.join() === 'naxos,crete,syros' && x.l.join() === 'crete,naxos' && x.route.map((r) => r.id + r.nights).join() === 'naxos9,crete3,syros3'],
    'a note written since': [(x) => { delete x.notes.naxos; }, (x) => { x.notes.naxos = 'new'; }, (x) => x.notes.naxos === 'new'],
    'a restored backup': [(x) => { x.v = ['milos']; x.l = []; x.route = [{ id: 'milos', nights: 4 }]; x.notes = { naxos: 'theirs' }; }, (x) => { x.mine.push({ id: 'my1', name: 'Cards' }); x.l.push('tilos'); x.route.push({ id: 'tilos', nights: 3 }); }, (x) => x.v.join() === 'naxos,crete,syros' && x.l.join() === 'crete,tilos' && x.notes.naxos === 'a' && x.mine.length === 1 && ['naxos', 'crete', 'syros', 'tilos'].every((k) => x.route.some((r) => r.id === k))],
  };
  for (const [name, [change, later, good]] of Object.entries(cases)) { const after = make(base, change), now = make(after, later), kept = copy(now); need(good(undone(base, after, now)), `Undo loses or keeps the wrong thing: ${name}.`); need(eq(now, kept), `Undo changed its input: ${name}.`); }
}

const sw = read('sw.js');
const files = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'(.*?)'/g)].map((m) => m[1]);
for (const f of files) need(existsSync(new URL(f === './' ? 'index.html' : f, dir)), `Offline list names a missing file: ${f}`);
const css = read('guide.css'), html = read('index.html');
for (const [, f] of css.matchAll(/url\((?!"data:)(.*?)\)/g)) need(files.includes(f), `Not saved for offline: ${f}`);
for (const [, f] of html.matchAll(/(?:src|href)="(?!https?:)([^"#]+)"/g)) need(files.includes(f), `Not saved for offline: ${f}`);
for (const f of files.filter((x) => x.endsWith('.js'))) for (const [, x] of read(f).matchAll(/from '\.\/(.*?)'/g)) need(files.includes(x), `Not saved for offline: ${x}`);
need(/name="robots" content="noindex/.test(html), 'The guide must stay out of search results.');
need(!/\binnerHTML\b/.test(read('guide.js') + read('together.js')), 'Build text with nodes, not innerHTML: share links are untrusted.');

if (fails.length) { console.error(fails.map((f) => `FAIL: ${f}`).join('\n')); process.exit(1); }
console.log(`Greece guide: ${ISLANDS.length} islands checked.`);
