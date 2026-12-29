/**
 * Real browser check of the Greece guide. Needs Playwright and axe-core:
 *   python3 -m http.server 4173 &  node tests/greece-browser.cjs http://127.0.0.1:4173/greece/
 * Add `sizes`, `journeys` or `safety` after the address to run one part; the parts can run side by side.
 * Not part of CI, which runs without dependencies.
 */
const { chromium } = require('playwright');
const axe = require('fs').readFileSync(require.resolve('axe-core/axe.min.js', { paths: [process.cwd(), __dirname] }), 'utf8');
const url = process.argv[2] || 'http://127.0.0.1:4173/greece/', part = process.argv[3];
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
/** Reported bugs, each with made up data: text out of reach, hearts missing from the map, undo losing work, printing Athens alone. */
async function safety(fresh) {
  const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('greece-guide')));
  const start = async (state, hash = 'plan', w = 1440, h = 900) => { const [p, c] = await fresh(w, h); await p.evaluate(([s, x]) => { localStorage.setItem('greece-guide', JSON.stringify(s)); location.hash = x; location.reload(); }, [state, hash]); await p.waitForFunction(() => document.querySelector('#count').textContent !== '' ); return [p, c]; };
  const undo = (p) => p.click('#sayacts >> text=Undo');
  const order = (s) => s.route.map((r) => r.id).join();
  // A flat colored photo, and reading back the color kept in a slot.
  const jpeg = (p, color) => p.evaluate((x) => { const c = document.createElement('canvas'); c.width = c.height = 40; const g = c.getContext('2d'); g.fillStyle = x; g.fillRect(0, 0, 40, 40); return c.toDataURL('image/jpeg'); }, color);
  const shot = async (p, color) => ({ name: `${color}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from((await jpeg(p, color)).split(',')[1], 'base64') });
  const kept = (p, id) => p.evaluate(async (x) => {
    const d = await new Promise((ok) => { const r = indexedDB.open('greece-polaroids', 1); r.onsuccess = () => ok(r.result); });
    const blob = await new Promise((ok) => { const r = d.transaction('p').objectStore('p').get(x); r.onsuccess = () => ok(r.result); }); d.close();
    if (!blob) return 'none';
    const i = await createImageBitmap(blob), c = document.createElement('canvas'), g = c.getContext('2d'); g.drawImage(i, 0, 0); const [r, v, b] = g.getImageData(5, 5, 1, 1).data;
    return r > 150 && b < 100 ? 'red' : b > 150 && r < 100 ? 'blue' : v > 80 ? 'green' : 'other';
  }, id);
  const add = async (p, id, color) => { await p.setInputFiles(`input[data-k="${id}"]`, await shot(p, color)); await p.waitForSelector(`.view[data-k="${id}"]`); };
  const restore = async (p, state, photos) => {
    await p.click('#more'); await p.setInputFiles('dialog input[type=file]', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'greece-guide', version: 1, state, photos })) });
    await p.click('dialog >> text=Replace');
  };
  const two = { v: ['naxos', 'crete', 'syros'], l: [], route: [{ id: 'naxos', nights: 3 }, { id: 'crete', nights: 3 }, { id: 'syros', nights: 3 }] };
  const jobs = {
    async 'text can be reached'() {
      for (const [w, h] of [[1280, 720], [1366, 768], [1024, 600], [900, 501]]) {
        const [p, c] = await fresh(w, h), cut = [];
        for (const id of ['naxos', 'crete', 'athens', 'lesvos']) { await p.evaluate((x) => { location.hash = x; }, id); await p.waitForSelector('article.page');
          for (const m of await p.locator('.moments [role=tab]').all()) { await m.click(); const box = await p.locator('.mwrap').boundingBox(); await p.mouse.move(box.x + 40, Math.min(box.y + 40, h - 10)); await p.mouse.wheel(0, 2000); await p.waitForTimeout(60);
            const over = await p.evaluate(() => Math.round(document.querySelector('.moment:not([hidden]) .src').getBoundingClientRect().bottom - innerHeight)); if (over > 0) cut.push(`${id}/${await m.textContent()}+${over}`); } }
        ok(!cut.length, `${w}x${h}: text out of reach: ${cut.length} tabs, ${cut.slice(0, 3)}`); await c.close();
      }
    },
    async 'hearts on the map'() {
      const [p, c] = await start({ v: ['crete', 'naxos'], l: ['crete'] }, 'map');
      const seen = (name) => p.evaluate((x) => { const e = [...document.querySelectorAll('.pin')].find((q) => q.textContent.startsWith(x)); const t = getComputedStyle(e.querySelector('span'), '::after').content; return (t.match(/\u2665/g) || []).length; }, name);
      ok((await seen('Crete')) === 2, `Crete shows ${await seen('Crete')} hearts on the map, expected 2`); ok((await seen('Tilos')) === 0, 'no heart without a pick'); ok((await seen('Cyclades')) === 1, 'the Cyclades pin says a pick is inside');
      const width = () => p.locator('.pin:has-text("Tilos") span').evaluate((e) => e.offsetWidth); const was = await width(); await p.click('.isle:has-text("Tilos")'); await p.click('.heart:has-text("Lucas")'); ok((await seen('Tilos')) === 1 && (await width()) > was, 'a new heart is drawn at once'); await p.click('.heart:has-text("Lucas")'); ok((await seen('Tilos')) === 0, 'and goes away'); await c.close();
    },
    async 'undo keeps later changes'() {
      const [p, c] = await start(two);
      await p.click('[data-k=tidy]'); ok(order(await saved(p)) !== 'naxos,crete,syros', 'order changed'); await p.click('[data-k="naxosn1"]'); await p.click('#g-pack'); await p.check('[data-k=p-passport]'); await undo(p);
      let s = await saved(p); ok(order(s) === 'naxos,crete,syros', `undo puts the order back: ${order(s)}`); ok(s.route.find((r) => r.id === 'naxos').nights === 4, 'undo keeps nights changed since'); ok(s.packed.includes('passport'), 'undo keeps a packing tick made since'); await c.close();
      { const [q, d] = await start({ ...two, notes: { crete: 'Old note' } }, 'crete'); await q.click('.heart:has-text("Veronica")'); await q.click('.note-btn'); await q.fill('#note', 'Written after'); await q.keyboard.press('Escape'); await q.waitForSelector('dialog', { state: 'detached' }); await undo(q);
        s = await saved(q); ok(s.v.includes('crete') && order(s) === 'naxos,crete,syros', `the heart and its place come back: ${order(s)}`); ok(s.notes.crete === 'Written after', 'undo keeps a note written since'); await d.close(); }
      { const [q, d] = await start(two); await q.click('text=Leave out'); await q.fill('#start', '2027-05-04'); await q.click('[data-k="creten1"]'); await undo(q); s = await saved(q); ok(s.athens.at === 'last' && s.start === '2027-05-04' && s.route[1].nights === 4, 'Athens comes back, the date and nights stay'); await d.close(); }
      { const [q, d] = await start(two); await q.click('[data-k=tidy]'); const id = (await saved(q)).route[0].id; await q.click(`[data-k="${id}1"]`); const mine = order(await saved(q)); await undo(q); ok(order(await saved(q)) === mine && /nothing/i.test(await q.textContent('#say')), 'an order set by hand since then stays, and the page says so'); await d.close(); }
    },
    async 'undo a restore'() {
      const [p, c] = await start({ ...two, caps: { cat: 'Mine' }, notes: { naxos: 'Mine' } }, 'shots'); await add(p, 'coffee', 'red'); await add(p, 'pastry', 'red');
      const from = { v: ['milos'], l: [], caps: { cat: 'Theirs' }, notes: { naxos: 'Theirs' } }, photos = { coffee: await jpeg(p, 'blue'), ferry: await jpeg(p, 'blue') };
      await restore(p, from, photos); await p.waitForSelector('dialog', { state: 'detached' }); ok((await kept(p, 'coffee')) === 'blue' && (await saved(p)).v.join() === 'milos', 'the backup replaces what was there'); await undo(p); await p.waitForTimeout(400);
      ok((await kept(p, 'coffee')) === 'red', `undo brings back a replaced photo: ${await kept(p, 'coffee')}`); ok((await kept(p, 'ferry')) === 'none', 'undo takes out a photo the backup added'); ok((await kept(p, 'pastry')) === 'red', 'a photo the backup never touched stays');
      const s = await saved(p); ok(order(s) === 'naxos,crete,syros' && s.notes.naxos === 'Mine' && s.caps.cat === 'Mine', 'undo brings back the plan'); ok((await p.locator('.frame img').count()) === 2, 'the page shows the photos it kept'); await p.reload(); await p.waitForSelector('.frame img'); ok((await kept(p, 'coffee')) === 'red', 'still there after a reload'); await c.close();
      { // A photo and a note added after the restore are later work, so undo leaves them.
        const [q, d] = await start(two, 'shots'); await add(q, 'coffee', 'red'); await restore(q, from, { coffee: await jpeg(q, 'blue'), ferry: await jpeg(q, 'blue') }); await q.waitForSelector('.view[data-k="ferry"]'); await add(q, 'pastry', 'green'); await q.setInputFiles('.frame input[data-k="cat"]', await shot(q, 'green')).catch(() => {});
        await q.click('.view[data-k="ferry"]'); await q.setInputFiles('dialog input[type=file]', await shot(q, 'green')); await q.waitForSelector('dialog', { state: 'detached' }); await q.waitForTimeout(300); await undo(q); await q.waitForTimeout(400);
        ok((await kept(q, 'coffee')) === 'red' && (await kept(q, 'pastry')) === 'green' && (await kept(q, 'ferry')) === 'green', `photos added since stay: ${await kept(q, 'coffee')}, ${await kept(q, 'pastry')}, ${await kept(q, 'ferry')}`); await d.close(); }
      { // No room for the backup: nothing may change.
        const [q, d] = await start(two, 'shots'); await add(q, 'coffee', 'red'); const p2 = { coffee: await jpeg(q, 'blue'), ferry: await jpeg(q, 'blue') };
        await q.evaluate(() => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v, k) { if (k === 'ferry') throw new DOMException('full', 'QuotaExceededError'); return put.call(this, v, k); }; }); await restore(q, from, p2); await q.waitForSelector('text=did not fit');
        ok((await kept(q, 'coffee')) === 'red' && order(await saved(q)) === 'naxos,crete,syros', `a restore that does not fit changes nothing: ${await kept(q, 'coffee')}`); await d.close(); }
      { // Removing a photo, adding another, then undo.
        const [q, d] = await start(two, 'shots'); await add(q, 'coffee', 'red'); await q.click('.view[data-k="coffee"]'); await q.click('dialog >> text=Remove'); await q.waitForSelector('input[data-k="coffee"]'); await add(q, 'coffee', 'green'); await undo(q); await q.waitForTimeout(400); ok((await kept(q, 'coffee')) === 'green', `undoing a removal never replaces a newer photo: ${await kept(q, 'coffee')}`); await d.close(); }
    },
    async 'printing'() {
      const print = async (p) => { await p.emulateMedia({ media: 'print' }); await p.evaluate(() => dispatchEvent(new Event('beforeprint'))); return p.innerText('#sheet'); };
      { const [p, c] = await fresh(1440, 900); await p.evaluate(() => { localStorage.setItem('greece-guide', JSON.stringify({ athens: { at: 'last', nights: 5 }, notes: { athens: 'Made up hotel' } })); location.hash = 'plan'; location.reload(); }); await p.waitForSelector('.stop'); ok(await p.isVisible('#plan >> text=Print'), 'Athens alone can be printed');
        const t = await print(p); ok(/Athens, 5 nights/.test(t) && /Made up hotel/.test(t) && /To pack/.test(t) && !/No islands|0 islands/.test(t), `Athens alone prints: ${t.slice(0, 90)}`); await c.close(); }
      { const [p, c] = await fresh(1440, 900); await p.evaluate(() => { localStorage.setItem('greece-guide', JSON.stringify({ athens: { at: 'off' } })); location.hash = 'plan'; location.reload(); }); await p.waitForSelector('[data-k=addathens]'); ok(/Nothing on the route yet/.test(await print(p)), 'an empty route says so'); await c.close(); }
    },
  };
  await Promise.all(Object.entries(jobs).map(async ([name, run]) => { try { await run(); } catch (e) { ok(false, `${name}: ${e.message.split('\n')[0]}`); } }));
}
(async () => {
  const b = await chromium.launch();
  const fresh = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, permissions: ['clipboard-read', 'clipboard-write'] }); const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => ok(false, e.message)); p.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET|Failed to load/.test(m.text()) && ok(false, m.text())); await p.goto(url); return [p, c]; };
  const ids = await (async () => { const [p, c] = await fresh(800, 600); const x = await p.evaluate(async () => (await import('./islands.js')).PLACES.map((i) => [i.id, Object.keys(i.moments)])); await c.close(); return x; })();
  if (!part || part === 'sizes') {
  // Every island and moment, at every size: nothing cut off, nothing scrolls the page.
  await Promise.all([[1440, 900], [375, 812], [375, 667], [360, 640], [844, 390], [320, 256], [768, 1024], [1024, 600], [1280, 720], [1366, 768], [3440, 1440]].map(async ([w, h]) => {
    const [p, c] = await fresh(w, h);
    const look = async (l) => { const r = await p.evaluate(audit); ok(!r.page && !r.out.length, `${w}x${h} ${l} page=${r.page} ${r.out.slice(0, 3)}`); };
    await look('index');
    for (const [id, ms] of ids) { await p.evaluate((x) => { location.hash = x; }, id); await p.waitForSelector(`article[aria-label]`); for (const m of ms) { if (w < 2200) await p.evaluate((x) => document.getElementById(`m-${x}`).click(), m); await look(`${id}/${m}`); if (h > 600) { const more = await p.evaluate(() => { const x = document.querySelector('.mwrap'); return x.scrollHeight - x.clientHeight; }); ok(more <= 1, `${w}x${h} ${id}/${m} needs ${more}px of scrolling`); } } }
    await p.evaluate(() => { localStorage.setItem('greece-guide', JSON.stringify({ v: ['naxos', 'tilos', 'crete'], l: ['naxos'], start: '2027-05-04', notes: { naxos: 'Ask about the bakery' } })); location.hash = 'map'; location.reload(); }); await p.waitForSelector('.isle'); await look('index with hearts');
    await p.click('#t-plan'); await look('route'); await p.click('#g-compare'); await p.click('[data-k=quiz]'); await look('match'); await p.click('text=Veronica starts');
    for (let i = 0; i < 5; i++) { await look(`quiz ${i}`); await p.click('.opt >> nth=0'); } await look('handover'); await p.click('text=Skip to the answer'); await look('result'); await p.click('text=Back to compare');
    for (const g of ['sort', 'compare', 'when', 'pack', 'today', 'say', 'know', 'greek']) { if (g === 'today') await p.click('#t-there'); await p.click(`#g-${g}`); await look(g); if (g === 'greek') { await p.click('.opt >> nth=1'); await look('greek answered'); } }
    for (const t of ['shots']) { await p.evaluate((x) => document.getElementById(`t-${x}`).click(), t); await look(t); }
    await c.close();
  }));
  await Promise.all(['light', 'dark'].flatMap((th) => [[1440, 900], [375, 812]].map(async ([w, h]) => {
    const [p, c] = await fresh(w, h); await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, th); await p.evaluate(axe);
    for (const x of ['map', 'crete', 'list?', 'plan', 'g-sort', 'g-compare', 'g-when', 'g-pack', 'shots', 'there', 'g-say', 'g-know', 'g-greek', 'more']) { if (x === 'more' || x.startsWith('g-')) await p.click(`#${x}`); else if (x === 'list?') { await p.click('.heart'); continue; } else await p.evaluate((v) => { location.hash = v; }, x); await p.waitForTimeout(700);
      const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] })).violations.map((q) => `${q.id}: ${q.nodes[0].target} ${q.nodes[0].failureSummary.slice(0, 160)}`)); ok(!v.length, `axe ${th} ${w} ${x} ${v.join(' | ')}`); }
    await c.close();
  })));
  }
  if (!part || part === 'journeys') {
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
    await p.click('#t-plan'); ok(/both picked Naxos/.test(await p.textContent('#plan h2')), 'list names the match');
    await p.click('[aria-label="Move Sifnos earlier"]'); await p.click('[aria-label="More nights on Sifnos"]');
    ok((await p.locator('.nm b').allTextContents()).join() === 'Sifnos,Naxos,Athens', 'order'); ok(/10 nights/.test(await p.textContent('#plan .lede')), 'nights');
    await p.click('text="Share"'); await p.click('text=Share Veronica'); const share = await p.evaluate(() => navigator.clipboard.readText());
    await p.reload(); ok((await p.locator('.nm b').allTextContents()).join() === 'Sifnos,Naxos,Athens', 'reload keeps list');
    await p.goBack().catch(() => {});
    const [q, d] = await fresh(375, 812); await q.click('.isle:has-text("Milos")'); await q.click('.heart:has-text("Lucas")');
    await q.goto(share); await q.waitForSelector('.note');
    ok((await q.locator('.nm b').allTextContents()).join() === 'Milos,Naxos,Sifnos,Athens', 'link merges with own picks');
    await q.click('text=Use it'); ok((await q.locator('.nm b').allTextContents()).join() === 'Sifnos,Naxos,Milos,Athens', 'shared order used');
    await q.goto(url + '#from=v&picks=<img src=x>.nope.naxos&route=naxos-999.zz-1'); await q.waitForTimeout(300);
    ok((await q.locator('#plan img').count()) === 0, 'bad link is harmless');
    // Polaroid photo survives a reload, then can be removed.
    await q.click('#t-shots'); const png = await q.screenshot();
    await q.setInputFiles('.frame input >> nth=0', { name: 'a.png', mimeType: 'image/png', buffer: png }); await q.waitForSelector('.frame img');
    await q.reload(); await q.waitForSelector('.frame img'); ok(/1 of 12/.test(await q.textContent('#shots h2')), 'photo kept');
    await q.setInputFiles('.frame input >> nth=1', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('no') }); await q.waitForTimeout(300); ok(/could not be added/.test(await q.textContent('#say')), 'bad photo explained');
    await q.click('.view'); await q.fill('#cap', 'Our first coffee'); const [pic] = await Promise.all([q.waitForEvent('download'), q.click('text=Save framed picture')]); await pic.saveAs('/tmp/framed.jpg');
    ok(require('fs').statSync('/tmp/framed.jpg').size > 20000, 'framed picture saved');
    await q.click('dialog >> text=Close'); await q.waitForSelector('dialog', { state: 'detached' }); ok(/Our first coffee/.test(await q.textContent('.cap >> nth=0')), 'caption kept');
    await q.click('#more'); const [bak] = await Promise.all([q.waitForEvent('download'), q.click('text=Save a backup')]); await bak.saveAs('/tmp/backup.json'); await q.click('dialog >> text=Close');
    await q.click('.view'); await q.click('dialog >> text=Remove'); await q.waitForSelector('.frame img', { state: 'detached' }); await q.click('#sayacts >> text=Undo'); await q.waitForSelector('.frame img'); ok(true, 'photo undo');
    { // The backup opens on a clean device, and a wrong file changes nothing.
      const [r, e] = await fresh(1440, 900); await r.click('#more');
      await r.setInputFiles('dialog input[type=file]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"other"}') }); await r.waitForSelector('text=not a backup');
      await r.setInputFiles('dialog input[type=file]', '/tmp/backup.json'); await r.click('dialog >> text=Replace'); await r.click('#t-shots'); await r.waitForSelector('.frame img');
      ok(/Our first coffee/.test(await r.textContent('.cap >> nth=0')), 'backup restores photo and caption'); await r.click('#t-plan'); ok((await r.locator('.nm b').count()) > 1, 'backup restores list'); await e.close();
    }
    // Offline.
    await q.evaluate(() => navigator.serviceWorker.ready); await q.waitForTimeout(500); await d.setOffline(true); await q.goto(url + '#milos'); await q.reload();
    ok(/Milos/.test(await q.textContent('.name h2')), 'works offline'); ok(await q.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px "Didot GFS"', 'Μ'); }), 'fonts offline');
    await c.close(); await d.close();
  }
  { // Search, undo, notes, order, packing, practice, keys, printing.
    const [p, c] = await fresh(1440, 900); const names = async (s) => (await p.locator(s).allTextContents()).join();
    await p.fill('#find', 'φλαμινγκο'); ok((await names('.isle b')) === 'Lesvos', 'search ignores accents'); await p.fill('#find', 'watermelon'); ok((await names('.isle b')) === 'Folegandros,Milos', 'search finds food');
    await p.fill('#find', 'zzz'); ok(/Nothing matches/.test(await p.textContent('#side')), 'empty search explained'); await p.fill('#find', 'falcon'); await p.click('.isle'); ok(await p.isVisible('#p-wild'), 'search opens the right moment');
    ok(/picked|All islands/.test(await p.textContent('.bar')), 'island open');
    await p.click('.note-btn'); await p.fill('#note', 'Bring the scope'); await p.keyboard.press('Escape'); await p.waitForSelector('.note-btn[aria-pressed=true]');
    await p.click('.heart:has-text("Lucas")'); await p.click('.heart:has-text("Lucas")'); ok(/off your list/.test(await p.textContent('#say')), 'unheart message'); await p.click('#sayacts >> text=Undo'); ok((await p.getAttribute('.heart >> nth=1', 'aria-pressed')) === 'true', 'undo puts the heart back');
    await p.focus('.bar button'); const was = await p.textContent('.name h2'); await p.keyboard.press('ArrowRight'); ok((await p.textContent('.name h2')) !== was, 'arrow key turns the page'); await p.keyboard.press('Escape'); ok(await p.isVisible('#find'), 'escape goes back');
    await p.fill('#find', ''); await p.click('text=Surprise us'); ok(await p.isVisible('article.page'), 'surprise opens an island');
    await p.click('.scene'); await p.click('#sayacts >> text=Show it big'); ok(await p.isVisible('.modal.full .big'), 'phrase fills the screen'); await p.keyboard.press('Escape');
    await p.evaluate(() => { localStorage.setItem('greece-guide', JSON.stringify({ v: ['naxos', 'kefalonia', 'crete', 'syros'], l: [], notes: { naxos: 'Bakery by the port' } })); location.hash = 'list'; location.reload(); }); await p.waitForSelector('.stop');
    await p.click('text=Shortest order'); const got = await names('.nm b'); const best = await p.evaluate(async () => { // every order, checked the slow way
      const { PLACES } = await import('./islands.js'), P = Object.fromEntries(PLACES.map((i) => [i.name, i])), r = Math.PI / 180;
      const km = (a, b) => 12742 * Math.asin(Math.sqrt(Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2));
      const perms = (a) => (a.length ? a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((y) => [x, ...y])) : [[]]);
      const len = (o) => o.slice(1).reduce((n, x, i) => n + km(P[o[i]], P[x]), 0);
      return perms(['Naxos', 'Kefalonia', 'Crete', 'Syros']).map((o) => [...o, 'Athens']).sort((a, b) => len(a) - len(b))[0].join(); });
    ok(got === best, `shortest order ${got}, expected ${best}`); await p.click('#sayacts >> text=Undo'); ok((await names('.nm b')) === 'Naxos,Kefalonia,Crete,Syros,Athens', 'order undo');
    await p.click('text=Shortest order'); await p.click('text=Shortest order'); ok(/already/.test(await p.textContent('#say')), 'already shortest');
    await p.click('[aria-label="Put Athens first"]'); await p.click('[aria-label="More nights in Athens"]'); ok((await names('.nm b')).startsWith('Athens,') && /4 nights/.test(await p.textContent('.stop >> nth=0')), 'Athens first, with its own nights');
    await p.click('text="Share"'); await p.click('text=Share Veronica'); const link = await p.evaluate(() => navigator.clipboard.readText()); { const [o, f] = await fresh(375, 812); await o.goto(link); await o.reload(); ok(/^Athens/.test(await o.textContent('.nm b >> nth=0')) && /4 nights/.test(await o.textContent('.stop >> nth=0')), 'link carries Athens'); await o.goto(url + '#from=l&picks=athens.milos&route=athens-2.milos-3&athens=<b>-99'); await o.waitForTimeout(300); ok((await o.locator('.nm b:text-is("Athens")').count()) === 1, 'Athens cannot be listed twice'); await f.close(); }
    await p.click('.nm:has-text("Athens")'); ok((await p.getAttribute('.heart:has-text("Start here")', 'aria-pressed')) === 'true', 'Athens page shows its place'); await p.click('text=End here'); await p.click('#t-plan'); ok((await names('.nm b')).endsWith(',Athens'), 'Athens last again');
    await p.click('#g-compare'); await p.click('[data-k=quiz]'); await p.click('text=Veronica starts'); for (let i = 0; i < 5; i++) await p.click('.opt >> nth=0'); await p.click('text="Start"'); for (let i = 0; i < 5; i++) await p.click('.opt >> nth=1'); ok((await p.locator('.result li').count()) === 3 && /Veronica: .*Lucas: /.test(await p.textContent('.lede >> visible=true')), 'quiz answers for both');
    await p.click('text=Back to compare'); await p.selectOption('[data-k=s1]', 'naxos'); ok((await p.inputValue('[data-k=s0]')) === 'kefalonia' || (await p.inputValue('[data-k=s0]')) !== 'naxos', 'compare never shows one island twice');
    await p.click('#g-when'); await p.click('[aria-label="January"]'); ok(/none fall/.test(await p.textContent('#g-panel')), 'quiet month explained'); await p.click('[aria-label="May"]'); await p.click('.season >> nth=0'); ok(await p.isVisible('#p-wild'), 'month opens its moment');
    await p.click('#t-there'); await p.click('#g-greek'); const right = await p.evaluate(async () => { const en = document.querySelector('#there h2').textContent.slice(1, -1); return (await import('./together.js')).LINES.find((l) => l.en === en).gr; }); await p.click(`.opt:has-text("${right}")`); ok(/Σωστά/.test(await p.textContent('#g-panel')), 'right answer'); await p.click('[data-k=next]'); ok(/^1 of/.test(await p.textContent('.play .lede >> nth=0')), 'progress counts');
    await p.click('#t-plan'); await p.click('#g-pack'); ok(/A warm layer/.test(await p.textContent('#g-panel')) && /Plato/.test(await p.textContent('#g-panel')) && !/pottery/.test(await p.textContent('#g-panel')), 'packing follows the islands'); await p.fill('#additem', '<b>Cards</b>'); await p.keyboard.press('Enter'); await p.check('.item:last-child input'); await p.reload(); await p.click('#g-pack'); ok(await p.isChecked('.item:last-child input') && /<b>Cards/.test(await p.textContent('.item:last-child')), 'own item kept as text');
    // The route is theirs: Athens can go, dates count forward, and the to sort list follows.
    await p.click('#g-route'); await p.click('text=Leave out'); ok(!(await names('.nm b')).includes('Athens'), 'Athens can be left out'); await p.reload(); ok(await p.isVisible('text=Add Athens'), 'and stays out');
    await p.click('text=Shortest order'); ok(/shorter|already/.test(await p.textContent('#say')), 'shortest order without Athens'); await p.click('text=Add Athens'); ok((await names('.nm b')).endsWith(',Athens'), 'Athens comes back');
    await p.fill('#start', '2027-05-04'); ok(/From Tue, May 4/.test(await p.textContent('.stop >> nth=0')) && /From Fri, May 7/.test(await p.textContent('.stop >> nth=1')), 'dates run on from the first night');
    await p.click('text="Share"'); await p.click('text=Share Veronica'); ok(!/2027|Bakery/.test(await p.evaluate(() => navigator.clipboard.readText())), 'links leave out dates and notes');
    await p.click('#g-sort'); const jobs = await p.textContent('.sheet'); ok(/Somewhere to stay on Naxos/.test(jobs) && /Acropolis time slot/.test(jobs) && /to Athens/.test(jobs), 'to sort follows the route'); await p.check('[data-k=p-flights]'); await p.fill('#additem', 'Cat sitter'); await p.keyboard.press('Enter'); await p.reload(); await p.click('#g-sort'); ok(/^1 of/.test(await p.textContent('#plan h2')) && /Cat sitter/.test(await p.textContent('.sheet')), 'sorted ticks and own items stay');
    // On the trip: a saved idea leads today, and the guide opens there by itself.
    await p.evaluate(() => { location.hash = 'crete'; }); await p.click('#m-slow'); await p.click('#p-slow .want'); await p.click('#t-there'); await p.selectOption('#here', 'crete'); ok(/Venetian.*Saved/.test(await p.textContent('.item >> nth=0')), 'wanted ideas come first');
    await p.check('.item >> nth=0 >> input'); ok(/Done/.test(await p.textContent('.item:last-of-type, .item >> nth=3')), 'done ideas sink'); await p.click('#g-say'); await p.click('text="Help"'); await p.click('.line >> nth=1'); ok(/γιατρό/.test(await p.textContent('#say')), 'help phrase'); await p.click('.chips >> text=Crete'); ok(/bougatsa/.test(await p.textContent('.sheet')), 'phrases for this stop'); await p.click('#g-know'); ok((await p.getAttribute('.call >> nth=0', 'href')) === 'tel:112', 'emergency call');
    { const d = new Date(); d.setDate(d.getDate() - 4); const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; const [o, f] = await fresh(375, 812); await o.evaluate((x) => localStorage.setItem('greece-guide', JSON.stringify({ v: ['naxos', 'milos'], l: [], start: x })), iso); await o.goto('about:blank'); await o.goto(url); ok(/Milos/.test(await o.textContent('#there h2')) && /Day 5\. Athens in 2 days/.test(await o.textContent('.where')), 'opens on today during the trip'); await f.close(); }
    await p.emulateMedia({ media: 'print' }); await p.evaluate(() => dispatchEvent(new Event('beforeprint'))); ok(/Bakery by the port/.test(await p.innerText('#sheet')) && !(await p.isVisible('.shell')), 'printed plan'); await p.pdf({ path: '/tmp/plan.pdf' }); await c.close();
    const s = await b.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }), t = await s.newPage(); await t.goto(url + '#milos');
    const at = await t.textContent('.name h2'); await t.evaluate(() => { const el = document.querySelector('.moment:not([hidden]) p'), f = (type, x) => { const o = new Touch({ identifier: 1, target: el, clientX: x, clientY: 300 }); el.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === 'touchend' ? [] : [o], changedTouches: [o] })); }; f('touchstart', 300); f('touchend', 120); }); ok((await t.textContent('.name h2')) !== at, 'swipe turns the page'); await s.close();
  }
  }
  if (!part || part === 'safety') await safety(fresh);
  await b.close(); console.log(bad ? `${bad} of ${n} failed` : `All ${n} checks passed`); process.exit(bad ? 1 : 0);
})();
