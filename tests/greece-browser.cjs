/**
 * Real browser check of the Greece guide. Needs Playwright and axe-core:
 *   python3 -m http.server 4173 &  node tests/greece-browser.cjs http://127.0.0.1:4173/greece/
 * Not part of CI, which runs without dependencies.
 */
const { chromium } = require('playwright');
const axe = require('fs').readFileSync(require.resolve('axe-core/axe.min.js', { paths: [process.cwd(), __dirname] }), 'utf8');
const url = process.argv[2] || 'http://127.0.0.1:4173/greece/';
let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const audit = () => {
  const d = document.documentElement, out = [];
  for (const el of document.querySelectorAll('.shell *')) {
    const r = el.getBoundingClientRect(); if (!r.height || el.closest('#pins,#sea')) continue;
    let limit = innerHeight, scrolls = false;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { if (/auto|scroll/.test(getComputedStyle(a).overflowY)) scrolls = true; if (a.tagName === 'MAIN') limit = a.getBoundingClientRect().bottom; }
    if (!scrolls && (r.bottom > limit + 1 || r.right > innerWidth + 1)) out.push(`${el.tagName}.${el.className}+${Math.round(r.bottom - limit)}`);
  }
  return { page: d.scrollHeight > d.clientHeight || d.scrollWidth > d.clientWidth, out };
};
(async () => {
  const b = await chromium.launch();
  const fresh = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, permissions: ['clipboard-read', 'clipboard-write'] }); const p = await c.newPage(); p.on('pageerror', (e) => ok(false, e.message)); p.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET|Failed to load/.test(m.text()) && ok(false, m.text())); await p.goto(url); return [p, c]; };
  const ids = await (async () => { const [p, c] = await fresh(800, 600); const x = await p.evaluate(async () => (await import('./islands.js')).ISLANDS.map((i) => [i.id, Object.keys(i.moments)])); await c.close(); return x; })();
  // Every island and moment, at every size: nothing cut off, nothing scrolls the page.
  await Promise.all([[1440, 900], [375, 812], [375, 667], [360, 640], [844, 390], [320, 256], [768, 1024], [3440, 1440]].map(async ([w, h]) => {
    const [p, c] = await fresh(w, h);
    const look = async (l) => { const r = await p.evaluate(audit); ok(!r.page && !r.out.length, `${w}x${h} ${l} page=${r.page} ${r.out.slice(0, 3)}`); };
    await look('index');
    for (const [id, ms] of ids) { await p.evaluate((x) => { location.hash = x; }, id); await p.waitForSelector(`article[aria-label]`); for (const m of ms) { if (w < 2200) await p.evaluate((x) => document.getElementById(`m-${x}`).click(), m); await look(`${id}/${m}`); } }
    for (const t of ['list', 'shots']) { await p.evaluate((x) => document.getElementById(`t-${x}`).click(), t); await look(t); }
    await c.close();
  }));
  await Promise.all(['light', 'dark'].flatMap((th) => [[1440, 900], [375, 812]].map(async ([w, h]) => {
    const [p, c] = await fresh(w, h); await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, th); await p.evaluate(axe);
    for (const x of ['map', 'crete', 'list?', 'list', 'shots']) { if (x === 'list?') { await p.click('.heart'); continue; } await p.evaluate((v) => { location.hash = v; }, x); await p.waitForTimeout(700);
      const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] })).violations.map((q) => `${q.id}: ${q.nodes[0].target} ${q.nodes[0].failureSummary.slice(0, 160)}`)); ok(!v.length, `axe ${th} ${w} ${x} ${v.join(' | ')}`); }
    await c.close();
  })));
  { // The main journey: filter, zoom, pick, order, share, reopen elsewhere, reload.
    const [p, c] = await fresh(1440, 900);
    await p.click('#filters button:has-text("Film")'); await p.click('#filters button:has-text("Wild")');
    ok((await p.locator('.isle b').allTextContents()).join() === 'Naxos,Crete,Kefalonia', 'filters combine');
    await p.click('#filters button:has-text("Film")'); await p.click('#filters button:has-text("Wild")');
    await p.click('.pin.cluster'); await p.waitForTimeout(600); await p.click('.pin:has-text("Naxos")');
    await p.click('.heart:has-text("Veronica")'); await p.click('.heart:has-text("Lucas")');
    ok(/both picked Naxos/.test(await p.textContent('#say')), 'match message');
    await p.click('.w >> nth=1'); ok(/γραβιέρα/.test(await p.textContent('#say')), 'word shows how to say it');
    await p.click('.bar button:has-text("Next")'); await p.click('.heart:has-text("Veronica")');
    await p.click('#t-list'); ok(/both picked Naxos/.test(await p.textContent('#list h2')), 'list names the match');
    await p.click('[aria-label="Move Sifnos earlier"]'); await p.click('[aria-label="More nights on Sifnos"]');
    ok((await p.locator('.nm b').allTextContents()).join() === 'Sifnos,Naxos', 'order'); ok(/7 nights/.test(await p.textContent('.lede')), 'nights');
    await p.click('text=Share Veronica'); const share = await p.evaluate(() => navigator.clipboard.readText());
    await p.reload(); ok((await p.locator('.nm b').allTextContents()).join() === 'Sifnos,Naxos', 'reload keeps list');
    await p.goBack().catch(() => {});
    const [q, d] = await fresh(375, 812); await q.click('.isle:has-text("Milos")'); await q.click('.heart:has-text("Lucas")');
    await q.goto(share); await q.waitForSelector('.note');
    ok((await q.locator('.nm b').allTextContents()).join() === 'Milos,Naxos,Sifnos', 'link merges with own picks');
    await q.click('text=Use it'); ok((await q.locator('.nm b').allTextContents()).join() === 'Sifnos,Naxos,Milos', 'shared order used');
    await q.goto(url + '#from=v&picks=<img src=x>.nope.naxos&route=naxos-999.zz-1'); await q.waitForTimeout(300);
    ok((await q.locator('#list img').count()) === 0, 'bad link is harmless');
    // Polaroid photo survives a reload, then can be removed.
    await q.click('#t-shots'); const png = await q.screenshot();
    await q.setInputFiles('.frame input >> nth=0', { name: 'a.png', mimeType: 'image/png', buffer: png }); await q.waitForSelector('.frame img');
    await q.reload(); await q.waitForSelector('.frame img'); ok(/1 of 12/.test(await q.textContent('#shots h2')), 'photo kept');
    await q.setInputFiles('.frame input >> nth=1', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('no') }); await q.waitForTimeout(300); ok(/could not be added/.test(await q.textContent('#say')), 'bad photo explained');
    await q.click('.rm'); await q.click('.rm'); await q.waitForSelector('.frame img', { state: 'detached' });
    // Offline.
    await q.evaluate(() => navigator.serviceWorker.ready); await q.waitForTimeout(500); await d.setOffline(true); await q.goto(url + '#milos'); await q.reload();
    ok(/Milos/.test(await q.textContent('.name h2')), 'works offline'); ok(await q.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px "Didot GFS"', 'Μ'); }), 'fonts offline');
    await c.close(); await d.close();
  }
  await b.close(); console.log(bad ? `${bad} of ${n} failed` : `All ${n} checks passed`); process.exit(bad ? 1 : 0);
})();
