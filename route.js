// Along your route (WAY-5): plans the stops the player already has, and picks jobs that can be worked into them. Premium only.
// Nothing here changes the career, apart from remembering which jobs were picked last (s.along), and turning off when asked to (reroute).
(function (root) {
'use strict';
const G = root.G, R = G.R;
// picks = most jobs at one stop. A detour may add `share` of the route, at least `least` and at most `most` miles.
// spare = hours that must be left before every deadline, plus `slack` of the driving still to do. load and drop = hours a stop takes.
// trouble = time lost to traffic, weather and breakdowns, as a share of the driving (measured with the test driver).
// every = miles driven between new picks.
// worth = least profit for each extra hour, and `keep` = share of what the route already earns an hour that a pick has to reach.
R.ALONG = { picks: 3, share: 0.15, least: 40, most: 200, spare: 2, slack: 0.1, load: 0.7, drop: 0.4, worth: 25, keep: 1, flat: 40, look: 40, tries: 5, every: 20, trouble: 0.13 };
const A = R.ALONG, premium = s => G.tier(s) > 1, local = j => j.from === j.to, CRANE = /crane|Boom|Heavy forklift/, wide = (s, j) => !!G.permitOf(s, j);

/* ---------- stops: { x: job, k: 'p' pick up, 'd' drop off or 'w' the city being driven to, c: city } ---------- */
const P = x => ({ x, k: 'p', c: x.from }), D = x => ({ x, k: 'd', c: x.to });
const leg = (c, q) => q.k === 'd' && local(q.x) ? q.x.mi : G.miles(c, q.c);
const length = (at, seq) => { let m = 0, c = at; for (const q of seq) { m += leg(c, q); c = q.c; } return m; };
// where the truck is, or the next city on the road, and what shape the driver is in
function start(s) {
  const T = s.trip, base = G.mpg(s) / (1 - 0.18 * Math.min(1, G.load(s).pct));
  return { c: T ? T.path[T.i + 1] : s.city, lead: T ? T.legs[T.i] - T.at : 0, t: s.t, en: s.energy, dr: s.drove || 0, range: s.fuel * G.mpg(s), mpg: base, law: G.lawful(s), auto: G.isAuto(s), pace: R.PACE[s.pace].mph, tank: G.veh(s).tank, fuel: G.veh(s).fuel, seat: s.ups.seat ? R.GEAR.seat : 1 };
}

/* ---------- time: drives the whole route on paper, with sleep, legal hours, charging, daylight, permits and loading ---------- */
// pack = what packs() found: how full the rig is and the minutes spent moving cargo at each stop
function drive(s, S, seq, wides, pack) {
  let t = S.t, en = S.en, dr = S.dr, rg = S.range, c = S.c, nights = 0, fuel = 0, hours = 0, pct = pack ? pack.pct0 : G.load(s).pct; const T = [], on = new Set(seq.filter(q => q.k === 'd' && q.x.at && wides.has(q.x)).map(q => q.x)), Z = R.SLP;
  const go = (mi, from) => {
    const mpg = S.mpg * (1 - 0.18 * Math.min(1, pct)); fuel += mi / mpg * G.fuelPrice(from, S.fuel, s.t); let left = mi / S.pace; hours += left;
    while (left > 1e-6) {
      const h = t / 60 % 24;
      if (on.size && (h < R.PMT.dawn || h >= R.PMT.dusk)) { const w = (24 + R.PMT.dawn - h) % 24 || 24; t += w * 60 + 0.01; en = Math.max(en, 100 * Math.min(1, w / Z.motel.hours)); if (w >= R.LAW.rest) dr = 0; nights++; continue; }
      const drain = (h >= Z.nightFrom || h < Z.nightTo ? Z.nightDrain : Z.dayDrain) * (S.auto ? R.AUTO.drain : 1) * S.seat, hr = S.auto ? R.AUTO.hours : 1, awake = (en - Z.drowsy) / drain, legal = S.law ? (R.LAW.hours - dr) / hr : 99;
      if (awake < 0.05 || legal < 0.05) { t += (S.law ? Math.max(R.LAW.rest, Z.motel.hours) : Z.motel.hours) * 60; en = Z.motel.to; dr = 0; nights++; continue; }
      if (rg < 1) { t += S.auto ? 36 : 15; rg = S.tank * mpg * 0.85; continue; }
      const x = Math.min(left, 1, awake, legal, rg / S.pace, on.size ? Math.max(0.02, R.PMT.dusk - h) : 1); left -= x; t += x * 60 * (1 + A.trouble); en -= x * drain; dr += x * hr; rg -= x * S.pace;
    } };
  if (S.lead) go(S.lead, S.c);
  seq.forEach((q, i) => {
    go(leg(c, q), c); c = q.c; T.push(t); if (q.k === 'w') return; t += (pack ? pack.min[i] : 0);
    if (q.k === 'd') { T[i] = t; t += A.drop * 60; on.delete(q.x); }
    else { t += A.load * 60; if (wides.has(q.x)) { const p = q.x.pmt || null, plan = p ? null : G.permitPlan(s, q.x), ready = p ? p.ready : s.t + (plan ? plan.wait * 1440 : 0); if (ready > t) { if (ready - t > R.LAW.rest * 60) { en = 100; dr = 0; } t = ready; } on.add(q.x); } }
    if (pack) pct = pack.pct[i];
  });
  return { T, end: t, nights, fuel, hours };
}
// hours to spare at every drop-off, after a safety margin that grows with the driving before it
const spares = (S, seq, r) => { const o = new Map(); let mi = S.lead, c = S.c; seq.forEach((q, i) => { mi += leg(c, q); c = q.c; if (q.k === 'd') o.set(q.x.n, { h: (q.x.due - r.T[i]) / 60, safe: (q.x.due - r.T[i]) / 60 - A.spare - A.slack * mi / S.pace }); }); return o; };

/* ---------- space: loads and unloads the rig on paper, by the listed size until the real one is known ---------- */
function packs(s, seq) {
  const t = { ...s, jobs: G.aboard(s).map(j => ({ ...j })) }, out = { fail: new Set(), min: [], cost: 0, pct: [], pct0: G.load(s).pct };
  seq.forEach((q, i) => {
    let min = 0;
    if (q.k === 'p') {
      const z = q.x.measured ? q.x.real : q.x, me = { ...q.x, real: { L: z.L, W: z.W, H: z.H, wt: z.wt }, at: null, out: false }, p = G.spot(t, me, null, true);
      if (p) { t.jobs.push(me); const S = G.spaces(t).find(k => k.id === p.sp), o = G.turns(S && S.box ? { ...G.dims(me), tip: false } : G.dims(me)).find(k => k.rot === p.rot && k.tip === p.tip); me.at = { sp: p.sp, x: p.x, y: p.y, l: o.l, w: o.w, h: o.h, rot: p.rot, tip: p.tip }; if (G.load(t).pct > 1) out.fail.add(q.x.n); } else out.fail.add(q.x.n);
    } else if (q.k === 'd') { const me = t.jobs.find(j => j.n === q.x.n); if (me) { const m = G.shuffle(t, me, null, true); min = m.min; out.cost += m.cost; t.jobs = t.jobs.filter(j => j !== me); } }
    out.min[i] = min; out.pct[i] = G.load(t).pct;
  });
  return out;
}

// in one city, drop off before loading more
const tidy = seq => { const o = []; for (let i = 0; i < seq.length;) { let k = i; while (k < seq.length && seq[k].c === seq[i].c) k++; const run = seq.slice(i, k), here = new Set(run.filter(q => q.k === 'p').map(q => q.x)), first = run.filter(q => q.k === 'd' && !here.has(q.x)); o.push(...run.filter(q => q.k === 'w'), ...first, ...run.filter(q => q.k !== 'w' && !first.includes(q))); i = k; } return o; };
/* ---------- the route the player already has ---------- */
const places = (seq, from, x) => { const o = []; for (let i = from; i <= seq.length; i++) { if (x.at) o.push([...seq.slice(0, i), D(x), ...seq.slice(i)]); else for (let k = i; k <= seq.length; k++) o.push([...seq.slice(0, i), P(x), ...seq.slice(i, k), D(x), ...seq.slice(k)]); } return o; };
function route(s) {
  const S = start(s), wides = new Set(s.jobs.filter(j => wide(s, j))), base = s.trip && s.trip.path[0] !== s.trip.to && !s.jobs.some(j => (j.at ? j.to : j.from) === s.trip.to) ? [{ x: null, k: 'w', c: s.trip.to }] : [];
  const cost = q => { const r = drive(s, S, q, wides); let v = (r.end - s.t) / 60 + length(S.c, q) / 100; for (const z of spares(S, q, r).values()) v += Math.max(0, -z.h) * 1000 + Math.max(0, -z.safe) * 20; return v; };
  const put = (q, x) => { const all = places(q, 0, x).map(k => ({ q: k, v: cost(k) })).sort((a, b) => a.v - b.v); return all.slice(0, 12).find(a => !packs(s, a.q).fail.size) || all[0]; }, J = s.jobs.filter(j => !j.out).sort((a, b) => a.due - b.due), build = q => { let v = cost(q); for (const x of J) if (!q.some(k => k.x === x)) ({ q, v } = put(q, x)); return { q, v }; };
  // start from scratch and from the last plan, and keep the better one: a job was booked because it fit into that plan
  const old = [...base, ...((s.along || {}).q || []).map(n => { const x = J.find(j => j.n === Math.abs(n)); return x && (n > 0 ? !x.at && P(x) : D(x)); }).filter(Boolean)], a = build(base), b = old.length > base.length ? build(old) : a, bad = o => packs(s, o.q).fail.size; let { q: seq, v } = b.v < a.v && (bad(b) <= bad(a)) ? b : a;
  // then take each job out and look for a better place, until nothing improves
  for (let pass = 0, better = J.length > 1; better && pass < 4; pass++) { better = false; for (const x of J) { const n = put(seq.filter(q => q.x !== x), x); if (n.v < v - 0.05 && (!packs(s, n.q).fail.size || packs(s, seq).fail.size)) { seq = n.q; v = n.v; better = true; } } }
  seq = tidy(seq); const pack = packs(s, seq), r = drive(s, S, seq, wides, pack); return { S, seq, wides, pack, ...r, spare: spares(S, seq, r), miles: S.lead + length(S.c, seq) };
}

/* ---------- working one more job in ---------- */
const most = B => Math.min(A.most, Math.max(A.least, B.miles * A.share));
// the shortest added miles for a pickup and drop-off, without looking at time or space
function near(B, j) { let a = B.S.c, p = Infinity, d = Infinity; const cap = most(B); for (const q of B.seq) { const m = leg(a, q); p = Math.min(p, G.miles(a, j.from) + G.miles(j.from, q.c) - m); if (p <= cap) d = Math.min(d, G.miles(a, j.to) + G.miles(j.to, q.c) - m, G.miles(q.c, j.to)); a = q.c; } return p + d + (local(j) ? j.mi : 0); }
function work(s, B, j) {
  const x = { ...j, due: s.t + j.days * 1440, at: null }, cap = most(B), base = length(B.S.c, B.seq);
  // Never on board together with something that needs a permit or a crane: a permit only covers the straight road, and moving a load like that aside costs thousands
  const alone = k => B.wides.has(k) || CRANE.test(k.gear), clash = q => { const on = new Set(B.seq.filter(k => k.k === 'd' && k.x.at && alone(k.x)).map(k => k.x)); let me = false; for (const n of q) { if (n.x === x) { me = n.k === 'p'; if (on.size) return true; } else if (n.k === 'p' && alone(n.x)) { on.add(n.x); if (me) return true; } else if (n.k === 'd') on.delete(n.x); } return false; };
  const ok = (r, q) => { const v = spares(B.S, q, r); for (const [n, z] of v) { if (n === x.n ? z.safe < 0 : z.safe < Math.min(0, B.spare.get(n).safe) - 0.01) return null; } return v; };
  const all = places(B.seq, 0, x).map(tidy).map(q => ({ q, extra: length(B.S.c, q) - base })).filter(a => a.extra <= cap).sort((a, b) => a.extra - b.extra); let tries = 0;
  for (const a of all) {
    // starting it after everything else is done is a new trip, not one along the way
    const i = a.q.findIndex(q => q.x === x); if (i === B.seq.length && B.seq.length) continue; if (clash(a.q)) continue;
    if (!ok(drive(s, B.S, a.q, B.wides), a.q)) continue; if (++tries > A.tries) break;
    const k = packs(s, a.q); if ([...k.fail].some(n => !B.pack.fail.has(n))) continue; const r = drive(s, B.S, a.q, B.wides, k), v = ok(r, a.q); if (!v) continue;
    const hours = Math.max(0, (r.end - B.end) / 60), nights = Math.max(0, r.nights - B.nights), gear = G.myCost(s, j), fuel = Math.max(0, r.fuel - B.fuel), move = Math.max(0, k.cost - B.pack.cost), net = j.pay - gear - fuel - move - nights * R.SLP.motel.cost; let tight = null; for (const [n, z] of v) if (n !== x.n && (!tight || z.h < tight.h)) tight = { n, h: z.h };
    return { j, x, seq: a.q, T: r.T, end: r.end, spare: v, extra: Math.max(0, a.extra), hours, nights, gear, fuel, net, own: v.get(x.n).h, tight, at: r.T[i], total: B.S.lead + length(B.S.c, a.q) };
  }
  return null;
}
const open = (s, j) => !!j && !j.rare && !G.locked(s, j) && G.myCost(s, j) <= s.cash;
const worth = (s, B, w) => { const h = Math.max(1, (B.end - s.t) / 60), rate = s.jobs.reduce((a, j) => a + j.pay, 0) / h; return w.net >= A.flat && w.net >= w.hours * Math.max(A.worth, rate * A.keep); };
// profit for the time it takes, a little lower for customers whose listings are often wrong and for things that break easily
const score = w => w.net / (w.hours + 2) * (w.j.hist ? 1 - 0.35 * w.j.bad / w.j.hist : 0.95) * (w.j.frag > 3 ? 0.93 : 1);
const usable = s => premium(s) && !s.show && !(s.note && s.note.repo);
function choose(s, B, radius) {
  const cap = most(B), price = G.fuelPrice(B.S.c, B.S.fuel, s.t) / B.S.mpg, L = [];
  for (const b of s.board) { if (b[3]) continue; const j = G.jobOf(s, b); if (!open(s, j) || radius && dist(s, j.from) > radius) continue; const m = near(B, j); if (m > cap) continue; if (CRANE.test(j.gear) || G.permitOf(s, j)) continue; const net = j.pay - G.myCost(s, j) - m * price; if (net < A.flat) continue; L.push([net / (Math.max(0, m) / B.S.pace + 3), j]); }
  return L.sort((a, b) => b[0] - a[0]).slice(0, A.look).map(a => work(s, B, a[1])).filter(w => w && worth(s, B, w)).sort((a, b) => score(b) - score(a)).slice(0, A.picks).map(w => w.j.n);
}

/* ---------- what the page asks for ---------- */
// miles by road from the exact spot the truck is at, also in the middle of a road
const dist = (s, c) => { const T = s.trip; if (!T) return G.miles(s.city, c); const a = T.path[T.i], b = T.path[T.i + 1]; return Math.min(T.at + G.miles(a, c), T.legs[T.i] - T.at + G.miles(b, c)); };
// The picks follow the truck: they are chosen again every few miles, never while it stands still. A new search distance, or a booked job that was not one of the picks, also asks for new ones.
const due = (s, near) => { const w = s.along; return !w || w.m === undefined || w.r !== near || Math.abs(s.totals.miles - w.m) >= A.every || !s.trip && w.c !== s.city || s.jobs.some(j => !w.j.includes(j.n) && !w.n.includes(j.n)); };
function look(s, near = 0) {
  if (!usable(s)) return { state: 'off' }; const B = route(s); if (!B.seq.length || B.miles < 1) return { state: 'none', B }; let fresh = false;
  const q = B.seq.filter(k => k.x).map(k => k.k === 'p' ? k.x.n : -k.x.n);
  if (due(s, near)) { s.along = { q, c: s.trip ? '' : s.city, m: s.totals.miles, r: near, j: s.jobs.map(j => j.n), n: choose(s, B, near) }; fresh = true; } else s.along.q = q;
  if (s.jobs.length >= G.maxJobs(s)) return { state: 'full', B, fresh, picks: [] };
  const picks = s.along.n.map(n => s.board.find(b => b[0] === n)).filter(Boolean).map(b => G.jobOf(s, b)).filter(j => open(s, j)).map(j => work(s, B, j)).filter(Boolean); return { state: 'ok', B, fresh, picks };
}
// Already driving, and somewhere else should come first: turn off at the next city
const turn = (s, B) => { const q = B && B.seq.find(k => k.x); return s.trip && q && q.c !== s.trip.to && !(q.k === 'd' && local(q.x)) && !G.oversize(s).length ? q : null; };
function reroute(s, to, n) {
  const T = s.trip; if (!T || to === T.to) return; const next = T.path[T.i + 1], p = G.path(next, to); T.path = [...T.path.slice(0, T.i + 1), ...p]; T.legs = T.path.slice(1).map((c, i) => i <= T.i ? T.legs[i] : G.ROAD[T.path[i]][c]); T.to = to; T.job = n || 0; T.total = T.legs.reduce((a, b) => a + b, 0); delete T.stop;
}
root.ROUTE = { look, due, dist, turn, reroute, route, work, choose, packs, drive, near, most };
})(typeof window !== 'undefined' ? window : globalThis);
