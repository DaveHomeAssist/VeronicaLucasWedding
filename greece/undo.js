// Undo that takes back one change and keeps whatever came after it.
// `before` and `after` are the saved state on either side of that change; `now` is the state today.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const key = (x) => (x && typeof x === 'object' ? x.id : x);
const keys = (a) => a.map(key);
/** Puts an item back behind the neighbor it used to follow. */
function putBack(list, item, old) {
  const i = keys(old).indexOf(key(item)), here = keys(list);
  const near = keys(old).slice(0, i).reverse().find((k) => here.includes(k));
  list.splice(near === undefined ? 0 : here.indexOf(near) + 1, 0, item);
}
function undoList(before, after, now) {
  const added = keys(after).filter((k) => !keys(before).includes(k));
  const out = now.filter((x) => !added.includes(key(x)));
  for (const x of before) if (!keys(after).includes(key(x)) && !keys(out).includes(key(x))) putBack(out, x, before);
  return out;
}
/** Nights and order are separate changes. Stops come and go with their hearts, so none are dropped here. */
function undoRoute(before, after, now) {
  const old = new Map(before.map((r) => [r.id, r])), then = new Map(after.map((r) => [r.id, r]));
  let out = now.map((r) => (old.has(r.id) && then.has(r.id) && r.nights === then.get(r.id).nights ? { ...r, nights: old.get(r.id).nights } : r));
  for (const r of before) if (!then.has(r.id) && !keys(out).includes(r.id)) putBack(out, r, before);
  const both = (list) => keys(list).filter((k) => old.has(k) && then.has(k) && keys(now).includes(k));
  if (same(both(now), both(after)) && !same(both(before), both(after))) {
    const extra = out.filter((r) => !old.has(r.id)), was = [...out];
    out = before.filter((r) => keys(out).includes(r.id)).map((r) => was.find((x) => x.id === r.id));
    for (const r of extra) putBack(out, r, was);
  }
  return out;
}
function undoFields(before, after, now) {
  const out = { ...now };
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (same(before[k], after[k]) || !same(now[k], after[k])) continue;
    if (k in before) out[k] = before[k]; else delete out[k];
  }
  return out;
}
export function undone(before, after, now) {
  const out = { ...now };
  for (const k of Object.keys(before)) {
    const b = before[k], a = after[k], n = now[k];
    if (same(b, a)) continue;
    if (k === 'route') out[k] = undoRoute(b, a, n);
    else if (Array.isArray(b)) out[k] = undoList(b, a, n);
    else if (b && typeof b === 'object') out[k] = undoFields(b, a, n);
    else if (same(n, a)) out[k] = b;
  }
  return out;
}
