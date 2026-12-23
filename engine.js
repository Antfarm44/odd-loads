// Shipping game rules engine. No drawing in here: every rule has an ID that matches the rulebook,
// and every change to a career is written to the log with that ID.
(function (root) {
'use strict';
const D = root.DATA;

/* ---------- settings: every tunable number lives here ---------- */
const R = {
  VERSION: 1,
  CLK: { gameMinPerSec: 1, speeds: [1, 5, 20], startHour: 8 },
  SLP: { dayDrain: 5.5, nightDrain: 8, nightFrom: 22, nightTo: 6, drowsy: 35, exhausted: 15,
         van: { hours: 10, to: 80, cost: 0 }, motel: { hours: 10, to: 100, cost: 85 }, nap: { hours: 2, add: 20, cost: 0 } },
  FIT: { openOverhang: 1.12, heightLimit: 162 },
  CAP: { driver: 200, hardStop: 1.2, bands: [[0.7, 1, 1], [0.9, 1.5, 1], [1, 2.5, 1.5], [Infinity, 5, 3]] }, // up to, wear x, breakdown x
  JOB: { board: 700, mix: [[1, 66], [2, 22], [3, 12]], maxBooked: 6, latePerDay: 0.10, lateMax: 0.5 },
  WL: { drivePay: 0.75, minPay: 20, fairX: 1.25 },
  DMG: { bumpPerMile: 0.0012, frag: [0, 0.4, 0.7, 1, 1.6, 2.4], straps: 0.85, blankets: 0.75 },
  PACE: { gentle: { mph: 55, dmg: 0.6, mpg: 1.08 }, normal: { mph: 62, dmg: 1, mpg: 1 }, fast: { mph: 70, dmg: 1.7, mpg: 0.9 } },
  RAT: { floor: 0.25, fade: 0.93, newUntil: 3 },
  MON: { start: 1500, loan: 1000, repay: 1150, loanBelow: 300, oddPay: 120, oddHours: 8, repairPerPoint: 45, pro: 60 },
  EVT: { minGap: 45 },
  // minutes to take one blocking item off and put it back, by the equipment that item needs
  ORD: { min: { 'Your own two hands': 10, 'Hand dolly': 20, 'Appliance dolly': 35, 'Piano board and helper': 35, 'Loading ramps': 20, 'Electric winch': 30, 'Pallet jack': 20, 'Warehouse forklift': 45, 'Heavy forklift': 45, 'Loading dock': 45, 'Boom truck with operator': 60, 'Mobile crane with crew': 90, 'Drives itself on': 15 },
    owned: ['Your own two hands', 'Hand dolly', 'Drives itself on'], lifts: { 'Warehouse forklift': 5000, 'Heavy forklift': 15000, 'Boom truck with operator': 20000, 'Mobile crane with crew': 50000 }, knock: 0.08 }
};

/* ---------- small tools ---------- */
function rng(seed) { let a = seed >>> 0; return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pickW = (r, list, w) => { let s = 0; for (const x of w) s += x; let k = r() * s; for (let i = 0; i < list.length; i++) { k -= w[i]; if (k < 0) return list[i]; } return list[list.length - 1]; };
const any = (r, l) => l[Math.floor(r() * l.length)];
const uni = (r, a, b) => a + (b - a) * r();
const rnd5 = x => Math.round(x / 5) * 5, money = x => x < 2000 ? rnd5(x) : Math.round(x / 25) * 25;
const norm = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r());
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- places and roads ---------- */
const CITY = {}, ROAD = {};
D.cities.forEach(c => { CITY[c[0]] = { name: c[0], st: c[0].slice(-2), x: c[1], y: c[2], size: c[3] }; ROAD[c[0]] = {}; });
D.edges.forEach(e => { ROAD[e[0]][e[1]] = e[2]; ROAD[e[1]][e[0]] = e[2]; });
const names = Object.keys(CITY), treeC = {};
function tree(a) {
  if (treeC[a]) return treeC[a];
  const d = { [a]: 0 }, p = {}, open = new Set([a]);
  while (open.size) { let u = null; for (const k of open) if (u === null || d[k] < d[u]) u = k; open.delete(u);
    for (const v in ROAD[u]) { const m = d[u] + ROAD[u][v]; if (d[v] === undefined || m < d[v]) { d[v] = m; p[v] = u; open.add(v); } } }
  return treeC[a] = { d, p };
}
const miles = (a, b) => tree(a).d[b];
function path(a, b) { const p = tree(a).p, o = [b]; while (o[0] !== a) o.unshift(p[o[0]]); return o; }
const region = c => D.reg[D.sr[CITY[c].st]];
function fuelPrice(city, fuel, t) { const w = Math.floor(t / 10080), k = 1 + 0.05 * Math.sin(w * 1.7 + CITY[city].x); return Math.round(region(city)[fuel === 'Gas' ? 0 : 1] * k * 100) / 100; }

/* ---------- FIT and CAP: one set of checks used everywhere ---------- */
const ITEM = {}; D.items.forEach(a => { ITEM[a[0]] = { name: a[0], cat: a[1], L: a[2], W: a[3], H: a[4], wt: a[5], val: a[6], frag: a[7], stack: a[8] === 'Y', tip: a[9] === 'Y', wx: a[10], hand: a[11], rar: a[12], vars: a[13], need: a[14], gear: a[15] }; });
const isCold = n => /efrigerated/.test(n);
const CHEST = { name: 'Freezer chest', outL: 50, outW: 34, outH: 36, L: 44, W: 28, H: 28, empty: 95, max: 110 };
// A space is anything cargo can go in. New vehicles, trailers and containers only need these fields.
const vehSpace = v => v.L ? { id: 'van', label: v.name, L: v.L, W: v.W, H: v.H, dW: v.dW, dH: v.dH, open: /pickup|dually|flatbed/.test(v.name), cold: isCold(v.name), deck: 30 } : null;
const trSpace = t => ({ id: 'trailer', label: t.name, L: t.L, W: t.W, H: t.H, dW: t.dW, dH: t.dH, open: t.type === 'Open', cold: t.type === 'Refrigerated', deck: t.deck });
const chestSpace = () => ({ id: 'chest', label: CHEST.name, L: CHEST.L, W: CHEST.W, H: CHEST.H, dW: CHEST.L, dH: 999, open: false, cold: true, box: true });
function turns(it) { const o = [{ l: it.L, w: it.W, h: it.H, rot: 0, tip: 0 }, { l: it.W, w: it.L, h: it.H, rot: 1, tip: 0 }]; if (it.tip) o.push({ l: it.L, w: it.H, h: it.W, rot: 0, tip: 1 }, { l: it.H, w: it.L, h: it.W, rot: 1, tip: 1 }); return o; }
// Why one orientation does not go in one space. Returns null when it fits.
function whyNot(it, o, s) {
  if (s.open && 'ECF'.includes(it.wx)) return { id: 'FIT-5', t: it.wx === 'E' ? 'It has to stay covered' : 'It has to stay cold' };
  if ('CF'.includes(it.wx) && !s.cold) return { id: 'FIT-5', t: 'It has to stay cold' };
  if (s.box) { if (o.l > s.L || o.w > s.W || o.h > s.H) return { id: 'FIT-2', t: 'Too big for the freezer chest' }; if (it.wt > CHEST.max) return { id: 'CAP-4', t: `Over the chest's ${CHEST.max} lb limit` }; return null; }
  if (!s.open && o.h > s.dH) return { id: 'FIT-1', t: `${o.h - s.dH} in too tall for the door` };
  if (!s.open && o.w > s.dW) return { id: 'FIT-1', t: `${o.w - s.dW} in too wide for the door` };
  if (!s.open && o.h > s.H) return { id: 'FIT-2', t: `${o.h - s.H} in too tall inside` };
  // Decks 102 in wide may carry one heavy item that hangs over the sides (permit load)
  const over = s.open && s.W >= 102 && it.wt > 1500 && !o.rot && !o.tip && o.w - 102 <= 80;
  if (s.open && o.h + s.deck > 198) return { id: 'FIT-2', t: 'Too tall for the road, even with a permit' };
  if (o.w > s.W && !over) return { id: 'FIT-2', t: `${o.w - s.W} in too wide inside` };
  if (o.l > s.L * (s.open ? R.FIT.openOverhang : 1)) return { id: 'FIT-3', t: `${Math.ceil(o.l - s.L * (s.open ? R.FIT.openOverhang : 1))} in too long` };
  return null;
}
const overlap = (a, b) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.w && b.y < a.y + a.w;
function trailerLeft(v, t, inVeh, inTr) {
  const pay = v.gvwr - v.curb - R.CAP.driver - inVeh;
  return [{ id: 'CAP-1', t: 'your trailer', left: t.gvwr - t.empty - inTr }, { id: 'CAP-2', t: "your vehicle's total weight limit", left: v.gcwr - v.curb - R.CAP.driver - inVeh - t.empty - inTr },
    { id: 'CAP-2', t: "your vehicle's towing limit", left: v.tow - t.empty - inTr }, { id: 'CAP-3', t: 'the weight on your hitch', left: pay / t.share - t.empty - inTr }];
}
const least = l => l.reduce((a, b) => b.left < a.left ? b : a);

/* ---------- JOB: postings. A job number always makes the same job ---------- */
const COLD = w => w === 'C' || w === 'F';
const chestOK = it => COLD(it.wx) && it.wt <= CHEST.max && turns({ ...it, tip: false }).some(o => o.l <= CHEST.L && o.w <= CHEST.W && o.h <= CHEST.H);
const RIGS = []; D.vehicles.forEach(v => [null, ...D.trailers].forEach(t => { if (t && !v.hitch.toLowerCase().includes(t.hitch.toLowerCase())) return; if (!t && !v.L) return; const rm = t ? least(trailerLeft(v, t, 0, 0)).left : v.gvwr - v.curb - R.CAP.driver; if (rm > 300) RIGS.push({ v, t, room: rm, s: t ? trSpace(t) : vehSpace(v), stage: Math.max(v.stage, t ? t.stage : 1), mpg: v.mpg * (t ? t.keep : 1) }); }));
const rigC = {}; [1, 2, 3, 4, 5].forEach(n => rigC[n] = RIGS.filter(r => r.stage === n).sort((a, b) => a.v.wear + 4 / a.mpg - b.v.wear - 4 / b.mpg));
function goesOn(it, r) { if (r.room < it.wt) return false; if (chestOK(it) && !r.s.open) return true; return turns(it).some(o => !whyNot(it, o, r.s)); }
function smallest(it, from) { for (let n = from || 1; n <= 5; n++) for (const r of rigC[n]) if (goesOn(it, r)) return r; return null; }
const BYNEED = {}; for (const n in ITEM) (BYNEED[ITEM[n].need] = BYNEED[ITEM[n].need] || []).push(ITEM[n]);
const MARKET = { 1: 1.05, 2: 1.6, 3: 2.3, 4: 3.25, 5: 5.5 }, BASE = { 1: 70, 2: 120, 3: 200, 4: 400, 5: 1200 }, PREF = { 1: 240, 2: 450, 3: 750, 4: 1000, 5: 850 };
const cityW = names.map(n => CITY[n].size * region(n)[3]);
function title(it, v, r, to, cond, local, urgent) {
  const low = it.name.toLowerCase(); let a = v + ' ' + low;
  for (const h of ['full load of ', 'box of ', 'crate of ', 'pallet of ', 'set of ', 'two pallets of ', 'three pallets of ', 'four pallets of ', 'six pallets of ', 'eight pallets of ', 'case of ', 'cooler of ']) if (low.startsWith(h)) a = h + v + ' ' + low.slice(h.length);
  if (v.startsWith('with ')) a = low + ' ' + v;
  a = a.replace(' ac unit', ' AC unit').replace('mri ', 'MRI ').replace('x-ray', 'X-ray').replace('cnc', 'CNC').replace('screen tv', 'screen TV').replace(' utv', ' UTV').replace(/\batv\b/, 'ATV').replace('persian', 'Persian').replace('t-shirts', 'T-shirts').replace('christmas', 'Christmas');
  const A = a[0].toUpperCase() + a.slice(1), k = r();
  let t = k < 0.45 ? A : k < 0.65 ? `Need ${a} moved` : k < 0.85 && !local ? `${A} to ${to.slice(0, -4)}` : cond ? `${A}, ${cond}` : A;
  return urgent ? 'URGENT: ' + t : t;
}
function makeJob(n, seed, need, t) {
  const r = rng(seed * 7919 + n * 104729); r();
  let i0, it, rig, z;
  for (let k = 0; k < 60; k++) {
    const pool = BYNEED[need]; i0 = pickW(r, pool, pool.map(i => [0, 10, 6, 3, 1.3][i.rar] * (i.cat === 'Home and Small Loads' ? 2 : 1)));
    z = r() + r() - 1; const s = 1 + 0.1 * z, fixed = 'PD'.includes(i0.hand), j = () => uni(r, 0.98, 1.02);
    it = { ...i0, L: fixed ? i0.L : Math.round(i0.L * s * j()), W: fixed ? i0.W : Math.round(i0.W * (1 + 0.06 * z) * j()), H: Math.round(i0.H * (1 + 0.06 * z) * j()), wt: Math.max(5, rnd5(i0.wt * Math.pow(s, 2.2) * uni(r, 0.93, 1.07))) };
    rig = smallest(it, need); if (rig && rig.stage === need) break;
  }
  if (!rig) return null;
  const goods = /Pallets|Food/.test(it.cat) || it.hand === 'D', ck = Object.keys(D.cond);
  const cond = goods ? any(r, ['Sealed', 'Shrink-wrapped', 'Packed and labeled']) : pickW(r, ck, ck.map(c => D.cond[c][1]));
  const val = money(it.val * (goods ? 1 : D.cond[cond][0]) * uni(r, 0.75, 1.35));
  const fr = pickW(r, names, cityW), dist = tree(fr).d, local = r() < (need === 1 ? 0.12 : 0.04);
  let to = fr, mi = Math.round(uni(r, 6, 42));
  if (!local) { const o = names.filter(c => c !== fr); to = pickW(r, o, o.map(c => CITY[c].size / dist[c] * Math.exp(-Math.pow(Math.log(dist[c] / PREF[need]), 2) / 1.125))); mi = dist[to]; }
  const cu = pickW(r, D.cust, D.cust.map(c => c[1])), who = any(r, D.first) + ' ' + any(r, 'ABCDEFGHJKLMNPRSTW'.split('')) + '.';
  const g = D.gear[it.gear] || [0, 0, 0]; let gear = 0; if (g[1]) for (const c of [fr, to]) gear += ((g[0] + g[1]) / 2 + g[2]) * region(c)[2]; gear = money(gear);
  const payer = !gear ? 'none' : pickW(r, ['you', 'customer', 'split'], gear < 900 ? [5, 3, 2] : [2, 7, 1.5]), yours = payer === 'you' ? gear : payer === 'split' ? gear / 2 : 0;
  const drive = mi / 62, legal = drive + 10 * Math.floor(drive / 11), urg = it.name === 'Wedding cake' ? 3 : pickW(r, [0, 1, 2, 3], [4, 6, 2.2, cu[0] === 'Rushed event planner' ? 8 : 1]);
  const days = Math.max(1, Math.ceil(legal / 24 * [3.2, 2, 1.35, 1.05][urg] + [5, 2, 0.8, 0.5][urg]));
  const s = rig.s, share = Math.min(1, Math.max(it.wt / rig.room, it.L * it.W / (s.L * s.W)));
  let pay = BASE[need] * (0.55 + 0.45 * share) + mi * MARKET[need] * (0.38 + 0.62 * share);
  if (mi < 60) pay *= 1.15;
  pay *= (1 + 0.07 * (it.frag - 1)) * [0.93, 1, 1.15, 1.38][urg] * cu[6] * [0, 1, 1.04, 1.1, 1.18][it.rar] * (0.93 + 0.07 * region(fr)[3]);
  pay += Math.min(val * 0.012, 900); if (COLD(it.wx)) pay *= 1.13;
  pay *= clamp(Math.exp(-0.04 + (need < 4 ? 0.29 : 0.2) * norm(r)), 0.5, 1.9); pay = money(pay + yours * pickW(r, [1.08, 0.7, 0], [7, 2.5, 0.5]));
  let tw = ''; if (r() < 0.45) { const o = D.tw.filter(x => x[2] === 'Cold loads' ? COLD(it.wx) : D.only[x[0]] ? D.only[x[0]].includes(it.name) : (x[2] === 'Any' || x[2] === it.cat) && !(x[0] === 'Third-floor walk-up' && (it.wt > 500 || it.hand === 'R'))); tw = pickW(r, o, o.map(x => x[3] * (x[2] === 'Any' ? 1 : 1.8)))[0]; }
  const real = { L: it.L, W: it.W, H: it.H, wt: it.wt }; let wrong = false;
  if (tw === 'Bigger than listed') { const k = uni(r, 1.1, 1.25); wrong = true; real.H = Math.round(it.H * k); if (!'PD'.includes(it.hand)) { real.L = Math.round(it.L * k); real.W = Math.round(it.W * (1 + (k - 1) * 0.6)); } }
  if (tw === 'Heavier than listed') { wrong = true; real.wt = rnd5(it.wt * uni(r, 1.15, 1.35)); }
  const exp = urg === 3 ? any(r, [3, 4, 6, 8]) : any(r, [4, 6, 8, 12, 18, 24, 36, 48, 72]);
  let desc = any(r, D.reason[it.cat]); if (r() < 0.6) desc += ' ' + any(r, D.reason.Any); if (it.wx === 'E' && r() < 0.5) desc += any(r, [' Must stay dry.', ' Enclosed only, please.', ' No open trailers.']);
  const hist = Math.floor(uni(r, 0, 14)), wrongRate = { Scammer: 0.3, 'Chaos agent': 0.35, Reseller: 0.2 }[cu[0]] || (wrong ? 0.18 : 0.05);
  let bad = 0; for (let k = 0; k < hist; k++) if (r() < wrongRate) bad++;
  const cd = cond.startsWith('Unknown') || goods ? '' : cond.split(',')[0].toLowerCase();
  return { n, need, title: title(it, any(r, it.vars), r, to, cd, local, urg === 3), desc, item: it.name, cat: it.cat, L: it.L, W: it.W, H: it.H, wt: it.wt, tip: it.tip, wx: it.wx, frag: it.frag, cond, val,
    from: fr, to, mi, gear: it.gear, gearCost: gear, payer, yours, pay, days, exp: t + exp * 60, minr: val < 6000 && it.frag < 5 && it.rar < 3 ? 0 : val < 20000 || need === 1 ? 3.5 : val < 80000 ? 4.2 : 4.6,
    who, cust: cu[0], hist, bad, tw, real, wrong, prior: cu[8] };
}
const CUST = {}; D.cust.forEach(c => CUST[c[0]] = { name: c[0], strict: c[2], honest: c[3], patience: c[4], haggle: c[5] / 100, style: c[7] });

/* ---------- career ---------- */
function start(name, city, seed) {
  seed = seed || Math.floor(Math.random() * 1e6) + 1;
  const s = { v: R.VERSION, seed, r: seed, name, t: R.CLK.startHour * 60, cash: R.MON.start, city, veh: 'Old cargo van', cond: 82, fuel: 22, odo: 148200, trailer: null, ups: {}, energy: 100, pace: 'normal',
    jobs: [], reviews: [], board: [], nextJob: 1, trip: null, loan: 0, week: 0, sinceEvt: 0, totals: { jobs: 0, earned: 0, miles: 0 }, log: [], ev: null, driven: false };
  fillBoard(s, true); log(s, 'JOB-1', `Career started in ${city} with $${s.cash}`); return s;
}
const roll = s => { const f = rng(s.r); const x = f(); s.r = (s.r * 1103515245 + 12345) & 0x7fffffff; return (x + f()) % 1; };
function log(s, id, text) { s.log.push([Math.round(s.t), id, text]); if (s.log.length > 300) s.log.shift(); }
function cash(s, amt, id, why) { amt = Math.round(amt); if (!amt) return; s.cash += amt; log(s, id, `${why}: ${amt < 0 ? '-' : '+'}$${Math.abs(amt).toLocaleString('en-US')}`); }
// board entries are [job number, needed stage, time posted]; the job itself is rebuilt from its number
function fillBoard(s, first) {
  const keep = s.board.filter(b => jobOf(s, b).exp > s.t), gone = s.board.length - keep.length; s.board = keep; let k = 0;
  while (s.board.length < R.JOB.board) { const n = s.nextJob++, r = rng(s.seed + n * 31), need = pickW(r, R.JOB.mix.map(m => m[0]), R.JOB.mix.map(m => m[1])), at = Math.round(first ? s.t - uni(r, 0, 2.5) * 60 : s.t); const b = [n, need, at]; const j = jobOf(s, b); if (j && j.exp > s.t) { s.board.push(b); k++; } }
}
const jobC = new Map();
function jobOf(s, b) { const k = s.seed + ':' + b[0] + ':' + b[1] + ':' + b[2]; let j = jobC.get(k); if (!j) { j = makeJob(b[0], s.seed, b[1], b[2]); if (jobC.size > 4000) jobC.clear(); jobC.set(k, j); } return j; }

/* rating */
function rating(s) { const n = s.reviews.length; if (!n) return 0; let a = 0, b = 0; s.reviews.forEach((x, i) => { const w = R.RAT.floor + (1 - R.RAT.floor) * Math.pow(R.RAT.fade, n - 1 - i); a += w * x.stars; b += w; }); return a / b; }
const isNew = s => s.reviews.length < R.RAT.newUntil;
const locked = (s, j) => j.minr > 0 && (isNew(s) || rating(s) < j.minr);

/* rig */
const veh = s => D.vehicles.find(v => v.name === s.veh), trl = s => s.trailer ? D.trailers.find(t => t.name === s.trailer) : null;
function spaces(s) { const o = [vehSpace(veh(s))]; if (s.trailer) o.push(trSpace(trl(s))); if (s.ups.chest) o.push(chestSpace()); return o; }
const aboard = s => s.jobs.filter(j => j.at && !j.out); // out = already unloaded, waiting for the customer to sign off
const size = j => ({ ...j, ...(j.at || j.measured ? j.real : {}) }), dims = j => ({ L: j.real.L, W: j.real.W, H: j.real.H, wt: j.real.wt, tip: j.tip, wx: j.wx });
function weights(s) { let v = s.ups.chest ? CHEST.empty : 0, t = 0; aboard(s).forEach(j => { if (j.at.sp === 'trailer') t += j.real.wt; else v += j.real.wt; }); return { v, t }; }
function load(s) {
  const V = veh(s), T = trl(s), w = weights(s), pay = V.gvwr - V.curb - R.CAP.driver, hitch = T ? T.share * (T.empty + w.t) : 0;
  const vanLeft = Math.min(pay - w.v - hitch, V.gcwr - V.curb - R.CAP.driver - w.v - (T ? T.empty + w.t : 0));
  const pv = (w.v + hitch) / pay; let pt = 0, tl = null; if (T) { tl = least(trailerLeft(V, T, w.v, w.t)); pt = w.t ? w.t / Math.max(1, w.t + tl.left) : 0; if (tl.left < 0) pt = 1 - tl.left / Math.max(500, w.t); }
  const pct = Math.max(pv, pt), band = R.CAP.bands.find(b => pct <= b[0]);
  return { pct, vanLeft, trLeft: tl ? tl.left : null, trWhy: tl ? tl.t : '', wear: band[1], brk: band[2], vanCargo: w.v, trCargo: w.t };
}
function blocks(s, sp, skip) { const o = aboard(s).filter(j => j.at.sp === sp && j.n !== skip).map(j => ({ x: j.at.x, y: j.at.y, l: j.at.l, w: j.at.w, h: j.at.h, j })); if (sp === 'van' && s.ups.chest) o.push({ x: s.ups.chest.x, y: s.ups.chest.y, l: s.ups.chest.l, w: s.ups.chest.w, h: CHEST.outH, chest: true }); return o; }
// The single question the whole game asks: can this go here?
function check(s, j, sp, x, y, rot, tip) {
  const S = spaces(s).find(k => k.id === sp), it = dims(j); if (!S) return { ok: false, id: 'FIT-0', t: 'You do not have that space' };
  const o = turns(it).find(k => k.rot === rot && k.tip === tip); if (!o) return { ok: false, id: 'FIT-6', t: 'This item must stay upright' };
  const no = whyNot(it, o, S); if (no) return { ok: false, ...no, o };
  if (sp === 'chest') { if (aboard(s).some(k => k.at.sp === 'chest' && k.n !== j.n)) return { ok: false, id: 'FIT-4', t: 'The chest already holds something', o }; }
  else { if (x < 0 || y < 0 || (o.w <= S.W && y + o.w > S.W) || x + o.l > S.L * (S.open ? R.FIT.openOverhang : 1) + 0.01) return { ok: false, id: 'FIT-3', t: 'Part of it is outside', o };
    if (blocks(s, sp, j.n).some(b => overlap({ x, y, l: o.l, w: o.w }, b))) return { ok: false, id: 'FIT-4', t: 'Something is already there', o }; }
  const old = j.at; j.at = { sp, x, y, l: o.l, w: o.w, h: o.h }; const L = load(s); j.at = old || null;
  if (L.pct > R.CAP.hardStop) return { ok: false, id: 'CAP-5', t: `Far too heavy. The load meter would read ${Math.round(L.pct * 100)}%`, o };
  return { ok: true, id: 'FIT-OK', t: L.pct > 1 ? `Fits, but overloaded at ${Math.round(L.pct * 100)}%` : 'Fits', o, pct: L.pct };
}

/* ---------- ROOM: the tape measure. Floor space only, since nothing stacks ---------- */
const floorOf = (s, sp) => { const S = spaces(s).find(k => k.id === sp); return { S, B: blocks(s, sp).map(b => { const x = Math.max(0, b.x), y = Math.max(0, b.y); return { ...b, x, y, l: Math.min(S.L, b.x + b.l) - x, w: Math.min(S.W, b.y + b.w) - y }; }).filter(b => b.l > 0 && b.w > 0) }; };
// From one side ('rear', 'front', 'left' = driver, 'right' = passenger) straight across to the first thing in the way.
// Cargo splits that side into sections, each { a, b: where it runs along the side, d: clear distance, to: what stops it }.
function roomFrom(s, sp, side) {
  const { S, B } = floorOf(s, sp), end = side === 'rear' || side === 'front', far = end ? S.L : S.W, wide = end ? S.W : S.L;
  const R4 = B.map(b => { const [a, w, near, len] = end ? [b.y, b.w, b.x, b.l] : [b.x, b.l, b.y, b.w]; return { a, b: a + w, d: side === 'rear' || side === 'left' ? near : far - near - len, k: b }; });
  const cut = [...new Set([0, wide, ...R4.flatMap(r => [r.a, r.b])])].sort((a, b) => a - b), out = [];
  for (let i = 0; i < cut.length - 1; i++) { const a = cut[i], b = cut[i + 1], m = (a + b) / 2, hit = R4.filter(r => r.a < m && m < r.b).sort((p, q) => p.d - q.d)[0], d = hit ? Math.max(0, hit.d) : far, to = hit ? hit.k : null, prev = out[out.length - 1]; if (prev && Math.abs(prev.d - d) < 0.01 && prev.to === to) prev.b = b; else out.push({ a, b, d, to }); }
  return out.filter(o => o.b - o.a >= 1);
}
// At one spot on the floor: the item there, or the biggest open rectangle around it plus the longest and widest clear runs through it.
function roomAt(s, sp, x, y) {
  const { S, B } = floorOf(s, sp), on = B.find(b => x >= b.x && x <= b.x + b.l && y >= b.y && y <= b.y + b.w); if (on) return { on };
  const X = [...new Set([0, S.L, ...B.flatMap(b => [b.x, b.x + b.l])])], Y = [...new Set([0, S.W, ...B.flatMap(b => [b.y, b.y + b.w])])]; let best = null;
  for (const x0 of X) if (x0 <= x) for (const x1 of X) if (x1 >= x && x1 > x0) for (const y0 of Y) if (y0 <= y) for (const y1 of Y) if (y1 >= y && y1 > y0) { const r = { x: x0, y: y0, l: x1 - x0, w: y1 - y0 }; if ((!best || r.l * r.w > best.l * best.w) && !B.some(b => overlap(r, b))) best = r; }
  const row = B.filter(b => b.y < y && y < b.y + b.w), col = B.filter(b => b.x < x && x < b.x + b.l);
  return { box: best, long: Math.min(S.L, ...row.filter(b => b.x > x).map(b => b.x)) - Math.max(0, ...row.filter(b => b.x < x).map(b => b.x + b.l)), wide: Math.min(S.W, ...col.filter(b => b.y > y).map(b => b.y)) - Math.max(0, ...col.filter(b => b.y < y).map(b => b.y + b.w)) };
}

/* ---------- ORD: what is in the way. x = 0 is the rear door, so a smaller x is nearer the door ---------- */
const sideLift = (S, j) => S.open && R.ORD.lifts[j.gear] !== undefined; // a forklift or crane reaches an open trailer from the side
// Everything between a floor area and the door, including what blocks those items in turn.
function inTheWay(s, sp, box, skip) {
  const rest = blocks(s, sp, skip).filter(b => !b.chest), out = []; let look = [box];
  while (look.length) { const a = look.pop(); rest.forEach(b => { if (!out.includes(b) && b.x < a.x && b.y < a.y + a.w && a.y < b.y + b.w) { out.push(b); look.push(b); } }); }
  return out.map(b => b.j).sort((a, b) => a.at.x - b.at.x);
}
// j is being taken out from where it sits (no p), or put in at p. Returns the items to move, time, rentals and cost.
function shuffle(s, j, p) {
  if (j.out && !p) return { items: [], min: 0, cost: 0, rent: [] };
  const at = p || j.at, S = spaces(s).find(k => k.id === at.sp); let sp = at.sp, box = at;
  if (sp === 'chest') { sp = 'van'; box = s.ups.chest; }
  if (sp !== 'chest' && S && sideLift(S, j)) return { items: [], min: 0, cost: 0, rent: [] };
  const items = inTheWay(s, sp, box, j.n), here0 = here(s), have = [...R.ORD.owned, j.gear], rent = []; let min = 0, cost = 0;
  const does = (g, k) => g === k.gear || (R.ORD.lifts[g] >= k.real.wt && k.gear !== 'Piano board and helper');
  // strongest equipment first, so one forklift rental also covers the lighter items
  [...items].sort((a, b) => (R.ORD.lifts[b.gear] || 0) - (R.ORD.lifts[a.gear] || 0)).forEach(k => { min += R.ORD.min[k.gear] || 45; if (have.some(g => does(g, k))) return; const g = D.gear[k.gear] || [0, 0, 0], c = rnd5(((g[0] + g[1]) / 2 + g[2]) * region(here0)[2]); have.push(k.gear); if (c) { rent.push(k.gear); cost += c; } });
  return { items, min, cost, rent };
}
function doShuffle(s, j, p) {
  const m = shuffle(s, j, p); if (!m.items.length) return { ok: true, m }; if (m.cost > Math.max(0, s.cash)) return { ok: false, id: 'ORD-3', t: `You need $${m.cost} to rent a ${m.rent.join(' and ').toLowerCase()}` };
  cash(s, -m.cost, 'ORD-3', `Rented ${m.rent.join(', ').toLowerCase()} to move other cargo`); pass(s, m.min, 'ORD-2', `Moved ${m.items.length} blocking item${m.items.length > 1 ? 's' : ''} for J${j.n}`);
  m.items.forEach(k => { if (roll(s) < R.ORD.knock * R.DMG.frag[k.frag] * (s.ups.blankets ? R.DMG.blankets : 1)) { k.dmg += uni(() => roll(s), 1, 4); (m.hurt = m.hurt || []).push(k); log(s, 'ORD-4', `J${k.n} took a knock while being moved. Damage ${k.dmg.toFixed(1)}`); } });
  return { ok: true, m };
}
function unload(s, j) { const r = doShuffle(s, j); if (r.ok) { j.out = true; if (r.m.items.length) j.off = r.m.items.map(k => k.n); } return r; }

/* ---------- ORD-8: putting moved cargo back. It is already off, so where it goes costs nothing extra.
   pos = { job number: { sp, x, y, rot, tip } } for the items that came off ---------- */
const standing = j => { const o = turns(dims(j)).find(k => k.l === j.at.l && k.w === j.at.w && k.h === j.at.h) || turns(dims(j))[0]; return { sp: j.at.sp, x: j.at.x, y: j.at.y, rot: o.rot, tip: o.tip }; };
// Tries an arrangement, runs f, then restores everything
function trying(s, pos, f) {
  const J = Object.keys(pos).map(n => find(s, +n)), old = J.map(j => j.at); J.forEach(j => { const q = pos[j.n]; if (!q) { j.at = null; return; } const o = turns(dims(j)).find(k => k.rot === q.rot && k.tip === q.tip); j.at = { sp: q.sp, x: q.x, y: q.y, l: o.l, w: o.w, h: o.h }; });
  try { return f(J); } finally { J.forEach((j, i) => { j.at = old[i]; }); }
}
// Can everything go there? bad: { job number: reason }. stuck: cargo that would be blocked, and by what
const stowLook = (s, pos) => trying(s, pos, J => {
  const bad = {}; J.forEach(j => { const q = pos[j.n], c = check(s, j, q.sp, q.x, q.y, q.rot, q.tip); if (!c.ok) { bad[j.n] = c.t; return; } if (q.sp === 'chest') { const w = inTheWay(s, 'van', s.ups.chest, j.n).find(k => !pos[k.n]); if (w) bad[j.n] = `The ${w.item.toLowerCase()} is in the way of that spot`; return; }
    if (sideLift(spaces(s).find(k => k.id === q.sp), j)) return; const w = inTheWay(s, q.sp, j.at, j.n).find(k => !pos[k.n]); if (w) bad[j.n] = `The ${w.item.toLowerCase()} is in the way of that spot`; });
  return { bad, ok: !Object.keys(bad).length, stuck: aboard(s).map(k => ({ j: k, by: shuffle(s, k).items })).filter(x => x.by.length) };
});
// Best arrangement found: least work at later stops, then deepest. With Pro, only stops you likely reach before the blocker count.
function stowBest(s, now) {
  const N = Object.keys(now), J = N.map(n => find(s, +n)), cost = pos => { const r = stowLook(s, pos); if (!r.ok) return Infinity; const depth = N.reduce((a, n) => a + pos[n].x, 0); return trying(s, pos, () => r.stuck.reduce((a, q) => a + q.by.filter(b => !s.ups.pro || soonerThan(s, q.j, b)).reduce((t, b) => t + (R.ORD.min[b.gear] || 45), 0), 0)) * 1000 - depth; };
  const far = j => miles(here(s), j.to), area = j => j.real.L * j.real.W, orders = [J, [...J].reverse(), [...J].sort((a, b) => far(b) - far(a)), [...J].sort((a, b) => area(b) - area(a)), ...J.map(j => [j, ...J.filter(k => k !== j)])]; let best = null, bc = Infinity;
  for (const same of [true, false]) for (const O of orders) { const pos = Object.fromEntries(N.map(n => [n, null])); let ok = true; for (const j of O) { const q = trying(s, pos, () => spot(s, j, same ? now[j.n].sp : '')); if (!q) { ok = false; break; } pos[j.n] = q; } if (ok) { const c = cost(pos); if (c < bc) { bc = c; best = pos; } } }
  return best && bc < cost(now) - 0.5 ? best : null;
}
function stow(s, j, pos) {
  if (!j.off || Object.keys(pos).some(n => !j.off.includes(+n))) return { ok: false, t: 'That cargo is not off the van' }; const r = stowLook(s, pos); if (!r.ok) return { ok: false, t: Object.values(r.bad)[0] };
  let moved = 0; for (const n of Object.keys(pos)) { const k = find(s, +n), q = pos[n], o = turns(dims(k)).find(z => z.rot === q.rot && z.tip === q.tip), at = { sp: q.sp, x: q.x, y: q.y, l: o.l, w: o.w, h: o.h }; if (JSON.stringify(at) !== JSON.stringify({ sp: k.at.sp, x: k.at.x, y: k.at.y, l: k.at.l, w: k.at.w, h: k.at.h })) moved++; k.at = at; }
  delete j.off; if (moved) log(s, 'ORD-8', `Put ${moved} moved item${moved > 1 ? 's' : ''} back in a new place`); return { ok: true, moved };
}
// Cargo already on board that would be stuck behind a new item placed at p
function traps(s, j, p, o) { const S = spaces(s).find(k => k.id === p.sp); if (!S || S.box) return []; const me = { x: p.x, y: p.y, l: o.l, w: o.w }; return aboard(s).filter(k => { if (k.n === j.n) return false; const b = k.at.sp === 'chest' && p.sp === 'van' ? s.ups.chest : k.at.sp === p.sp ? k.at : null; return b && !sideLift(S, k) && me.x < b.x && me.y < b.y + b.w && b.y < me.y + me.w; }); }
const soonerThan = (s, k, j) => miles(here(s), k.to) < miles(here(s), j.to); // rough route order: the nearer stop comes first
// Best free place: least shuffling now, then least trapped cargo, then deepest. quick = any place will do.
// The free floor position nearest to where the item is now, for one way of standing. cx, cy is its middle.
// With no free floor that size it stays put, marked tight, and the usual check says why.
function nearest(s, j, sp, cx, cy, rot, tip) {
  const S = spaces(s).find(k => k.id === sp), T = turns(dims(j)), o = T.find(k => k.rot === rot && k.tip === tip) || T[0], at = { sp, x: 0, y: 0, rot: o.rot, tip: o.tip }; if (S.box) return at;
  const mx = Math.max(0, S.L * (S.open ? R.FIT.openOverhang : 1) - o.l), my = Math.max(0, S.W - o.w), B = blocks(s, sp, j.n), lim = (v, m) => Math.max(0, Math.min(m, v)), x0 = lim(Math.round(cx - o.l / 2), mx), y0 = lim(Math.round(cy - o.w / 2), my);
  const xs = [x0, 0, mx, ...B.flatMap(b => [b.x - o.l, b.x + b.l])].filter(v => v >= 0 && v <= mx), ys = [y0, 0, my, ...B.flatMap(b => [b.y - o.w, b.y + b.w])].filter(v => v >= 0 && v <= my); let best = null, bd = Infinity;
  for (const x of xs) for (const y of ys) { const d = (x - x0) ** 2 + (y - y0) ** 2; if (d < bd && !B.some(b => overlap({ x, y, l: o.l, w: o.w }, b))) { bd = d; best = { ...at, x, y }; } }
  return best || { ...at, x: x0, y: y0, tight: true };
}
function spot(s, j, only, quick) {
  let best = null, bs = Infinity; const it = dims(j);
  for (const S of spaces(s)) { if (only && S.id !== only) continue;
    if (S.box) { for (const o of turns({ ...it, tip: false })) if (check(s, j, 'chest', 0, 0, o.rot, 0).ok) return { sp: 'chest', x: 0, y: 0, rot: o.rot, tip: 0 }; continue; }
    const B = blocks(s, S.id, j.n);
    for (const o of turns(it)) { if (whyNot(it, o, S)) continue; const xs = new Set([S.L - o.l, 0]), ys = new Set([0, S.W - o.w]); B.forEach(b => { xs.add(b.x - o.l); xs.add(b.x + b.l); ys.add(b.y + b.w); ys.add(b.y - o.w); });
      for (const x of [...xs].sort((a, b) => b - a)) for (const y of ys) { if (x < 0 && x !== S.L - o.l || y < 0) continue; const X = Math.max(0, x), p = { sp: S.id, x: X, y, rot: o.rot, tip: o.tip }; if (!check(s, j, S.id, X, y, o.rot, o.tip).ok) continue; if (quick || !B.length) return p;
        const m = shuffle(s, j, { ...p, l: o.l, w: o.w }), t = traps(s, j, p, o), v = m.min * 100 + m.cost * 50 + t.reduce((a, k) => a + (s.ups.pro && !soonerThan(s, k, j) ? 1 : 300), 0) - X / 10; if (v < bs) { bs = v; best = p; } } } }
  return best;
}
// Listed size against the empty rig: what the Pro app shows
function fitsRig(s, j) {
  const it = { L: j.L, W: j.W, H: j.H, wt: j.wt, tip: j.tip, wx: j.wx }, L = load(s); let why = null;
  for (const S of spaces(s)) { const left = S.id === 'trailer' ? L.trLeft : L.vanLeft, dir = turns(S.box ? { ...it, tip: false } : it).map(o => whyNot(it, o, S)); const hit = dir.some(x => !x);
    if (hit) { if (it.wt <= left) { if (!aboard(s).length && !s.ups.chest) return { ok: true, sp: S.id }; const me = { n: -2, real: { L: j.L, W: j.W, H: j.H, wt: j.wt }, tip: j.tip, wx: j.wx, at: null }; if (spot(s, me, S.id, true)) return { ok: true, sp: S.id }; why = { id: 'FIT-4', t: 'No floor space left beside your cargo' }; continue; } why = { id: 'CAP-6', t: `${Math.ceil(it.wt - left).toLocaleString('en-US')} lb over what you can add` }; }
    else if (!why && !S.box) why = dir[0] && dir[1] ? (dir[0].id === 'FIT-3' && dir[1].id !== 'FIT-3' ? dir[0] : dir[0]) : null; }
  if (why && why.id === 'FIT-4') return { ok: false, ...why };
  if (COLD(j.wx) && !spaces(s).some(x => x.cold)) why = { id: 'FIT-5', t: 'Needs to stay cold. You have no freezer chest' };
  else if (COLD(j.wx)) why = { id: 'FIT-2', t: 'Too big or heavy for your freezer chest' };
  return { ok: false, ...(why || { id: 'FIT-2', t: 'Does not fit' }) };
}
const mpg = s => { const T = trl(s), L = load(s); return veh(s).mpg * (T ? T.keep : 1) * (1 - 0.18 * Math.min(1, L.pct)) * R.PACE[s.pace].mpg; };

/* jobs */
function accept(s, n) {
  const b = s.board.find(x => x[0] === n); if (!b) return 'That job is gone'; if (s.jobs.length >= R.JOB.maxBooked) return `You can hold ${R.JOB.maxBooked} jobs at once`;
  const j = JSON.parse(JSON.stringify(jobOf(s, b))); if (locked(s, j)) return 'Your rating is too low for this one';
  if (j.tw === 'Damage already there') j.pre = 8; j.due = s.t + j.days * 1440; j.mood = 3; j.dmg = 0; j.dead = 0; j.fresh = true; s.jobs.push(j); s.board = s.board.filter(x => x[0] !== n); log(s, 'JOB-3', `Accepted J${n} ${j.item}, ${j.from} to ${j.to}, $${j.pay}`); return '';
}
const find = (s, n) => s.jobs.find(j => j.n === n), drop = (s, n) => { s.jobs = s.jobs.filter(j => j.n !== n); };
function review(s, j, stars, text) { s.reviews.push({ stars, who: j.who, text, item: j.item, t: s.t }); log(s, 'RAT-1', `${j.who} left ${stars} stars. Rating is now ${rating(s).toFixed(2)}`); }
function cancel(s, n) { const j = find(s, n); if (!j || j.at) return; if (!j.fresh && !j.free) { review(s, j, 2, 'Accepted my job, then canceled.'); log(s, 'JOB-5', `Canceled J${n}: 2-star mark`); } else log(s, 'JOB-5', `Canceled J${n}: no penalty`); drop(s, n); }

/* wrong listings */
function fair(s, j) {
  const big = Math.max(j.real.L * j.real.W / (j.L * j.W) - 1, j.real.H / j.H - 1, j.real.wt / j.wt - 1); let displaced = 0;
  const later = s.jobs.filter(k => !k.at && k.n !== j.n);
  if (later.length) { const test = JSON.parse(JSON.stringify({ ...s, log: [], board: [] })), me = find(test, j.n), sp = spot(test, me, '', true);
    const put = (st, k, p) => { const o = turns(dims(k)).find(q => q.rot === p.rot && q.tip === p.tip); k.at = { sp: p.sp, x: p.x, y: p.y, l: o.l, w: o.w, h: o.h }; };
    const small = JSON.parse(JSON.stringify(test)), sm = find(small, j.n); sm.real = { L: j.L, W: j.W, H: j.H, wt: j.wt }; const sp2 = spot(small, sm, '', true); if (sp) put(test, me, sp); if (sp2) put(small, sm, sp2);
    for (const k of later) { const a = find(small, k.n), b = find(test, k.n); a.real = { L: k.L, W: k.W, H: k.H, wt: k.wt }; b.real = { ...a.real }; const pa = spot(small, a, '', true), pb = spot(test, b, '', true); if (pa) put(small, a, pa); if (pb) put(test, b, pb); if (pa && !pb) displaced += k.pay * 0.4; } }
  return { base: money(Math.max(10, j.pay * big * R.WL.fairX)), displaced: money(displaced), total: money(Math.max(10, j.pay * big * R.WL.fairX) + displaced) };
}
function ask(s, j, x) { // x = 1, 1.5 or 2.25 times the fair price
  const c = CUST[j.cust], amt = money(fair(s, j).total * x), p = x === 1 ? (c.honest >= 3 ? 0.97 : 0.75) : clamp(c.haggle + 0.08 * (c.patience - 3) - (x > 2 ? 0.25 : 0) + 0.06 * (j.mood - 3), 0.03, 0.9);
  if (roll(s) < p) { j.pay += amt; j.reported = 'paid'; log(s, 'WL-3', `J${j.n}: customer agreed to $${amt} more`); return { ok: true, amt }; }
  j.mood = Math.max(0, j.mood - 1); log(s, 'WL-3', `J${j.n}: customer refused $${amt} more`); return { ok: false, amt };
}
function walk(s, j) { const amt = Math.max(R.WL.minPay, Math.round(j.dead * R.WL.drivePay)); cash(s, amt, 'WL-2', `J${j.n}: wrong listing, paid for the drive`); log(s, 'WL-4', `J${j.n}: walked away, customer cannot rate you`); drop(s, j.n); return amt; }
function cantFit(s, j) { if (j.wrong) return walk(s, j); review(s, j, 2, 'Showed up and it did not fit. Sizes were in the posting.'); log(s, 'WL-6', `J${j.n}: listing was right, counts as your cancellation`); drop(s, j.n); return 0; }

const canPick = (s, j) => !j.at && !s.trip && s.city === j.from, canDrop = (s, j) => !!j.at && !s.trip && s.city === j.to && (j.from !== j.to || !!j.arr);
// deliver whatever comes out easiest first
const nextDrop = s => s.jobs.filter(j => canDrop(s, j)).sort((a, b) => shuffle(s, a).items.length - shuffle(s, b).items.length)[0];
const pickupTwist = j => TWP[j.tw] && !j.tdone ? TWP[j.tw] : null, dropTwist = j => TWD[j.tw] && !j.tdone ? TWD[j.tw] : null;
function measure(s, j) { j.measured = true; log(s, 'WL-1', `J${j.n} measured: ${j.real.L} x ${j.real.W} x ${j.real.H} in, ${j.real.wt} lb. Listing ${j.wrong ? 'is wrong' : 'is right'}`); }
function photo(s, j) { j.photo = true; if (j.tw === 'Damage already there') j.crack = true; log(s, 'DMG-2', `J${j.n} photographed`); }
/* pickup and drop-off */
function place(s, j, p) { const c = check(s, j, p.sp, p.x, p.y, p.rot, p.tip); if (!c.ok) return c; const mine = !j.geared && j.yours ? j.yours : 0, m = shuffle(s, j, { ...p, l: c.o.l, w: c.o.w });
  if (mine + m.cost && s.cash < mine + m.cost) return { ok: false, id: 'MON-3', t: `You need $${Math.round(mine + m.cost)} for equipment` };
  if (mine) cash(s, -mine, 'GEAR-1', `${j.gear} for J${j.n}`); const done = doShuffle(s, j, { ...p, l: c.o.l, w: c.o.w }); c.moved = done.m;
  j.geared = true; j.at = { sp: p.sp, x: p.x, y: p.y, l: c.o.l, w: c.o.w, h: c.o.h }; j.fresh = false; log(s, c.id, `Loaded J${j.n} ${j.item} in ${p.sp}. Load ${Math.round(load(s).pct * 100)}%`);
  if (j.wrong && j.measured) s.jobs.forEach(k => { if (!k.at && !spot(s, { ...k, at: null, real: { L: k.L, W: k.W, H: k.H, wt: k.wt } }, '', true)) { k.free = true; log(s, 'WL-7', `J${k.n} no longer fits. You may cancel it without a penalty`); } });
  return c; }
function inspect(s, j) {
  if (j.insp) return j.insp; const c = CUST[j.cust], late = s.t > j.due ? Math.ceil((s.t - j.due) / 1440) : 0, latePct = Math.min(R.JOB.lateMax, late * R.JOB.latePerDay);
  const seen = j.dmg + (j.pre || 0), notice = 6 - c.strict; let claim = 0, kind = '';
  if (seen >= notice) { claim = clamp(Math.ceil(seen * 1.5 / 5) * 5, 5, 60); kind = j.dmg >= notice ? 'real' : 'old'; }
  else if (c.honest <= 2 && roll(s) < (c.honest === 1 ? 0.7 : 0.35)) { claim = 5 * Math.round(uni(() => roll(s), 3, 6)); kind = 'false'; }
  j.insp = { late, lateCut: rnd5(j.pay * latePct), claim, cut: rnd5(j.pay * claim / 100), kind }; log(s, 'DROP-1', `J${j.n}: inspected. Damage ${j.dmg.toFixed(1)}, claim ${claim}%${late ? `, ${late} day(s) late` : ''}`); return j.insp;
}
function haggle(s, j, how) {
  const c = CUST[j.cust], I = j.insp; let r;
  if (how === 'split') { const p = clamp(c.haggle + 0.07 * (j.mood - 3) + 0.15, 0.1, 0.95); r = roll(s) < p ? { cut: rnd5(I.cut / 2), t: 'They agree to meet you halfway.' } : { mood: -1, t: 'They want the full deduction.' }; }
  if (how === 'photo') r = I.kind === 'old' || I.kind === 'false' ? { cut: 0, mood: I.kind === 'old' ? 1 : -1, t: I.kind === 'old' ? 'The photo shows it was there before. They apologize.' : 'The photo ends the argument.' } : { mood: -1, t: 'Your photo shows it was fine at pickup. That does not help you.' };
  if (how === 'firm') { const p = clamp(c.haggle * 0.7 + 0.07 * (j.mood - 3) - (I.kind === 'real' ? 0.15 : 0), 0.05, 0.8); r = roll(s) < p ? { cut: 0, mood: -1, t: 'They grumble, but pay in full.' } : { mood: -2, t: 'They dig in, and they are annoyed.' }; }
  if (r.mood) j.mood = clamp(j.mood + r.mood, 0, 6); if (r.cut !== undefined) { I.cut = r.cut; I.done = true; } (I.tried = I.tried || {})[how] = true; log(s, 'DROP-2', `J${j.n}: ${how}. ${r.t}`); return r;
}
function settle(s, j) {
  const c = CUST[j.cust], I = j.insp, pay = Math.max(0, j.pay - I.lateCut - I.cut); let st = 5 - (I.late ? Math.min(3, I.late) : 0) - (j.dmg >= 25 ? 3 : j.dmg >= 10 ? 2 : j.dmg >= 6 - c.strict ? 1 : 0) + (j.mood >= 5 ? 0.5 : j.mood <= 1 ? -1 : j.mood === 2 ? -0.5 : 0) + (/Harsh|Threat/.test(c.style) ? -0.6 : /Gener|Glow/.test(c.style) ? 0.6 : 0) + (j.star || 0);
  st = clamp(Math.round(st), 1, 5); let tip = 0; if (st === 5 && j.mood >= 4 && c.haggle >= 0.3) tip = rnd5(j.pay * 0.06);
  const text = I.late ? 'Arrived late.' : j.dmg >= 10 ? 'It got banged up on the way.' : st === 5 ? any(() => roll(s), ['On time, careful, friendly.', 'Exactly what I hoped for.', 'Would book again tomorrow.', 'Handled it like it was theirs.']) : st === 4 ? any(() => roll(s), ['Good job overall.', 'Solid. Minor hiccup.', 'No real complaints.']) : any(() => roll(s), ['It was fine, I guess.', 'Not a smooth experience.', 'Expected better.']);
  cash(s, pay + tip, 'DROP-3', `J${j.n} delivered${tip ? ` with a $${tip} tip` : ''}`); review(s, j, st, text); s.totals.jobs++; s.totals.earned += pay + tip; drop(s, j.n); return { pay, tip, stars: st, text };
}

/* ---------- CLK and SLP: the only code that moves the clock ---------- */
const hour = s => (s.t / 60) % 24, night = s => hour(s) >= R.SLP.nightFrom || hour(s) < R.SLP.nightTo;
function pass(s, min, id, why) { // sleeping, waiting and repairs
  if (min <= 0) return; const a = s.t; s.t += min; tickWorld(s, a); if (why) log(s, id, `${why}: ${(min / 60).toFixed(1)} hours`);
}
function tickWorld(s, a) { if (Math.floor(a / 60) !== Math.floor(s.t / 60)) fillBoard(s); while (Math.floor(s.t / 10080) > s.week) { s.week++; cash(s, -veh(s).week, 'MON-1', 'Weekly insurance and parking'); if (s.ups.pro) { if (s.cash >= R.MON.pro) cash(s, -R.MON.pro, 'MON-2', 'The Board Pro, weekly'); else { delete s.ups.pro; log(s, 'MON-2', 'Pro canceled: not enough cash'); } } } }
function sleep(s, kind) { const k = R.SLP[kind], cost = kind === 'motel' ? rnd5(k.cost * region(here(s))[2]) : 0; if (cost > s.cash) return 'Not enough cash for a motel'; if (cost) cash(s, -cost, 'SLP-4', 'Motel'); pass(s, k.hours * 60, kind === 'nap' ? 'SLP-5' : 'SLP-3', kind === 'nap' ? 'Nap' : kind === 'motel' ? 'Slept at a motel' : 'Slept in the van'); s.energy = k.to ? Math.max(s.energy, k.to) : Math.min(100, s.energy + k.add); return ''; }
const here = s => s.trip ? s.trip.path[s.trip.i] : s.city;
function drive(s, to, job) { if (s.trip || s.jobs.some(j => j.out)) return; const p = path(s.city, to); let legs = p.slice(1).map((c, i) => ROAD[p[i]][c]); if (to === s.city) { p.push(to); legs = [job ? job.mi : 20]; }
  s.trip = { to, path: p, legs, i: 0, at: 0, total: legs.reduce((a, b) => a + b, 0), done: 0, job: job ? job.n : 0 }; s.jobs.forEach(j => j.fresh = false); log(s, 'CLK-2', `Left ${s.city} for ${to}, ${s.trip.total} miles`); }
const left = s => s.trip ? s.trip.total - s.trip.done : 0;
// Moves the truck. Returns 'arrived', 'event', 'low', 'empty', 'tired' or ''.
function step(s, min) {
  const T = s.trip; if (!T || s.ev) return ''; const P = R.PACE[s.pace], a = s.t, L = load(s); let mi = P.mph * min / 60; const rem = T.legs[T.i] - T.at; mi = Math.min(mi, rem); min = mi / P.mph * 60;
  s.t += min; T.at += mi; T.done += mi; s.totals.miles += mi; s.odo += mi; s.sinceEvt += mi;
  const f0 = s.fuel; s.fuel -= mi / mpg(s); s.cond = Math.max(5, s.cond - mi / 300 * L.wear);
  const e0 = s.energy; s.energy = Math.max(0, s.energy - min / 60 * (night(s) ? R.SLP.nightDrain : R.SLP.dayDrain));
  s.jobs.forEach(j => { if (!j.at) { if (T.job === j.n) j.dead += mi; return; } const p = R.DMG.bumpPerMile * R.DMG.frag[j.frag] * P.dmg * (s.ups.straps ? R.DMG.straps : 1) * (s.ups.blankets ? R.DMG.blankets : 1) * mi; if (roll(s) < p) { j.dmg += uni(() => roll(s), 1, 5); log(s, 'DMG-1', `J${j.n} took a knock. Damage ${j.dmg.toFixed(1)}`); } });
  tickWorld(s, a);
  if (T.at >= T.legs[T.i] - 1e-6) { T.i++; T.at = 0; if (T.i >= T.legs.length || T.stop) { s.city = T.path[T.i]; s.trip = null; const jb = s.jobs.find(j => j.n === T.job && j.from === j.to && j.at); if (jb) jb.arr = true; log(s, 'CLK-2', `Arrived in ${s.city}`); return 'arrived'; } }
  if (s.fuel <= 0) { s.fuel = 0; s.ev = { id: 'empty' }; return 'event'; }
  if (s.energy <= 0) { s.ev = { id: 'asleep' }; return 'event'; }
  if (e0 >= R.SLP.drowsy && s.energy < R.SLP.drowsy) { log(s, 'SLP-2', 'Getting drowsy'); return 'tired'; }
  const tank = veh(s).tank; if (f0 >= tank / 6 && s.fuel < tank / 6) { log(s, 'FUEL-2', 'Low fuel'); return 'low'; }
  const e = nextEvent(s, mi, L); if (e) { s.ev = e; s.sinceEvt = 0; log(s, 'EVT-1', `Road event: ${EV[e.id].name}`); return 'event'; }
  return '';
}

/* ---------- road events and twists. Effects: h hours, d dollars, dmg to cargo, mood, en energy, c condition ---------- */
const hasOpenTarp = s => aboard(s).some(j => j.at.sp === 'trailer' && trl(s).type === 'Open' && j.wx === 'T') && !s.ups.tarp;
const EV = {
  flat: { name: 'Flat tire', rate: s => 0.45 * load(s).brk * (s.cond < 60 ? 1.6 : 1), text: 'A thump, then a wobble. You roll onto the shoulder.', o: [{ t: 'Change it yourself', d: '1.5 hours, $25', h: 1.5, c$: -25, en: -6 }, { t: 'Call roadside help', d: '45 minutes, $160', h: 0.75, c$: -160 }] },
  heat: { name: 'Engine running hot', rate: s => 0.3 * load(s).brk * (s.cond < 50 ? 2.2 : s.cond < 70 ? 1.3 : 0.6), text: 'The needle is climbing and you can smell coolant.', o: [{ t: 'Pull over and let it cool', d: '1.5 hours, $15', h: 1.5, c$: -15 }, { t: 'Keep going', d: '50% chance it gets worse: $600 and 4 hours', p: 0.5, bad: { h: 4, c$: -600, c: -4, msg: 'It boiled over. Tow, hoses, thermostat.' }, ok: 'It settled down. Lucky.' }] },
  alt: { name: 'Battery light is on', rate: s => s.cond < 65 ? 0.25 * load(s).brk : 0.04, text: 'The dash is dimming. The alternator is giving up.', o: [{ t: 'Swap it in a parking lot', d: '3 hours, $210', h: 3, c$: -210, c: 3 }, { t: 'Pay a shop', d: '2 hours, $420', h: 2, c$: -420, c: 5 }] },
  jam: { name: 'Traffic jam', rate: () => 1.3, text: 'Brake lights as far as you can see.', o: [{ t: 'Wait it out', d: 'About an hour', h: 1, en: -2 }, { t: 'Take the back roads', d: '25 minutes, bumpy: small damage risk', h: 0.4, p: 0.25, bad: { dmg: 3, msg: 'Potholes. Something shifted in the back.' }, ok: 'Quiet roads and a nice view.' }] },
  storm: { name: 'Thunderstorm', rate: () => 0.6, text: 'The sky goes green and the wipers cannot keep up.', o: [{ t: 'Wait under an overpass', d: '1 hour', h: 1 }, { t: 'Drive through it', d: '20% chance of cargo damage. Worse for uncovered loads', p: s => hasOpenTarp(s) ? 0.8 : 0.2, bad: { dmg: 5, msg: 'Hard braking and wet cargo.' }, ok: 'You come out the other side.' }] },
  strap: { name: 'Something is rattling', rate: s => aboard(s).length ? (s.ups.straps ? 0.25 : 0.55) * R.PACE[s.pace].dmg : 0, text: 'That sound was not there ten miles ago.', o: [{ t: 'Stop and re-strap', d: '20 minutes', h: 0.35 }, { t: 'Turn up the radio', d: '45% chance of cargo damage', p: 0.45, bad: { dmg: 8, msg: 'Something fell over back there.' }, ok: 'It was just a loose water bottle.' }] },
  cheap: { name: 'Cheap fuel ahead', rate: s => s.fuel < veh(s).tank * 0.75 ? 0.6 : 0, text: 'A hand-painted sign: 35 cents under everyone else.', o: [{ t: 'Fill up', d: '15 minutes', h: 0.25, fuel: 0.35 }, { t: 'Stay on schedule', d: 'No change' }] },
  closed: { name: 'Highway closed', rate: () => 0.22, text: 'Flares, cones, and a tired trooper waving everyone off.', o: [{ t: 'Take the detour', d: '1.5 hours, about 60 miles of fuel', h: 1.5, burn: 60 }, { t: 'Wait for it to open', d: '1 to 4 hours', h: s => 1 + 3 * roll(s) }] },
  deer: { name: 'Deer in the road', rate: s => night(s) ? 0.35 : 0.03, text: 'Eyes in the headlights.', o: [{ t: 'Brake hard', d: '35% chance the cargo shifts', p: 0.35, bad: { dmg: 5, msg: 'You missed it. The cargo did not miss the wall.' }, ok: 'It stares at you, then wanders off.' }, { t: 'Swerve', d: '25% chance of body damage', p: 0.25, bad: { c$: -350, c: -5, msg: 'You clipped the guardrail.' }, ok: 'Clean miss.' }] },
  ticket: { name: 'Blue lights behind you', rate: s => s.pace === 'fast' ? 0.9 : 0, text: '"Do you know how fast you were going?"', o: [{ t: 'Be polite', d: '20 minutes. 35% chance of just a warning', h: 0.35, p: 0.65, bad: { c$: -190, msg: 'A $190 ticket.' }, ok: 'A warning. Slow down.' }, { t: 'Argue', d: '40 minutes. 10% chance it works', h: 0.7, p: 0.9, bad: { c$: -280, msg: 'A $280 ticket and a lecture.' }, ok: 'He actually lets you go.' }] },
  tip: { name: 'Friendly trucker', rate: () => 0.25, text: 'A driver at the pump looks over your van and grins.', o: [{ t: 'Have a coffee together', d: '30 minutes, picks you up a little', h: 0.5, c$: -4, en: 8 }, { t: 'Wave and roll on', d: 'No change' }] },
  doze: { name: 'You drifted onto the rumble strip', rate: s => s.energy < R.SLP.exhausted ? 9 : s.energy < R.SLP.drowsy ? 3 : 0, text: 'You do not remember the last two miles.', o: [{ t: 'Pull over and nap', d: '2 hours, some energy back', nap: true }, { t: 'Open the window and push on', d: '40% chance of a crash into the barrier', p: 0.4, bad: { c$: -700, c: -12, dmg: 14, h: 2, msg: 'You hit the barrier. Everyone is fine. The van is not.' }, ok: 'You make it a while longer.' }] },
  crowd: { name: 'Attention at the gas station', rate: s => aboard(s).some(j => j.cat === 'Signs and Oddities') ? 1.2 : 0, text: 'People want photos with your cargo.', o: [{ t: 'Sell photos for $5', d: '40 minutes', h: 0.7, c$: 65 }, { t: 'Leave quickly', d: 'No change' }] },
  empty: { name: 'Out of fuel', rate: () => 0, text: 'The engine coughs twice and quits.', o: [{ t: 'Call for a fuel delivery', d: '2 hours, $150 and 5 gallons', h: 2, c$: -150, gal: 5 }] },
  asleep: { name: 'You cannot keep your eyes open', rate: () => 0, text: 'Your body has made the decision for you. You pull into a rest area.', o: [{ t: 'Sleep in the van', d: '10 hours, back to 80% energy', sleep: 'van' }] }
};
function nextEvent(s, mi, L) { if (s.sinceEvt < R.EVT.minGap && s.energy >= R.SLP.drowsy) return null; for (const id in EV) if (roll(s) < EV[id].rate(s, L) * mi / 1000) return { id }; return null; }
const TWP = {
  'Nobody is home': { text: 'No answer at the door or the phone.', o: [{ t: 'Wait for them', d: '2 hours', h: 2, mood: 1 }, { t: 'Leave and claim a no-show fee', d: '$40, no rating', c$: 40, end: true }] },
  'Not packed at all': { text: 'Nothing is in boxes yet.', o: [{ t: 'Help pack', d: '2 hours, they will love you', h: 2, mood: 2, en: -6 }, { t: 'Load it loose', d: 'Adds some damage risk', dmg: 3 }] },
  'Third-floor walk-up': { text: 'The posting said ground floor. It is the third.', o: [{ t: 'Pay a helper', d: '$45', c$: -45 }, { t: 'Carry it yourself', d: '1 hour, tiring, 30% chance of a bump', h: 1, en: -14, p: 0.3, bad: { dmg: 5, msg: 'You caught the banister.' }, ok: 'Your legs will complain tomorrow.' }] },
  'Doorway too narrow': { text: 'It was built inside the room, apparently.', o: [{ t: 'Take the door off its hinges', d: '1 hour', h: 1, mood: 1 }, { t: 'Force it through', d: '45% chance of damage', p: 0.45, bad: { dmg: 7, msg: 'A long scrape down one side.' }, ok: 'A tight squeeze, but it made it.' }] },
  'Neighbor blocks the driveway': { text: 'A parked car is in your way.', o: [{ t: 'Knock and ask nicely', d: '30 minutes', h: 0.5 }, { t: 'Load from the street', d: 'Tiring', en: -8 }] },
  'Better offer calls': { text: 'Another shipper calls. They will pay $60 extra if you drop this one right now.', o: [{ t: 'Keep your word', d: 'Customer hears about it and is impressed', mood: 1 }, { t: 'Take the $60 and leave', d: 'Counts as your cancellation', c$: 60, end: 'bad' }] },
  'Asks to ride along': { text: 'The customer wants a seat to the destination.', o: [{ t: 'Politely decline', d: 'No change' }, { t: 'Say yes for $40', d: 'Good company, happier customer', c$: 40, mood: 1 }] },
  'Seller has second thoughts': { text: 'They are tearing up saying goodbye to it.', o: [{ t: 'Give them a minute', d: '45 minutes', h: 0.75, mood: 2 }, { t: 'Hurry them along', d: 'They will remember', mood: -1 }] },
  'Tuned yesterday': { text: '"Please drive like it is asleep."', o: [{ t: 'Promise a gentle drive', d: 'Raises the mood', mood: 1 }, { t: 'Make no promises', d: 'No change' }] },
  'Missing key parts': { text: 'The bag of bolts is gone.', o: [{ t: 'Search the garage', d: '1 hour', h: 1, mood: 1 }, { t: 'Note it and go', d: 'They may be unhappy later', mood: -1 }] }
};
const TWD = {
  'Nobody at drop-off': { text: 'You are here. They are not.', o: [{ t: 'Wait', d: '2 hours, $30 waiting fee', h: 2, c$: 30 }, { t: 'Leave it with a neighbor', d: '25% chance of a complaint', p: 0.25, bad: { star: -1, msg: 'The neighbor left it in the rain.' }, ok: 'The neighbor is delighted to help.' }] },
  'Wrong color': { text: '"I thought it would be more... blue."', o: [{ t: 'Call the sender for them', d: '45 minutes', h: 0.75, mood: 1 }, { t: 'Say it is not your problem', d: 'True, but still', mood: -1 }] },
  'Will not fit inside': { text: 'Their door is two inches too small.', o: [{ t: 'Help take off the frame', d: '1 hour, $30 tip', h: 1, c$: 30, mood: 1 }, { t: 'Leave it in the garage', d: 'They are not thrilled', mood: -1 }] },
  'Check instead of cash': { text: 'They offer a paper check for $40 more.', o: [{ t: 'Take the check', d: '15% chance it bounces', p: 0.15, bad: { c$: -60, msg: 'It bounced, and the bank charged you.' }, okc: 40, ok: 'It cleared. $40 extra.' }, { t: 'Ask for app payment', d: 'No change' }] },
  'Surprise party in progress': { text: 'You are, somehow, the surprise.', o: [{ t: 'Play along', d: '1 hour, cake', h: 1, mood: 2, en: 5 }, { t: 'Drop it and go', d: 'No change' }] },
  'Tip and a sandwich': { text: 'They are thrilled, and it shows.', o: [{ t: 'Accept with thanks', d: '$25 and lunch', c$: 25, en: 6 }, { t: 'Decline politely', d: 'They like you even more', mood: 1 }] },
  'Wants help setting it up': { text: 'It needs leveling and assembly.', o: [{ t: 'Stay and help', d: '2 hours, $50 tip', h: 2, c$: 50, mood: 1, en: -5 }, { t: 'That is not included', d: 'Fair, but a little cold', mood: -1 }] },
  'Low branch': { text: 'The driveway is a tunnel of oak.', o: [{ t: 'Trim it with permission', d: '30 minutes', h: 0.5 }, { t: 'Unload at the road', d: 'Tiring', en: -8 }] },
  'Local news is filming': { text: 'The town turned out to see it arrive.', o: [{ t: 'Give an interview', d: '45 minutes, great publicity', h: 0.75, mood: 2 }, { t: 'Stay in the van', d: 'No change' }] }
};
// Runs a chosen option. One place applies every effect.
function choose(s, o, j) {
  let msg = '', e = o; const val = x => typeof x === 'function' ? x(s) : x;
  const run = x => { if (x.h) pass(s, val(x.h) * 60, 'CLK-3', o.t); if (x.c$) cash(s, x.c$, 'EVT-2', o.t); if (x.c) s.cond = clamp(s.cond + x.c, 5, 100); if (x.en) s.energy = clamp(s.energy + x.en, 1, 100); if (x.dmg) (j ? [j] : aboard(s)).forEach(k => { k.dmg += x.dmg * R.DMG.frag[k.frag] / 1.2; }); if (j && x.mood) j.mood = clamp(j.mood + x.mood, 0, 6); if (j && x.star) j.star = (j.star || 0) + x.star; if (x.gal) s.fuel += x.gal; if (x.burn) s.fuel = Math.max(0.5, s.fuel - x.burn / mpg(s)); if (x.fuel) { const p = fuelPrice(here(s), veh(s).fuel, s.t) - x.fuel, g = Math.min(veh(s).tank - s.fuel, Math.max(0, s.cash) / p); s.fuel += g; cash(s, -g * p, 'FUEL-1', `${g.toFixed(1)} gallons`); } if (x.nap) sleep(s, 'nap'); if (x.sleep) sleep(s, x.sleep); };
  run(e); if (o.p !== undefined) { if (roll(s) < val(o.p)) { run(o.bad); msg = o.bad.msg; } else { msg = o.ok; if (o.okc) cash(s, o.okc, 'EVT-2', o.t); } } log(s, 'EVT-2', `Chose: ${o.t}${msg ? '. ' + msg : ''}`);
  if (j && o.end) { if (o.end === 'bad') review(s, j, 1, 'Dropped me for a better offer.'); drop(s, j.n); }
  if (!j) s.ev = null; return msg;
}

/* ---------- money, fuel, shop ---------- */
function refuel(s, dollars) { const p = fuelPrice(here(s), veh(s).fuel, s.t), g = Math.min(veh(s).tank - s.fuel, Math.min(dollars || 1e9, Math.max(0, s.cash)) / p); if (g > 0.05) { s.fuel += g; cash(s, -g * p, 'FUEL-1', `${g.toFixed(1)} gallons at $${p.toFixed(2)}`); } return g; }
function repair(s) { const pts = Math.min(100 - s.cond, Math.max(0, s.cash) / R.MON.repairPerPoint); if (pts < 0.5) return; cash(s, -pts * R.MON.repairPerPoint, 'WEAR-2', `Repaired ${pts.toFixed(0)} points`); s.cond += pts; }
const SHOP = [
  { id: 'blankets', name: 'Moving blankets', price: 90, d: 'Knocks to your cargo happen 25% less often' },
  { id: 'straps', name: 'Second set of straps', price: 140, d: '15% fewer knocks, and less rattling on the road' },
  { id: 'chest', name: 'Freezer chest', price: 480, d: `Carries one chilled or frozen item. Outside ${CHEST.outL} x ${CHEST.outW} x ${CHEST.outH} in and ${CHEST.empty} lb, so it uses up floor space. Inside ${CHEST.L} x ${CHEST.W} x ${CHEST.H} in, up to ${CHEST.max} lb` },
  { id: 'tarp', name: 'Weather tarp', price: 120, d: 'Protects tarp-friendly items on an open trailer' },
  { id: 'pro', name: 'The Board Pro', price: R.MON.pro, week: true, d: 'Hides jobs that do not fit your rig, or tells you exactly why they do not' }
];
const TRAILERS = ['5x8 utility trailer', '5x8 enclosed trailer'];
function buy(s, id) {
  const it = SHOP.find(x => x.id === id); if (!it || s.ups[id]) return ''; if (s.cash < it.price) return 'Not enough cash';
  if (id === 'chest') { // against the front wall, so it never sits between cargo and the door
    const V = vehSpace(veh(s)), x = V.L - CHEST.outL, y = [0, V.W - CHEST.outW].find(q => !blocks(s, 'van').some(b => overlap({ x, y: q, l: CHEST.outL, w: CHEST.outW }, b))); if (y === undefined) return 'It goes against the front wall, and cargo is in the way'; if (CHEST.empty > load(s).vanLeft) return 'Your van is too full to add it'; s.ups.chest = { x, y, l: CHEST.outL, w: CHEST.outW }; } else s.ups[id] = true;
  cash(s, -it.price, 'UPG-1', it.name); return '';
}
function removeChest(s) { if (aboard(s).some(j => j.at.sp === 'chest')) return 'Empty it first'; delete s.ups.chest; cash(s, 240, 'UPG-2', 'Sold the freezer chest'); return ''; }
function buyTrailer(s, n) { const t = D.trailers.find(x => x.name === n); if (s.trailer) return 'Sell your current trailer first'; if (s.cash < t.price) return 'Not enough cash'; if (Math.max(0, t.share * t.empty) > load(s).vanLeft) return 'Your van is too full to add a trailer'; s.trailer = n; cash(s, -t.price, 'UPG-3', n); return ''; }
function sellTrailer(s) { if (aboard(s).some(j => j.at.sp === 'trailer')) return 'Empty it first'; const t = trl(s); cash(s, t.price * 0.6, 'UPG-3', `Sold ${t.name}`); s.trailer = null; return ''; }
function loan(s) { if (s.loan || s.cash >= R.MON.loanBelow) return; s.loan = R.MON.repay; cash(s, R.MON.loan, 'MON-4', 'Loan'); }
function payLoan(s) { if (s.cash < s.loan) return 'Not enough cash'; cash(s, -s.loan, 'MON-4', 'Loan repaid'); s.loan = 0; return ''; }
function oddJob(s) { pass(s, R.MON.oddHours * 60, 'MON-5', 'Worked a day job'); s.energy = clamp(s.energy - 30, 1, 100); cash(s, R.MON.oddPay, 'MON-5', 'Day job'); }

root.G = { R, D, CITY, ROAD, ITEM, CHEST, CUST, EV, TWP, TWD, SHOP, TRAILERS, names, miles, path, region, fuelPrice, makeJob, jobOf, start, rating, isNew, locked, veh, trl, spaces, aboard, load, blocks, roomFrom, roomAt, check, spot, fitsRig, mpg, accept, find, cancel, pickupTwist, dropTwist, measure, photo, nearest, standing, trying, stowLook, stowBest, stow, drop, canPick, canDrop, nextDrop, shuffle, unload, traps, soonerThan, fair, ask, walk, cantFit, place, inspect, haggle, settle, hour, night, sleep, here, drive, left, step, choose, refuel, repair, buy, removeChest, buyTrailer, sellTrailer, loan, payLoan, oddJob, log, turns, dims, whyNot, vehSpace, trSpace, trailerLeft, least, goesOn, chestOK, smallest, pass, fillBoard };
})(typeof window !== 'undefined' ? window : globalThis);
