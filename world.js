// The other drivers: people from cast.js and cast2.js living careers of their own, on this career's clock.
// s.npc = { k: their own dice (never the player's), next: when something happens next, newAt: next arrival, n: job counter, d: drivers, gone: who quit and when, news }.
// A whole trip is rolled when it is taken and then revealed by the clock. Numbers are in R.WORLD. Nothing here draws anything.
(function (root) {
'use strict';
const G = root.G, R = G.R, W = R.WORLD, Y = root.WAYS, D = G.D, { miles, clamp, uni, any, rnd5 } = G;
const CAST = Object.fromEntries(root.CAST.map(a => [a.id, a])), IDS = Object.keys(CAST), OLD = 'Old cargo van', DAY = 1440;
const V = Object.fromEntries(D.vehicles.map(v => [v.name, v])), T = Object.fromEntries(D.trailers.map(t => [t.name, t])), rigs = {}; G.RIGS.forEach(q => rigs[q.v.name + '|' + (q.t ? q.t.name : '')] = q);
const WANT = { heavy: j => j.wt > 1200, fragile: j => j.frag > 3, wheels: j => /Vehicle|Motor|Car|Boat|Wheel/i.test(j.cat), odd: j => /Odd|Art|Fun|Strange|Animal|Event/i.test(j.cat), food: j => /Food|Farm|Pallet/i.test(j.cat), history: j => /Antique|Art|Music|Furniture/i.test(j.cat) };
const dice = w => { w.k = (w.k * 1103515245 + 12345) % 2147483648; return G.rng(w.k); };
const rigsOf = d => [rigs[d.v + '|'], d.t && rigs[d.v + '|' + d.t]].filter(Boolean), stage = d => Math.max(V[d.v].stage, d.t ? T[d.t].stage : 1), sleeper = v => /Sleeper|Heavy-haul/.test(v);
const find = (s, id) => s.npc && s.npc.d.find(d => d.id === id);

/* ---------- NPC-1: the way up, from an old van to the rig each of them dreams of ---------- */
const VAN5 = [OLD, '5x8 enclosed trailer'], VAN12 = [OLD, '6x12 enclosed trailer'], HALF = ['Half-ton pickup', '7x16 equipment trailer'], B16 = ['16-foot box truck'], B26 = ['26-foot box truck'], SEMI = ['Day cab tractor', '48-foot flatbed semi-trailer'];
const STEPS = { 'High-roof cargo van': [VAN5], 'Refrigerated cargo van': [VAN5], 'Midsize pickup': [VAN5], 'Half-ton pickup': [VAN12], 'Three-quarter-ton diesel pickup': [VAN12, HALF], 'One-ton dually': [VAN12, HALF], 'Medium-duty flatbed truck': [VAN12, HALF], '16-foot box truck': [VAN12], '18-foot refrigerated box truck': [VAN12, B16], '26-foot box truck': [VAN12, B16], 'Day cab tractor': [VAN12, HALF], 'Sleeper tractor': [VAN12, B26, SEMI], 'Heavy-haul tractor': [VAN12, HALF, SEMI] };
const kindOf = v => /pickup|dually/i.test(v) ? 'Pickup' : 'Other';
const ladder = id => { const C = CAST[id], L = [[OLD], ...(STEPS[C.v] || [])]; if (C.v !== OLD && V[C.v].L && !(C.t && kindOf(C.v) === 'Pickup')) L.push([C.v]); if (C.t || C.v !== OLD) if (C.t || !V[C.v].L) L.push([C.v, C.t]); return L; };
// where a person is really headed: without the steps they would not take, and on past their dream rig when they want the most they can get
const paths = {}, cost = x => V[x[0]].price + (x[1] ? T[x[1]].price : 0);
function way(id) {
  if (paths[id]) return paths[id]; const q = Y.style(id), no = k => q.no.includes(k), L = ladder(id).filter(x => !(no('tow') && x[1])), C = CAST[id], end = L[L.length - 1];
  if (q.aim === 'driven' || q.aim === 'boss') (no('cdl') || no('tow') ? [B26] : [['Day cab tractor', '53-foot dry van semi-trailer'], ['Sleeper tractor', C.love === 'heavy' || C.love === 'wheels' ? '53-foot step-deck semi-trailer' : '53-foot dry van semi-trailer']]).forEach(x => { if (cost(x) > cost(L[L.length - 1]) * 1.15 && stage({ v: x[0], t: x[1] }) >= stage({ v: end[0], t: end[1] })) L.push(x); });
  return paths[id] = L;
}
const same = (d, x) => d.v === x[0] && (d.t || '') === (x[1] || '');
const nextRig = d => { const L = way(d.id), i = L.findIndex(x => same(d, x)); return i < 0 ? L.find(x => cost(x) > cost([d.v, d.t]) * 1.1) || null : L[i + 1] || null; };
function price(d, x) { const swapV = x[0] !== d.v, swapT = (x[1] || '') !== (d.t || ''); return (swapV ? V[x[0]].price - V[d.v].price * W.trade : 0) + (swapT ? (x[1] ? T[x[1]].price : 0) - (d.t ? T[d.t].price * W.trade : 0) : 0) + (!d.cdl && G.rigLaw(V[x[0]], x[1] && T[x[1]]) > 1 ? R.LAW.cdl.price : 0); }
// after a move up, some people are happy where they are for months
const settled = (s, d, r) => { const [a, b] = R.WAYS.settle[Y.style(d.id).aim]; if (b) d.set = Math.round(s.t + uni(r, a, b) * DAY); };
function shop(s, d, r) {
  if (d.owe && d.cash > d.owe + 1500 + V[d.v].week * 3) { d.cash -= d.owe; d.owe = d.pay = 0; tell(s, d, 'paid', d.v === OLD && d.t || d.v); return; }
  const x = nextRig(d); if (!x || d.owe > 0 || s.t < (d.set || 0)) return; const aim = Y.style(d.id).aim, C = CAST[d.id], cost = Math.max(0, price(d, x)), keep = 300 + V[x[0]].week * (0.6 + C.k * 2.2), down = Math.max(400, cost * (0.14 + C.k * 0.16));
  if (d.cash < down + keep || r() > R.WAYS.move[aim]) return; const full = d.cash >= cost + keep, put = full ? cost : down;
  d.cash -= put; d.owe = full ? 0 : Math.round((cost - put) * W.interest); d.pay = full ? 0 : Math.ceil(d.owe / W.weeks); const swap = x[0] !== d.v; if (G.rigLaw(V[x[0]], x[1] && T[x[1]]) > 1) d.cdl = 1; d.v = x[0]; if (x[1]) d.t = x[1]; else delete d.t; settled(s, d, r); tell(s, d, swap ? 'v' : 't', swap ? x[0] : x[1]);
}

/* ---------- NPC-2: news and milestones, kept short because it all goes in the save ---------- */
function tell(s, d, k, x, at = s.t) { const e = [Math.round(at), k]; if (x !== undefined) e.push(x); d.log.unshift(e); d.log.length = Math.min(d.log.length, 4); if (k !== 'x') { s.npc.news.unshift([e[0], d.id, ...e.slice(1)]); s.npc.news.length = Math.min(s.npc.news.length, 24); } }
const name = id => CAST[id] ? CAST[id].name : 'somebody';
const WORDS = { new: () => 'Started driving, with an old cargo van', back: () => 'Came back to give it another try', v: x => `Bought a ${x.toLowerCase()}`, t: x => `Bought a ${x.toLowerCase()}`, repo: x => `Fell behind and lost the ${x.toLowerCase()}`, paid: x => `Paid off the ${x.toLowerCase()}`, quit: () => 'Ran out of money and quit', rest: () => 'Retired from the road', hire: x => `Hired ${name(x)}`, work: x => `Went to work for ${name(x)}`, alone: x => `Left ${name(x)} to work alone`, lost: x => `${name(x)} left to work alone`, shut: x => `${name(x)} closed the company, so they are on their own again`, jobs: x => `Finished delivery number ${x}`, earn: x => `Passed $${x.toLocaleString('en-US')} earned`, x: x => x, show: x => x };
const word = e => (WORDS[e[1]] || (x => String(x)))(e[2]);

/* ---------- NPC-3: arriving, quitting ---------- */
function arrive(s, r, id) {
  const w = s.npc, on = new Set(w.d.map(d => d.id)), was = w.gone; let pool = IDS.filter(x => !on.has(x) && !was[x]); if (!pool.length) pool = IDS.filter(x => !on.has(x) && s.t - was[x] > W.back * DAY); id = id || any(r, pool); if (!id) return null; const again = was[id]; delete was[id];
  const d = { id, v: OLD, cash: Math.round(uni(r, ...W.cash)), owe: 0, pay: 0, n: 0, got: 0, mi: 0, r: 0, at: CAST[id].home, born: Math.round(s.t), seen: Math.round(s.t), next: Math.round(s.t + uni(r, 10, 400)), log: [] }; settled(s, d, r); w.d.push(d); tell(s, d, again ? 'back' : 'new'); return d;
}
// how many should be driving by now: the ones a career begins with, and one more for every 18 days. Newcomers only come while there are fewer, sooner when somebody has quit
const goal = s => Math.min(W.most, W.first + Math.floor(s.t / DAY / W.every));
const nextNew = (s, r) => { s.npc.newAt = Math.round(s.npc.d.length < goal(s) ? s.t + uni(r, ...W.refill) * DAY : ((Math.floor(s.t / DAY / W.every) + 1) * W.every + uni(r, 0, 5)) * DAY); };
// careers from when newcomers came much faster are brought down once. Those on the show and those with the most deliveries stay, and the rest may turn up again later
function thin(s) { const w = s.npc; w.fit = 1; if (w.d.length <= goal(s)) return; const F = s.finale ? s.finale.L.map(x => x.id) : [], top = d => d.show || d.co || F.includes(d.id) ? 1e9 : d.n, keep = new Set([...w.d].sort((a, b) => top(b) - top(a)).slice(0, Math.max(goal(s), w.d.filter(d => d.show).length)));
  w.d.forEach(d => { if (!keep.has(d)) w.gone[d.id] = Math.round(s.t); }); w.d = w.d.filter(d => keep.has(d)); w.news = w.news.filter(e => !w.gone[e[1]]); nextNew(s, dice(w)); w.next = 0; }
function leave(s, d, k) { tell(s, d, k); if (d.co) root.COMPANY.gone(s, d, k); crew(s, d.id).forEach(x => { delete x.b; tell(s, x, 'shut', d.id); }); s.npc.d = s.npc.d.filter(x => x !== d); s.npc.gone[d.id] = Math.round(s.t); if (s.npc.d.length < goal(s)) s.npc.newAt = Math.min(s.npc.newAt, Math.round(s.t + W.refill[1] * DAY)); }
function bills(s, d) { const days = (s.t - d.seen) / DAY; d.seen = Math.round(s.t); d.cash -= days * (W.living + crew(s, d.id).length * R.WAYS.seat / 7 + V[d.v].week / (perk(s, d, 'i') ? 14 : 7)); if (d.owe) { const p = Math.min(d.owe, days * d.pay / 7); d.cash -= p; d.owe -= p; if (d.owe < 1) { d.owe = d.pay = 0; tell(s, d, 'paid', d.v === OLD && d.t || d.v); } } }

/* ---------- NPC-4: picking a job. Real listings off the player's board first, private work when nothing there suits ---------- */
// people who drive for the player use the company's name, so its record opens jobs their own does not
// on = you hold the memberships that hiring takes. Without them every benefit stops
const on = (s, d) => !!d.co && s.co.on, perk = (s, d, k) => on(s, d) && d.co.p.includes(k);
function worth(s, d, C, j, r) {
  if (!j || j.rare || !Y.okay(C.id, j) || j.from === j.to && j.mi < 8 || (j.minj || 0) > (d.co ? Math.max(d.n, s.totals.jobs) : d.n) || j.minr && (d.n < 5 || d.r < j.minr) && !(d.co && !G.isNew(s) && G.rating(s) >= j.minr)) return 0; const dead = miles(d.at, j.from); if (dead > 600 || j.mi > 1600) return 0; const x = { L: j.L, W: j.W, H: j.H, wt: j.wt, tip: j.tip, wx: j.wx, hand: j.hand }, q = rigsOf(d).find(q => G.goesOn(x, q)); if (!q) return 0;
  const mi = dead + j.mi, h = mi / 62; if (s.t + (h + (sleeper(d.v) ? 9 : 8) * Math.floor(h / 11)) * 60 > s.t + j.days * DAY) return 0;
  const net = j.pay - mi / q.mpg * G.fuelPrice(j.from, q.v.fuel, s.t) - (j.yours || 0); return net <= 0 ? 0 : net / (h + 4) * ((WANT[C.love] || (() => 0))(j) ? 1.35 : 1) * Math.exp((1 - C.k) * G.norm(r) * 0.7);
}
function choose(s, d, r) {
  const w = s.npc, C = CAST[d.id], here = G.here(s); let best = null, top = 0, pick = -1; const near = b => miles(here, G.jobOf(s, b).from) <= W.near; let close = -1;
  const look = W.look * (on(s, d) ? R.CO.look[s.co.on - 1] : 1); for (let i = 0; i < look && s.board.length; i++) { const k = Math.floor(r() * s.board.length), b = s.board[k]; if (b[3]) continue; const j = G.jobOf(s, b); if (!j || j.exp <= s.t) continue; const v = worth(s, d, C, j, r); if (v <= top) continue;
    if (near(b)) { if (close < 0) close = s.board.filter(near).length; if (close < W.leave || r() < 0.6) continue; } best = j; top = v; pick = k; }
  if (!best || top < 12 * stage(d)) for (let i = 0; i < 16; i++) { const j = G.makeJob(++w.n, s.seed + 79, Math.max(1, stage(d) - (r() < 0.3 ? 1 : 0)), s.t), v = worth(s, d, C, j, r); if (v > top) { best = j; top = v; pick = -1; } }
  if (pick >= 0) { s.board.splice(pick, 1); w.took = (w.took || 0) + 1; } return best;
}
const CATCH = ['Blew a tire near {c}', 'Sat behind a wreck for hours near {c}', 'Got a speeding ticket in {c}', 'Overheated outside {c}', 'Took the wrong exit near {c} and kept going', 'Slept through the alarm in {c}', 'Hit a deer near {c}', 'Backed into a loading dock in {c}', 'Got rained on hard near {c}', 'Alternator quit in {c}'];
// what a mile costs them, with the motel when they have no bed
const mileCost = (s, d, q, city, mph) => 1.06 * G.fuelPrice(city, q.v.fuel, s.t) / q.mpg * (on(s, d) ? R.CO.fuel : 1) + 0.03 * stage(d) + (sleeper(d.v) ? 0 : 38 / (mph * 11));
// one load with the luck it will have: what they get for it, and any damage
function load(s, d, j, r) { const C = CAST[d.id], x = { w: G.lowOf(j).slice(0, 48), a: j.from, b: j.to, p: 0, d: 0, due: Math.round(s.t + j.days * DAY), z: Y.size(j), pay: Math.round(j.pay * (on(s, d) ? R.CO.rate : d.b ? R.WAYS.rate : 1)) }, hurt = r() < 0.17 * (1.1 - C.c) * j.frag ? uni(r, 0.05, 0.45) : 0; if (hurt) x.h = Math.round(hurt * 100) / 100; if (j.con) x.c = j.con; return x; }
/* ---------- NPC-8: mistakes. Poor judges turn up for things that do not fit, careless people leave a piece behind, and both happen less with experience ---------- */
// x.m: gone = left without it, rent = rented something bigger, back = drove back for the piece, short = delivered without it. x.f = what it cost them, x.e = minutes lost
function slip(d, x, r) {
  if (x.c) return; const C = CAST[d.id], M = R.WAYS.slip, e = d.n < 20 ? 1.6 : d.n < 100 ? 1.1 : 0.7, a = M[0] * (1.15 - C.k) * e, b = M[1] * (1.15 - C.c) * e, k = r();
  if (k < a * 0.5) { x.m = 'gone'; x.pay = 0; } else if (k < a) { x.m = 'rent'; x.f = rnd5(uni(r, 70, 160) * (0.6 + stage(d) * 0.5)); x.e = Math.round(uni(r, 60, 180)); } else if (k < a + b * 0.5) { x.m = 'back'; x.f = rnd5(uni(r, 15, 60) * (0.6 + stage(d) * 0.4)); x.e = Math.round(uni(r, 60, 240)); } else if (k < a + b) { x.m = 'short'; x.f = Math.round(x.pay * uni(r, 0.12, 0.3)); }
}
// the trip once the mistakes are known: nothing to deliver when it was left behind
const real = seq => seq.filter(q => !(q.k === 'd' && q.x.m === 'gone'));
const it = x => /^(two|three|four|five|six|seven|eight|nine|ten|\d+) |[^su]s$/i.test(x.split(/ (?:of|with|from|in|for|that|and) /)[0]) ? ['them', 'were'] : ['it', 'was'], cash = n => '$' + n.toLocaleString('en-US');
const car = /^(19|20)\d\d |wagon|convertible|motorcycle|sedan|coupe|minivan|pickup truck|limo/i;
const SLIP = {
  gone: x => [`Drove to {c} for the {w}, but there was no way to fit ${it(x.w)[0]} in`, `Read the size wrong and had to leave the {w} in {c}`, `The {w} in {c} ${it(x.w)[1]} too big. Left empty-handed`],
  rent: x => [`The {w} did not fit, so they rented something bigger in {c} for ${cash(x.f)}`, `Got the measurements wrong in {c} and paid ${cash(x.f)} for a rental`],
  back: x => car.test(x.w) ? ['Left {c} without the keys to the {w} and had to drive back', 'Had to turn around for the {w} title, still on the counter in {c}'] : ['Left {c} without a box that goes with the {w} and had to drive back', 'Forgot part of the {w} in {c} and turned around to get it'],
  short: x => car.test(x.w) ? [`Delivered the {w} without its second key and lost ${cash(x.f)} of the pay`] : [`Delivered the {w} with a piece missing and lost ${cash(x.f)} of the pay`, `Left a box behind, so the {w} arrived incomplete. That cost ${cash(x.f)}`]
};
const slipAt = x => x.m === 'short' ? x.d : x.p, slipText = x => { const L = SLIP[x.m](x); return L[x.p % L.length].replace('{c}', x.a.slice(0, -4)).replace('{w}', x.w); };
const most = (s, d) => { const q = Y.style(d.id); return q.no.includes('one') ? 1 : R.WAYS.loads[CAST[d.id].k >= 0.6 ? 1 : 0] + (on(s, d) && s.co.on > 1 ? 1 : 0); };
/* ---------- NPC-6: more loads on the same trip. They look along the way they are going, before they leave and again at every stop ---------- */
const ends = new WeakMap(); // where each listing starts and ends, so a look along the route is quick
function share(s, d, r, at, t, seq, aboard, count, rate, per) {
  const w = s.npc, C = CAST[d.id], mph = 60 * C.s, rigsD = rigsOf(d), here = G.here(s), close = c => miles(here, c) <= W.near, far = Math.min(R.WAYS.detour, 30 + Y.times(at, 0, seq, 60).pop() / 60 * 12); let best = null, top = 0, k = -1, spare = -1;
  for (let i = 0; i < s.board.length; i++) { const b = s.board[i]; if (b[3]) continue; let e = ends.get(b); if (!e) { const j = G.jobOf(s, b); ends.set(b, e = j ? { from: j.from, to: j.to } : 0); } if (!e || !Y.near(at, seq, e, far)) continue; const j = G.jobOf(s, b); if (!j || j.exp <= s.t || j.minj > (d.co ? Math.max(d.n, s.totals.jobs) : d.n) || j.minr && (d.n < 5 || d.r < j.minr) && !(d.co && !G.isNew(s) && G.rating(s) >= j.minr) || !Y.okay(d.id, j)) continue;
    const x = { a: j.from, b: j.to, due: s.t + j.days * DAY, z: Y.size(j) }, f = Y.fit(at, t, seq, aboard, x, rigsD, mph, far); if (!f) continue; const hrs = f.extra / mph + R.WAYS.stop / 30, net = j.pay - (j.yours || 0) - f.extra * per, v = (net - hrs * Math.max(R.WAYS.hour, rate * 0.8)) * Math.exp((1 - C.k) * G.norm(r) * 0.5); if (v <= top) continue;
    if (close(j.from)) { if (spare < 0) spare = s.board.filter(b => close(G.jobOf(s, b).from)).length; if (spare < W.leave || r() < 0.6) continue; } best = { j, f, x }; top = v; k = i; }
  if (!best) return null; s.board.splice(k, 1); w.took = (w.took || 0) + 1; const x = load(s, d, best.j, r); best.f.S.forEach(q => { if (q.x === best.x) q.x = x; }); return { ...best.f, x, yours: best.j.yours || 0 };
}
// times and money for the whole trip, worked out again whenever something is added
function plan(d, seq, T) { seq.forEach((q, i) => { q.x[q.k] = Math.round(T[i]); }); const q = d.q, z = seq[seq.length - 1]; q.to = z.c; q.drop = Math.round(T[T.length - 1]);
  let slow = 0; if (q.bad && q.bad[2]) { let was = q.t0, hit = seq.length - 1; for (let i = 0; i < seq.length; i++) if (T[i] > q.bad[0]) { hit = i; was = Math.max(q.now || q.t0, i ? T[i - 1] : 0); break; } if (q.bad[0] >= (q.now || q.t0)) { slow = q.bad[2]; if (q.bad[0] < was) q.bad[0] = Math.round((was + T[hit]) / 2); seq.slice(hit).forEach(y => { y.x[y.k] = Math.round(y.x[y.k] + slow); }); q.drop = Math.round(q.drop + slow); } } seq.forEach(y => { if (y.x.m === 'gone') y.x.d = y.x.p; }); }
const worthNow = x => x.pay * (1 - (x.d > x.due ? 0.2 : 0) - (x.h || 0)) - (x.m === 'gone' ? 0 : x.f || 0), next = (q, t) => { const L = Y.stops(q.l).filter(x => x.t > t + 1); return L.length ? L[0].t : q.drop; };
function send(s, d, r) {
  const own = d.co && root.CONTRACT ? root.CONTRACT.forDriver(s, d) : null, j = own || choose(s, d, r), C = CAST[d.id]; if (!j) { d.next = Math.round(s.t + uni(r, 3, 9) * 60); if (r() < 0.4) { const was = d.at; d.at = any(r, G.names.filter(c => miles(d.at, c) < 260)) || d.at; if (d.at !== was) { d.mv = [was, Math.round(s.t), Math.round(s.t + miles(was, d.at) / 55 * 60)]; d.next = Math.max(d.next, d.mv[2] + 10); } } return; }
  const it = { L: j.L, W: j.W, H: j.H, wt: j.wt, tip: j.tip, wx: j.wx, hand: j.hand }, q = rigsOf(d).filter(q => G.goesOn(it, q)).pop() || rigsOf(d).pop(), mph = 60 * C.s, t0 = s.t + uni(r, 15, 120), x = load(s, d, j, r), per = mileCost(s, d, q, j.from, mph);
  let seq = [{ x, k: 'p', c: x.a }, { x, k: 'd', c: x.b }], T = Y.times(d.at, t0, seq, mph), yours = j.yours || 0, mi = Y.length(d.at, seq); const rate = Math.max(0, x.pay - mi * per) / (mi / mph + 4), L = [x], eager = R.WAYS.look[0] + C.k * R.WAYS.look[1] + (on(s, d) && s.co.on > 1 ? 0.12 : 0);
  while (L.length < most(s, d) && r() < eager) { const m = share(s, d, r, d.at, t0, seq, [], L.length, rate, per); if (!m) break; L.push(m.x); seq = m.S; T = m.T; yours += m.yours; }
  L.forEach(x => slip(d, x, r)); seq = real(seq); T = Y.times(d.at, t0, seq, mph); mi = Y.length(d.at, seq);
  const bad = r() < clamp(0.42 - C.c * 0.3 + (C.s - 1) * 0.8, 0.05, 0.45), fix = bad ? uni(r, 0, 260) * (0.6 + stage(d) * 0.3) * (on(s, d) ? 0.3 : 1) : 0;
  d.q = { from0: d.at, t0: Math.round(t0), l: L, mi: Math.round(mi), cost: Math.round(mi * per + yours + fix), per: Math.round(per * 1000) / 1000, rate: Math.round(rate) }; if (own) d.q.con = own.con; if (bad) { const k = Math.floor(r() * seq.length), a = k ? T[k - 1] : t0; d.q.bad = [Math.round(a + (T[k] - a) * uni(r, 0.2, 0.8)), any(r, CATCH).replace('{c}', any(r, G.path(k ? seq[k - 1].c : d.at, seq[k].c)).slice(0, -4)), Math.round(uni(r, 0.5, 7) * 60 * (on(s, d) ? 0.35 : 1))]; }
  plan(d, seq, T); d.next = most(s, d) > 1 ? next(d.q, s.t) : d.q.drop;
}
// at a stop on the way: anything else going in the same direction?
function stop(s, d, r) {
  const q = d.q, C = CAST[d.id], all = Y.stops(q.l), ahead = all.filter(x => x.t > s.t), done = all.filter(x => x.t <= s.t), at = done.length ? done[done.length - 1].c : q.from0, aboard = q.l.filter(x => x.p <= s.t && x.d > s.t); d.seen = d.seen || s.t;
  if (ahead.length && aboard.length + ahead.filter(x => x.k === 'p').length < most(s, d) && q.l.length < R.WAYS.trip && r() < R.WAYS.look[0] + C.k * R.WAYS.look[1]) { const m = share(s, d, r, at, s.t, ahead.map(x => ({ x: x.x, k: x.k, c: x.c })), aboard, q.l.length, q.rate, q.per); if (m) { slip(d, m.x, r); const S = real(m.S), extra = Y.length(at, S) - Y.length(at, ahead); q.l.push(m.x); q.now = Math.round(s.t); q.mi = Math.round(q.mi + extra); q.cost = Math.round(q.cost + extra * q.per + m.yours); plan(d, S, Y.times(at, s.t, S, 60 * C.s)); } }
  d.next = next(q, s.t);
}
// deliveries, earnings and reviews in the books. Something they left behind is not a delivery, but the customer remembers
const book = (d, L) => L.forEach(x => { if (x[0].m !== 'gone') { d.n++; d.got += Math.max(0, x[2]); } d.r = Math.round((d.r + (x[1] - d.r) * Math.max(1 / Math.max(1, d.n), 0.05)) * 1000) / 1000; });
// What customers think of somebody when nothing goes wrong, from 3 to 5: how careful they are, what the cast file says about them, and a bit that is just their manner. Worked out from the id, so nothing is saved
const hash1 = x => { let h = 2166136261; for (const c of x) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; return ((h ^ h >>> 13) >>> 0) / 4294967296; };
const manner = id => { const C = CAST[id], M = W.manner; return clamp(M.mid + (C.r - 4.57) * M.r + (C.c - 0.77) * M.c + (hash1(id + 'manner') - 0.5) * M.own, M.low, M.top); };
// the stars for one delivery, with whatever went wrong taken off
const starsFor = (id, off, r) => { const x = manner(id) - off, n = Math.floor(x); return clamp(n + (r() < x - n ? 1 : 0), 1, 5); };
// careers from before v0.26, when everybody had about 4.7: once, their record is moved to what customers would have said
function remark(s) { const w = s.npc; w.mark = 1; w.d.forEach(d => { if (d.n) d.r = clamp(Math.round((d.r + manner(d.id) - 4.8) * 1000) / 1000, 1, 5); }); if (s.show) s.show.cast.forEach(c => { const d = find(s, c.id); if (c.r && d) c.r = Math.round(d.r * 100) / 100; }); }
// how a finished trip went: [load, stars, what it paid]
const results = (d, r) => d.q.l ? d.q.l.map(x => [x, starsFor(d.id, (x.d > x.due ? 1.3 : 0) + (x.h || 0) * 5 + (x.m === 'gone' ? 2.4 : x.m === 'short' ? 1.5 : 0), r), Math.round(worthNow(x))]) : [[{ w: d.q.low, d: d.q.drop, c: d.q.con }, d.q.st, d.q.pay]];
const profit = q => q.l ? q.l.reduce((a, x) => a + worthNow(x), 0) - q.cost : q.net; // what a trip will make, reviews aside
const net = (d, L) => d.q.l ? L.reduce((a, x) => a + x[2], 0) - d.q.cost : d.q.net;
/* ---------- NPC-7: companies of their own ---------- */
const crew = (s, id) => s.npc.d.filter(d => d.b === id);
function hire(s, d, r) {
  const B = R.WAYS.boss, mine = crew(s, d.id); if (d.b || d.co || d.owe || Y.style(d.id).aim !== 'boss' || stage(d) < B.stage || d.n < B.jobs || d.cash < B.cash * (1 + mine.length * 0.5) || mine.length >= B.most || s.npc.d.filter(x => x.b).length >= s.npc.d.length * B.share || r() > B.chance) return;
  const x = any(r, s.npc.d.filter(x => x !== d && !x.b && !x.co && !x.show && x.n >= 3 && x.got < d.got * 0.7 && !(x.ex && s.t - x.ex < 40 * DAY) && Y.style(x.id).aim !== 'boss' && Y.hash(x.id + 'x') > 0.25 && !crew(s, x.id).length)); if (!x) return; d.cash -= B.bonus; x.cash += B.bonus; x.b = d.id; tell(s, d, 'hire', x.id); x.log.unshift([Math.round(s.t), 'work', d.id]); x.log.length = Math.min(x.log.length, 4);
}
function quits(s, d, r) { if (!d.b) return; const b = find(s, d.b); if (b && r() > (stage(d) >= stage(b) ? 0.02 : Y.style(d.id).aim === 'driven' ? 0.008 : 0.003)) return; const id = d.b; delete d.b; d.ex = Math.round(s.t); if (!b) return tell(s, d, 'shut', id); tell(s, d, 'alone', id); b.log.unshift([Math.round(s.t), 'lost', d.id]); b.log.length = Math.min(b.log.length, 4); }
// now and then something expensive goes wrong between jobs
const BIG = ['The engine blew. New one cost $', 'The transmission let go. That was $', 'Got robbed at a truck stop and lost $', 'Lost a claim over a damaged load and paid $'];
const marks = [10, 50, 100, 250, 500, 1000, 2000], sums = [10000, 50000, 100000, 250000, 500000, 1000000, 2500000];
function turn(s, d, r) {
  const q = d.q; if (q && q.l && s.t < q.drop) return stop(s, d, r); delete d.mv; bills(s, d); if (q) {
    // profit a week, evened out over about three weeks
    const L = results(d, r), made = net(d, L), was = d.n, boss = d.b && find(s, d.b), dt = Math.max(0.2, (s.t - (d.lt || s.t - DAY)) / DAY), wk = d.lt ? d.wk : root.COMPANY ? root.COMPANY.weekly(s, d) : 0; d.wk = Math.round(wk + (made / dt * 7 - wk) * Math.min(1, dt / 21)); d.lt = Math.round(s.t);
    const cut = boss && made > 0 ? Math.round(made * R.WAYS.boss.cut) : 0; if (cut) boss.cash += cut; d.cash += made - cut - (d.co ? root.COMPANY.paid(s, d, made) : 0); d.mi += q.mi; const g = d.got; book(d, L); d.at = q.to; if (q.bad) tell(s, d, 'x', q.bad[1], q.bad[0]); L.forEach(x => { if (x[0].m) tell(s, d, 'x', slipText(x[0]), slipAt(x[0])); }); if (q.con && root.CONTRACT) { const x = L.find(x => x[0].c === q.con) || L[0]; root.CONTRACT.ran(s, d, { con: q.con, drop: x[0].d, pay: x[2] }); } delete d.q; const k = marks.find(k => was < k && d.n >= k); if (k) tell(s, d, 'jobs', k); const m = sums.filter(x => g < x && d.got >= x).pop(); if (m) tell(s, d, 'earn', m); if (r() < 0.012 + (1 - CAST[d.id].k) * 0.03) { const x = rnd5(uni(r, 500, 1900) * (0.7 + stage(d) * 0.5)); if (perk(s, d, 'f')) { s.co.fix += x / 2; d.cash += x / 2; } d.cash -= x; tell(s, d, 'x', any(r, BIG) + x.toLocaleString('en-US')); } shop(s, d, r); hire(s, d, r); quits(s, d, r); }
  d.cash = Math.round(d.cash); d.owe = Math.round(d.owe);
  { const b = d.b && d.cash < 0 && find(s, d.b); if (b && b.cash > R.WAYS.boss.cash / 2) { b.cash += d.cash - 200; d.cash = 200; } } // whoever they work for carries them through a bad stretch
  if (d.cash < -W.broke * (stage(d) - 0.5)) { if (d.v !== OLD) { const v = d.v; d.v = OLD; delete d.t; d.cash = Math.max(d.cash, 0) + 400; d.owe = d.pay = 0; tell(s, d, 'repo', v); } else return leave(s, d, 'quit'); }
  if (d.n > 150 && r() < 0.0008) return leave(s, d, 'rest');
  if (q && r() < (Y.style(d.id).aim === 'calm' ? 0.55 : 0.45)) { d.next = Math.round(s.t + uni(r, 5, 14) * 60 * (1.6 - CAST[d.id].k * 0.6) * R.WAYS.rest[Y.style(d.id).aim]); return; } send(s, d, r);
}

/* ---------- NPC-5: the clock ---------- */
function begin(s) { s.npc = { k: (s.seed * 131 + Math.floor(s.t) * 7 + 5) % 2147483648, next: 0, newAt: 0, n: 0, fit: 1, mark: 1, d: [], gone: {}, news: [] }; const w = s.npc, r = dice(w); const L = Object.keys(WANT), who = []; while (who.length < W.first) { const id = any(r, IDS.filter(x => !who.includes(x) && (who.length >= L.length * 2 || CAST[x].love === L[who.length % L.length]))); who.push(id); } who.forEach(id => arrive(s, r, id)); // a couple of people for every kind of work, then anyone
  w.news = []; nextNew(s, r); }
function tick(s) {
  if (!s.npc) begin(s); const w = s.npc; if (!w.fit) thin(s); if (!w.mark) remark(s); if (s.co) root.COMPANY.check(s); if (s.t < w.next) return; const now = s.t; let g = 0;
  // a long sleep is lived through in order, one event at a time
  while (g++ < 5000) { let d = null; for (const x of w.d) if (!x.show && x.next <= now && (!d || x.next < d.next)) d = x; const due = s.co ? s.co.due : Infinity, at = Math.min(d ? d.next : Infinity, w.newAt, due); if (at > now) break; s.t = Math.max(at, now - 14 * DAY); const r = dice(w); if (due === at) { root.COMPANY.settle(s, r); continue; }
    if (d && d.next <= w.newAt) { turn(s, d, r); if (d.next <= s.t) d.next = Math.round(s.t + 60); } else { if (w.d.length < goal(s)) arrive(s, r); nextNew(s, r); } }
  s.t = now; if (w.took > 5) G.fillBoard(s); w.took = 0; // after a long stretch the board is filled again
  w.next = Math.min(w.newAt, s.co ? s.co.due : Infinity, ...w.d.filter(d => !d.show).map(d => d.next));
}
// d.mv: with no work around, they drive to another town to look there: from, and when. d.at is already the new town
const moving = (d, t) => !d.q && d.mv && t < d.mv[2];
// a trip as stops: where they are, or which two cities they are between
function where(d, t) {
  if (moving(d, t)) return root.SHOW.where({ at: d.at, runs: [{ from0: d.mv[0], from: d.mv[0], to: d.at, t0: d.mv[1], pick: d.mv[1], drop: d.mv[2] }] }, t); const q = d.q; if (!q || !q.l) return root.SHOW.where({ at: d.at, runs: q ? [q] : [] }, t); if (t < q.t0) return { at: q.from0 }; let a = q.from0, ta = q.t0; for (const x of Y.stops(q.l)) { if (t < x.t) return a === x.c ? { at: a } : root.SHOW.where({ at: a, runs: [{ from0: a, from: a, to: x.c, t0: ta, pick: ta, drop: x.t }] }, t); a = x.c; ta = x.t; } return { at: q.to };
}
// everything on this trip, in the order it was loaded. now: 0 still to be picked up, 1 on board, 2 delivered, 3 left behind
const loads = (d, t) => d.q && d.q.l ? d.q.l.map(x => ({ low: x.w, from: x.a, to: x.b, p: x.p, now: t < x.p ? 0 : x.m === 'gone' ? 3 : t < x.d ? 1 : 2 })).sort((a, b) => a.p - b.p) : [];
// the item with a or an in front when it needs one
const some = x => { const h = x.split(/ (?:of|with|from|in|for|that|and) /)[0]; return (/^(an?|the|some|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2}) /i.test(x) || /[^su]s$/.test(h) ? '' : /^(?!one|uni|use|euro)[aeiou]/i.test(x) || /^(8|11|18)/.test(x) ? 'an ' : 'a ') + x; };
function doing(d, t) { const q = d.q, c = x => x.slice(0, -4); if (moving(d, t)) return `Driving to ${c(d.at)} to look for work`; if (!q) return `Taking a break in ${c(d.at)}`; if (t < q.t0) return `Getting ready in ${c(d.at)}`;
  if (q.l) { const x = Y.stops(q.l).find(x => t < x.t), w = where(d, t), L = q.l.filter(x => t >= x.p && t < x.d), n = L.length - 1; if (!x) return `Unloading in ${c(q.to)}`; if (x.k === 'p') return L.length ? `Hauling ${L.length > 1 ? `${L.length} loads` : some(L[0].w)}, ${w.at === x.c ? `loading more in ${c(x.c)}` : `stopping in ${c(x.c)} for another`}` : w.at === x.c ? `Loading in ${c(x.c)}` : `Driving to ${c(x.c)} for a pickup`; return `Hauling ${some(x.x.w)} to ${c(x.c)}${n > 0 ? `, with ${n} more ${n > 1 ? 'loads' : 'load'} on board` : ''}`; }
  if (t < q.pick) return q.from0 === q.from ? `Loading in ${c(q.from)}` : `Driving to ${c(q.from)} for a pickup`; return `Hauling ${some(q.low)} to ${c(q.to)}`; }
const story = (d, t) => { const L = d.log.slice(); if (d.q && d.q.bad && t >= d.q.bad[0]) L.unshift([d.q.bad[0], 'x', d.q.bad[1]]); if (d.q && d.q.l) d.q.l.forEach(x => { if (x.m && t >= slipAt(x)) L.unshift([slipAt(x), 'x', slipText(x)]); }); return L.sort((a, b) => b[0] - a[0]); };
root.WORLD = { profit, crew, book, dice, loads, way, results, starsFor, manner, net, CAST, tick, find, where, doing, story, word, ladder, nextRig, stage, rigsOf, arrive, nextNew, goal, tell, dice, some, V, T };
})(typeof window !== 'undefined' ? window : globalThis);
