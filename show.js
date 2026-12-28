// Haul or Nothing: a week of auctions against drivers from the living world (world.js), with the player's own career, clock and money.
// s.show is the week being played, s.shows is the record across the career, s.finale is a finished week waiting to be shown.
// Rivals are worked out in full the moment they win a load, then revealed as the clock passes. Nothing here draws anything.
(function (root) {
'use strict';
const G = root.G, R = G.R, W = R.SHOW, { rnd5, money, miles, clamp, uni, any } = G, D = G.D;
const CAST = Object.fromEntries(root.CAST.map(a => [a.id, a]));
const LOVE = Object.fromEntries(root.SHOWLOTS.map(a => [a[0], a[a.length - 1]])), KEYS = Object.keys(LOVE), first = id => CAST[id].name.split(' ')[0];
const LOVES = { heavy: 'Heavy loads', fragile: 'Fragile things', wheels: 'Anything with wheels', odd: 'The strange stuff', food: 'Food and farm loads', history: 'Antiques and history' };
const line = (r, id, k) => any(r, CAST[id].say[k]), it = j => ({ L: j.L, W: j.W, H: j.H, wt: j.wt, tip: j.tip, wx: j.wx, hand: j.hand, frag: j.frag });

/* ---------- SHOW-1: getting on the show ---------- */
function joinNo(s) {
  if (s.show) return 'You are on the show already'; if (s.totals.jobs < W.jobs) return `They want shippers with ${W.jobs} finished deliveries. You have ${s.totals.jobs}`; if (G.tier(s) < 2) return `Only ${R.SUBS.premium.name} members can join`; if (s.trip) return 'Park in a city first'; if (s.jobs.length) return 'Finish or cancel your booked jobs first';
  if (s.cash < W.cash) return `You need at least $${W.cash} for the road`; if (s.note && s.note.miss) return 'Catch up on your vehicle loan first'; return '';
}
// The host city: somewhere near the player with enough other cities around it. Everybody is brought there, so nobody starts closer than anybody else
const around = c => G.names.filter(x => { const m = miles(c, x); return m >= W.reach[0] && m <= W.reach[1]; });
function hostOf(s, r) { const L = G.names.filter(c => around(c).length >= 7).sort((a, b) => miles(s.city, a) - miles(s.city, b)), near = L.filter(c => miles(s.city, c) <= W.host); return any(r, near.length ? near : L.slice(0, 1)); }
// Pickup cities are worked out from the number of the show, all of them within reach of the host city.
// Weeks begun before v0.20 (no S.one) keep their three auctions
const roundsOf = S => S && !S.one ? W.before : W.rounds;
const cityList = (s, n) => { const old = s.show && !s.show.one, pool = s.show && s.show.host ? around(s.show.host) : G.names, L = roundsOf(s.show); const r = G.rng(s.seed * 41 + n * 6151 + 3), o = []; r(); return L.map(q => Array.from({ length: Math.min(pool.length, q[1] + (old ? 1 : 2)) }, () => { let c; do c = any(r, pool); while (o.includes(c)); o.push(c); return c; })); };
// how many shipments a round has. A big cast adds one
const count = (S, k) => roundsOf(S)[k][1] + (S.cast.length > 5 ? 1 : 0) + (S.one && S.cast.length > 6 ? 1 : 0) - (S.cast.length < 3 ? 1 : 0);
// { at, cities } for the next auction of a week begun before v0.20, once it is announced. Shows since then never tell the cities ahead
function ahead(s) {
  const S = s.show, t = nextRound(s); return t && t - s.t <= W.ahead * 60 ? { at: t, cities: cityList(s, S.n)[S.next].slice(0, count(S, S.next)) } : null;
}
// everybody starts the week rested: full energy, and all legal driving hours available. Once a show, and at most once a day, so that joining and leaving is no way to skip sleep. Weeks begun before v0.20.3 get it when the career is opened (modern in engine.js)
function refresh(s) { if (!s.show || s.show.rested) return; s.show.rested = 1; s.show.was = [s.energy, s.drove, s.naps, (s.shows || {}).rest]; if (s.shows) s.shows.rest = Math.round(s.t); s.energy = 100; s.drove = 0; s.naps = 0; G.log(s, 'SHOW-13', 'Fully rested for Haul or Nothing, with all your legal driving hours'); }
// A show only ever starts here, when the player asks for it. There is no wait between shows
function join(s) {
  const no = joinNo(s); if (no) return no; const q = s.shows = s.shows || { n: 0, wins: 0, met: {}, recent: [], hist: [] }, r = G.rng(s.seed * 31 + Math.floor(s.t) + q.n * 7717); r(); q.n++;
  const host = hostOf(s, r), from = s.city, cast = casting(s, q, r), ids = cast.map(c => c.id); q.recent = [...ids, ...q.recent].slice(0, 25);
  cast.forEach(c => { c.at = host; }); s.city = host; s.show = { one: 1, host, from, n: q.n, t0: s.t, end: s.t + W.days * 1440, k: Math.floor(r() * 1e9), next: 0, live: false, lots: [], side: [], sided: 0, sideAt: 0, led: {}, done: [], news: [], cash0: s.cash, intro: true, cast };
  G.log(s, 'SHOW-1', `Joined Haul or Nothing number ${q.n} against ${ids.map(id => CAST[id].name).join(', ')}. Everybody starts in ${host}`); if (s.t - q.rest < 1440) s.show.rested = 1; refresh(s); tick(s); return '';
}
// who gets the call: drivers from the living world, as they are today. Good records and past winners come up more, with first-timers mixed in.
// The number of rivals is all over the place in the first shows and then settles
function casting(s, q, r) {
  const X = root.WORLD; X.tick(s); const w = s.npc, n = W.cast, ids = [], last = q.recent.slice(0, 7), free = w.d.filter(d => !(d.till > s.t)), all = free.length >= n ? free : w.d, ready = all.filter(d => d.n >= Math.min(5, Math.max(1, Math.floor(s.t / 1440) - 1)));
  const weight = d => { const h = d.sh || [0, 0, 9]; return (1 + h[1] * 4 + (h[0] && h[2] <= 2 ? 1.5 : 0) + Math.min(4, d.got / 25000) + Math.max(0, d.r - 4) * 0.8) * (last.includes(d.id) ? h[1] ? 0.5 : 0.12 : 1); };
  const draw = L => { L = L.filter(d => !ids.includes(d.id)); if (!L.length) return; let x = r() * L.reduce((t, d) => t + weight(d), 0); const d = L.find(d => (x -= weight(d)) <= 0) || L[0]; ids.push(d.id); };
  if (r() < W.brandNew && w.d.length <= X.goal(s)) { const d = X.arrive(s, r); if (d) ids.push(d.id); X.nextNew(s, r); } else if (r() < W.fresh) draw(ready.filter(d => !d.sh)); while (ids.length < n) { const k = ids.length; draw(ready); if (ids.length === k) draw(all); if (ids.length === k) break; }
  return ids.sort(() => r() - 0.5).map(id => { const d = X.find(s, id); d.show = true; delete d.till; if (d.q) d.at = d.q.to; const h = d.sh || [0, 0, 0]; return { id, at: d.at, free: s.t, t0: s.t, runs: [], bill: vehOf(d.v).week, v: d.v, t: d.t || null, r: d.n >= 5 ? Math.round(d.r * 100) / 100 : 0, n: d.n, got: d.got, cdl: d.cdl || 0, sh: [...h] }; });
}
// their careers go on from here, with the week's money, miles and reviews in them
function home(s, S, L) {
  const X = root.WORLD; if (!s.npc) return; const r = X.dice(s.npc); S.cast.forEach(c => { const d = X.find(s, c.id); if (!d || !d.show) return; delete d.show; if (S.end > s.t) d.till = S.end; /* their week goes on when yours ends early */ const i = L.findIndex(x => x.id === c.id), won = i ? 0 : 1, had = c.runs.length, prize = had ? W.prize[i] || 0 : 0; if (d.q) { const l = X.results(d, X.dice(s.npc)), n = X.net(d, l); d.cash += n; X.book(d, l); delete d.q; }
    d.cash = Math.round(d.cash + L[i].net + prize); c.runs.forEach(q => { d.n++; d.got += Math.max(0, Math.round(q.pay - q.cut - q.hit)); d.mi += Math.round(q.dead + q.mi); const st = X.starsFor(c.id, q.late + (q.hit ? 2 : 0), r); d.r = Math.round((d.r + (st - d.r) * Math.max(1 / d.n, 0.05)) * 1000) / 1000; });
    d.at = c.at; d.seen = Math.round(s.t); const h = d.sh || [0, 0, 99]; d.sh = [h[0] + 1, h[1] + won, Math.min(h[2], i + 1)]; d.next = Math.round(Math.max(s.t, c.free) + 60 + i * 45); s.npc.next = 0; X.tell(s, d, 'show', won ? 'Won Haul or Nothing' : `Came ${i + 1}${['', 'st', 'nd', 'rd'][i + 1] || 'th'} on Haul or Nothing`); });
}
// a rival's own rig that week. Shows saved before the living world use the rig in their description
const rigV = c => vehOf(c.v || CAST[c.id].v), rigT = c => { const t = c.v ? c.t : CAST[c.id].t; return t ? trlOf(t) : null; }, license = c => c.v ? (v, t) => c.cdl || G.rigLaw(v, t) < 2 : undefined;
const dice = s => { s.show.k = (s.show.k * 1103515245 + 12345) % 2147483648; return G.rng(s.show.k); };

/* ---------- SHOW-2: what a load should cost somebody. The same sums for the player's hint and for every rival's bid ---------- */
const rigs = {}; G.RIGS.forEach(q => rigs[q.v.name + '|' + (q.t ? q.t.name : '')] = q);
const rigOf = (v, t) => rigs[v.name + '|' + (t ? t.name : '')] || (t && G.pullNo({ jobs: [], ups: {}, veh: v.name, trailer: null, energy: 1 }, v, t) ? null : !t && !v.L ? null : { v, t, room: t ? G.least(G.trailerLeft(v, t, 0, 0)).left : v.gvwr - v.curb - R.CAP.driver, s: t ? G.trSpace(t) : G.vehSpace(v), mpg: v.mpg * (t ? t.keep : 1) });
const bunk = v => /Sleeper|Heavy-haul|Electric/.test(v.name), WAGE = [0, 110, 170, 230, 330, 520];
const RENTABLE = G.RIGS.filter(q => G.RENTV.includes(q.v.name));
// o = { at, wait (hours before free), v, t, can(v, t), mph }
function cost(o, j, use) {
  const dead = miles(o.at, j.from), tot = dead + j.mi, q = use.q, mine = use.v && use.t, drive = tot / (o.mph || 62), big = q.v.gvwr + (q.t ? q.t.gvwr : 0) > R.LAW.reg.over, nights = Math.floor(drive / (big ? 11 : 13)), k = G.bestOver(it(j), q.s, q.v.curb + R.CAP.driver + (q.t ? q.t.empty : 0) + j.wt), sts = k ? G.statesOn(G.path(j.from, j.to)) : [];
  const wait = k ? Math.max(...sts.map(x => D.office[x][1] + D.office[x][2])) * 24 : 0, hrs = drive + nights * (big ? 10 : 8) + 2.5 + Math.max(0, wait - dead / 62), days = Math.ceil(hrs / 24), z = { show: 1 };
  const fuel = tot / (q.mpg * 0.88) * G.fuelPrice(j.from, q.v.fuel, o.t || 0), rent = (use.v ? 0 : days * G.dayRate(z, q.v) + tot * G.mileRate(z, q.v) + miles(o.at, j.to) * R.RENT.fetch) + (q.t && !use.t ? days * G.dayRate(z, q.t, true) : 0);
  const motel = bunk(q.v) ? 0 : nights * R.SLP.motel.cost, gear = j.yours || 0, permits = k ? sts.reduce((a, x) => a + D.office[x][0], 0) * (k.heavy ? 2 : 1) + G.pilotCost(k, j.mi) : 0, sum = fuel + rent + motel + gear + permits;
  return { q, own: mine, tot, dead, drive, nights, wait, hrs, days, fuel, rent, motel, gear, permits, sum, wage: hrs / 24 * WAGE[Math.max(q.v.stage, q.t ? q.t.stage : 1)] };
}
function plan(o, j) {
  const x = it(j), L = [], add = (q, v, t) => { if (q && G.goesOn(x, q) && (!o.can || o.can(q.v, q.t))) L.push(cost(o, j, { q, v, t })); };
  add(rigOf(o.v, null), true, true); if (o.t0) add(rigOf(o.v, o.t0), true, true); if (L.length) return L.sort((a, b) => a.sum - b.sum)[0]; // your own rig whenever it will do
  RENTABLE.forEach(q => add(q, false, !q.t)); D.trailers.forEach(t => { if (o.v.hitch.toLowerCase().includes(t.hitch.toLowerCase())) add(rigOf(o.v, t), true, false); });
  return L.sort((a, b) => a.sum + a.wage - b.sum - b.wage)[0] || null;
}
const legal = s => (v, t) => !G.lawNo({ ...s, show: s.show || 1 }, v, t);
// where you will be, and when, once everything already booked is delivered
function tail(s) { let at = G.here(s), h = 0; const L = [...s.jobs].sort((a, b) => a.due - b.due); L.forEach(j => { const m = (j.at ? 0 : miles(at, j.from)) + (j.at ? miles(at, j.to) : j.mi); h += m / 62 * 1.6 + 2; at = j.to; }); return { at, h }; }
const mine = (s, lot) => { const q = tail(s), p = plan({ at: q.at, t: s.t, v: G.veh(s), t0: G.trl(s), can: legal(s) }, lot.j); return p && { ...p, at: q.at, busy: q.h, slack: lot.hrs - q.h - p.hrs }; };

// how far everybody will be from a pickup once they finish what they are on, closest first
const nearest = (s, j) => [{ id: 'you', mi: miles(tail(s).at, j.from) }, ...s.show.cast.map(c => ({ id: c.id, mi: miles(c.at, j.from) }))].sort((a, b) => a.mi - b.mi);

/* ---------- SHOW-3: the shipments of the week ---------- */
// the parts every shipment gets: who pays for equipment, what the listing got wrong, and the opening price
function lotOf(s, r, j, key, hrs, mid, o, can) {
  delete j.rare; delete j.rid; Object.assign(j, { show: true, minr: 0, minj: 0, need: Math.min(5, j.need), post: Math.round(s.t) }); if (j.gearCost && r() < 0.5) { j.payer = 'you'; j.yours = j.gearCost; } twistOf(r, j, can);
  return { key, j, hrs, open: Math.ceil(Math.max(700, mid * uni(r, 1.45, 2)) / 50) * 50, cur: 0, lead: '', last: {}, out: [], f: {}, going: 0, talk: [], picky: r() < 0.3, st: 'up' };
}
// one in four is not what the listing says, and it always still fits something you could rent
function twistOf(r, j, can) {
  const twist = r(); if (twist < 0.25) { const real = { ...j.real }, heavy = r() < 0.4, k = uni(r, 1.08, 1.22); if (heavy) real.wt = rnd5(j.wt * uni(r, 1.15, 1.4)); else { real.H = Math.round(j.H * k); if (r() < 0.6) real.L = Math.round(j.L * k); if (r() < 0.4) real.W = Math.round(j.W * (1 + (k - 1) * 0.6)); } if (RENTABLE.some(q => can(q.v, q.t) && G.goesOn({ ...it(j), ...real }, q))) { j.real = real; j.wrong = true; j.tw = heavy ? 'Heavier than listed' : 'Bigger than listed'; } }
  else if (twist < 0.7) { const T = D.tw.filter(x => x[2] === 'Any' && !D.only[x[0]] && !/listed|Third-floor/.test(x[0])); j.tw = any(r, T)[0]; } else j.tw = '';
}
// every other shipment has a day or three to spare, so one person can haul two of them
function makeLot(s, r, city, roomy) {
  const used = s.show.lots.map(l => l.key), at = G.here(s);
  for (let i = 0; i < 400; i++) {
    const key = any(r, KEYS); if (used.includes(key)) continue; const from = i < 320 ? city : any(r, s.show.host ? around(s.show.host) : G.names), n = s.nextJob + i, j = G.makeJob(n, s.seed + 77, 0, s.t, `${key}-${1 + Math.floor(r() * 1e6)}`, from); if (!j || j.from === j.to || j.mi < 220 || j.mi > 1300) continue;
    const o = { at, t: s.t, v: G.veh(s), t0: G.trl(s), can: legal(s) }; let p = plan(o, j); if (!p || p.wait > 40) continue;
    delete j.rare; delete j.rid; Object.assign(j, { show: true, minr: 0, minj: 0, need: Math.min(5, j.need) }); s.nextJob = n + 1;
    if (j.gearCost && r() < 0.5) { j.payer = 'you'; j.yours = j.gearCost; }
    twistOf(r, j, legal(s));
    p = plan(o, j); const ways = s.show.cast.map(c => { return plan({ at: c.at, t: s.t, v: rigV(c), t0: rigT(c), can: license(c) }, j); }).filter(Boolean), typ = [p, ...ways].sort((a, b) => a.hrs - b.hrs)[Math.floor((ways.length + 1) / 2)], left = (s.show.end - s.t) / 60;
    const hrs = Math.round(typ.hrs * uni(r, 1.05, 1.4) + uni(r, 2, 10) + (roomy ? uni(r, ...W.roomy) : 0)); if (hrs > left - 1) continue;
    const mid = [p, ...ways].map(q => q.sum + q.wage).sort((a, b) => a - b)[Math.floor((ways.length + 1) / 2)], open = Math.ceil(Math.max(700, mid * (s.show.host ? W.fee : 1) * uni(r, 1.45, 2)) / 50) * 50;
    return { key, j, hrs, open, cur: open, lead: '', last: {}, out: [], f: {}, going: 0, talk: [], picky: r() < 0.3, st: 'up' };
  }
  return null;
}
const vehOf = n => D.vehicles.find(v => v.name === n), trlOf = n => D.trailers.find(t => t.name === n);

/* ---------- SHOW-4: the auction. Bids go down, and everybody can match the lowest one or go under it ---------- */
function openRound(s) {
  const S = s.show, r = dice(s), k = S.next, n = count(S, k), where = cityList(s, S.n)[k]; S.next++; S.lots.forEach(l => { if (l.st === 'up') l.st = 'none'; }); let made = 0;
  for (let i = 0; i < n; i++) { const l = makeLot(s, r, where[i], S.one && i % 2); if (l) { l.cur = l.open; l.r = S.next; S.lots.push(l); made++; } }
  if (made) { S.live = true; floors(s, liveLot(s), r); G.log(s, 'SHOW-4', `Auction ${S.next} opened with ${made} shipments`); }
}
const liveLot = s => s.show && s.show.live ? s.show.lots.find(l => l.st === 'up') : null;
// the lowest each rival would take, in their own opinion. Poor judges are wrong by more, and everyone goes lower for what they love
function floors(s, l, r) {
  s.show.cast.forEach(c => { const C = CAST[c.id], busy = Math.max(0, c.free - s.t) / 60, p = plan({ at: c.at, t: s.t, v: rigV(c), t0: rigT(c), can: license(c), mph: 62 * C.s }, l.j); if (!p) { l.out.push(c.id); return; }
    const hrs = busy + p.hrs, over = Math.max(0, hrs - l.hrs), risk = over > 0 ? 1 + Math.ceil(over / 24) * W.late * C.k : 1; if (over > 30 || busy > (s.show.one ? W.busy : 36) || s.t + hrs * 60 > s.show.end) { l.out.push(c.id); return; }
    l.f[c.id] = Math.round((p.sum + p.wage) * (s.show.host ? W.fee : 1) * (1 + C.g) * risk * clamp(1 + (1 - C.k) * G.norm(r) * 0.4, 0.55, 1.7) * (LOVE[l.key] === C.love ? 0.88 : 1)); });
}
// something they have not said yet in this auction, or nothing
const fresh = (r, l, id, k) => { const L = CAST[id].say[k].filter(x => !l.talk.some(q => q[1] === x)); return L.length ? any(r, L) : ''; };
const talk = (l, who, t, amt) => { l.talk.push(amt ? [who, t, amt] : [who, t]); if (l.talk.length > 40) l.talk.shift(); };
// The clock. l.clk = milliseconds left, and nothing ever adds to it. l.m = when each rival acts next, as time left on the clock.
// People bid all through it and answer within seconds. In some auctions one of them, l.sn, keeps a last bid for the end
const BID = W.bids, soon = (l, r) => Math.round(l.clk - uni(r, ...BID.think));
function start(s) {
  const l = liveLot(s); if (!l || l.clk !== undefined) return; const r = dice(s), T = W.clock * 1000, L = s.show.cast.filter(c => !l.out.includes(c.id)); l.clk = T; l.m = {}; l.going = 0; L.forEach(c => { l.m[c.id] = Math.round(T * uni(r, ...BID.first)); });
  if (L.length && r() < BID.snipe) { let x = r() * L.reduce((a, c) => a + CAST[c.id].k, 0); l.sn = (L.find(c => (x -= CAST[c.id].k) <= 0) || L[0]).id; }
}
// Ratings count. A bid looks dearer to the customer for every bit of rating below 4.8, so a slightly higher bid from somebody better can win, and on equal bids the better rating does. fav = who would get it right now, lead = who bid lowest
const weight1 = (s, l, id) => 1 + Math.max(0, 4.8 - starsOf(s, id)) * W.stars * (l.picky ? 2 : 1), weigh = (s, l, id, amt) => amt * weight1(s, l, id);
// would a new bid of amt from this one be picked over that one's bid as it stands? The earlier bid keeps it when nothing at all is between them
const beats = (s, l, id, amt, o) => (Math.round((weigh(s, l, o, l.last[o]) - weigh(s, l, id, amt)) * 100) || l.last[o] - amt || starsOf(s, id) - starsOf(s, o)) > 0;
const fav = (s, l) => { let b = ''; for (const id in l.last) if (!b || beats(s, l, id, l.last[id], b)) b = id; return b; };
// the most somebody may enter: they can match the lowest bid but not go over it, and not over their own last one either
const most = (l, id) => l.last[id] ? Math.min(l.cur, l.last[id] - 1) : l.cur;
// the most they can bid and be the one the customer picks
function winBid(s, l, id = 'you') { let x = most(l, id); for (const o in l.last) if (o !== id) { x = Math.min(x, Math.ceil(weigh(s, l, o, l.last[o]) / weight1(s, l, id)) + 1); while (x > 1 && !beats(s, l, id, x, o)) x--; } return Math.max(1, x); }
function put(s, l, who, amt, r) {
  const was = fav(s, l); delete l.last[who]; l.last[who] = amt; if (!l.lead || amt < l.cur) l.lead = who; l.cur = Math.min(l.cur, amt); const now = fav(s, l);
  for (const id in l.m) if (id !== who && l.m[id] > 0) { const x = Math.round(l.clk - uni(r, ...BID.read)); if (x < l.m[id]) l.m[id] = x >= BID.quiet || r() < BID.reply ? x : 0; } // everybody takes in a new bid before they answer it
  if (was && was !== 'you' && was !== now) again(l, was, r); if (who !== 'you' && who !== now) again(l, who, r);
}
// somebody has gone past them. They answer in a few seconds, but near the end most people let it go
function again(l, id, r) { const t = soon(l, r); if (t >= BID.quiet) l.m[id] = t; else if (l.clk > BID.quiet) delete l.m[id]; else if (r() < BID.reply) l.m[id] = Math.round(l.clk - uni(r, 1500, 3500)); }
// your own words, from me.js
const yours = (s, l, k) => root.ME ? root.ME.say(s, k, l.talk.filter(q => q[0] === 'you').map(q => q[1]), l.j.n) : '';
function bid(s, amt) {
  const l = liveLot(s); if (!l || l.clk === undefined) return 'The bidding is not open yet'; amt = Math.floor(+amt); if (!(amt >= W.least)) return amt > 0 ? `The lowest bid they take is $${W.least}` : 'Enter a bid';
  if (amt > l.cur) return l.lead ? `Match the low bid of $${l.cur} or go under it` : `Bidding opens at $${l.cur}. Enter that or less`; if (amt >= l.last.you) return `You already bid $${l.last.you}. Enter less than that`;
  put(s, l, 'you', amt, dice(s)); talk(l, 'you', yours(s, l, 'b'), amt); return '';
}
// One rival's turn: match, go a little lower, wait and see, or give up
function act(s, l, id) {
  const r = dice(s), need = winBid(s, l, id), lo = l.f[id], late = l.clk < BID.quiet, plain = l.lead && l.lead !== id && r() < BID.plain && l.cur * 0.97 > Math.max(lo, need) ? l.cur : 0; if (!plain && lo > need * (l.lead ? 1 - BID.least[0] : 1)) { l.out.push(id); if (r() < 0.3) talk(l, id, line(r, id, 'l')); return; }
  // no hurry to push the price down when somebody has already bid low
  if (l.lead && !late && r() < BID.wait * CAST[id].k) { const t = soon(l, r) - 1500; if (t >= BID.quiet) { l.m[id] = t; return; } }
  const gap = need - lo, first1 = !l.last[id], unit = any(r, l.cur < 1000 ? [5, 10, 25] : [10, 25, 50]), five = x => Math.max(Math.ceil(lo / 5) * 5, Math.floor(x / unit) * unit), less = x => five(x - Math.max(x * uni(r, ...BID.least), gap * uni(r, ...BID.step))), amt = plain ? less(plain) : need === l.cur && l.lead && r() < BID.match ? need : Math.min(need, first1 && !late ? five(need - gap * uni(r, ...BID.open)) : less(need)); // with a better rating, matching is enough. plain = forgets to count the ratings and only goes under the low bid
  put(s, l, id, Math.max(1, amt), r); talk(l, id, r() < 0.4 ? fresh(r, l, id, 'b') : '', l.last[id]);
}
// time goes by. Worked in quarter seconds, so it comes out the same however often the screen asks
function run1(s, ms) {
  const l = liveLot(s); if (!l || l.clk === undefined) return false; let did = false; l.over = (l.over || 0) + ms;
  while (l.over >= 250 && l.st === 'up') { l.over -= 250; l.clk -= 250; if (l.clk <= 0) { l.clk = 0; sell(s, l, dice(s)); return true; } if (l.sn && l.clk <= BID.last) { l.m[l.sn] = l.m[l.sn] > 0 && l.m[l.sn] < l.clk ? l.m[l.sn] : Math.round(uni(dice(s), 600, BID.last - 600)); delete l.sn; } for (const c of s.show.cast) if (!l.out.includes(c.id) && l.m[c.id] >= l.clk && l.m[c.id] > 0) { l.m[c.id] = 0; if (fav(s, l) !== c.id) { act(s, l, c.id); did = true; } } }
  return did;
}
// not interested: the rest of the clock runs without you
function quit(s) { const l = liveLot(s); if (!l) return; start(s); if (fav(s, l) !== 'you') delete l.last.you; let i = 0; while (l.st === 'up' && i++ < 5000) run1(s, 250); }
const starsOf = (s, id) => id === 'you' ? (G.isNew(s) ? W.newbie : G.rating(s)) : ratingOf(s.show.cast.find(c => c.id === id)) || W.newbie;
// 0 means too new to have one
const ratingOf = c => c && c.v ? c.r : c ? CAST[c.id].r : 0;
function sell(s, l, r) {
  // the clock has run out: usually the lowest bid, unless the customer trusts somebody else more
  if (!l.lead) { l.st = 'none'; talk(l, '', 'No bids. The customer keeps it.'); return after(s); }
  const who = fav(s, l), amt = l.last[who], j = l.j; if (who !== l.lead) l.star = l.lead; delete l.m; delete l.over; delete l.sn; l.st = 'sold'; l.by = who; l.price = amt; l.t = Math.round(s.t);
  j.pay = amt; j.due = s.t + l.hrs * 60; j.days = Math.max(1, Math.round(l.hrs / 24)); if (r && who !== 'you') talk(l, who, line(r, who, 'w'));
  if (who === 'you' || l.talk.some(q => q[0] === 'you')) talk(l, 'you', yours(s, l, who === 'you' ? 'w' : 'l'));
  if (who === 'you') { Object.assign(j, { mood: 3, dmg: 0, dead: 0, fresh: true, acc: s.t, pay0: amt }); if (j.tw === 'Damage already there') j.pre = 8; s.jobs.push(j); G.log(s, 'SHOW-5', `Won J${j.n} ${j.item} for $${amt}`); } else { run(s, l, s.show.cast.find(c => c.id === who), dice(s)); G.log(s, 'SHOW-5', `${CAST[who].name} won ${j.item} for $${amt}`); }
  after(s);
}
function after(s) { const n = liveLot(s); if (n) floors(s, n, dice(s)); else s.show.live = false; }

/* ---------- SHOW-6: a rival's trip, rolled when they win it ---------- */
// [text, dollars, hours, damage]
const TROUBLE = [
  ['Blew a tire outside {c}', [140, 420], [1, 3], 0], ['Took a wrong turn near {c} and drove 40 miles the wrong way', [15, 40], [1, 2], 0], ['Pulled over at a weigh station in {c}. The paperwork was in the other truck', [90, 280], [1, 4], 0], ['A strap let go and the {i} slid', [0, 0], [0.5, 1], [4, 14]], ['Hit a pothole near {c} that had its own zip code', [0, 160], [0.2, 1], [2, 9]], ['Overheated on a hill outside {c}', [120, 480], [2, 6], 0], ['Stopped for a sandwich in {c} and got parked in', [0, 30], [1, 3], 0], ['Backed into a sign in {c}. The sign won', [150, 600], [0.5, 2], [0, 5]], ['The {i} would not fit through the gate. Had to hire help', [120, 420], [1, 4], 0], ['Rain got under the tarp near {c}', [0, 60], [0.5, 1], [3, 12]], ['Speeding ticket in {c}', [130, 340], [0.3, 0.7], 0],
  ['Alternator quit in {c}', [260, 640], [3, 9], 0], ['Lost the keys in {c}. Found the keys in {c}', [0, 0], [1, 4], 0], ['Slept through the alarm in {c}', [0, 0], [2, 6], 0], ['Sat behind a parade in {c} for two hours', [0, 0], [2, 2.5], 0], ['A bird got into the back with the {i}', [0, 40], [0.5, 1.5], [1, 6]], ['Low bridge near {c}. Backed up for a mile with everyone watching', [0, 80], [1, 3], 0], ['Customer in {c} wanted the {i} turned around. Then turned back', [0, 0], [1, 2], [0, 3]], ['Clipped a mailbox in {c} and paid for it in cash', [60, 180], [0.3, 1], 0], ['A deer had other plans near {c}', [300, 900], [2, 7], [0, 6]], ['Brakes started smoking near {c}', [220, 560], [2, 6], 0], ['Ran out of fuel within sight of {c}', [70, 190], [1, 3], 0], ['Snow closed the road near {c}', [0, 70], [3, 9], 0], ['The hitch started making a new sound near {c}', [80, 260], [1, 3], 0],
  ['Fined in {c} for an overweight axle', [180, 650], [1, 3], 0], ['A corner of the {i} came loose. Fixed it with tape and hope', [5, 25], [0.5, 1], [3, 10]], ['Picked up food poisoning in {c}', [20, 60], [4, 10], 0], ['Locked out of the truck in {c}', [70, 160], [1, 2], 0], ['Wind near {c} pushed the {i} against the rail', [0, 0], [0.3, 1], [4, 15]], ['The phone died near {c} and the map with it', [20, 60], [1, 3], 0], ['Had to unload and reload everything in {c}', [0, 90], [1, 3], [1, 5]], ['Bent a ramp in {c}', [110, 320], [1, 2], [0, 4]], ['The {i} started leaking something near {c}', [10, 80], [0.5, 2], [2, 8]], ['Argued with a toll booth in {c}', [20, 90], [0.2, 0.6], 0]];
const LUCK = [['Fixed a stranger\'s flat in {c}. They paid', [40, 120]], ['Found cheap fuel in {c}', [20, 60]], ['The customer sent gas money', [40, 150]], ['Sold a spare tarp in {c}', [30, 90]]];
const SIDEWORK = ['Squeezed in a {pallet of tile|used piano|dining set|load of drywall|motorcycle|hot tub|washer and dryer|box of old records} along the way', 'Took a side job near {c}: {two refrigerators|a gun safe|a treadmill|six pallets of dog food|somebody\'s whole garage}'];
function run(s, l, c, r) {
  const C = CAST[c.id], j = l.j, x = { ...it(j), ...j.real }, o = { at: c.at, t: s.t, v: rigV(c), t0: rigT(c), can: license(c), mph: 62 * C.s }, p = plan(o, j), beats = [], fill = (t, w) => t.replace(/\{([^}]*\|[^}]*)\}/g, (m, q) => any(r, q.split('|'))).replace(/\{i\}/g, G.lowOf(j)).replace(/\{c\}/g, w.slice(0, -4)); let bad = 0, hurt = 0, slow = 0;
  const t0 = Math.max(s.t, c.free) + uni(r, 20, 90), rest = p.nights * (p.hrs - p.drive - 2.5 > p.nights * 9 ? 10 : 8), pickH = p.dead / p.tot * (p.drive + rest) + Math.max(0, p.wait - p.dead / 62), haulH = (1 - p.dead / p.tot) * (p.drive + rest), pick = t0 + pickH * 60 + 60, P = G.path(j.from, j.to);
  const gear = j.payer === 'you' ? j.yours : 0;
  if (j.wrong) { const q = p.q; if (!G.goesOn(x, q)) { const amt = money(uni(r, 180, 520)); bad += amt; const h = uni(r, 2, 5); slow += h; beats.push([pick, `The ${G.lowOf(j)} was bigger than the listing said. Had to swap ${q.t ? 'trailers' : 'trucks'}`, -amt, 0, 1]); } else beats.push([pick, `The ${G.lowOf(j)} was not what the listing said, but it went on`, 0, 0, 0]); }
  const chance = clamp(0.95 - C.c * 0.35 + (C.s - 1) * 1.2 + (LOVE[l.key] === C.love ? -0.12 : 0.05), 0.2, 0.95); let n = 0; for (const k of [1, 0.6, 0.4]) if (r() < chance * k) n++; else break;
  const seen = []; for (let i = 0; i < n; i++) { const T = any(r, TROUBLE); if (seen.includes(T)) continue; seen.push(T); const f = (i + uni(r, 0.15, 0.85)) / n, w = any(r, P), amt = T[1][1] ? rnd5(uni(r, ...T[1])) : 0, h = uni(r, ...T[2]), d = T[3] ? uni(r, ...T[3]) * (1.35 - C.c) * [0, 0.5, 0.7, 1, 1.3, 1.6][j.frag] * 1.6 : 0; bad += amt; hurt += d; slow += h; beats.push([pick + (haulH * f + slow) * 60, fill(T[0], w), -amt, d, 1, line(r, c.id, 't')]); }
  let extra = 0; if (r() < 0.42 && !c.sided && l.hrs * 60 - (pick - s.t) - haulH * 60 > 240) { const amt = rnd5(uni(r, 130, 430)); extra = amt; c.sided = 1; slow += 2; beats.push([pick + haulH * 60 * uni(r, 0.2, 0.8), fill(any(r, SIDEWORK), any(r, P)), amt, 0, 0]); }
  if (r() < 0.14) { const T = any(r, LUCK), amt = rnd5(uni(r, ...T[1])); beats.push([pick + haulH * 60 * uni(r, 0.1, 0.9), fill(T[0], any(r, P)), amt, 0, 0]); extra += amt; }
  const drop = pick + (haulH + slow) * 60 + 60, late = drop > j.due ? Math.ceil((drop - j.due) / 1440) : 0, claim = hurt >= 4 ? clamp(Math.ceil(hurt * 1.5 / 5) * 5, 5, 60) / 100 : 0, cut = rnd5(j.pay * Math.min(W.lateMax, late * W.late)), hit = rnd5(j.pay * claim), tip = !late && !claim && C.c > 0.75 && r() < 0.35 ? rnd5(j.pay * 0.06) : 0;
  beats.sort((a, b) => a[0] - b[0]); c.runs.push({ n: j.n, item: j.title, low: G.lowOf(j), from0: c.at, from: j.from, to: j.to, t0, pick, drop, dead: p.dead, mi: j.mi, veh: p.q.v.name, trl: p.q.t ? p.q.t.name : '', rented: p.rent > 0, fuel: Math.round(p.fuel * uni(r, 0.95, 1.12)), rent: Math.round(p.rent), motel: Math.round(p.motel), nights: p.nights, gear: Math.round(gear), permits: Math.round(p.permits), pay: j.pay, cut, hit, tip, late, beats, end: line(r, c.id, 'd') });
  c.free = drop + 60; c.at = j.to;
}

/* ---------- SHOW-7: how everybody is doing at any moment ---------- */
const NAMES = { pay: 'Pay', fuel: 'Fuel', rent: 'Rentals', motel: 'Motels', gear: 'Loading equipment', permits: 'Permits and licenses', road: 'Trouble on the road', supplies: 'Gear and packing', repairs: 'Repairs', bills: 'Weekly bills', fees: 'Backing out' };
const add = (o, k, v) => { if (v) o[k] = (o[k] || 0) + v; }, total = o => Object.values(o).reduce((a, b) => a + b, 0);
function books(c, t, last) {
  const o = { bills: -Math.round(c.bill * (last ? 1 : clamp((t - c.t0) / (W.days * 1440), 0, 1))) }; c.runs.forEach(q => { if (t < q.t0) return; const f = clamp((t - q.t0) / (q.drop - q.t0), 0, 1); add(o, 'fuel', -Math.round(q.fuel * f)); add(o, 'rent', -Math.round(q.rent * f)); add(o, 'motel', -(q.nights ? Math.round(q.motel / q.nights) * Math.floor(q.nights * f + 0.001) : 0)); add(o, 'permits', -q.permits); if (t >= q.pick) add(o, 'gear', -q.gear);
    q.beats.forEach(b => { if (t >= b[0]) add(o, b[2] < 0 ? 'road' : 'pay', b[2]); }); if (t >= q.drop) add(o, 'pay', q.pay - q.cut - q.hit + q.tip); else if (t >= q.pick && !last) add(o, 'pay', rnd5(q.pay * W.front)); });
  return o;
}
const myBooks = s => { const o = { ...s.show.led }, m = G.rentMiles(s); add(o, 'rent', -m); return o; };
const now = (c, t) => c.runs.find(q => t >= q.t0 && t < q.drop) || null;
// where a rival is: { from, to, part } between two neighboring cities, or { at } when parked
function where(c, t) {
  const q = now(c, t); if (!q) { const d = c.runs.filter(x => t >= x.drop).pop(), n = c.runs.find(x => t < x.t0); return { at: d ? d.to : n ? n.from0 : c.at }; } const haul = t >= q.pick, a = haul ? q.from : q.from0, b = haul ? q.to : q.from, P = G.path(a, b); if (P.length < 2) return { at: a };
  let m = miles(a, b) * clamp(haul ? (t - q.pick) / (q.drop - q.pick) : (t - q.t0) / (q.pick - q.t0), 0, 0.999); for (let i = 1; i < P.length; i++) { const d = miles(P[i - 1], P[i]); if (m <= d || i === P.length - 1) return { from: P[i - 1], to: P[i], part: clamp(m / d, 0, 1), q, haul }; m -= d; }
}
function board(s, t = s.t) { const L = [{ id: 'you', led: myBooks(s), lots: s.show.lots.filter(l => l.by === 'you').length }, ...s.show.cast.map(c => ({ id: c.id, led: books(c, t), lots: s.show.lots.filter(l => l.by === c.id).length }))]; L.forEach(x => x.net = Math.round(total(x.led))); return L.sort((a, b) => b.net - a.net); }
// everything a rival has been through so far, oldest first
function feed(c, t) { const o = []; c.runs.forEach(q => { if (t >= q.t0) o.push([q.t0, `Set off for ${q.from.slice(0, -4)}${q.rented ? ` in a rented ${(q.trl && q.veh === (c.v || CAST[c.id].v) ? q.trl : q.veh).toLowerCase()}` : ''}`]); if (t >= q.pick) o.push([q.pick, `Loaded the ${q.low} in ${q.from.slice(0, -4)}`]); q.beats.forEach(b => { if (t >= b[0]) o.push([b[0], b[1], b[2], b[5]]); }); if (t >= q.drop) o.push([q.drop, `Delivered to ${q.to.slice(0, -4)}${q.late ? `, ${q.late} ${q.late > 1 ? 'days' : 'day'} late` : ''}${q.hit ? `. Lost $${q.hit} to a damage claim` : ''}`, q.pay - q.cut - q.hit + q.tip, q.end]); }); return o.sort((a, b) => a[0] - b[0]); }

/* ---------- SHOW-8: side jobs. A few near you or the road ahead to choose from, also while driving, and you can take one in the whole week ---------- */
const sidesLeft = s => s.show && !s.show.sided ? 1 : 0;
// the exact spot on the road counts, not the last city. New ones turn up every so many miles, or after half a day
const farTo = (s, c) => { const T = s.trip; if (!T) return miles(s.city, c); return Math.min(T.at + miles(T.path[T.i], c), T.legs[T.i] - T.at + miles(T.path[T.i + 1], c)); };
// miles a side job adds to the trip under way
const adds = (s, j) => Math.max(0, Math.round(farTo(s, j.from) + j.mi + (s.trip ? miles(j.to, s.trip.to) - G.left(s) : 0)));
const sidesDue = s => { const S = s.show; return !!S && !!sidesLeft(s) && (S.sideN !== S.next || S.sideJ !== s.jobs.length || Math.abs(s.totals.miles - S.sideM) >= W.sideMiles || s.t - S.sideT >= 720); };
function sides(s, force) {
  const S = s.show; if (!S) return []; const T = s.trip, road = T ? T.path.slice(T.i + 1) : [], stops = s.jobs.map(j => j.at ? j.to : j.from), close = c => farTo(s, c) <= W.near || stops.some(x => miles(x, c) <= W.near) || road.some(x => miles(x, c) <= W.off && farTo(s, x) <= W.onward);
  S.side = S.side.filter(q => q.exp > s.t && G.fitsRig(s, q).ok); if (!force && !sidesDue(s)) return S.side; S.side = S.side.filter(q => close(q.from));
  Object.assign(S, { sideN: S.next, sideJ: s.jobs.length, sideM: s.totals.miles, sideT: s.t }); const r = dice(s), st = Math.min(3, G.rigStage(s)), out = [], want = 4 - S.side.length; if (want <= 0) return S.side; let i = 0;
  for (; i < 700 && out.length < (T ? want * 2 : want); i++) { const n = s.nextJob + i, j = G.makeJob(n, s.seed + 78, 1 + Math.floor(r() * st), s.t); if (!j || j.from === j.to && j.mi < 8 || j.mi > 420 || !close(j.from) || j.wt > 4000) continue; j.show = false; j.side = true; j.minr = j.minj = 0; j.pay = rnd5(j.pay * W.side); if (G.permitOf(s, j) || !G.fitsRig(s, j).ok) continue; j.exp = Math.min(j.exp, s.t + 1440); out.push(j); }
  s.nextJob += i; if (T) out.sort((a, b) => adds(s, a) - adds(s, b)); return S.side = [...S.side, ...out.slice(0, want)]; // on the road, the ones that go your way come first
}
function takeSide(s, n) {
  const S = s.show, j = S && S.side.find(q => q.n === n); if (!j) return 'That job is gone'; if (!sidesLeft(s)) return 'You get one side job a week, and you have taken it'; S.sided++; S.side = S.side.filter(q => q.n !== n);
  if (j.tw === 'Damage already there') j.pre = 8; Object.assign(j, { due: s.t + j.days * 1440, mood: 3, dmg: 0, dead: 0, fresh: true, acc: s.t, pay0: j.pay }); s.jobs.push(j); G.log(s, 'SHOW-7', `Side job J${j.n} ${j.item} for $${j.pay}`); return '';
}

/* ---------- SHOW-9: the clock, and the end of the week ---------- */
function tick(s) {
  const S = s.show; if (!S) return; if (S.live) return;
  S.cast.forEach(c => c.runs.forEach(q => q.beats.forEach(b => { if (b[4] && !b[6] && s.t >= b[0]) { b[6] = 1; news(s, c.id, b[1], b[0]); } }))); S.cast.forEach(c => c.runs.forEach(q => { if (!q.told && s.t >= q.drop) { q.told = 1; news(s, c.id, `Delivered the ${q.low}${q.late ? ', late' : ''}`, q.drop); } }));
  if (s.t >= S.end) return finish(s); if (S.next < roundsOf(S).length && s.t >= S.t0 + roundsOf(S)[S.next][0] * 60) openRound(s);
}
// waiting around for the next auction, resting while you do
function wait(s) {
  const at = nextRound(s); if (!at || s.trip || s.show.live || s.jobs.length) return 'You cannot wait right now'; const h = (at - s.t) / 60; G.pass(s, at - s.t + 0.01, 'SHOW-4', 'Waited for the next auction'); if (h >= R.SLP.van.hours) { s.energy = Math.max(s.energy, G.bed(s).to); s.naps = 0; if (h >= R.LAW.rest || !G.lawful(s)) s.drove = 0; } return '';
}
function news(s, id, t, at) { s.show.news.push([Math.round(at), id, t]); if (s.show.news.length > 30) s.show.news.shift(); }
// Nothing won: you are not in the week at all. The others drive it without you, and it is not on your record
const out = s => { const S = s.show; return !!S && !!S.one && !S.live && S.next >= roundsOf(S).length && !S.lots.some(l => l.by === 'you') && !S.sided && !s.jobs.length && !s.trip; };
function sitOut(s) {
  if (!out(s)) return; const S = s.show, q = s.shows; if (s.t - S.t0 > 1) { G.rentMeter(s); G.rentBack(s); } else if (S.was) { [s.energy, s.drove, s.naps, q.rest] = S.was; if (q.rest === undefined) delete q.rest; } // the free rest was for the show
  if (S.from && s.t - S.t0 <= 1) s.city = S.from; // and so was the ride to the host city
  const L = S.cast.map(c => { const led = books(c, S.end, true); return { id: c.id, led, net: Math.round(total(led)) }; }).sort((a, b) => b.net - a.net); q.sat = (q.sat || 0) + 1; s.show = null; home(s, S, L); G.log(s, 'SHOW-14', 'Won no shipments, so sat out the week on Haul or Nothing'); G.fillBoard(s);
}
const canWrap = s => s.show && !s.show.live && !s.jobs.length;
const nextRound = s => s.show && s.show.next < roundsOf(s.show).length ? s.show.t0 + roundsOf(s.show)[s.show.next][0] * 60 : 0;
function finish(s) {
  const S = s.show, q = s.shows; if (!S) return; S.live = false; if (s.t < S.end) while (S.next < roundsOf(S).length) { openRound(s); while (liveLot(s)) quit(s); }
  G.rentMeter(s); const led = { ...S.led }, back = G.rentBack(s), out = s.jobs.filter(j => j.adv); if (back) add(led, 'rent', -(back.fuel + back.fetch)); out.forEach(j => add(led, 'pay', -j.adv)); // half-finished work does not count
  const L = [{ id: 'you', led, lots: S.lots.filter(l => l.by === 'you').length, late: S.done.reduce((a, d) => a + d.late + d.claim, 0) }, ...S.cast.map(c => ({ id: c.id, led: books(c, S.end, true), lots: c.runs.length, late: c.runs.filter(x => x.drop <= S.end).reduce((a, x) => a + x.cut + x.hit, 0) }))]; L.forEach(x => x.net = Math.round(total(x.led))); L.sort((a, b) => b.net - a.net);
  const rank = L.findIndex(x => x.id === 'you') + 1, prize = S.done.some(d => !d.side) ? W.prize[rank - 1] || 0 : 0, r = dice(s); L.forEach((x, i) => { x.say = x.id !== 'you' ? line(r, x.id, i ? 'x' : 'v') : root.ME ? root.ME.say(s, i ? 'x' : 'v', [], S.n) : ''; });
  L.forEach((x, i) => { if (x.id === 'you') return; const m = q.met[x.id] = q.met[x.id] || { n: 0, up: 0 }; m.n++; if (i + 1 > rank) m.up++; }); // up = times you finished ahead of them
  s.finale = { n: S.n, rank, prize, L, t: Math.round(s.t), left: out.length, rented: !!back, sold: S.lots.map(l => ({ item: l.j.title, by: l.by || '', price: l.price || 0 })) }; q.last = s.finale; q.hist.unshift({ n: S.n, rank, net: L[rank - 1].net, prize, top: L[0].id, t: Math.round(s.t) }); q.hist = q.hist.slice(0, 40); if (rank === 1 && prize) q.wins++;
  s.show = null; home(s, S, L); if (s.rent) for (const x of [s.rent.v, s.rent.t]) if (x) { x.day = rnd5(x.day * R.RENT.x); if (x.mile) x.mile = Math.round(x.mile * R.RENT.x * 100) / 100; } // the show's deal is over
  if (prize) G.cash(s, prize, 'SHOW-9', `Haul or Nothing prize, place ${rank}`); G.log(s, 'SHOW-9', `Finished ${rank} of ${L.length} with $${L[rank - 1].net} profit`); G.fillBoard(s);
}
root.SHOW = { refresh, ahead, cityList, CAST, LOVE, LOVES, NAMES, first, joinNo, join, plan, mine, tail, nearest, liveLot, out, sitOut, most, winBid, fav, bid, start, run: run1, quit, starsOf, ratingOf, books, myBooks, total, now, where, board, feed, sides, sidesLeft, sidesDue, adds, takeSide, tick, wait, canWrap, finish, nextRound };
})(typeof window !== 'undefined' ? window : globalThis);
