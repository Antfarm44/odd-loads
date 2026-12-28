// The test driver. It decides what to do next; the page turns each decision into real button taps.
(function (root) {
'use strict';
const G = root.G;
function safest(s, o) { let b = 0, bs = -1e9; o.forEach((x, i) => { const c = typeof x.c$ === 'number' ? x.c$ : 0, h = typeof x.h === 'number' ? x.h : x.h ? 2.5 : 0; let v = c / 40 - h - (x.p !== undefined ? 4 : 0) + (x.mood || 0) * 0.6 - (x.end ? 5 : 0) + (x.nap || x.sleep ? 6 : 0) - (x.dmg || 0) - (c < 0 && -c > s.cash ? 5 : 0); if (v > bs) { bs = v; b = i; } }); return b; }
function bestJob(s, from, near, toward) {
  let b = null, bs = -1e9; const R = G.R; if (s.show) return b;
  for (const e of s.board) { const j = G.jobOf(s, e), dead = G.miles(from, j.from); if (dead > near || G.locked(s, j) || !G.fitsRig(s, j).ok) continue;
    if (toward && G.miles(toward, j.to) > 160) continue; const all = dead + j.mi, hrs = all / 62, need = hrs + 10 * Math.floor(hrs / 9) + 6; const pp = G.permitPlan(s, j); if (need + (pp ? pp.wait * 24 + hrs * 0.7 : 0) > j.days * 24) continue;
    if (G.myCost(s, j) + (pp ? pp.cost : 0) > s.cash - 120) continue; const net = j.pay - G.myCost(s, j) - (pp ? pp.cost : 0) - all * (0.12 + G.fuelPrice(s.city, G.veh(s).fuel, s.t) / (G.mpg(s) * 0.9)), v = net / (hrs * 1.7 + 2 + (pp ? Math.max(0, pp.wait * 24 - dead / 62 * 1.7) + hrs * 0.7 : 0)); if (net > 40 && v > bs) { bs = v; b = j; } }
  return b;
}
// moving up, the way a driven computer driver would: the next rig on this list once there is money for it and for a few weeks of bills
const PATH = [['Old cargo van', ''], ['Old cargo van', '5x8 enclosed trailer'], ['16-foot box truck', ''], ['26-foot box truck', ''], ['Day cab tractor', '53-foot dry van semi-trailer'], ['Sleeper tractor', '53-foot dry van semi-trailer']];
const veh = n => G.D.vehicles.find(v => v.name === n), trl = n => G.D.trailers.find(t => t.name === n), costs = x => veh(x[0]).price + (x[1] ? trl(x[1]).price : 0);
function moveUp(s) {
  if (s.show || s.rent || s.trip || s.jobs.length || G.isNew(s)) return null; const have = [s.veh, s.trailer || ''], i = PATH.findIndex(x => x[0] === have[0] && x[1] === have[1]);
  // the truck is there and only its trailer is missing
  if (i < 0) { const x = PATH.find(x => x[0] === have[0] && x[1]); if (x && s.trailer) return { do: 'selltr', why: 'Selling the old trailer.' }; if (x) return s.cash > trl(x[1]).price + 300 ? { do: 'trailer', id: x[1], why: `Buying a ${x[1]}.` } : null; }
  // one loan at a time, and the best one there is money for
  if (s.note) { const all = s.note.bal + s.note.late; return s.cash > all + 1500 + veh(s.veh).week * 3 ? { do: 'paynote', why: 'Paying off the vehicle loan.' } : null; }
  for (const x of PATH.filter(x => x[0] !== s.veh && costs(x) > costs(have) * 1.1).reverse()) { const m = offer(s, x); if (m) return m; } return null;
}
function offer(s, x) {
  const V = veh(x[0]), T = x[1] ? trl(x[1]) : null, law = G.rigLaw(V, T), extra = (T ? T.price : 0) - (s.trailer ? trl(s.trailer).price * 0.6 : 0), school = law === 2 && !s.cdl ? G.R.LAW.cdl.price : 0, weekly = s.totals.earned / Math.max(1, s.t / 10080); if (law && !s.reg) return null;
  for (const fin of [false, true]) { if (fin && G.credit(s).apr === null) continue; const q = G.quote(s, x[0], fin ? 'min' : 0, 52), keep = 900 + V.week * 2 + q.pay * 3; if (s.cash < q.cash + extra + school + keep || fin && q.pay + V.week > weekly * 0.35) continue;
    if (school) return G.cdlNo && G.cdlNo(s) ? null : { do: 'cdl', why: 'Getting a commercial license for the next truck.' }; if (s.trailer) return { do: 'selltr', why: 'Selling the old trailer before moving up.' }; return { do: 'veh', id: x[0], fin, why: `Moving up to a ${x[0]}.` }; }
  return null;
}
function decide(s) {
  const V = G.veh(s);
  if (s.ev) { const E = G.EV[s.ev.id]; return { do: 'event', i: safest(s, G.evOpts(s)), why: `Road event: ${E.name}. Taking the safest option.` }; }
  if (s.fuel < V.tank * (s.trip ? (G.isAuto(s) ? 0 : 0.3) : 0.55) && s.cash > 20) return { do: 'fuel', why: 'Topping up before the tank gets low.' };
  if (s.trip && !G.daylight(s) && G.oversize(s).length) return { do: 'park', why: 'Oversize loads only move in daylight.' };
  if (!s.reg && !s.regDue && s.cash > 900) return { do: 'reg', why: 'Getting registered for bigger rigs.' };
  const hl = G.hoursLeft(s); const how = s.rests || 'best', bedFor = () => how === 'motel' || how === 'best' && s.cash > 500 ? 'motel' : how === 'nap' ? 'nap' : how === 'mix' && !s.naps ? 'nap' : 'van';
  if (s.trip && hl !== null && hl < 0.2) return { do: 'sleep', kind: how === 'nap' ? 'van' : bedFor(), full: true, why: 'Out of legal hours.' };
  if (s.trip && s.useway && root.ROUTE && s.jobs.length && root.ROUTE.due(s, 300)) { const w = root.ROUTE.look(s, 300), x = (w.picks || [])[0]; if (x) return { do: 'accept', n: x.j.n, why: `Along the route: ${x.j.title}.` }; const q = root.ROUTE.turn(s, w.B); if (q) return { do: 'reroute', to: q.c, n: q.x.n, why: `Going to ${q.c} first.` }; }
  if (s.trip) return s.energy < 37 ? { do: 'sleep', kind: bedFor(), full: hl !== null && hl < 5, why: 'Energy is low, so it is time to sleep.' } : { do: 'go', why: `Driving to ${s.trip.to}.` };
  for (const j of s.jobs) { const st = G.permitState(s, j); if (st === 'missing' || st === 'wrong') return { do: 'permit', n: j.n, why: 'Applying for permits.' }; }
  const dl = G.nextDrop(s); if (dl) return { do: 'deliver', n: dl.n, why: `Dropping off the ${dl.item.toLowerCase()}.` };
  const pu = s.jobs.find(j => G.canPick(s, j)); if (pu) return { do: 'pickup', n: pu.n, why: `Picking up the ${pu.item.toLowerCase()}.` };
  if (s.cash < 60) return s.loan ? { do: 'odd', why: 'Out of money. Working a day job.' } : { do: 'loan', why: 'Nearly broke, so testing the loan.' };
  if (s.energy < 45) return { do: 'sleep', kind: bedFor(), full: hl !== null && hl < 5, why: 'Resting before the next job.' };
  if (s.loan && s.cash > s.loan + 700) return { do: 'payloan', why: 'Paying back the loan.' };
  if (s.cond < 60 && s.cash > 600) return { do: 'repair', why: 'The van needs work.' };
  const up = !s.noup && moveUp(s); if (up) return up;
  if (!s.jobs.length) { if (!s.ups.blankets && s.cash > 900) return { do: 'buy', id: 'blankets', why: 'Buying blankets to protect cargo.' }; if (!s.ups.straps && s.cash > 1400) return { do: 'buy', id: 'straps', why: 'Buying more straps.' }; if (!s.ups.chest && !s.nochest && s.cash > 2600 && G.vehSpace(V) && !G.vehSpace(V).open) return { do: 'buy', id: 'chest', why: 'Testing the freezer chest.' }; if (!s.trailer && s.veh === 'Old cargo van' && s.cash > 5200 && !G.pullNo(s, V, G.D.trailers[1])) return { do: 'trailer', id: '5x8 enclosed trailer', why: 'Adding a trailer.' }; }
  const hold = s.jobs.find(j => j.at && G.permitState(s, j) === 'waiting'); if (hold) return { do: 'permitwait', n: hold.n, why: 'Waiting for permits.' };
  const on = s.jobs.find(j => j.at), bk = s.show && s.show.one ? on ? null : [...s.jobs].sort((a, b) => a.due - b.due)[0] : s.jobs.find(j => !j.at);
  // s.useway: take what Premium suggests along the route, and make the stops in the order it plans
  if (s.useway && s.jobs.length && root.ROUTE) { const w = root.ROUTE.look(s, 300), x = (w.picks || [])[0]; if (x) return { do: 'accept', n: x.j.n, why: `Along the route: ${x.j.title}.` }; const q = w.B && w.B.seq[0]; if (q && q.x) return { do: 'drive', to: q.c, n: q.x.n, why: `Next stop on the route: ${q.c}.` }; }
  if (on && !bk && s.jobs.length < 3) { const x = bestJob(s, s.city, 130, on.to); if (x && G.miles(x.from, on.to) < G.miles(s.city, on.to) + 60) return { do: 'accept', n: x.n, why: `Room for one more: ${x.title}.` }; }
  if (bk) return { do: 'drive', to: bk.from, n: bk.n, why: `Heading to the pickup in ${bk.from}.` };
  if (on) return { do: 'drive', to: on.to, n: on.n, why: `Heading to the drop-off in ${on.to}.` };
  const j = bestJob(s, s.city, 350) || bestJob(s, s.city, 900); if (j) return { do: 'accept', n: j.n, why: `Best paying job that fits: ${j.title}.` };
  return { do: 'odd', why: 'Nothing suitable nearby. Working a day job.' };
}
// steps inside a pickup or drop-off
function atPickup(s, j) {
  const tw = G.pickupTwist(j); if (tw) return { do: 'twist', i: safest(s, tw.o), why: j.tw + '.' };
  if (!j.measured) return { do: 'measure', why: 'Measuring, in case the listing is wrong.' };
  if (!j.photo) return { do: 'photo', why: 'Taking a photo as proof of condition.' };
  if (j.wrong && !j.reported) { const x = j.asked ? null : 1; return x ? { do: 'ask', x, why: 'The listing was wrong. Asking for the fair price.' } : G.spot(s, j) ? { do: 'keep', why: 'They refused, but it still fits.' } : { do: 'walk', why: 'They refused and it does not fit. Walking away.' }; }
  if (G.myCost(s, j) > s.cash && !j.geared) return { do: 'cant', why: 'Cannot pay for the equipment.' };
  const p = G.spot(s, j); if (p) { const o = G.turns(G.dims(j)).find(k => k.rot === p.rot && k.tip === p.tip); if (G.shuffle(s, j, { ...p, l: o.l, w: o.w }).cost + (j.geared ? 0 : G.myCost(s, j)) > s.cash) return { do: 'cant', why: 'Cannot pay for the equipment.' }; } if (p) { s.selfCheck = 200; p.care = { wrap: G.wrapBest(s, j), tie: 'tight' }; if (j.frag > 3) { const w = G.wraps(s, j).find(k => k.id === 'foam'); if (!w.no && w.cost < s.cash - 200 && w.cost < j.pay * 0.12) p.care.wrap = 'foam'; } } return p ? { do: 'load', p, why: 'Finding a spot on the floor.' } : { do: 'cant', why: 'It does not fit.' };
}
function atDrop(s, j) {
  const tw = G.dropTwist(j); if (tw) return { do: 'twist', i: safest(s, tw.o), why: j.tw + '.' }; if (!j.out && G.shuffle(s, j).items.length) return { do: 'unload', why: 'Moving what is in the way.' }; if (!j.insp) return { do: 'inspect', why: 'The customer is looking it over.' };
  if (j.insp.cut && !j.insp.done) { if (G.filmed(s, j) && !(j.insp.tried || {}).film && j.insp.kind !== 'real') return { do: 'haggle', how: 'film', why: 'Showing the camera footage.' }; if (j.photo && !(j.insp.tried || {}).photo && j.insp.kind !== 'real') return { do: 'haggle', how: 'photo', why: 'Showing the pickup photo.' }; if (!(j.insp.tried || {}).split) return { do: 'haggle', how: 'split', why: 'Offering to split the difference.' }; }
  return { do: 'settle', why: 'Getting paid.' };
}
// rules that must always hold
function broken(s) {
  const b = [], L = G.load(s), num = x => typeof x === 'number' && isFinite(x);
  if (![s.cash, s.t, s.fuel, s.energy, s.cond].every(num)) b.push('A number went missing');
  if (s.fuel < 0 || s.fuel > G.veh(s).tank + 0.01) b.push('FUEL: tank out of range'); if (s.energy < 0 || s.energy > 100) b.push('SLP: energy out of range');
  if (L.pct > G.R.CAP.hardStop + 0.01) b.push('CAP-5: over the hard limit');
  for (const S of G.spaces(s)) { const B = G.blocks(s, S.id); for (let i = 0; i < B.length; i++) { if (B[i].x + B[i].l > S.L * (S.open ? 1.12 : 1) + 0.1 || (!S.box && B[i].w <= S.W && B[i].y + B[i].w > S.W + 0.1)) b.push('FIT-3: cargo outside the ' + S.id); if (!S.open && !S.box && B[i].h > S.H) b.push('FIT-1: cargo taller than the inside'); for (let k = i + 1; k < B.length; k++) if (B[i].x < B[k].x + B[k].l && B[k].x < B[i].x + B[i].l && B[i].y < B[k].y + B[k].w && B[k].y < B[i].y + B[i].w) b.push('FIT-4: cargo overlaps'); } }
  if (s.reviews.some(r => r.stars < 1 || r.stars > 5)) b.push('RAT: bad star value'); if (s.jobs.length > G.R.plusJobs) b.push('JOB: too many jobs');
  return b;
}
root.Bot = { decide, atPickup, atDrop, broken, safest };
})(typeof window !== 'undefined' ? window : globalThis);
