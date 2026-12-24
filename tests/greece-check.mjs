/**
 * Static checks for the Greece guide. No dependencies: node tests/greece-check.mjs
 * Every fact keeps a source, every Greek phrase keeps its pronunciation,
 * and every file the guide loads is there and saved for offline use.
 */
import { readFileSync, existsSync } from 'node:fs';
import { ISLANDS, PLACES, SHOTS, THEMES } from '../greece/islands.js';
import { SEASONS, TRAITS, FIT, QUESTIONS, PACK } from '../greece/play.js';
import { LINES, packFor, rank } from '../greece/together.js';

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
