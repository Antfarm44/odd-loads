// The other drivers: people from cast.js and cast2.js living careers of their own, on this career's clock.
// s.npc = { k: their own dice (never the player's), next: when something happens next, newAt: next arrival, n: job counter, d: drivers, gone: who quit and when, news }.
// A whole trip is rolled when it is taken and then revealed by the clock. Numbers are in R.WORLD. Nothing here draws anything.
(function (root) {
'use strict';
const G = root.G, R = G.R, W = R.WORLD, D = G.D, { miles, clamp, uni, any, rnd5 } = G;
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
const same = (d, x) => d.v === x[0] && (d.t || '') === (x[1] || '');
const nextRig = d => { const L = ladder(d.id), i = L.findIndex(x => same(d, x)); return L[i + 1] || null; };
function price(d, x) { const swapV = x[0] !== d.v, swapT = (x[1] || '') !== (d.t || ''); return (swapV ? V[x[0]].price - V[d.v].price * W.trade : 0) + (swapT ? (x[1] ? T[x[1]].price : 0) - (d.t ? T[d.t].price * W.trade : 0) : 0) + (!d.cdl && G.rigLaw(V[x[0]], x[1] && T[x[1]]) > 1 ? R.LAW.cdl.price : 0); }
function shop(s, d, r) {
  if (d.owe && d.cash > d.owe + 1500 + V[d.v].week * 3) { d.cash -= d.owe; d.owe = d.pay = 0; tell(s, d, 'paid', d.v === OLD && d.t || d.v); return; }
  const x = nextRig(d); if (!x || d.owe > 0) return; const C = CAST[d.id], cost = Math.max(0, price(d, x)), keep = 300 + V[x[0]].week * (0.6 + C.k * 2.2), down = Math.max(400, cost * (0.14 + C.k * 0.16));
  if (d.cash < down + keep || r() > 0.5) return; const full = d.cash >= cost + keep, put = full ? cost : down;
  d.cash -= put; d.owe = full ? 0 : Math.round((cost - put) * W.interest); d.pay = full ? 0 : Math.ceil(d.owe / W.weeks); const swap = x[0] !== d.v; if (G.rigLaw(V[x[0]], x[1] && T[x[1]]) > 1) d.cdl = 1; d.v = x[0]; if (x[1]) d.t = x[1]; else delete d.t; tell(s, d, swap ? 'v' : 't', swap ? x[0] : x[1]);
}

/* ---------- NPC-2: news and milestones, kept short because it all goes in the save ---------- */
function tell(s, d, k, x, at = s.t) { const e = [Math.round(at), k]; if (x !== undefined) e.push(x); d.log.unshift(e); d.log.length = Math.min(d.log.length, 4); if (k !== 'x') { s.npc.news.unshift([e[0], d.id, ...e.slice(1)]); s.npc.news.length = Math.min(s.npc.news.length, 24); } }
const WORDS = { new: () => 'Started driving, with an old cargo van', back: () => 'Came back to give it another try', v: x => `Bought a ${x.toLowerCase()}`, t: x => `Bought a ${x.toLowerCase()}`, repo: x => `Fell behind and lost the ${x.toLowerCase()}`, paid: x => `Paid off the ${x.toLowerCase()}`, quit: () => 'Ran out of money and quit', rest: () => 'Retired from the road', jobs: x => `Finished delivery number ${x}`, earn: x => `Passed $${x.toLocaleString('en-US')} earned`, x: x => x, show: x => x };
const word = e => (WORDS[e[1]] || (x => String(x)))(e[2]);

/* ---------- NPC-3: arriving, quitting ---------- */
function arrive(s, r, id) {
  const w = s.npc, on = new Set(w.d.map(d => d.id)), was = w.gone; let pool = IDS.filter(x => !on.has(x) && !was[x]); if (!pool.length) pool = IDS.filter(x => !on.has(x) && s.t - was[x] > W.back * DAY); id = id || any(r, pool); if (!id) return null; const again = was[id]; delete was[id];
  const d = { id, v: OLD, cash: Math.round(uni(r, ...W.cash)), owe: 0, pay: 0, n: 0, got: 0, mi: 0, r: 0, at: CAST[id].home, born: Math.round(s.t), seen: Math.round(s.t), next: Math.round(s.t + uni(r, 10, 400)), log: [] }; w.d.push(d); tell(s, d, again ? 'back' : 'new'); return d;
}
// how many should be driving by now: the ones a career begins with, and one more for every 18 days. Newcomers only come while there are fewer, sooner when somebody has quit
const goal = s => Math.min(W.most, W.first + Math.floor(s.t / DAY / W.every));
const nextNew = (s, r) => { s.npc.newAt = Math.round(s.npc.d.length < goal(s) ? s.t + uni(r, ...W.refill) * DAY : ((Math.floor(s.t / DAY / W.every) + 1) * W.every + uni(r, 0, 5)) * DAY); };
// careers from when newcomers came much faster are brought down once. Those on the show and those with the most deliveries stay, and the rest may turn up again later
function thin(s) { const w = s.npc; w.fit = 1; if (w.d.length <= goal(s)) return; const F = s.finale ? s.finale.L.map(x => x.id) : [], top = d => d.show || d.co || F.includes(d.id) ? 1e9 : d.n, keep = new Set([...w.d].sort((a, b) => top(b) - top(a)).slice(0, Math.max(goal(s), w.d.filter(d => d.show).length)));
  w.d.forEach(d => { if (!keep.has(d)) w.gone[d.id] = Math.round(s.t); }); w.d = w.d.filter(d => keep.has(d)); w.news = w.news.filter(e => !w.gone[e[1]]); nextNew(s, dice(w)); w.next = 0; }
function leave(s, d, k) { tell(s, d, k); if (d.co) root.COMPANY.gone(s, d, k); s.npc.d = s.npc.d.filter(x => x !== d); s.npc.gone[d.id] = Math.round(s.t); if (s.npc.d.length < goal(s)) s.npc.newAt = Math.min(s.npc.newAt, Math.round(s.t + W.refill[1] * DAY)); }
function bills(s, d) { const days = (s.t - d.seen) / DAY; d.seen = Math.round(s.t); d.cash -= days * (W.living + V[d.v].week / (perk(s, d, 'i') ? 14 : 7)); if (d.owe) { const p = Math.min(d.owe, days * d.pay / 7); d.cash -= p; d.owe -= p; if (d.owe < 1) { d.owe = d.pay = 0; tell(s, d, 'paid', d.v === OLD && d.t || d.v); } } }

/* ---------- NPC-4: picking a job. Real listings off the player's board first, private work when nothing there suits ---------- */
// people who drive for the player use the company's name, so its record opens jobs their own does not
// on = you hold the memberships that hiring takes. Without them every benefit stops
const on = (s, d) => !!d.co && s.co.on, perk = (s, d, k) => on(s, d) && d.co.p.includes(k);
function worth(s, d, C, j, r) {
  if (!j || j.rare || j.from === j.to && j.mi < 8 || (j.minj || 0) > (d.co ? Math.max(d.n, s.totals.jobs) : d.n) || j.minr && (d.n < 5 || d.r < j.minr) && !(d.co && !G.isNew(s) && G.rating(s) >= j.minr)) return 0; const dead = miles(d.at, j.from); if (dead > 600 || j.mi > 1600) return 0; const x = { L: j.L, W: j.W, H: j.H, wt: j.wt, tip: j.tip, wx: j.wx, hand: j.hand }, q = rigsOf(d).find(q => G.goesOn(x, q)); if (!q) return 0;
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
function send(s, d, r) {
  const own = d.co && root.CONTRACT ? root.CONTRACT.forDriver(s, d) : null, j = own || choose(s, d, r), C = CAST[d.id]; if (!j) { d.next = Math.round(s.t + uni(r, 3, 9) * 60); if (r() < 0.4) d.at = any(r, G.names.filter(c => miles(d.at, c) < 260)) || d.at; return; }
  const q = rigsOf(d).filter(q => q).pop(), dead = miles(d.at, j.from), mi = dead + j.mi, mph = 60 * C.s, legs = m => m / mph * 60 + 480 * Math.floor(m / mph / 11), t0 = s.t + uni(r, 15, 120), pick = t0 + legs(dead) + 45, bad = r() < clamp(0.42 - C.c * 0.3 + (C.s - 1) * 0.8, 0.05, 0.45), slow = bad ? uni(r, 0.5, 7) * 60 * (on(s, d) ? 0.35 : 1) : 0, drop = pick + legs(j.mi) + slow + 45;
  // good planners fill the empty space with a second small job
  const more = r() < 0.2 + C.k * 0.45 + (on(s, d) && s.co.on > 1 ? 0.12 : 0) ? uni(r, 0.2, 0.75) : 0, late = drop > s.t + j.days * DAY ? 1 : 0, hurt = r() < 0.17 * (1.1 - C.c) * j.frag ? uni(r, 0.05, 0.45) : 0, pay = Math.round(j.pay * (on(s, d) ? R.CO.rate : 1) * (1 + more) * (1 - late * 0.2 - hurt)), fuel = mi / q.mpg * 1.06 * G.fuelPrice(j.from, q.v.fuel, s.t) * (on(s, d) ? R.CO.fuel : 1), nights = Math.floor(mi / mph / 11), cost = fuel + (sleeper(d.v) ? 0 : nights * 38) + (j.yours || 0) + (bad ? uni(r, 0, 260) * (0.6 + stage(d) * 0.3) * (on(s, d) ? 0.3 : 1) : 0) + mi * 0.03 * stage(d);
  d.q = { low: G.lowOf(j).slice(0, 48), from0: d.at, from: j.from, to: j.to, t0: Math.round(t0), pick: Math.round(pick), drop: Math.round(drop), pay, net: Math.round(pay - cost), mi: Math.round(mi), st: clamp(Math.round(4.9 - late * 1.3 - hurt * 5 - (r() < (1 - C.c) * 0.35 ? 1 : 0)), 1, 5) }; if (own) d.q.con = own.con; if (bad) d.q.bad = [Math.round(pick + (drop - pick) * uni(r, 0.2, 0.8)), any(r, CATCH).replace('{c}', any(r, G.path(j.from, j.to)).slice(0, -4))]; d.next = d.q.drop;
}
// now and then something expensive goes wrong between jobs
const BIG = ['The engine blew. New one cost $', 'The transmission let go. That was $', 'Got robbed at a truck stop and lost $', 'Lost a claim over a damaged load and paid $'];
const marks = [10, 50, 100, 250, 500, 1000, 2000], sums = [10000, 50000, 100000, 250000, 500000, 1000000, 2500000];
function turn(s, d, r) {
  const q = d.q; bills(s, d); if (q) {
    // profit a week, evened out over about three weeks
    const dt = Math.max(0.2, (s.t - (d.lt || s.t - DAY)) / DAY), wk = d.lt ? d.wk : root.COMPANY ? root.COMPANY.weekly(s, d) : 0; d.wk = Math.round(wk + (q.net / dt * 7 - wk) * Math.min(1, dt / 21)); d.lt = Math.round(s.t);
    d.cash += q.net - (d.co ? root.COMPANY.paid(s, d, q.net) : 0); d.n++; d.mi += q.mi; const g = d.got; d.got += q.pay; d.r = Math.round((d.r + (q.st - d.r) * Math.max(1 / d.n, 0.05)) * 1000) / 1000; d.at = q.to; if (q.bad) tell(s, d, 'x', q.bad[1], q.bad[0]); if (q.con && root.CONTRACT) root.CONTRACT.ran(s, d, q); delete d.q; if (marks.includes(d.n)) tell(s, d, 'jobs', d.n); const m = sums.filter(x => g < x && d.got >= x).pop(); if (m) tell(s, d, 'earn', m); if (r() < 0.012 + (1 - CAST[d.id].k) * 0.03) { const x = rnd5(uni(r, 500, 1900) * (0.7 + stage(d) * 0.5)); if (perk(s, d, 'f')) { s.co.fix += x / 2; d.cash += x / 2; } d.cash -= x; tell(s, d, 'x', any(r, BIG) + x.toLocaleString('en-US')); } shop(s, d, r); }
  d.cash = Math.round(d.cash); d.owe = Math.round(d.owe);
  if (d.cash < -W.broke * (stage(d) - 0.5)) { if (d.v !== OLD) { const v = d.v; d.v = OLD; delete d.t; d.cash = Math.max(d.cash, 0) + 400; d.owe = d.pay = 0; tell(s, d, 'repo', v); } else return leave(s, d, 'quit'); }
  if (d.n > 150 && r() < 0.0008) return leave(s, d, 'rest');
  if (q && r() < 0.45) { d.next = Math.round(s.t + uni(r, 5, 14) * 60 * (1.6 - CAST[d.id].k * 0.6)); return; } send(s, d, r);
}

/* ---------- NPC-5: the clock ---------- */
function begin(s) { s.npc = { k: (s.seed * 131 + Math.floor(s.t) * 7 + 5) % 2147483648, next: 0, newAt: 0, n: 0, fit: 1, d: [], gone: {}, news: [] }; const w = s.npc, r = dice(w); const L = Object.keys(WANT), who = []; while (who.length < W.first) { const id = any(r, IDS.filter(x => !who.includes(x) && (who.length >= L.length * 2 || CAST[x].love === L[who.length % L.length]))); who.push(id); } who.forEach(id => arrive(s, r, id)); // a couple of people for every kind of work, then anyone
  w.news = []; nextNew(s, r); }
function tick(s) {
  if (!s.npc) begin(s); const w = s.npc; if (!w.fit) thin(s); if (s.co) root.COMPANY.check(s); if (s.t < w.next) return; const now = s.t; let g = 0;
  // a long sleep is lived through in order, one event at a time
  while (g++ < 5000) { let d = null; for (const x of w.d) if (!x.show && x.next <= now && (!d || x.next < d.next)) d = x; const due = s.co ? s.co.due : Infinity, at = Math.min(d ? d.next : Infinity, w.newAt, due); if (at > now) break; s.t = Math.max(at, now - 14 * DAY); const r = dice(w); if (due === at) { root.COMPANY.settle(s, r); continue; }
    if (d && d.next <= w.newAt) { turn(s, d, r); if (d.next <= s.t) d.next = Math.round(s.t + 60); } else { if (w.d.length < goal(s)) arrive(s, r); nextNew(s, r); } }
  s.t = now; if (w.took > 5) G.fillBoard(s); w.took = 0; // after a long stretch the board is filled again
  w.next = Math.min(w.newAt, s.co ? s.co.due : Infinity, ...w.d.filter(d => !d.show).map(d => d.next));
}
const where = (d, t) => root.SHOW.where({ at: d.at, runs: d.q ? [d.q] : [] }, t);
// the item with a or an in front when it needs one
const some = x => { const h = x.split(/ (?:of|with|from|in|for|that|and) /)[0]; return (/^(an?|the|some|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2}) /i.test(x) || /[^su]s$/.test(h) ? '' : /^(?!one|uni|use|euro)[aeiou]/i.test(x) || /^(8|11|18)/.test(x) ? 'an ' : 'a ') + x; };
function doing(d, t) { const q = d.q, c = x => x.slice(0, -4); if (!q) return `Taking a break in ${c(d.at)}`; if (t < q.t0) return `Getting ready in ${c(d.at)}`; if (t < q.pick) return q.from0 === q.from ? `Loading in ${c(q.from)}` : `Driving to ${c(q.from)} for a pickup`; return `Hauling ${some(q.low)} to ${c(q.to)}`; }
const story = (d, t) => { const L = d.log.slice(); if (d.q && d.q.bad && t >= d.q.bad[0]) L.unshift([d.q.bad[0], 'x', d.q.bad[1]]); return L; };
root.WORLD = { CAST, tick, find, where, doing, story, word, ladder, nextRig, stage, rigsOf, arrive, nextNew, goal, tell, dice, some, V, T };
})(typeof window !== 'undefined' ? window : globalThis);
