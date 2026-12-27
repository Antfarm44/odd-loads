// Repeat customers: people who ask for you again, and businesses with steady work.
// s.con = { k: its own dice, id: last id used, freshAt: when a business that heard about you may write, soon: requests on their way, offers, list: running contracts, hist: finished ones, news, unread }.
// An offer of kind 'one' is a single job only you can take. An offer of kind 'c' becomes a contract:
// { id, biz, who, cat, vary, j: the usual load, now: this round's load, pay, every (days), total, left, done, late, miss, made, due: end of this round, did: this round is delivered, n: job number while it is booked, -1 while a driver runs it, run: 'you' or a driver's id }.
// Numbers are in R.CON. Nothing here draws anything.
(function (root) {
'use strict';
const G = root.G, R = G.R, C = R.CON, { clamp, uni, any, miles, money } = G, DAY = 1440;
const goods = j => /Pallets|Food/.test(j.cat), biz = j => goods(j) || /Business|Reseller/.test(j.cust), low = j => G.lowOf(j);
const dice = c => { c.k = (c.k * 1103515245 + 12345) % 2147483648; return G.rng(c.k); };
const book = s => s.con = s.con || { k: (s.seed * 211 + 977) % 2147483648, id: 0, freshAt: Math.round(s.t + 600), soon: [], offers: [], list: [], hist: [], news: [], unread: 0 };
const news = (s, t) => { const c = book(s); c.news.unshift([Math.round(s.t), t]); c.news.length = Math.min(c.news.length, 12); c.unread++; };
const team = s => root.COMPANY ? root.COMPANY.team(s) : [], driver = (s, id) => team(s).find(d => d.id === id);
const bare = s => ({ ...s, jobs: [], trip: null, city: G.here(s) }), shape = j => ({ L: j.L, W: j.W, H: j.H, wt: j.wt, tip: j.tip, wx: j.wx, hand: j.hand });
const youFit = (s, j) => !G.permitOf(s, j) && G.fitsRig(bare(s), j).ok, driverFit = (d, j) => root.WORLD.rigsOf(d).some(q => q && G.goesOn(shape(j), q));

/* ---------- CON-1: who writes, and what they ask for ---------- */
const KIND = { Pallets: ['Wholesale', 'Supply', 'Distributing', 'Warehouse'], 'Food and Cold Goods': ['Foods', 'Provisions', 'Cold Storage', 'Market'], Vehicles: ['Auto Sales', 'Motors', 'Classic Cars'], Furniture: ['Furniture', 'Home Outlet', 'Interiors'], Appliances: ['Appliance', 'Home Supply'], Machinery: ['Machine Tools', 'Industrial', 'Equipment'], 'Heavy Haul': ['Industrial', 'Steel', 'Construction'], Farm: ['Farm Supply', 'Tractor', 'Feed and Seed'], 'Building and Garden': ['Building Supply', 'Garden Center', 'Hardware'], 'Restaurant and Retail': ['Restaurant Supply', 'Store Fixtures'], 'Medical and Lab': ['Medical Supply', 'Lab Equipment'], 'Music and Audio': ['Music', 'Pianos and Organs'], 'Art and Antiques': ['Antiques', 'Auction House', 'Gallery'], Collectibles: ['Auctions', 'Collectibles'], 'Sports and Games': ['Sporting Goods', 'Game Rooms'], 'Boats and Water': ['Marine', 'Boat Works'], 'Signs and Oddities': ['Signs', 'Props and Displays'], 'Home and Small Loads': ['Estate Sales', 'Consignment', 'Moving and Storage'] };
const nameFor = (r, cat) => `${root.NAMES.last[Math.floor(Math.pow(r(), 1.3) * root.NAMES.last.length)]} ${any(r, KIND[cat] || ['Supply', 'and Company'])}`;
// fuel cost a mile by size of job, for booked jobs, which do not keep it
const BURN = [0, 0.17, 0.2, 0.3, 0.5, 0.6];
// the load without the parts that only mattered to that one posting
const plain = j => { const x = { ...JSON.parse(JSON.stringify(j)), burn: j.burn || BURN[j.need], title: j.item, payer: j.gearCost ? 'customer' : 'none', yours: 0, tw: '', wrong: false, real: { L: j.L, W: j.W, H: j.H, wt: j.wt }, cust: 'Business account', hist: 5, bad: 0, prior: 'Pays on time. Easy to work with.', minr: 0, minj: 0 }; for (const k of ['ups', 'first', 'was', 'wasAt', 'urg', 'exp', 'post', 'at', 'out', 'insp', 'mood', 'dmg', 'dead', 'fresh', 'acc', 'got', 'due', 'pay0', 'photo', 'measured', 'pre', 'tdone', 'asked', 'reported', 'star', 'wrap', 'tie', 'tied', 'geared', 'mvMin', 'mvCost', 'pmt', 'free', 'off', 'arr', 'con', 'only', 'key']) delete x[k]; return x; };
// steady work pays for part of the empty drive back, and a little better than a usual job that size on top
const fairPay = (r, j) => { const mi = j.mi * (1 + C.empty) + (j.need < 3 ? 60 : 100), w = clamp(G.worthOf(j, j.pay) || 1, ...C.worth) * uni(r, 1, 1.08); return Math.max(40, money(w * R.LIFE.rate[j.need] * (mi / 60 + 2.5) + mi * j.burn)); };
const every = mi => mi < 700 ? 7 : mi < 1300 ? 10 : 14;
const good = j => j && !j.rare && !j.show && !j.side && j.from !== j.to && j.mi >= C.miles[0] && j.mi <= C.miles[1];
function contract(s, r, j, how, last) { const c = book(s), k = plain(j); return { id: ++c.id, k: 'c', how, last, biz: nameFor(r, j.cat), who: j.who, cat: j.cat, vary: goods(j) ? 0 : 1, j: k, pay: fairPay(r, k), every: every(j.mi), total: C.loads[0] + Math.floor(r() * (C.loads[1] - C.loads[0] + 1)) }; }
const post = (s, o, r) => { const c = book(s); o.until = Math.round(s.t + uni(r, ...C.open) * DAY); c.offers.unshift(o); c.unread++; };
const room = s => { const c = book(s); return c.offers.length + c.soon.length < C.offers; };
// after a delivery they were happy with. Businesses may want it every week, and other people may come back once
function liked(s, j, stars) {
  if (stars < 4 || G.isNew(s) || G.rating(s) < C.rating || !good(j) || !room(s)) return; const c = book(s), r = dice(c), B = biz(j); if (r() > (B ? C.chance[0] : C.chance[1]) * (stars === 5 ? 1 : 0.5)) return;
  if (B && G.permitOf(s, j)) return; const at = Math.round(s.t + uni(r, ...(B ? C.soon : C.later)) * 60);
  c.soon.push(B ? { at, o: contract(s, r, { ...j, pay: j.pay0 || j.pay }, 'again') } : { at, who: j.who, cust: j.cust, low: low(j), need: j.need, from: j.from, to: j.to, cat: j.cat });
}
// a new job for somebody you have worked for: out of either city, and something your rig can take
function again(s, r, q) {
  for (let i = 0; i < 500; i++) { const n = 1 + Math.floor(r() * 1e8), j = G.makeJob(n, s.seed + 83, Math.min(q.need, G.rigStage(s)), s.t); if (!good(j) || goods(j) || !(j.from === q.from || j.from === q.to || i > 200 && Math.min(miles(j.from, q.from), miles(j.from, q.to)) < 150) || !youFit(s, j)) continue;
    delete j.exp; delete j.urg; delete j.burn; return { ...j, title: j.item, who: q.who, cust: q.cust, minr: 0, minj: 0, pay: money(j.pay * C.known), days: j.days + 2 + Math.ceil(miles(G.here(s), j.from) / 550), only: q.low }; }
  return null;
}
// a business that has heard about you, or about one of your drivers
function fresh(s, r) {
  const T = team(s).filter(d => !d.show && !book(s).list.some(k => k.run === d.id)), d = T.length && r() < C.forTeam ? any(r, T) : null, at = d ? d.at : G.here(s), st = Math.min(4, d ? root.WORLD.stage(d) : G.rigStage(s));
  for (let i = 0; i < 900; i++) { const j = G.makeJob(1 + Math.floor(r() * 1e8), s.seed + 89, Math.max(1, st - (r() < 0.2 ? 1 : 0)), s.t); if (!good(j) || !biz(j) || miles(at, j.from) > C.near || (d ? G.permitOf(s, j) || !driverFit(d, j) || !root.WAYS.okay(d.id, j) : !youFit(s, j))) continue; return contract(s, r, j, d ? 'team' : 'heard', d ? d.id : undefined); }
  return null;
}

/* ---------- CON-2: taking them on ---------- */
const mine = s => book(s).list.filter(c => c.run === 'you').length;
// who could run it: you, and hired drivers whose rig fits and who have no contract yet
const runners = (s, j, but) => [...(youFit(s, j) && (but === 'you' || mine(s) < C.most) ? ['you'] : []), ...team(s).filter(d => driverFit(d, j) && root.WAYS.okay(d.id, j) && !(d.co.bye) && (d.id === but || !book(s).list.some(c => c.run === d.id))).map(d => d.id)];
// how one load pays a hired driver against what they usually make in the same time. Above 1 is better than usual
function suits(s, j, pay, id) { const d = driver(s, id); if (!d) return 0; const q = root.WORLD.rigsOf(d).filter(q => q && G.goesOn(shape(j), q)).pop(); if (!q) return 0; const mi = j.mi + 150, h = mi / (60 * root.WORLD.CAST[id].s), days = (h + 8 * Math.floor(h / 11) + 10) / 24; return (pay - mi / q.mpg * G.fuelPrice(j.from, q.v.fuel, s.t)) / Math.max(20, root.COMPANY.weekly(s, d) / 7 * days); }
const offerOf = (s, id) => book(s).offers.find(o => o.id === id), find = (s, id) => book(s).list.find(c => c.id === id);
function sign(s, id, run) {
  const c = book(s), o = offerOf(s, id); if (!o) return 'That offer is gone'; if (o.k !== 'c') return ''; if (run === 'you' && mine(s) >= C.most) return `You can run ${C.most} contracts yourself. Your drivers can take more`; if (!runners(s, o.j).includes(run)) return run === 'you' ? 'It does not fit your rig' : 'That driver cannot take it';
  c.offers = c.offers.filter(x => x !== o); const k = { id: o.id, biz: o.biz, who: o.who, cat: o.cat, vary: o.vary, j: o.j, pay: o.pay, every: o.every, total: o.total, left: o.total, done: 0, late: 0, miss: 0, made: 0, t0: Math.round(s.t), did: 0, n: 0, run, times: o.times || 0 }; c.list.push(k); round(s, k, s.t); G.log(s, 'CON-2', `Signed with ${k.biz}: ${k.total} loads at $${k.pay}`); return '';
}
// one try at a better price
function ask(s, id) { const o = offerOf(s, id); if (!o || o.asked || o.k !== 'c') return false; o.asked = 1; const r = dice(book(s)), ok = r() < clamp(0.35 + (G.rating(s) - 4.5) * 0.6, 0.15, 0.65); if (ok) o.pay = money(o.pay * (1 + C.more)); return o.asked = ok ? 2 : 1, ok; }
const decline = (s, id) => { const c = book(s); c.offers = c.offers.filter(o => o.id !== id); };
// a job for somebody you know goes straight to your booked jobs
const full = s => s.show ? 'That has to wait until the show is over' : s.note && s.note.repo ? 'Your lender is taking the vehicle back. Catch up on the loan first' : s.jobs.length >= G.maxJobs(s) ? `You can hold ${G.maxJobs(s)} jobs at once` : '';
const booked = (s, j) => { Object.assign(j, { n: s.nextJob++, mood: 3, dmg: 0, dead: 0, fresh: true, acc: s.t, pay0: j.pay }); if (j.tw === 'Damage already there') j.pre = 8; s.jobs.push(j); return j; };
function takeOne(s, id) { const c = book(s), o = offerOf(s, id), no = full(s); if (!o || o.k !== 'one') return 'That offer is gone'; if (no) return no; c.offers = c.offers.filter(x => x !== o); const j = booked(s, { ...o.j, due: s.t + o.j.days * DAY }); G.log(s, 'CON-1', `Took J${j.n} ${j.item} for ${j.who}, a repeat customer, $${j.pay}`); return ''; }

/* ---------- CON-3: the rounds. One load each, any time before the round ends ---------- */
// a business that sells different things sends something of the same sort, no bigger than what it asked about
function pickLoad(s, c) {
  const u = c.j; if (!c.vary) return null; const r = dice(book(s));
  for (let i = 0; i < 260; i++) { const j = G.makeJob(1 + Math.floor(r() * 1e8), s.seed + 97, u.need, s.t); if (!j || j.cat !== u.cat || j.L > u.L || j.W > u.W || j.H > u.H || j.wt > u.wt || j.wx !== u.wx && j.wx !== 'O' || j.gearCost > u.gearCost) continue; const k = plain(j); return { item: k.item, low: low(j), L: k.L, W: k.W, H: k.H, wt: k.wt, tip: k.tip, frag: k.frag, val: k.val, cond: k.cond, gear: k.gear, gearCost: k.gearCost, payer: k.payer, desc: k.desc }; }
  return null;
}
function round(s, c, t) { c.due = Math.round(t + c.every * DAY); c.did = 0; c.n = 0; const x = pickLoad(s, c); if (x) c.now = x; else delete c.now; }
const loadOf = c => { const j = { ...JSON.parse(JSON.stringify(c.j)), ...(c.now || {}) }; j.title = j.item; j.real = { L: j.L, W: j.W, H: j.H, wt: j.wt }; return { ...j, who: c.who, pay: c.pay, desc: `Load ${c.total - c.left + 1} of ${c.total} for ${c.biz}. ${c.now ? c.now.desc : 'Same as always.'}`, days: c.every, hist: 5 + c.done }; };
const ready = c => !c.did && !c.n && c.left > 0;
function take(s, id) { const c = find(s, id); if (!c || !ready(c) || c.run !== 'you') return 'There is nothing to pick up yet'; const no = full(s); if (no) return no; const j = booked(s, { ...loadOf(c), con: c.id, due: c.due }); c.n = j.n; G.log(s, 'CON-3', `Took J${j.n}, load ${c.total - c.left + 1} for ${c.biz}`); return ''; }
// put back before you set off, so nothing is lost
const back = (s, j) => { const c = find(s, j.con); if (c && c.n === j.n) c.n = 0; };
function finish(s, c, late, pay) { c.n = 0; c.did = 1; c.done++; c.left--; c.made += pay; if (late) c.late++; if (!c.left) return close(s, c); if (s.t >= c.due) round(s, c, s.t); }
const dropped = (s, j, late, pay) => { const c = find(s, j.con); if (c) finish(s, c, late, pay); };
function close(s, c) {
  const b = book(s), clean = !c.miss && !c.late, bonus = clean ? money(c.pay * c.total * C.bonus) : 0; b.list = b.list.filter(x => x !== c); b.hist.unshift([c.biz, c.done, c.total, Math.round(c.made + bonus), Math.round(s.t)]); b.hist.length = Math.min(b.hist.length, 20);
  if (bonus) G.cash(s, bonus, 'CON-4', `${c.biz} paid a bonus for ${c.total} loads on time`); news(s, `Finished the contract with ${c.biz}${bonus ? `, and they paid a $${bonus.toLocaleString('en-US')} bonus` : ''}.`);
  const r = dice(b); if (clean && r() < C.renew && b.offers.length < C.offers) post(s, { id: ++b.id, k: 'c', how: 'renew', biz: c.biz, who: c.who, cat: c.cat, vary: c.vary, j: c.j, pay: (c.times || 0) < 4 ? money(c.pay * C.raise) : c.pay, every: c.every, total: C.loads[0] + Math.floor(r() * (C.loads[1] - C.loads[0] + 1)), times: (c.times || 0) + 1, last: c.run === 'you' ? undefined : c.run }, r);
}
// walking away, or being dropped after too many missed loads, leaves a mark
function end(s, c, why) { const b = book(s); b.list = b.list.filter(x => x !== c); b.hist.unshift([c.biz, c.done, c.total, Math.round(c.made), Math.round(s.t)]); b.hist.length = Math.min(b.hist.length, 20); s.reviews.push({ stars: 2, who: c.who, text: why === 'miss' ? 'Loads kept getting missed. We found somebody else.' : 'Signed a contract with us, then walked away.', item: `Contract with ${c.biz}`, t: s.t }); G.log(s, 'CON-5', `Contract with ${c.biz} ended early: 2-star mark`); if (why === 'miss') news(s, `${c.biz} ended the contract after ${C.misses} missed loads.`); }
const quit = (s, id) => { const c = find(s, id); if (!c) return ''; if (c.n) return 'Finish or cancel the load that is booked first'; end(s, c, 'quit'); return ''; };
function assign(s, id, run) { const c = find(s, id); if (!c || c.run === run) return ''; if (c.n) return 'Wait until the load on the road is delivered'; if (!runners(s, c.j, c.run).includes(run)) return run === 'you' && mine(s) >= C.most ? `You can run ${C.most} contracts yourself` : 'That rig cannot take it'; c.run = run; return ''; }

/* ---------- CON-6: hired drivers. They take the load the next time they are free, if they can still make it ---------- */
function forDriver(s, d) { if (!s.con) return null; const c = s.con.list.find(x => x.run === d.id); if (!c || !ready(c)) return null; const j = loadOf(c), dead = miles(d.at, j.from), h = (dead + j.mi) / (60 * root.WORLD.CAST[d.id].s), need = h + 8 * Math.floor(h / 11) + 4; if (!driverFit(d, j) || s.t + need * 60 > c.due) return null; if (dead > C.slack[0] && c.due - s.t - need * 60 > C.slack[1] * DAY) return null; c.n = -1; j.con = c.id; j.days = (c.due - s.t) / DAY; return j; }
function ran(s, d, q) { const c = find(s, q.con); if (c && c.n === -1) finish(s, c, q.drop > c.due, q.pay); }

/* ---------- CON-5: the clock ---------- */
function tick(s) {
  const b = book(s); b.offers = b.offers.filter(o => o.until > s.t);
  for (const q of b.soon.filter(q => q.at <= s.t)) { if (s.show) { q.at = Math.round(s.t + 720); continue; } b.soon = b.soon.filter(x => x !== q); const r = dice(b), o = q.o || (j => j && { id: ++b.id, k: 'one', j })(again(s, r, q)); if (o) post(s, o, r); }
  if (s.t >= b.freshAt && !s.show) { const r = dice(b), ok = s.totals.jobs >= C.jobs && !G.isNew(s) && G.rating(s) >= C.rating && !s.rent && room(s) && b.list.length < C.most + team(s).length, o = ok ? fresh(s, r) : null; if (o) post(s, o, r); b.freshAt = Math.round(s.t + (o ? uni(r, ...C.gap) : 1) * DAY); }
  for (const c of [...b.list]) {
    const d = c.run === 'you' ? null : driver(s, c.run), off = c.run === 'you' ? !!s.show : !!(d && d.show);
    if (c.run !== 'you' && !d) { const who = root.WORLD.CAST[c.run].name; c.run = 'you'; if (c.n < 0) c.n = 0; news(s, `${who} no longer drives for you, so the contract with ${c.biz} is yours to run.`); }
    if (c.n === -1 && d && !off && !(d.q && d.q.con === c.id)) finish(s, c, false, c.pay); // brought home during the show
    if (c.n > 0 && !G.find(s, c.n)) { c.n = 0; lost(s, c); if (!b.list.includes(c)) continue; }
    // the week of the show does not count against you
    if (off) { if (!c.hold) c.hold = Math.round(s.t); continue; } if (c.hold) { c.due += Math.round(s.t - c.hold); delete c.hold; }
    let g = 0; while (b.list.includes(c) && c.left > 0 && !c.n && s.t >= c.due && g++ < 40) { if (c.did) round(s, c, c.due); else lost(s, c); }
  }
}
// a round went by without a delivery
function lost(s, c) { c.miss++; c.left--; if (c.miss >= C.misses) return end(s, c, 'miss'); news(s, `You missed a load for ${c.biz}. One more and they end the contract.`); if (!c.left) return close(s, c); round(s, c, Math.max(c.due, s.t - c.every * DAY)); }
root.CONTRACT = { book, tick, liked, sign, ask, decline, take, takeOne, back, dropped, quit, assign, runners, forDriver, ran, suits, offerOf, find, loadOf, ready, mine, goods, youFit };
})(typeof window !== 'undefined' ? window : globalThis);
