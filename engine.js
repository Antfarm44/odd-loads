// Shipping game rules engine. No drawing in here: every rule has an ID that matches the rulebook,
// and every change to a career is written to the log with that ID.
(function (root) {
'use strict';
const D = root.DATA;

/* ---------- settings: every tunable number lives here ---------- */
const R = {
  VERSION: 1,
  MAP: { trail: 47, leap: 210, skip: 180, chase: 1.6, hop: 2, lean: 25 }, // how the other trucks move on the map: seconds between two looks at another player, the longest way they are shown driving it, minutes that are skipped instead of driven, how eagerly their clock follows yours, a sudden change of place, and pixels a second when making room
  CLK: { gameMinPerSec: 1, speeds: [1, 5, 20], startHour: 8 },
  SLP: { dayDrain: 5.5, nightDrain: 8, nightFrom: 22, nightTo: 6, drowsy: 35, exhausted: 15,
         van: { hours: 6, to: 70, cost: 0 }, motel: { hours: 8, to: 100, cost: 65 }, nap: { hours: 2, tops: [50, 40, 30], cost: 0 }, // each nap since your last real sleep tops out lower
         beds: { sleeper: { hours: 8, to: 90 }, day: { hours: 6, to: 55 } } },
  // The electric semi drives itself: share of the usual tiredness, legal hours, dozing off and repair cost. stop = share of the battery where it pulls in to charge
  AUTO: { drain: 0.5, hours: 0.5, doze: 0.3, fix: 0.45, stop: 0.15, charge: [30, 40], kwh: 0.055, rescue: [60, 250] },
  // Rare and ultra-rare listings: pay compared with an ordinary job, least pay, hours between new ones, how many can be up at once, rating needed
  RARE: { 1: { name: 'Rare', sub: 'plus', x: 1.85, min: 550, gap: [18, 40], max: 5, minr: 4 }, 2: { name: 'Ultra-rare', sub: 'premium', x: 2.7, min: 1200, gap: [66, 126], max: 3, minr: 4.5 }, near: 600, 3: { name: 'Show', x: 1, min: 100, minr: 0 } }, // 3 is only used to build the game show's shipments
  // Listings that only go to veterans: chance, then finished deliveries wanted (the lower ones come up more). top = everyday jobs paying this much or more
  VET: { 1: [0.35, [25, 50, 75, 100, 150]], 2: [0.5, [75, 100, 150, 250, 400]], pay: 8000, top: [0.18, [100, 150, 200, 300]] },
  FIT: { openOverhang: 1.12, heightLimit: 162 },
  CAP: { driver: 200, hardStop: 1.2, bands: [[0.7, 1, 1], [0.9, 1.5, 1], [1, 2.5, 1.5], [Infinity, 5, 3]] }, // up to, wear x, breakdown x
  JOB: { board: 1000, same: 4, made: 0.6, mix: { 1: [62, 21, 11, 4, 2], 2: [40, 37, 15, 5, 3], 3: [24, 22, 38, 11, 5], 4: [13, 11, 20, 44, 12], 5: [9, 9, 14, 30, 38] }, cheap: [10000, 0.5], covered: 1.25, maxBooked: 6, latePerDay: 0.10, lateMax: 0.5 },
  // How long a listing lasts. rate is a usual profit an hour for each size of job, and hours is how long a usual one waits for a driver. The four values are for no rush up to very urgent
  LIFE: { rate: [0, 17, 50, 112, 205, 752], hours: 60, pow: 1.35, fast: 3.2, slow: 0.02, rush: [1, 1.15, 1.6, 3], quit: [[240, 840], [192, 600], [96, 288], [14, 40]], cold: [72, 192], wait: [[40, 120], [36, 96], [24, 60], [3, 8]], fair: 1.05, firm: 0.22, up: [0.08, 0.3], most: 6, cap: 2.5, back: 35, dear: 1.05, down: 0.3, haggler: 0.7, off: [0.04, 0.16] },
  // The game show, Haul or Nothing. front = share of the bid paid at pickup, late = taken off a day, quit = charged for backing out of a load you won. rounds = hours into the week and shipments (before = weeks begun before v0.20), clock = seconds of bidding, stars = how much dearer a bid looks for each star below 4.8 (double for a customer who cares a lot), roomy = spare hours on every other deadline, busy = hours of booked work after which a rival stops bidding
  SHOW: { days: 7, ahead: 18, cast: 5, fresh: 0.45, brandNew: 0.2, rounds: [[0, 6]], host: 250, reach: [100, 500], fee: 1.2, before: [[0, 3], [30, 3], [66, 2]], clock: 40, stars: 0.07, newbie: 4.2, least: 50, bids: { first: [0.35, 0.97], think: [3500, 10000], read: [2500, 6000], least: [0.015, 0.05], wait: 0.4, match: 0.35, plain: 0.3, open: [0.05, 0.28], step: [0.02, 0.12], quiet: 4500, reply: 0.2, snipe: 0.25, last: 4000 }, roomy: [30, 75], busy: 110, front: 0.35, late: 0.2, lateMax: 0.6, quit: 0.25, side: 0.72, near: 170, off: 90, onward: 300, sideMiles: 25, cash: 500, jobs: 5, prize: [3000, 1000] },
  WL: { drivePay: 0.75, minPay: 20, fairX: 1.25 },
  DMG: { bumpPerMile: 0.0011, frag: [0, 0.4, 0.7, 1, 1.6, 2.4], straps: 0.85, loud: 2.5 },
  // Protecting cargo. x = knocks compared with no wrapping, min = minutes to put it on, price = one sheet, roll or panel. feet = square feet one of those covers
  // tie = how tight straps are out of 100: at loading, lost per mile, and what counts as tight and loose
  CARE: { wrap: { none: { name: 'No wrapping', x: 1, min: 0 }, pads: { name: 'Moving blankets', x: 0.65, min: 5, own: 'blankets' }, bubble: { name: 'Bubble wrap', x: 0.45, min: 10, price: 9, unit: 'roll' }, foam: { name: 'Foam and corner guards', x: 0.25, min: 20, price: 24, unit: 'set' }, crate: { name: 'Wooden crate', x: 0.08, min: 60, price: 65, unit: 'kit', wt: 3000, L: 144 } },
    feet: 35, most: 12, store: [1.5, 20], tie: { quick: { t: 70, min: 0 }, tight: { t: 100, min: 15 } }, slip: 0.16, spare: 0.6, tight: 60, loose: 30, check: [10, 4], every: [0, 100, 200, 300] },
  PACE: { gentle: { mph: 55, dmg: 0.6, mpg: 1.08 }, normal: { mph: 62, dmg: 1, mpg: 1 }, fast: { mph: 70, dmg: 1.7, mpg: 0.9 } },
  // Rentals, by the day and mile, worked out from what the thing costs new. x = the everyday rate compared with the game show's deal. fetch = having your own rig brought to you, a mile
  RENT: { veh: [22, 0.62], trl: [10, 0.55], mile: [0.12, 1.2e-6], x: 2.2, fetch: 0.5, cond: 96 },
  RAT: { floor: 0.25, fade: 0.93, newUntil: 3 },
  MON: { start: 1500, loan: 1000, repay: 1150, loanBelow: 300, oddPay: 120, oddHours: 8, repairPerPoint: 45 },
  // Odd Loads subscriptions. Plus judges one job at a time; Premium does everything Plus does and searches the whole board
  SUBS: { plus: { name: 'Odd Loads Plus', week: 175, rank: 1 }, premium: { name: 'Odd Loads Premium', week: 450, rank: 2 } }, plusJobs: 8, wayMiles: 100,
  // Your company. Every driver gets Road Club Platinum (club, a week) and the same Odd Loads plan as you (sub, by plan: Plus, then Premium). gain = what each benefit adds to a driver's profit, as measured by co.test.js
  CO: { jobs: 25, rating: 4.3, fee: 2500, cuts: [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35], bonus: [0, 500, 1500, 4000], club: 150, sub: [0, 150, 300], rate: 1.08, keep: 0.03, gain: { rate: 0.11, fuel: 0.03, seat: 0.08, prem: 0.18 }, pride: 0.14, back: 60, own: 40000, fuel: 0.9, look: [1.3, 2],
    office: [{ name: 'Kitchen table', most: 2, price: 0, week: 0 }, { name: 'Small office', most: 4, price: 6000, week: 500 }, { name: 'Dispatch office', most: 8, price: 30000, week: 1800 }] },
  // Repeat customers and contracts. chance = after a good delivery, for businesses and for everybody else. soon and later = hours until they write. gap = days between businesses that heard about you. worth = pay against a usual job that size
  // known = what somebody you know pays on top, more = asking for better pay, bonus = share of the whole contract for a clean record, raise = when they sign again. empty = share of the drive back that the price covers. slack = a hired driver farther away than this waits for a better moment while there are this many days to spare
  CON: { jobs: 15, rating: 4.3, chance: [0.3, 0.12], soon: [3, 40], later: [24, 400], gap: [8, 17], offers: 4, open: [2, 5], most: 3, near: 450, miles: [90, 1600], loads: [4, 8], worth: [1.25, 1.75], slack: [200, 3], empty: 0.5, known: 1.12, more: 0.08, bonus: 0.15, raise: 1.05, renew: 0.75, misses: 2, forTeam: 0.55 },
  FUELSTOP: [5, 10], // minutes, picked at random
  FUELAT: [0, 50, 100, 150, 200], // miles of range left at which it can stop for fuel by itself
  // Dealership. used = condition and miles on the lot. trade = share of the price a dealer pays before wear
  DEAL: { trade: 0.78, wearHalf: 240000, least: 0.2, downs: ['min', 0.2, 0.35, 0.5], weeks: [12, 26, 52], minJobs: 5, late: 50, misses: 3,
    apr: [[4.7, 0.075], [4.4, 0.11], [4, 0.15], [3.5, 0.2]], // your rating works like a credit score: lowest rating, then yearly interest
    lot: { 'Minivan, high mileage': [78, 139000], 'Retired church bus': [76, 164000], 'Midsize pickup': [94, 42000], 'Half-ton pickup': [93, 51000], 'High-roof cargo van': [94, 38000], 'Refrigerated cargo van': [93, 45000], 'Three-quarter-ton diesel pickup': [92, 68000], 'One-ton dually': [93, 61000], '16-foot box truck': [88, 98000], '18-foot refrigerated box truck': [90, 87000], '26-foot box truck': [87, 124000], 'Medium-duty flatbed truck': [90, 92000], 'Day cab tractor': [84, 412000], 'Sleeper tractor': [91, 268000], 'Heavy-haul tractor': [94, 121000], 'Electric self-driving semi': [100, 900] } },
  // Licenses. A rig is judged by what it is rated for, not by what is on it. over = combined rating in pounds
  // the other drivers: how many at the start and at most, days between arrivals, the same while fewer are left than at the start, starting cash, living costs a day, days before somebody who quit may return, listings looked at, miles that count as near you and how many listings are left there
  WORLD: { manner: { mid: 4.3, r: 1.6, c: 1.3, own: 1.1, low: 3, top: 4.95 }, first: 15, most: 200, every: 18, refill: [3, 6], cash: [900, 1900], living: 48, trade: 0.5, interest: 1.12, weeks: 52, broke: 500, back: 60, look: 145, near: 160, leave: 25 },
  // How the other drivers like to work. aims = where boss, driven and steady end (the rest are calm), fussy = share who refuse nothing, and nothing or one thing, home = miles, move = chance to buy once they can, settle = days they stay put after a move, rest = length of breaks
  // loads = most at once for poor and good planners, trip = most in one trip, look = how often they look for more, detour = most extra miles, stop = minutes at each stop, hour = least they want for an extra hour, slip = chance of a bad fit and of a missing piece, rate and boss.cut = what drivers in a company gain and give up, seat = what each costs a week
  WAYS: { aims: [0.17, 0.42, 0.74], fussy: [0.3, 0.78], home: 600, move: { calm: 0.35, steady: 0.5, driven: 0.75, boss: 0.75 }, settle: { calm: [45, 130], steady: [10, 40], driven: [0, 0], boss: [0, 0] }, rest: { calm: 1.35, steady: 1, driven: 0.85, boss: 0.85 }, loads: [2, 3], trip: 6, look: [0.25, 0.6], detour: 140, stop: 45, hour: 18, slip: [0.018, 0.018], rate: 1.08, seat: 75, boss: { stage: 3, jobs: 100, cash: 12000, most: 4, share: 0.34, chance: 0.12, bonus: 1000, cut: 0.12 } },
  LAW: { reg: { name: 'Federal registration', price: 300, days: [3, 7], over: 10000 }, cdl: { name: 'Commercial license', price: 4500, jobs: 10, rating: 4, days: 3, over: 26000, trailer: 10000 }, hours: 11, rest: 10, hoursFine: 450, overFine: 650 },
  // Permits for oversize loads: limits in inches and pounds, pilot car over this width, cost per mile, daylight hours, fine without one, and chance of being caught per 1,000 miles
  PMT: { wide: 102, tall: 162, heavy: 80000, pilot: 144, pilotMile: 2.25, pilotMin: 350, dawn: 6, dusk: 20, fine: 1500, catch: 2.2 },
  // What gear changes. back = share of a fitted upgrade's price added to the trade-in, tire = a new spare for the cheapest van
  GEAR: { seat: 0.88, gps: 0.5, bags: 0.7, tires: 1.06, care: 0.85, bed: 5, back: 0.4, can: 5, tire: 60,
    // upgrades for one kind of vehicle
    wall: [0.9, 0.95], rails: 0.6, sway: 0.75, bunk: 85, apu: [100, 1.02], nap: 6, gate: 2500, engine: [0.5, 1.03], tank: 1.5, pack: 1.2, cool: 0.65, aero: 1.06, air: 0.4, lube: 0.8, pole: 0.25, guard: [60, 1], cb: 0.6, plug: 1.04 },
  DOORS: { w: 60, price: 2400, back: 0.4 }, // wide rear doors for the bus: opening in inches, cost, share of it added to the trade-in
  REL: { Poor: 1, Fair: 0.75, Good: 0.55, Great: 0.4, Excellent: 0.2 }, // chance of road trouble compared with the old cargo van
  EVT: { minGap: 45, tow: { hook: 95, mile: 4 }, breakdown: 240 },
  // Road Club: price a week, calls allowed in each 28 days, free towing miles, hours before a new plan starts
  CLUB: { days: 28, wait: 48, basic: { name: 'Road Club Basic', week: 65, calls: 4, tow: 30 }, plus: { name: 'Road Club Gold', week: 110, calls: 8, tow: 100, gas: true }, plat: { name: 'Road Club Platinum', week: 200, calls: Infinity, tow: 200, gas: true } }, // plat is one of the two memberships that hiring takes
  // room = inches to spare when an item is turned on the floor. min = minutes to take one blocking item off and put it back, by the equipment that item needs
  ORD: { room: 1, min: { 'Your own two hands': 10, 'Hand dolly': 20, 'Appliance dolly': 35, 'Piano board and helper': 35, 'Loading ramps': 20, 'Electric winch': 30, 'Pallet jack': 20, 'Warehouse forklift': 45, 'Heavy forklift': 45, 'Loading dock': 45, 'Boom truck with operator': 60, 'Mobile crane with crew': 90, 'Drives itself on': 15 },
    owned: ['Your own two hands', 'Hand dolly', 'Drives itself on'], lifts: { 'Warehouse forklift': 5000, 'Heavy forklift': 15000, 'Boom truck with operator': 20000, 'Mobile crane with crew': 50000, Liftgate: 2500 }, knock: 0.08 }
};

/* ---------- small tools ---------- */
function rng(seed) { let a = seed >>> 0; return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pickW = (r, list, w) => { let s = 0; for (const x of w) s += x; let k = r() * s; for (let i = 0; i < list.length; i++) { k -= w[i]; if (k < 0) return list[i]; } return list[list.length - 1]; };
const any = (r, l) => l[Math.floor(r() * l.length)];
const say = (r, L) => any(r, L).replace(/\{([^}]*)\}/g, (m, o) => any(r, o.split('|'))); // picks a line, then one of each {a|b|c} in it
const uni = (r, a, b) => a + (b - a) * r();
const lowOf = j => j.low || j.item.toLowerCase();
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
function fuelPrice(city, fuel, t) { const w = Math.floor(t / 10080), k = 1 + 0.05 * Math.sin(w * 1.7 + CITY[city].x); return Math.round(region(city)[fuel === 'Gas' ? 0 : 1] * k * (fuel === 'Electric' ? R.AUTO.kwh : 1) * 100) / 100; }

/* ---------- FIT and CAP: one set of checks used everywhere ---------- */
const ITEM = {}; D.items.forEach(a => { ITEM[a[0]] = { name: a[0], cat: a[1], L: a[2], W: a[3], H: a[4], wt: a[5], val: a[6], frag: a[7], stack: a[8] === 'Y', tip: a[9] === 'Y', wx: a[10], hand: a[11], rar: a[12], vars: a[13], need: a[14], gear: a[15] }; });
const isCold = n => /efrigerated/.test(n);
const CHEST = { name: 'Freezer chest', outL: 50, outW: 34, outH: 36, L: 44, W: 28, H: 28, empty: 95, max: 110 };
// A space is anything cargo can go in. New vehicles, trailers and containers only need these fields.
const vehSpace = v => v && v.L ? { id: 'van', label: v.name, L: v.L, W: v.W, H: v.H, dW: v.dW, dH: v.dH, open: /pickup|dually|flatbed/.test(v.name), cold: isCold(v.name), deck: 30 } : null;
const trSpace = t => ({ id: 'trailer', label: t.name, L: t.L, W: t.W, H: t.H, dW: t.dW, dH: t.dH, open: t.type === 'Open', cold: t.type === 'Refrigerated', deck: t.deck });
const chestSpace = () => ({ id: 'chest', label: CHEST.name, L: CHEST.L, W: CHEST.W, H: CHEST.H, dW: CHEST.L, dH: 999, open: false, cold: true, box: true });
function turns(it) { const o = [{ l: it.L, w: it.W, h: it.H, rot: 0, tip: 0 }, { l: it.W, w: it.L, h: it.H, rot: 1, tip: 0 }]; if (it.tip) o.push({ l: it.L, w: it.H, h: it.W, rot: 0, tip: 1 }, { l: it.H, w: it.L, h: it.W, rot: 1, tip: 1 }); return o; }
// Why one orientation does not go in one space. Returns null when it fits.
// The way it sits inside need not be the way it came through the door: if any way in works, it can turn once it is inside.
function whyNot(it, o, s, atDoor) {
  if (s.open && 'ECF'.includes(it.wx)) return { id: 'FIT-5', t: it.wx === 'E' ? 'It has to stay covered' : 'It has to stay cold' };
  if ('CF'.includes(it.wx) && !s.cold) return { id: 'FIT-5', t: 'It has to stay cold' };
  if (s.box) { if (o.l > s.L || o.w > s.W || o.h > s.H) return { id: 'FIT-2', t: 'Too big for the freezer chest' }; if (it.wt > CHEST.max) return { id: 'CAP-4', t: `Over the chest's ${CHEST.max} lb limit` }; return null; }
  const door = !s.open && (o.h > s.dH || o.w > s.dW), turned = door && !atDoor && turns(it).some(q => !whyNot(it, q, s, true));
  if (door && !turned && o.h > s.dH) return { id: 'FIT-1', t: `${o.h - s.dH} in too tall for the door` };
  if (door && !turned) return { id: 'FIT-1', t: `${o.w - s.dW} in too wide for the door` };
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
const RIGS = []; D.vehicles.filter(v => v.fuel !== 'Electric').forEach(v => // the electric semi hauls what other semis do, so it does not shape the board
   [null, ...D.trailers].forEach(t => { if (t && !v.hitch.toLowerCase().includes(t.hitch.toLowerCase())) return; if (!t && !v.L) return; const rm = t ? least(trailerLeft(v, t, 0, 0)).left : v.gvwr - v.curb - R.CAP.driver; if (rm > 300) RIGS.push({ v, t, room: rm, s: t ? trSpace(t) : vehSpace(v), stage: Math.max(v.stage, t ? t.stage : 1), mpg: v.mpg * (t ? t.keep : 1) }); }));
const rigC = {}; [1, 2, 3, 4, 5].forEach(n => rigC[n] = RIGS.filter(r => r.stage === n).sort((a, b) => a.v.wear + 4 / a.mpg - b.v.wear - 4 / b.mpg));
function goesOn(it, r) { if (r.room < it.wt) return false; if (chestOK(it) && !r.s.open) return true; return turns(it).some(o => !whyNot(it, o, r.s)); }
function smallest(it, from) { for (let n = from || 1; n <= 5; n++) for (const r of rigC[n]) if (goesOn(it, r)) return r; return null; }
const CHEAP = rigC[2].filter(q => q.v.price < R.JOB.cheap[0] && (!q.t || q.t.price < 6000));
const BYNEED = {}; for (const n in ITEM) (BYNEED[ITEM[n].need] = BYNEED[ITEM[n].need] || []).push(ITEM[n]);
// Kinds of listing put together from parts (makes.js). Each one is offered for the rig sizes its items usually need
const MADE = {}, made = (K, r) => { const m = K.make(r), short = m.short || m.name.split(', ')[0], hand = m.hand || K.hand || 'A', wx = m.wx || K.wx || 'E', up = t => t[0].toUpperCase() + t.slice(1); return { ...m, item: up(short), low: short, cat: m.cat || K.cat, wt: Math.max(5, rnd5(m.wt)), tip: !!m.tip, wx, hand, rar: 1, vars: [], fixed: true, gear: hand === 'P' ? 'Pallet jack' : hand === 'D' ? 'Loading dock' : gearFor(m.wt, m.L, hand), val: money(m.val) }; };
(root.MAKES || []).forEach((K, i) => { const n = {}, N = 48; for (let k = 0; k < N; k++) { const q = smallest(made(K, rng(i * 977 + k * 7919 + 5))); if (q) n[q.stage] = (n[q.stage] || 0) + 1; } for (const k in n) if (n[k] >= 3) (MADE[k] = MADE[k] || []).push({ K, w: K.w * n[k] / N }); });
const MARKET = { 1: 0.65, 2: 1.75, 3: 2.6, 4: 3.4, 5: 10.2 }, BASE = { 1: 76, 2: 120, 3: 200, 4: 450, 5: 3000 }, PREF = { 1: 240, 2: 450, 3: 750, 4: 1000, 5: 850 };
const cityW = names.map(n => CITY[n].size * region(n)[3]);
function title(it, v, r, to, cond, local, urgent) {
  const low = it.name.toLowerCase(); let a = it.fixed ? it.name : v + ' ' + low; if (!it.fixed) {
  for (const h of ['full load of ', 'box of ', 'crate of ', 'pallet of ', 'set of ', 'two pallets of ', 'three pallets of ', 'four pallets of ', 'six pallets of ', 'eight pallets of ', 'case of ', 'cooler of ', 'trunk of ', 'stack of ', 'board of ']) if (low.startsWith(h)) a = h + v + ' ' + low.slice(h.length);
  if (v.startsWith('with ')) a = low + ' ' + v;
  a = a.replace(' ac unit', ' AC unit').replace('mri ', 'MRI ').replace('x-ray', 'X-ray').replace('cnc', 'CNC').replace('screen tv', 'screen TV').replace(' utv', ' UTV').replace(/\batv\b/, 'ATV').replace('persian', 'Persian').replace('t-shirts', 'T-shirts').replace('christmas', 'Christmas').replace(/\bdj\b/, 'DJ').replace('3d printer', '3D printer'); }
  let end = ''; if (it.fixed && !it.short && a.includes(', ')) { const i = a.indexOf(', '); end = a.slice(i); a = a.slice(0, i); } if (end || it.short) cond = '';
  const A = a[0].toUpperCase() + a.slice(1), k = r();
  let t = k < 0.36 || end && k >= 0.48 && k < 0.54 ? A + end : k < 0.48 ? `Need ${a} moved` : k < 0.54 ? `${A}, ready to go` : k < 0.59 ? `Ride wanted: ${a}${end}` : k < 0.64 ? `Hauler needed: ${a}${end}` : k < 0.8 && !local ? `${A} to ${to.slice(0, -4)}${end}` : k < 0.85 && !local ? `${A}, headed for ${to.slice(0, -4)}` : cond ? `${A}, ${cond}` : A + end;
  return urgent ? 'URGENT: ' + t : t;
}
// Some customers only book drivers with enough finished deliveries. Better-paid jobs ask more often, and for more
function minDone(n, seed, pay, tier) { const r = rng(seed * 7 + n * 977 + 13), V = tier ? R.VET[tier] : pay >= R.VET.pay ? R.VET.top : null; if (V && r() < V[0]) return V[1][Math.floor(Math.pow(r(), 1.4) * V[1].length)]; if (tier) return 0; if (r() > (pay < 400 ? 0.06 : pay < 1000 ? 0.18 : 0.3)) return 0; const L = pay < 400 ? [3, 5] : pay < 1000 ? [5, 10, 15] : pay < 3000 ? [10, 25, 40] : [25, 50, 100]; return L[Math.floor(r() * L.length)]; }
/* ---------- PMT: oversize loads. Offices, waits and fees by state ---------- */
const hopC = {}; // states crossed between two neighboring cities, through states with no city stop if needed
function hop(a, b) { if (a === b) return [a]; const k = a + b; if (hopC[k]) return hopC[k]; const p = { [a]: null }, q = [a]; while (q.length) { const u = q.shift(); if (u === b) break; for (const v of D.adj[u]) if (p[v] === undefined) { p[v] = u; q.push(v); } } const o = [b]; while (p[o[0]]) o.unshift(p[o[0]]); return hopC[k] = o; }
const statesOn = p => { const o = [CITY[p[0]].st]; for (let i = 1; i < p.length; i++) for (const x of hop(CITY[p[i - 1]].st, CITY[p[i]].st)) if (!o.includes(x)) o.push(x); return o; };
// What one item makes the rig, given how it stands. null = legal without a permit
function overOf(S, o, gross) { const w = S.open ? o.w : 0, h = S.open ? o.h + S.deck : 0, k = { wide: w > R.PMT.wide, tall: h > R.PMT.tall, heavy: gross > R.PMT.heavy, w, h, gross, pilot: w > R.PMT.pilot }; return k.wide || k.tall || k.heavy ? k : null; }
// The way of standing that needs the least paperwork
function bestOver(it, S, gross) { let b, bv = Infinity; for (const o of turns(it)) if (!whyNot(it, o, S)) { const k = overOf(S, o, gross), v = k ? Math.max(0, k.w - R.PMT.wide) * 10 + Math.max(0, k.h - R.PMT.tall) + 1 : 0; if (v < bv) { bv = v; b = k; } } return b; }
const pilotCost = (k, mi) => k && k.pilot ? money(Math.max(R.PMT.pilotMin, mi * R.PMT.pilotMile)) : 0;
const rareItem = ([id, tier, name, cat, L, W, H, wt, val, frag, tip, wx, hand, text]) => { const x = { id, tier, name, cat, L, W, H, wt, val, frag, tip: !!tip, wx, hand, text, rar: 4, stack: false, vars: [''], gear: gearFor(wt, L, hand) }, g = smallest(x); x.need = g ? g.stage : 0; return x; };
const RARE = {}; // hauls with one fixed description. Once delivered they never come back
const KIND = {}; [...(root.RAREKINDS || []), ...(root.SHOWLOTS || [])].forEach(a => KIND[a[0]] = a);
// Any rare haul by its id. 'crate-4821' is number 4821 of the crate kind, and always comes out the same
const madeC = new Map();
function rareOf(id) {
  if (RARE[id]) return RARE[id]; if (madeC.has(id)) return madeC.get(id); const [k, num] = String(id).split('-'), K = KIND[k]; if (!K || !num) return null;
  const [, tier, cat, L, W, H, wt, val, frag, tip, wx, hand, names, texts] = K, r = rng(num * 7919 + 17); r();
  const u = r(), size = ([a, b]) => Math.round(a + (b - a) * clamp(u + uni(r, -0.25, 0.25), 0, 1));
  const x = rareItem([id, tier, say(r, names).replace(/ ,/g, ','), cat, size(L), size(W), size(H), rnd5(size(wt)), Math.round(size(val) / 500) * 500, frag, tip, wx, hand, say(r, texts)]); if (madeC.size > 500) madeC.clear(); madeC.set(id, x); return x;
}
function gearFor(wt, L, hand) { if (hand === 'R') return wt > 15000 ? 'Drives itself on' : wt > 1500 ? 'Electric winch' : 'Loading ramps'; return wt <= 75 ? 'Your own two hands' : wt <= 300 ? 'Hand dolly' : wt <= 700 && L <= 130 ? 'Appliance dolly' : wt <= 5000 ? 'Warehouse forklift' : wt <= 15000 ? 'Heavy forklift' : wt <= 20000 && L <= 300 ? 'Boom truck with operator' : 'Mobile crane with crew'; }
(root.RARE || []).forEach(a => RARE[a[0]] = rareItem(a));
// rid and at0 are set for rare listings: which one it is, and the city it starts in
const toC = {}; // where loads from each city tend to go, worked out once
function makeJob(n, seed, need, t, rid, at0) {
  const sp = rid ? rareOf(rid) : null, X = sp && R.RARE[sp.tier];
  const r = rng(seed * 7919 + n * 104729); r();
  let i0, it, rig, z, kinds;
  if (sp) { it = { ...sp }; rig = smallest(it); need = sp.need; } else for (let k = 0; k < 60; k++) {
    const mk = MADE[need]; if (mk && (kinds === undefined ? kinds = r() < R.JOB.made : kinds) && k < 40) { const K = pickW(r, mk, mk.map(x => x.w)).K; it = made(K, r); rig = smallest(it); if (rig && rig.stage === need) break; continue; }
    const pool = BYNEED[need]; i0 = pickW(r, pool, pool.map(i => [0, 10, 6, 3, 1.3][i.rar] * (i.cat === 'Home and Small Loads' ? 2 : 1)));
    z = r() + r() - 1; const s = 1 + 0.1 * z, fixed = 'PD'.includes(i0.hand), j = () => uni(r, 0.98, 1.02);
    it = { ...i0, L: fixed ? i0.L : Math.round(i0.L * s * j()), W: fixed ? i0.W : Math.round(i0.W * (1 + 0.06 * z) * j()), H: Math.round(i0.H * (1 + 0.06 * z) * j()), wt: Math.max(5, rnd5(i0.wt * Math.pow(s, 2.2) * uni(r, 0.93, 1.07))) };
    rig = smallest(it, need); if (rig && rig.stage === need) break;
  }
  if (!rig) return null;
  const goods = /Pallets|Food/.test(it.cat) || it.hand === 'D', ck = it.conds || Object.keys(D.cond).filter(c => !it.old || c !== 'New' && c !== 'Like new');
  const cond = sp ? 'One of a kind' : goods ? any(r, ['Sealed', 'Shrink-wrapped', 'Packed and labeled']) : pickW(r, ck, ck.map(c => D.cond[c][1]));
  const val = sp ? it.val : money(it.val * (goods ? 1 : D.cond[cond][0]) * uni(r, 0.75, 1.35));
  const fr = sp ? at0 : pickW(r, names, cityW), dist = tree(fr).d, local = !sp && r() < (need === 1 ? 0.12 : 0.04);
  let to = fr, mi = Math.round(uni(r, 6, 42));
  if (!local) { const k = fr + need; let q = toC[k]; if (!q) { const o = names.filter(c => c !== fr); q = toC[k] = [o, o.map(c => CITY[c].size / dist[c] * Math.exp(-Math.pow(Math.log(dist[c] / PREF[need]), 2) / 1.125))]; } to = pickW(r, ...q); mi = dist[to]; }
  const cu = pickW(r, D.cust, D.cust.map(c => c[1])), who = firstName(r()) + ' ' + any(r, 'ABCDEFGHJKLMNPRSTW'.split('')) + '.';
  const g = D.gear[it.gear] || [0, 0, 0]; let gear = 0; if (g[1]) for (const c of [fr, to]) gear += ((g[0] + g[1]) / 2 + g[2]) * region(c)[2]; gear = money(gear);
  const payer = !gear ? 'none' : sp ? 'customer' : pickW(r, ['you', 'customer', 'split'], gear < 900 ? [5, 3, 2] : [2, 7, 1.5]), yours = payer === 'you' ? gear : payer === 'split' ? gear / 2 : 0;
  const drive = mi / 62, legal = drive + 10 * Math.floor(drive / 11), urg = sp ? 0 : it.name === 'Wedding cake' ? 3 : pickW(r, [0, 1, 2, 3], [4, 6, 2.2, cu[0] === 'Rushed event planner' ? 8 : 1]);
  const ov = bestOver(it, rig.s, rig.v.curb + R.CAP.driver + (rig.t ? rig.t.empty : 0) + it.wt), sts = ov ? statesOn(path(fr, to)) : [];
  const days = Math.max(1, Math.ceil(legal / 24 * [3.2, 2, 1.35, 1.05][urg] + [5, 2, 0.8, 0.5][urg])) + (ov ? Math.ceil(Math.max(...sts.map(x => D.office[x][1] + D.office[x][2])) + 1 + drive / 11 * 0.7) : 0);
  const s = rig.s, share = Math.min(1, Math.max(it.wt / rig.room, it.L * it.W / (s.L * s.W)));
  let pay = BASE[need] * (0.55 + 0.45 * share) + mi * MARKET[need] * (0.38 + 0.62 * share);
  if (!sp && need === 2 && CHEAP.some(q => goesOn(it, q))) pay *= R.JOB.cheap[1]; // work the cheapest rigs can also do pays less
  if (need > 2 && !rig.s.open && !COLD(it.wx)) pay *= R.JOB.covered; // big covered space is harder to find
  if (mi < 60) pay *= 1.15;
  pay *= (1 + 0.07 * (it.frag - 1)) * [0.93, 1, 1.15, 1.38][urg] * cu[6] * [0, 1, 1.04, 1.1, 1.18][it.rar] * (0.93 + 0.07 * region(fr)[3]);
  pay += Math.min(val * 0.012, 900); if (COLD(it.wx)) pay *= 1.13;
  pay *= clamp(Math.exp(-0.04 + (need < 4 ? 0.29 : 0.2) * norm(r)), 0.5, 1.9); if (sp) pay = Math.max(X.min * uni(r, 1, 1.25), pay * X.x); pay = money(pay + yours * pickW(r, [1.08, 0.7, 0], [7, 2.5, 0.5]));
  if (ov) pay = money(pay + (sts.reduce((a, x) => a + D.office[x][0], 0) * (ov.heavy ? 2 : 1) + pilotCost(ov, mi)) * (sp ? 1.1 : pickW(r, [1.1, 0.8, 0], [20, 1.5, 0.2])));
  let tw = ''; if (!sp && r() < 0.45) { const o = D.tw.filter(x => x[2] === 'Cold loads' ? COLD(it.wx) : D.only[x[0]] ? D.only[x[0]].includes(it.like || it.name) : (x[2] === 'Any' || x[2] === it.cat) && !(x[0] === 'Third-floor walk-up' && (it.wt > 500 || it.hand === 'R'))); tw = pickW(r, o, o.map(x => x[3] * (x[2] === 'Any' ? 1 : 1.8)))[0]; }
  const real = { L: it.L, W: it.W, H: it.H, wt: it.wt }; let wrong = false;
  if (tw === 'Bigger than listed') { const k = uni(r, 1.1, 1.25); wrong = true; real.H = Math.round(it.H * k); if (!'PD'.includes(it.hand)) { real.L = Math.round(it.L * k); real.W = Math.round(it.W * (1 + (k - 1) * 0.6)); } }
  if (tw === 'Heavier than listed') { wrong = true; real.wt = rnd5(it.wt * uni(r, 1.15, 1.35)); }
  const exp = sp ? uni(r, 40, 80) : urg === 3 ? any(r, [3, 4, 6, 8]) : any(r, [4, 6, 8, 12, 18, 24, 36, 48, 72]);
  let desc = sp ? sp.text : say(r, D.reason[it.cat]); const tone = !sp && root.VOICE && (goods ? !/parent|first-timer|Collector|grandparent/.test(cu[0]) : cu[0] !== 'Business account' || need > 2) && !(urg === 3 && cu[0] === 'Easygoing regular') && r() < 0.55; if (!sp && !tone && r() < 0.6) desc += ' ' + say(r, D.reason.Any); if (!sp && it.wx === 'E' && r() < 0.5) desc += any(r, [' Must stay dry.', ' Enclosed only, please.', ' No open trailers.']);
  if (tone) desc += ' ' + say(r, root.VOICE[cu[0]]); // in their own voice
  if (!sp && desc.length > 190) desc = desc.slice(0, 190).replace(/[^.?!]*$/, '');
  if (!sp && /parent|Chaos|Easy|Reseller/.test(cu[0]) && r() < 0.22) desc = desc.toLowerCase().replace(/[.]$/, ''); // some people never touch the shift key
  const hist = Math.floor(uni(r, 0, 14)), wrongRate = { Scammer: 0.3, 'Chaos agent': 0.35, Reseller: 0.2 }[cu[0]] || (wrong ? 0.18 : 0.05);
  let bad = 0; for (let k = 0; k < hist; k++) if (r() < wrongRate) bad++;
  const cd = sp || cond.startsWith('Unknown') || goods ? '' : cond.split(',')[0].toLowerCase();
  return { n, need, ...(sp ? { rare: sp.tier, rid } : {}), title: sp ? it.name : title(it, any(r, it.vars), r, to, cd, local, urg === 3), desc, item: it.item || it.name, ...(it.low ? { low: it.low, key: it.key } : {}), cat: it.cat, L: it.L, W: it.W, H: it.H, wt: it.wt, tip: it.tip, wx: it.wx, frag: it.frag, cond, val,
    from: fr, to, mi, gear: it.gear, gearCost: gear, payer, yours, pay, days, post: Math.round(t), urg, burn: Math.round(3.4 / rig.v.mpg * 1000) / 1000, exp: t + exp * 60, minr: sp ? X.minr : val < 6000 && it.frag < 5 && it.rar < 3 ? 0 : val < 20000 || need === 1 ? 3.5 : val < 80000 ? 4.2 : 4.6, minj: minDone(n, seed, pay, sp ? sp.tier : 0),
    who, cust: cu[0], hist, bad, tw, real, wrong, prior: cu[8] };
}
const CUST = {}; D.cust.forEach(c => CUST[c[0]] = { name: c[0], strict: c[2], honest: c[3], patience: c[4], haggle: c[5] / 100, style: c[7] });

/* ---------- career ---------- */
// one number in, one first name out, with common ones coming up more
function firstName(u) { const l = u < 0.5 ? root.NAMES.f : root.NAMES.m; return l[Math.floor(Math.pow(u * 2 % 1, 1.3) * l.length)]; }
// a realistic full name, with common ones coming up more
function personName(sex) { const p = l => l[Math.floor(Math.pow(Math.random(), 1.3) * l.length)]; return `${p(root.NAMES[sex] || root.NAMES.f)} ${p(root.NAMES.last)}`; }
function start(name, city, seed) {
  seed = seed || Math.floor(Math.random() * 1e6) + 1;
  const s = { v: R.VERSION, seed, r: seed, name, t: R.CLK.startHour * 60, cash: R.MON.start, city, veh: 'Old cargo van', cond: 82, fuel: 22, odo: 148200, trailer: null, ups: {}, energy: 100, pace: 'normal',
    jobs: [], reviews: [], board: [], nextJob: 1, trip: null, loan: 0, week: 0, sinceEvt: 0, totals: { jobs: 0, earned: 0, miles: 0 }, log: [], ev: null, driven: false, reg: false, cdl: false, drove: 0 };
  fillBoard(s, true); log(s, 'JOB-1', `Career started in ${city} with $${s.cash}`); if (root.CONTRACT) root.CONTRACT.book(s); if (root.WORLD) root.WORLD.tick(s); return s;
}
const roll = s => { const f = rng(s.r); const x = f(); s.r = (s.r * 1103515245 + 12345) & 0x7fffffff; return (x + f()) % 1; };
function log(s, id, text) { s.log.push([Math.round(s.t), id, text]); if (s.log.length > 300) s.log.shift(); }
// The game show's running total: everything earned and spent counts, except borrowing and buying or selling vehicles and trailers
const TALLY = { DROP: 'pay', WL: 'pay', FUEL: 'fuel', RENT: 'rent', SLP: 'motel', GEAR: 'gear', ORD: 'gear', PMT: 'permits', LAW: 'permits', CARE: 'supplies', UPG: 'supplies', EVT: 'road', WEAR: 'repairs', CLUB: 'bills', MON: 'bills', SHOW: 'fees' }, NOTALLY = ['MON-2', 'MON-4', 'MON-5', 'UPG-3', 'SHOW-9'];
function tally(s, amt, id) { const k = TALLY[id.split('-')[0]]; if (k && !NOTALLY.includes(id)) s.show.led[k] = (s.show.led[k] || 0) + amt; }
function cash(s, amt, id, why) { amt = Math.round(amt); if (!amt) return; s.cash += amt; if (s.show) tally(s, amt, id); log(s, id, `${why}: ${amt < 0 ? '-' : '+'}$${Math.abs(amt).toLocaleString('en-US')}`); }
// board entries are [job number, needed stage, time posted]; the job itself is rebuilt from its number
// A new rare listing starts within reach of you, and leans toward ones your rig can take. The last 24 shown do not come straight back
function rareFits(s, it) { const V = veh(s), T = trl(s); return spaces(s).some(S => it.wt <= (S.box ? CHEST.max : S.id === 'trailer' ? least(trailerLeft(V, T, 0, 0)).left : V.gvwr - V.curb - R.CAP.driver) && turns(it).some(o => !whyNot(it, o, S))); }
function fillRare(s) {
  const N = s.rareAt = s.rareAt || { 1: s.t, 2: s.t };
  for (const k of [1, 2]) { const X = R.RARE[k];
    while (s.t >= N[k]) {
      const n = s.nextJob++, r = rng(s.seed * 13 + n * 7717), at = N[k]; N[k] = at + uni(r, X.gap[0], X.gap[1]) * 60;
      const up = s.board.filter(b => b[3] && rareOf(b[3]).tier === k).map(b => b[3]); if (up.length >= X.max) { N[k] = Math.max(N[k], s.t + 60); continue; }
      // half the time a haul you have never done, otherwise a fresh one from the kinds, so there is always something new
      const gone = id => (s.found || {})[id] || up.includes(id) || s.jobs.some(j => j.rid === id) || (s.shown || []).includes(id), set = Object.values(RARE).filter(x => x.tier === k && x.need && !gone(x.id)), made = Object.values(KIND).filter(a => a[1] === k).map(a => rareOf(`${a[0]}-${1 + Math.floor(r() * 1e6)}`)).filter(x => x && x.need && !gone(x.id) && !up.some(q => q.split('-')[0] === x.id.split('-')[0]));
      const fits = L => L.some(x => rareFits(s, x)), pool = r() < 0.5 && fits(set) ? set : made.length ? made : set; if (!pool.length) continue;
      const g = rigStage(s), it = pickW(r, pool, pool.map(x => rareFits(s, x) ? 6 : x.need <= g + 1 ? 1 : 0.3)), near = names.filter(c => miles(here(s), c) <= R.RARE.near), b = [n, it.need, Math.round(at), it.id, pickW(r, near, near.map(c => CITY[c].size))]; s.shown = [...(s.shown || []), it.id].slice(-24); if (jobOf(s, b).exp > s.t) s.board.push(b);
    } }
}
function fillBoard(s, first) {
  s.board = s.board.filter(b => { const j = jobOf(s, b); return j && j.exp > s.t; }); if (s.board.length >= R.JOB.board) return fillRare(s);
  // the same item is held to a few listings across the country and one in each city, so the board stays varied. Sizes with fewer kinds of item allow more
  const mix = R.JOB.mix[rigStage(s)], cap = n => Math.max(R.JOB.same, Math.ceil(R.JOB.board * mix[n - 1] / 100 / BYNEED[n].length * 1.8)), caps = [0, 1, 2, 3, 4, 5].map(n => n && cap(n));
  const many = {}, spot = {}, kOf = j => j.key || j.item; for (const b of s.board) { const j = jobOf(s, b); many[kOf(j)] = (many[kOf(j)] || 0) + 1; spot[kOf(j) + j.from] = 1; }
  const since = Math.min(s.fillAt || s.t, s.t); let skip = 0, held = 0; while (s.board.length < R.JOB.board) { const n = s.nextJob++, r = rng(s.seed + n * 31), roll5 = pickW(r, [1, 2, 3, 4, 5], mix), need = held || roll5, at = Math.round(first ? s.t - Math.pow(r(), 2) * R.LIFE.back * 1440 : uni(r, since, s.t)), b = [n, need, at], j = jobOf(s, b); if (!j || j.exp <= s.t) continue;
    if (skip < 5 && (many[kOf(j)] >= caps[need] || spot[kOf(j) + j.from])) { skip++; held = need; continue; } skip = held = 0; s.board.push(b); many[kOf(j)] = (many[kOf(j)] || 0) + 1; spot[kOf(j) + j.from] = 1; }
  s.fillAt = Math.round(s.t); fillRare(s);
}
// JOB-2: a listing stays up until some driver takes it. The better it pays for the hours, the sooner that is. When nobody wants it the
// customer may raise the pay now and then, and in the end gives up. All of it follows from the job number, so nothing extra is saved.
// Gives the price changes as [time, new pay], when it goes, and whether somebody took it
const worthOf = (j, pay) => { const mi = j.mi + (j.need < 3 ? 60 : 100); return (pay - j.yours - mi * j.burn) / (mi / 60 + 2.5) / R.LIFE.rate[j.need]; };
function lifeOf(j, seed) {
  const L = R.LIFE, r = rng(seed * 7877 + j.n * 15731 + 3), r2 = rng(seed * 6271 + j.n * 9973 + 5); r(); r2(); let drops = r2() < (/Bargain|Reseller/.test(j.cust) ? L.haggler : L.down) ? 1 + Math.floor(r2() * 2) : 0; const u = j.urg, quit = j.post + uni(r, ...(COLD(j.wx) && u < 3 ? L.cold : L.quit[u])) * 60, ups = []; let firm = r() < L.firm;
  let left = -Math.log(1 - r()), t = j.post, pay = j.pay; for (;;) {
    const x = worthOf(j, pay), per = clamp(x > 0 ? Math.pow(x, L.pow) : 0, L.slow, L.fast) * L.rush[u] * (j.minr > 4 ? 0.7 : 1) / (L.hours * 60), gone = t + left / per, cut = drops > 0 && x > L.dear, next = cut ? t + uni(r2, ...L.wait[u]) * 60 : !firm && x < L.fair && ups.length < L.most ? t + uni(r, ...L.wait[u]) * 60 : Infinity;
    if (Math.min(gone, quit) <= next) return { ups, gone: Math.round(Math.min(gone, quit)), took: gone < quit };
    left -= (next - t) * per; t = next; if (cut) { drops--; firm = true; const p = money(pay * (1 - uni(r2, ...L.off))); if (p < pay) ups.push([Math.round(t), pay = p]); continue; } const p = Math.min(money(pay * (1 + uni(r, ...L.up))), money(j.pay * L.cap)); if (p > pay) ups.push([Math.round(t), pay = p]); else firm = true; }
}
// A bigger rig makes room on the board for bigger work straight away
function freshBoard(s, was) { if (rigStage(s) <= was) return; s.board = s.board.filter((b, i) => b[3] || i % 5 < 2); fillBoard(s, true); }
const jobC = new Map();
function jobOf(s, b) { const k = s.seed + ':' + b[0] + ':' + b[1] + ':' + b[2] + ':' + (b[3] || ''); let j = jobC.get(k); if (!j) { j = makeJob(b[0], s.seed, b[1], b[2], b[3], b[4]); if (jobC.size > 6000) jobC.clear(); if (j && !j.rare) { const l = lifeOf(j, s.seed); j.exp = l.gone; if (l.ups.length) { j.ups = l.ups; j.first = j.pay; } } jobC.set(k, j); }
  if (j && j.ups) { let p = j.first, was = 0, at = 0; for (const u of j.ups) if (u[0] <= s.t) { was = p; p = u[1]; at = u[0]; } j.pay = p; j.was = was; j.wasAt = at; } return j; }

/* rating */
function rating(s) { const n = s.reviews.length; if (!n) return 0; let a = 0, b = 0; s.reviews.forEach((x, i) => { const w = R.RAT.floor + (1 - R.RAT.floor) * Math.pow(R.RAT.fade, n - 1 - i); a += w * x.stars; b += w; }); return a / b; }
const isNew = s => s.reviews.length < R.RAT.newUntil;
const lowRating = (s, j) => j.minr > 0 && (isNew(s) || rating(s) < j.minr), fewDone = (s, j) => (j.minj || 0) > s.totals.jobs, rareLock = (s, j) => (j.rare || 0) > tier(s), locked = (s, j) => rareLock(s, j) || lowRating(s, j) || fewDone(s, j);
const tier = s => s.sub ? R.SUBS[s.sub.tier].rank : 0, maxJobs = s => tier(s) ? R.plusJobs : R.JOB.maxBooked;
// rough profit: pay minus fuel for the drive there and the haul, and your share of the equipment. Wear, food and sleep are left out
function estimate(s, j, dead) { const mi = dead + j.mi, fuel = mi / mpg(s) * fuelPrice(here(s), veh(s).fuel, s.t), hrs = mi / R.PACE.normal.mph, pp = j.pmt ? null : permitPlan(s, j), paper = pp ? pp.cost : 0, gear = myCost(s, j), net = j.pay - fuel - gear - paper; return { mi, fuel, gear, paper, net, hrs, rate: net / (hrs + 1) }; }

/* gear you own that replaces rented equipment */
const OWN = { adolly: 'Appliance dolly', ramps: 'Loading ramps', pjack: 'Pallet jack', forklift: 'Warehouse forklift' };
const ownGear = s => [...R.ORD.owned, ...Object.keys(OWN).filter(k => s.ups[k] && (k !== 'forklift' || kind(veh(s)) === 'truck')).map(k => OWN[k]), ...(s.ups.gate ? ['Liftgate'] : [])];
const covered = (s, j) => { const w = (j.real || j).wt; return ownGear(s).some(g => g === j.gear || R.ORD.lifts[g] >= w && R.ORD.lifts[j.gear] !== undefined && j.gear !== 'Mobile crane with crew' || R.ORD.lifts[g] >= w && j.gear === 'Pallet jack'); };
const myCost = (s, j) => j.yours && !covered(s, j) ? j.yours : 0;

/* rig */
const rigStage = s => Math.max(veh(s).stage, s.trailer ? trl(s).stage : 1); // bigger rigs are shown more bigger jobs
const WIDE = Object.fromEntries(D.vehicles.filter(v => /bus/.test(v.name)).map(v => [v.name, { ...v, dW: R.DOORS.w }])); // UPG-4: the same bus with wide rear doors
// the vehicle as it is now, with wide doors, a bigger tank or an extra battery pack
const MODS = {}, veh = s => { const v = (s.ups.doors && WIDE[s.veh]) || D.vehicles.find(v => v.name === s.veh), x = s.ups.tank ? R.GEAR.tank : s.ups.pack ? R.GEAR.pack : 1; if (x === 1) return v; const k = `${s.veh}|${!!s.ups.doors}|${x}`; return MODS[k] || (MODS[k] = { ...v, tank: Math.round(v.tank * x) }); }, trl = s => s.trailer ? D.trailers.find(t => t.name === s.trailer) : null;
function spaces(s) { const o = [vehSpace(veh(s))].filter(Boolean); if (s.trailer) o.push(trSpace(trl(s))); if (s.ups.chest) o.push(chestSpace()); return o; }
const aboard = s => s.jobs.filter(j => j.at && !j.out); // out = already unloaded, waiting for the customer to sign off
const size = j => ({ ...j, ...(j.at || j.measured ? j.real : {}) }), dims = j => ({ L: j.real.L, W: j.real.W, H: j.real.H, wt: j.real.wt, tip: j.tip, wx: j.wx });
function weights(s) { let v = s.ups.chest ? CHEST.empty : 0, t = 0; aboard(s).forEach(j => { if (j.at.sp === 'trailer') t += j.real.wt; else v += j.real.wt; }); return { v, t }; }
function load(s) {
  const V = veh(s), T = trl(s), w = weights(s), pay = V.gvwr - V.curb - R.CAP.driver, hitch = T ? T.share * (T.empty + w.t) : 0;
  const vanLeft = Math.min(pay - w.v - hitch, V.gcwr - V.curb - R.CAP.driver - w.v - (T ? T.empty + w.t : 0));
  const pv = (w.v + hitch) / pay; let pt = 0, tl = null; if (T) { tl = least(trailerLeft(V, T, w.v, w.t)); pt = w.t ? w.t / Math.max(1, w.t + tl.left) : 0; if (tl.left < 0) pt = 1 - tl.left / Math.max(500, w.t); }
  const pct = Math.max(pv, pt), band = R.CAP.bands.find(b => pct <= b[0]);
  return { pct, vanLeft, trLeft: tl ? tl.left : null, trWhy: tl ? tl.t : '', wear: band[1] * V.wear / 0.15, brk: band[2] * R.REL[V.rel], vanCargo: w.v, trCargo: w.t };
}
/* ---------- LAW: licenses and legal driving hours ---------- */
// 0 = nothing needed, 1 = federal registration, 2 = commercial license
const rigLaw = (v, t) => { const c = v.gvwr + (t ? t.gvwr : 0); return v.gvwr > R.LAW.cdl.over || t && t.gvwr > R.LAW.cdl.trailer && c > R.LAW.cdl.over ? 2 : c > R.LAW.reg.over ? 1 : 0; };
const lawful = s => rigLaw(veh(s), trl(s)) > 0;
const lawNo = (s, v, t) => { const n = rigLaw(v, t); return n && !s.reg && !s.show ? `You need a ${R.LAW.reg.name.toLowerCase()} first` : n === 2 && !s.cdl ? `You need a ${R.LAW.cdl.name.toLowerCase()} first` : ''; };
function applyReg(s) { if (s.reg || s.regDue) return ''; if (s.cash < R.LAW.reg.price) return 'Not enough cash'; const [a, b] = R.LAW.reg.days, d = a + Math.floor(roll(s) * (b - a + 1)); s.regDue = s.t + d * 1440; cash(s, -R.LAW.reg.price, 'LAW-1', 'Applied for federal registration'); return ''; }
const cdlNo = s => !s.reg ? 'Get your federal registration first' : s.totals.jobs < R.LAW.cdl.jobs ? `Finish ${R.LAW.cdl.jobs} deliveries first. You have ${s.totals.jobs}` : isNew(s) || rating(s) < R.LAW.cdl.rating ? `You need a ${R.LAW.cdl.rating.toFixed(1)} rating` : s.trip ? 'Park in a city first' : s.cash < R.LAW.cdl.price ? 'Not enough cash' : '';
function getCdl(s) { if (s.cdl) return ''; const no = cdlNo(s); if (no) return no; cash(s, -R.LAW.cdl.price, 'LAW-2', 'Commercial license course and road test'); pass(s, R.LAW.cdl.days * 1440, 'LAW-2', 'Commercial license course'); s.energy = 100; s.drove = 0; s.cdl = true; log(s, 'LAW-2', 'Passed. You hold a commercial license'); return ''; }
const hoursLeft = s => lawful(s) ? Math.max(0, R.LAW.hours - (s.drove || 0)) / (isAuto(s) ? R.AUTO.hours : 1) : null;

/* ---------- PMT: permits for a booked job ---------- */
// What this job needs on your rig. Before loading it goes by the listing, or by your own measurements
function permitOf(s, j) {
  const V = veh(s), T = trl(s), w = weights(s), base = V.curb + R.CAP.driver + (T ? T.empty : 0) + w.v + w.t;
  if (j.at) { const S = spaces(s).find(k => k.id === j.at.sp); return S && !S.box ? overOf(S, j.at, base) : null; }
  const z = size(j), it = { L: z.L, W: z.W, H: z.H, wt: z.wt, tip: j.tip, wx: j.wx }; let best, any1 = false;
  for (const S of spaces(s)) { if (S.box || !turns(it).some(o => !whyNot(it, o, S))) continue; const k = bestOver(it, S, base + it.wt); if (!any1 || !k) { best = k; any1 = true; } if (!k) return null; }
  if (any1) return best; const g = smallest(it, 1); return g ? bestOver(it, g.s, g.v.curb + R.CAP.driver + (g.t ? g.t.empty : 0) + it.wt) || null : null;
}
// Each office rerolls its backlog every game week: 0 normal, half its swing when busy, all of it when backed up
function office(s, st) { const o = D.office[st], x = rng(s.seed + Math.floor(s.t / 10080) * 131 + st.charCodeAt(0) * 977 + st.charCodeAt(1) * 31)(), b = x < 0.6 ? 0 : x < 0.85 ? 1 : 2; return { st, fee: o[0], days: o[1] + o[2] * b / 2, state: ['Normal', 'Busy', 'Backed up'][b] }; }
function permitPlan(s, j, rush) {
  const k = permitOf(s, j); if (!k) return null; const off = statesOn(path(j.from, j.to)).map(x => office(s, x)), fee = off.reduce((a, o) => a + o.fee, 0) * (k.heavy ? 2 : 1), can = !off.some(o => o.state === 'Backed up'), wait = Math.max(...off.map(o => o.days)), pilot = pilotCost(k, j.mi);
  return { k, off, sts: off.map(o => o.st), fee: fee * (rush ? 2 : 1), wait: rush ? wait / 2 : wait, pilot, cost: fee * (rush ? 2 : 1) + pilot, canRush: can };
}
const covers = (p, k) => p.w >= k.w - 1 && p.h >= k.h - 1 && (p.heavy || !k.heavy);
// '' = none needed, or 'missing', 'waiting', 'ready', or 'wrong' when the load is bigger than the permit says
function permitState(s, j) { const k = permitOf(s, j), p = j.pmt; if (!k) return ''; return !p ? 'missing' : !covers(p, k) ? 'wrong' : p.ready > s.t ? 'waiting' : 'ready'; }
function getPermit(s, j, rush) {
  const p = permitPlan(s, j, rush), st = permitState(s, j); if (!p || st === 'waiting' || st === 'ready') return ''; if (rush && !p.canRush) return 'Rush service is not offered while an office is backed up'; const cost = p.cost - (j.pmt ? Math.min(p.pilot, j.pmt.pilot) : 0); if (s.cash < cost) return 'Not enough cash';
  j.pmt = { sts: p.sts, ready: Math.round(s.t + p.wait * 1440), w: Math.ceil(p.k.w), h: Math.ceil(p.k.h), heavy: p.k.heavy, pilot: p.pilot, paid: (j.pmt ? j.pmt.paid : 0) + cost }; cash(s, -cost, 'PMT-1', `Permits for J${j.n}, ${p.sts.length} state${p.sts.length > 1 ? 's' : ''}${p.pilot ? ' and a pilot car' : ''}`); return '';
}
function waitPermit(s, j) { if (!j.pmt || s.trip) return; const m = j.pmt.ready - s.t; if (m <= 0) return; pass(s, m, 'PMT-2', `Waited for the permits for J${j.n}`); if (m >= 600) { s.drove = 0; } const to = bed(s).to; s.energy = Math.max(s.energy, Math.min(to, s.energy + to * m / 60 / bed(s).hours)); }
const oversize = s => aboard(s).filter(j => j.at.sp !== 'chest' && permitOf(s, j));
// States on this drive that an oversize item on board has no permit for
function unpermitted(s, p) { const sts = statesOn(p); return [...new Set(oversize(s).flatMap(j => { const ok = permitState(s, j) === 'ready'; return sts.filter(x => !ok || !j.pmt.sts.includes(x)); }))]; }
const daylight = s => hour(s) >= R.PMT.dawn && hour(s) < R.PMT.dusk;
function parkNight(s) { const h = (24 + R.PMT.dawn - hour(s)) % 24, to = bed(s).to; if (h <= 0) return; pass(s, h * 60 + 0.01, 'PMT-3', 'Parked until daylight'); s.energy = Math.max(s.energy, Math.min(to, s.energy + to * h / bed(s).hours)); if (h >= bed(s).hours) s.naps = 0; if (h > 9.9) s.drove = 0; }
const legNow = s => s.trip.path.slice(s.trip.i, s.trip.i + 2);
const caughtRisk = s => s.trip && oversize(s).length && unpermitted(s, legNow(s)).length ? R.PMT.catch : 0;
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
// Everything on the straight line between a floor area and the door, including what blocks those items in turn.
function straightOut(rest, box) {
  const out = [], look = [box]; while (look.length) { const a = look.pop(); rest.forEach(b => { if (!b.chest && !out.includes(b) && b.x < a.x && b.y < a.y + a.w && a.y < b.y + b.w) { out.push(b); look.push(b); } }); } return out;
}
// ORD-10: can this box get from where it stands to the door past these others, sliding any way and turning on the floor? Nothing overlaps on the way, and a turn needs R.ORD.room inches to spare.
// A search over where its middle is and how far it is turned (steps of 15 degrees), heading for the door first. The places tried include every exact fit against a wall or another item
const ways = new Map();
function wayOut(S, box, B) {
  const key = [S.id, S.L, S.W, S.dW, S.open, box.x, box.y, box.l, box.w, ...B.map(b => [b.x, b.y, b.l, b.w].join())].join('|'), had = ways.get(key); if (had !== undefined) return had; if (ways.size > 5000) ways.clear();
  const N = 12, L = Math.max(S.L, box.x + box.l), W = Math.max(S.W, box.y + box.w), a = box.l / 2, b = box.w / 2, gap = R.ORD.room, eps = 0.01, T = Array.from({ length: N }, (_, k) => { const f = k * Math.PI / N, c = Math.abs(Math.cos(f)) < 1e-9 ? 0 : Math.cos(f), n = k ? Math.sin(f) : 0; return { c, n, hx: a * Math.abs(c) + b * n, hy: a * n + b * Math.abs(c), flat: !c || !n }; });
  const axis = (at, max, sides, step) => { const v = new Set([at]); for (let q = at % step; q <= max; q += step) v.add(q); sides.forEach(e => [a, b].forEach(h => { v.add(e - h); v.add(e + h); })); return [...v].filter(q => q >= 0 && q <= max).sort((p, q) => p - q); };
  const X = axis(box.x + a, L, [0, L, ...B.flatMap(q => [q.x, q.x + q.l])], Math.max(2, Math.ceil(L / 100))), Y = axis(box.y + b, W, [0, W, ...B.flatMap(q => [q.y, q.y + q.w])], 2), nx = X.length, ny = Y.length;
  const O = B.map(q => ({ x: q.x + q.l / 2, y: q.y + q.w / 2, a: q.l / 2, b: q.w / 2 })), room = Math.min(box.l, box.w) > S.dW;
  const free = (i, k, t) => {
    const x = X[i], y = Y[k], { c, n, hx, hy, flat } = T[t], g = flat ? 0 : gap; if (x - hx < g - eps || x + hx > L - g + eps || y - hy < g - eps || y + hy > W - g + eps) return false;
    return !O.some(q => { const dx = Math.abs(x - q.x), dy = Math.abs(y - q.y); if (dx >= hx + q.a + g - eps || dy >= hy + q.b + g - eps) return false; if (flat) return true; const ux = x - q.x, uy = y - q.y; return Math.abs(ux * c + uy * n) < a + q.a * Math.abs(c) + q.b * n + g && Math.abs(uy * c - ux * n) < b + q.a * n + q.b * Math.abs(c) + g; });
  };
  const seen = new Uint8Array(nx * ny * N), piles = Array.from({ length: nx }, () => []); let low = X.indexOf(box.x + a), ok = false; const add = (i, k, t) => { const id = (i * ny + k) * N + t; if (seen[id]) return; seen[id] = 1; if (free(i, k, t)) { piles[i].push(id); if (i < low) low = i; } };
  add(low, Y.indexOf(box.y + b), 0);
  while (low < nx) { const id = piles[low].pop(); if (id === undefined) { low++; continue; } const t = id % N, r = (id - t) / N, k = r % ny, i = (r - k) / ny; if (T[t].flat && X[i] - T[t].hx <= eps && (room || 2 * T[t].hy <= S.dW + eps)) { ok = true; break; }
    if (k) add(i, k - 1, t); if (k < ny - 1) add(i, k + 1, t); add(i, k, (t + 1) % N); add(i, k, (t + N - 1) % N); if (i < nx - 1) add(i + 1, k, t); if (i) add(i - 1, k, t); }
  ways.set(key, ok); return ok;
}
// What really has to move: nothing if there is a way around, or else as few of the items on the straight line as will do
function mustMove(S, rest, box) {
  const line = straightOut(rest, box); if (!line.length || !S || S.box || wayOut(S, box, rest)) return []; let out = line;
  for (const b of [...line].sort((p, q) => q.x - p.x)) { const less = out.filter(q => q !== b); if (less.length && wayOut(S, box, rest.filter(q => !less.includes(q)))) out = less; }
  // and those have to get out too, one after another. If they cannot, clear the whole line
  let left = out, now = rest; while (left.length) { const b = left.find(q => wayOut(S, q, now.filter(z => z !== q).concat({ ...box }))); if (!b) return line; left = left.filter(q => q !== b); now = now.filter(q => q !== b); } return out;
}
// off = says which items are off the floor already
function inTheWay(s, sp, box, skip, quick, off) {
  const rest = blocks(s, sp, skip).filter(b => !off || !b.j || !off(b.j)); return (quick || box === s.ups.chest ? straightOut(rest, box) : mustMove(spaces(s).find(k => k.id === sp), rest, box)).map(b => b.j).sort((a, b) => a.at.x - b.at.x);
}
// j is being taken out from where it sits (no p), or put in at p. Returns the items to move, time, rentals and cost.
// Equipment you can use for free in this city: what sits at your pickups and drop-offs here, and anything already used or rented since you arrived
function gearHere(s) { if (s.trip) return []; const o = s.kit && s.kit.city === s.city ? [...s.kit.g] : []; s.jobs.forEach(j => { if (canDrop(s, j) || (canPick(s, j) && (!j.yours || j.geared))) o.push(j.gear); }); return [...new Set(o)].filter(g => g && !ownGear(s).includes(g)); }
function keepGear(s, list) { if (!s.kit || s.kit.city !== s.city) s.kit = { city: s.city, g: [] }; list.forEach(g => { if (!s.kit.g.includes(g)) s.kit.g.push(g); }); }
// time and rentals to handle these items once, given what is already on hand
function handling(s, items, have) {
  const rent = []; let min = 0, cost = 0; const does = (g, k) => g === k.gear || (R.ORD.lifts[g] >= k.real.wt && k.gear !== 'Piano board and helper');
  // strongest equipment first, so one forklift rental also covers the lighter items
  [...items].sort((a, b) => (R.ORD.lifts[b.gear] || 0) - (R.ORD.lifts[a.gear] || 0)).forEach(k => { min += R.ORD.min[k.gear] || 45; if (have.some(g => does(g, k))) return; const g = D.gear[k.gear] || [0, 0, 0], c = rnd5(((g[0] + g[1]) / 2 + g[2]) * region(here(s))[2]); have.push(k.gear); if (c) { rent.push(k.gear); cost += c; } });
  return { items, min, cost, rent };
}
function knocks(s, m) { m.items.forEach(k => { if (roll(s) < R.ORD.knock * R.DMG.frag[k.frag] * wrapOf(k).x) { bump(s, k, uni(() => roll(s), 1, 4), 'Moving it around'); (m.hurt = m.hurt || []).push(k); log(s, 'ORD-4', `J${k.n} took a knock while being moved. Damage ${k.dmg.toFixed(1)}`); } k.tie = Math.max(tieOf(k), R.CARE.tie.quick.t); k.tied = s.totals.miles; }); }
// quick looks at the straight line only, for trying many places at once
function shuffle(s, j, p, quick) {
  if (j.out && !p) return { items: [], min: 0, cost: 0, rent: [] };
  const at = p || j.at, S = spaces(s).find(k => k.id === at.sp); let sp = at.sp, box = at;
  if (sp === 'chest') { sp = 'van'; box = s.ups.chest; }
  if (sp !== 'chest' && S && sideLift(S, j)) return { items: [], min: 0, cost: 0, rent: [] };
  return handling(s, inTheWay(s, sp, box, j.n, quick), [...ownGear(s), j.gear, ...gearHere(s)]);
}
function doShuffle(s, j, p) {
  const m = shuffle(s, j, p); if (!m.items.length) return { ok: true, m }; if (m.cost > Math.max(0, s.cash)) return { ok: false, id: 'ORD-3', t: `You need $${m.cost} to rent a ${m.rent.join(' and ').toLowerCase()}` };
  cash(s, -m.cost, 'ORD-3', `Rented ${m.rent.join(', ').toLowerCase()} to move other cargo`); pass(s, m.min, 'ORD-2', `Moved ${m.items.length} blocking item${m.items.length > 1 ? 's' : ''} for J${j.n}`);
  j.mvMin = (j.mvMin || 0) + m.min; j.mvCost = (j.mvCost || 0) + m.cost; keepGear(s, m.rent); knocks(s, m);
  return { ok: true, m };
}
function unload(s, j) { const r = doShuffle(s, j); if (r.ok) { j.out = true; keepGear(s, [j.gear]); if (r.m.items.length) j.off = r.m.items.map(k => k.n); } return r; }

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
  const bad = {}; J.forEach(j => { const q = pos[j.n], c = check(s, j, q.sp, q.x, q.y, q.rot, q.tip); if (!c.ok) { bad[j.n] = c.t; return; } if (q.sp === 'chest') { const w = inTheWay(s, 'van', s.ups.chest, j.n, false, k => pos[k.n])[0]; if (w) bad[j.n] = `The ${lowOf(w)} is in the way of that spot`; return; }
    if (sideLift(spaces(s).find(k => k.id === q.sp), j)) return; const w = inTheWay(s, q.sp, j.at, j.n, false, k => pos[k.n])[0]; if (w) bad[j.n] = `The ${lowOf(w)} is in the way of that spot`; });
  return { bad, ok: !Object.keys(bad).length, stuck: aboard(s).map(k => ({ j: k, by: shuffle(s, k).items })).filter(x => x.by.length) };
});
// Best arrangement found: least work at later stops, then deepest. With a subscription, only stops you likely reach before the blocker count.
function stowBest(s, now) {
  const N = Object.keys(now), J = N.map(n => find(s, +n)), cost = pos => { const r = stowLook(s, pos); if (!r.ok) return Infinity; const depth = N.reduce((a, n) => a + pos[n].x, 0); return trying(s, pos, () => r.stuck.reduce((a, q) => a + q.by.filter(b => !tier(s) || soonerThan(s, q.j, b)).reduce((t, b) => t + (R.ORD.min[b.gear] || 45), 0), 0)) * 1000 - depth; };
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
function traps(s, j, p, o, quick) {
  const S = spaces(s).find(k => k.id === p.sp); if (!S || S.box) return []; const me = { x: p.x, y: p.y, l: o.l, w: o.w };
  return aboard(s).filter(k => { if (k.n === j.n) return false; const chest = k.at.sp === 'chest' && p.sp === 'van', b = chest ? s.ups.chest : k.at.sp === p.sp ? k.at : null; if (!b || sideLift(S, k) || !(me.x < b.x && me.y < b.y + b.w && b.y < me.y + me.w)) return false;
    return quick || chest || mustMove(S, [...blocks(s, p.sp, k.n).filter(q => !q.j || q.j.n !== j.n), me], b).includes(me); });
}
// cargo that has to be turned and brought out around the new item, for the loading screen
const around = (s, j, p, o) => { const T = traps(s, j, p, o); return traps(s, j, p, o, true).filter(k => !T.includes(k)); };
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
// face = { rot, tip } looks only at that way of standing
function spot(s, j, only, quick, face) {
  const all = [], work = (p, o, fast) => { const m = shuffle(s, j, { ...p, l: o.l, w: o.w }, fast); return m.min * 100 + m.cost * 50 + traps(s, j, p, o, fast).reduce((a, k) => a + (tier(s) && !soonerThan(s, k, j) ? 1 : 300), 0) - p.x / 10; };
  let best = null, bs = Infinity; const it = dims(j), ways = i => turns(i).filter(o => !face || o.rot === face.rot && o.tip === face.tip);
  for (const S of spaces(s)) { if (only && S.id !== only) continue;
    if (S.box) { for (const o of ways({ ...it, tip: false })) if (check(s, j, 'chest', 0, 0, o.rot, 0).ok) return { sp: 'chest', x: 0, y: 0, rot: o.rot, tip: 0 }; continue; }
    const B = blocks(s, S.id, j.n);
    for (const o of ways(it)) { if (whyNot(it, o, S)) continue; const xs = new Set([S.L - o.l, 0]), ys = new Set([0, S.W - o.w]); B.forEach(b => { xs.add(b.x - o.l); xs.add(b.x + b.l); ys.add(b.y + b.w); ys.add(b.y - o.w); });
      for (const x of [...xs].sort((a, b) => b - a)) for (const y of ys) { if (x < 0 && x !== S.L - o.l || y < 0) continue; const X = Math.max(0, x), p = { sp: S.id, x: X, y, rot: o.rot, tip: o.tip }; if (!check(s, j, S.id, X, y, o.rot, o.tip).ok) continue; if (quick || !B.length) return p;
        const v = work(p, o, true); all.push([v, p, o]); if (v < bs) { bs = v; best = p; } } } }
  // when every place is on somebody's straight line, look properly at the likeliest ones: there may be a way around
  if (best && bs + best.x / 10 >= 1) {
    const S = spaces(s).find(k => k.id === best.sp), top = all.sort((a, b) => a[0] - b[0]).slice(0, 12); for (const o of ways(it)) if (!whyNot(it, o, S)) for (const y of new Set([0, S.W - o.w])) for (let x = S.L - o.l; x >= 0; x -= Math.max(6, Math.round(S.L / 24))) { const p = { sp: S.id, x, y, rot: o.rot, tip: o.tip }; if (check(s, j, S.id, x, y, o.rot, o.tip).ok) top.push([work(p, o, true), p, o]); }
    bs = Infinity; for (const [, p, o] of top.sort((a, b) => a[0] - b[0]).slice(0, 30)) { const v = work(p, o); if (v < bs) { bs = v; best = p; } if (v + p.x / 10 < 1) break; } }
  return best;
}
// Listed size against the empty rig: what the Pro app shows
function fitsRig(s, j) {
  const it = { L: j.L, W: j.W, H: j.H, wt: j.wt, tip: j.tip, wx: j.wx }, L = load(s); let why = null;
  for (const S of spaces(s)) { const left = S.id === 'trailer' ? L.trLeft : L.vanLeft, dir = turns(S.box ? { ...it, tip: false } : it).map(o => whyNot(it, o, S)); const hit = dir.some(x => !x);
    if (hit) { if (it.wt <= left) { if (!aboard(s).length && !s.ups.chest) return { ok: true, sp: S.id }; const me = { n: -2, real: { L: j.L, W: j.W, H: j.H, wt: j.wt }, tip: j.tip, wx: j.wx, at: null }; if (spot(s, me, S.id, true)) return { ok: true, sp: S.id }; why = { id: 'FIT-4', t: 'No floor space left beside your cargo' }; continue; } why = { id: 'CAP-6', t: `${Math.ceil(it.wt - left).toLocaleString('en-US')} lb over what you can add` }; }
    // the trailer's reason beats the vehicle's, and size beats cover. Say which of the two it is about, and why turning it over is no way out
    else if (!S.box && (!why || why.id === 'FIT-5' || why.size && dir[0].id !== 'FIT-5')) { const w = dir[0], up = !it.tip && /too tall/.test(w.t); why = { id: w.id, size: w.id !== 'FIT-5', t: `${s.trailer && w.id !== 'FIT-5' ? `Your ${S.id === 'trailer' ? 'trailer' : noun(s)}: ` : ''}${w.t}${up ? '. It has to stay upright' : ''}` }; } }
  if (why && why.id === 'FIT-4') return { ok: false, ...why };
  if (COLD(j.wx) && !spaces(s).some(x => x.cold)) why = { id: 'FIT-5', t: 'Needs to stay cold. You have no freezer chest' };
  else if (COLD(j.wx)) why = { id: 'FIT-2', t: 'Too big or heavy for your freezer chest' };
  return { ok: false, ...(why || { id: 'FIT-2', t: 'Does not fit' }) };
}
const mpg = s => { const T = trl(s), L = load(s); return veh(s).mpg * (T ? T.keep : 1) * (1 - 0.18 * Math.min(1, L.pct)) * R.PACE[s.pace].mpg * (s.ups.tires ? R.GEAR.tires : 1) * (s.ups.aero ? R.GEAR.aero : 1) * (s.ups.engine ? R.GEAR.engine[1] : 1) * (s.ups.apu ? R.GEAR.apu[1] : 1) * (s.ups.plug ? R.GEAR.plug : 1); };

/* jobs */
function accept(s, n) {
  if (s.show) return 'The job board is closed to you while you are on the show'; if (s.note && s.note.repo) return 'Your lender is taking the vehicle back. Catch up on the loan first'; const b = s.board.find(x => x[0] === n); if (!b) return 'That job is gone'; if (s.jobs.length >= maxJobs(s)) return `You can hold ${maxJobs(s)} jobs at once${tier(s) ? '' : `, or ${R.plusJobs} with ${R.SUBS.plus.name}`}`;
  const j = JSON.parse(JSON.stringify(jobOf(s, b))); for (const k of ['ups', 'first', 'was', 'wasAt', 'burn', 'urg']) delete j[k]; if (rareLock(s, j)) return `${R.RARE[j.rare].name} listings come with ${R.SUBS[R.RARE[j.rare].sub].name}`; if (lowRating(s, j)) return 'Your rating is too low for this one'; if (fewDone(s, j)) return `They want a driver with ${j.minj} finished deliveries`;
  if (j.tw === 'Damage already there') j.pre = 8; j.due = s.t + j.days * 1440; j.mood = 3; j.dmg = 0; j.dead = 0; j.fresh = true; j.acc = s.t; j.pay0 = j.pay; s.jobs.push(j); s.board = s.board.filter(x => x[0] !== n); log(s, 'JOB-3', `Accepted J${n} ${j.item}, ${j.from} to ${j.to}, $${j.pay}`); return '';
}
const find = (s, n) => s.jobs.find(j => j.n === n), drop = (s, n) => { s.jobs = s.jobs.filter(j => j.n !== n); };
// Everything about the job is kept with its review. x adds how it ended: pay, tip, deductions and why the stars came out as they did
function review(s, j, stars, text, x) {
  const real = j.at || j.measured ? { L: j.real.L, W: j.real.W, H: j.real.H, wt: j.real.wt } : null, d = { n: j.n, title: j.title, desc: j.desc, cat: j.cat, from: j.from, to: j.to, mi: j.mi, days: j.days, acc: j.acc, got: j.got, due: j.due, L: j.L, W: j.W, H: j.H, wt: j.wt, real, wrong: !!(real && j.wrong), photo: !!j.photo, wx: j.wx, frag: j.frag, up: !j.tip, cond: j.cond, gear: j.gear, wrap: j.wrap, pay0: j.pay0, pay: j.pay, geared: j.geared && j.yours ? j.yours : 0, mvMin: j.mvMin || 0, mvCost: j.mvCost || 0, dmg: Math.round(j.dmg * 10) / 10, mood: Math.round(j.mood), hist: j.hist, bad: j.bad, ...x };
  s.reviews.push({ stars, who: j.who, text, item: j.item, t: s.t, d }); if (s.show && x && x.done) (s.show.done = s.show.done || []).push({ item: j.title, pay: j.pay, late: (x || {}).lateCut || 0, claim: (x || {}).cut || 0, tip: (x || {}).tipped || 0, stars, side: !!j.side }); const old = s.reviews[s.reviews.length - 901]; if (old) delete old.d; // full details for the last 900 jobs keep the save a sensible size
  log(s, 'RAT-1', `${j.who} left ${stars} stars. Rating is now ${rating(s).toFixed(2)}`); }
function cancel(s, n) { const j = find(s, n); if (!j || j.at) return; if (j.show && s.show) cash(s, -rnd5(j.pay * R.SHOW.quit), 'SHOW-3', `Backed out of J${n}`); if ((!j.fresh || j.show) && !j.free) { review(s, j, 2, 'Accepted my job, then canceled.'); log(s, 'JOB-5', `Canceled J${n}: 2-star mark`); } else { log(s, 'JOB-5', `Canceled J${n}: no penalty`); if (j.con && root.CONTRACT) root.CONTRACT.back(s, j); } drop(s, n); }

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
function cantFit(s, j) { if (j.wrong) return walk(s, j); if (j.show && s.show) cash(s, -rnd5(j.pay * R.SHOW.quit), 'SHOW-3', `Backed out of J${j.n}`); review(s, j, 2, 'Showed up and it did not fit. Sizes were in the posting.'); log(s, 'WL-6', `J${j.n}: listing was right, counts as your cancellation`); drop(s, j.n); return 0; }

/* ---------- CARE: wrapping cargo, strapping it down and checking on it ---------- */
const wrapOf = j => R.CARE.wrap[j.wrap] || R.CARE.wrap.none, tieOf = j => j.tie === undefined ? 80 : j.tie;
const slack = t => 0.35 + 1.6 * Math.pow((100 - clamp(t, 0, 100)) / 100, 1.3); // knocks compared with straps in between
const guard = j => wrapOf(j).x * slack(tieOf(j)), riding = (s, j) => j && j.at ? j.at.sp === 'trailer' : !!s.trailer, slip = (s, j) => R.CARE.slip * R.PACE[s.pace].dmg * (s.ups.straps ? R.CARE.spare : 1) * (s.ups.rails && !riding(s, j) ? R.GEAR.rails : 1); // riding: in the trailer, or likely to be
function bump(s, j, d, why) { j.dmg += d; j.hits = [...(j.hits || []), { d: Math.round(d * 10) / 10, why, mi: Math.round(s.trip ? s.trip.done : 0), t: Math.round(s.t) }].slice(-12); if (s.trip && d >= R.DMG.loud) s.thump = j.n; }
const wrapUnits = j => { const q = j.real || j; return clamp(Math.ceil(2 * (q.L * q.W + q.L * q.H + q.W * q.H) / 144 / R.CARE.feet), 1, R.CARE.most); };
// Every way to wrap this item: how much it takes, what you have, what the rest costs (cheaper from the shop ahead of time), and why not
function wraps(s, j) {
  return Object.keys(R.CARE.wrap).map(id => { const W = R.CARE.wrap[id], q = j.real || j, n = W.price ? wrapUnits(j) : 0, have = n ? Math.min(n, (s.sup || {})[id] || 0) : 0, buy = n - have, road = !!s.trip;
    const no = W.own && !s.ups[W.own] ? 'The Shop sells a set you can use again and again' : id !== 'none' && j.gear === 'Drives itself on' ? 'It drives on and off, so there is nothing to wrap' : W.wt && (q.wt > W.wt || q.L > W.L) ? 'Too big for a crate' : buy && road ? `Takes ${n}, and you have ${have} with you` : '';
    return { id, ...W, n, have, buy, no, cost: Math.ceil(buy * (W.price || 0) * R.CARE.store[0]), min: W.min + (buy ? R.CARE.store[1] : 0) }; });
}
const wrapBest = (s, j) => s.ups.blankets && !wraps(s, j)[1].no ? 'pads' : 'none';
function wrapUp(s, j, id) { // puts wrapping on, using what you carry first
  const w = wraps(s, j).find(k => k.id === id); if (!w || id === 'none') { j.wrap = 'none'; return ''; } if (w.no) return w.no; if (w.cost > Math.max(0, s.cash)) return `You need $${w.cost} for that`;
  if (w.have) s.sup[id] -= w.have; if (w.cost) cash(s, -w.cost, 'CARE-1', `${w.name} for J${j.n}`); j.wrap = id; pass(s, w.min, 'CARE-1', `J${j.n}: ${w.name.toLowerCase()}`); return '';
}
function buySup(s, id, n) { const W = R.CARE.wrap[id]; if (!W || !W.price || !(n > 0)) return ''; if (s.trip) return 'Park in a city first'; if (s.cash < W.price * n) return 'Not enough cash'; s.sup = s.sup || {}; s.sup[id] = (s.sup[id] || 0) + n; cash(s, -W.price * n, 'CARE-1', `${n} x ${W.name.toLowerCase()}`); return ''; }
// Chance of at least one knock over a distance, if the straps are tightened every so many miles (0 = never)
function knockRisk(s, j, mi, id, t, every) {
  const k = R.DMG.bumpPerMile * R.DMG.frag[j.frag] * R.PACE[s.pace].dmg * ride(s, j) * R.CARE.wrap[id].x, st = Math.max(2, mi / 60); let a = 0, tie = t, run = 0;
  for (let m = 0; m < mi; m += st) { a += k * slack(tie) * Math.min(st, mi - m); tie -= slip(s, j) * st; run += st; if (every && run >= every) { tie = 100; run = 0; } } return 1 - Math.exp(-a);
}
const ride = (s, j) => (s.ups.bags ? R.GEAR.bags : 1) * (s.ups.straps ? R.DMG.straps : 1) * (riding(s, j) ? s.ups.sway ? R.GEAR.sway : 1 : s.ups.wall ? R.GEAR.wall[0] : 1);
const sinceTie = s => Math.max(0, ...aboard(s).map(j => s.totals.miles - (j.tied === undefined ? s.totals.miles : j.tied)));
// Stop, look everything over and pull every strap tight. Tells you how each item was doing
function checkLoad(s) {
  const J = aboard(s); if (!J.length || s.ev) return null; const min = R.CARE.check[0] + R.CARE.check[1] * J.length, was = J.map(j => ({ n: j.n, tie: Math.round(tieOf(j)) })); pass(s, min, 'CARE-2', 'Checked the load'); J.forEach(j => { j.tie = 100; j.tied = s.totals.miles; j.seen = (j.hits || []).length; }); delete s.thump; return { min, was };
}

const canPick = (s, j) => !j.at && !s.trip && s.city === j.from, canDrop = (s, j) => !!j.at && !s.trip && s.city === j.to && (j.from !== j.to || !!j.arr);
// deliver whatever comes out easiest first
const nextDrop = s => s.jobs.filter(j => canDrop(s, j)).sort((a, b) => shuffle(s, a).items.length - shuffle(s, b).items.length)[0];
const pickupTwist = j => TWP[j.tw] && !j.tdone ? TWP[j.tw] : null, dropTwist = j => TWD[j.tw] && !j.tdone ? TWD[j.tw] : null;
function measure(s, j) { j.measured = true; log(s, 'WL-1', `J${j.n} measured: ${j.real.L} x ${j.real.W} x ${j.real.H} in, ${j.real.wt} lb. Listing ${j.wrong ? 'is wrong' : 'is right'}`); }
function photo(s, j) { j.photo = true; if (j.tw === 'Damage already there') j.crack = true; log(s, 'DMG-2', `J${j.n} photographed`); }
/* pickup and drop-off */
/* ---------- ORD-9: rearranging whenever you are parked. Everything that has to be handled costs its usual time once ---------- */
const packed = s => aboard(s).filter(j => j.at.sp !== 'chest');
function shiftPlan(s, pos) {
  const all = packed(s), moved = all.filter(j => { const q = pos[j.n], o = q && turns(dims(j)).find(z => z.rot === q.rot && z.tip === q.tip); return q && (q.sp !== j.at.sp || q.x !== j.at.x || q.y !== j.at.y || o.l !== j.at.l || o.w !== j.at.w || o.h !== j.at.h); }), H = new Set(moved);
  const way = () => moved.forEach(j => { if (!sideLift(spaces(s).find(k => k.id === j.at.sp), j)) inTheWay(s, j.at.sp, j.at, j.n, false, k => H.has(k)).forEach(k => H.add(k)); });
  way(); trying(s, pos, way); return { moved, ...handling(s, all.filter(j => H.has(j)), [...ownGear(s), ...gearHere(s)]) };
}
function shift(s, pos) {
  if (s.trip) return { ok: false, t: 'Park in a city first' }; const L = stowLook(s, pos); if (!L.ok) return { ok: false, t: Object.values(L.bad)[0] };
  const m = shiftPlan(s, pos); if (!m.moved.length) return { ok: false, t: 'Nothing has moved yet' }; if (m.cost > Math.max(0, s.cash)) return { ok: false, t: `You need $${m.cost} to rent a ${m.rent.join(' and ').toLowerCase()}` };
  cash(s, -m.cost, 'ORD-3', `Rented ${m.rent.join(', ').toLowerCase()} to rearrange cargo`); pass(s, m.min, 'ORD-9', `Rearranged cargo, handling ${m.items.length} item${m.items.length > 1 ? 's' : ''}`); keepGear(s, m.rent); knocks(s, m);
  m.moved.forEach(j => { const q = pos[j.n], o = turns(dims(j)).find(z => z.rot === q.rot && z.tip === q.tip); j.at = { sp: q.sp, x: q.x, y: q.y, l: o.l, w: o.w, h: o.h }; }); return { ok: true, m };
}
function place(s, j, p) { const c = check(s, j, p.sp, p.x, p.y, p.rot, p.tip); if (!c.ok) return c; if (j.show && !j.adv) { j.adv = rnd5(j.pay * R.SHOW.front); cash(s, j.adv, 'DROP-4', `J${j.n}: part paid at pickup`); } if (!j.geared && j.yours && covered(s, j)) { j.yours = 0; log(s, 'GEAR-1', `J${j.n}: used your own equipment`); } const mine = !j.geared && j.yours ? j.yours : 0, m = shuffle(s, j, { ...p, l: c.o.l, w: c.o.w });
  if (p.care) { const w = wraps(s, j).find(k => k.id === p.care.wrap); if (w && w.no) return { ok: false, id: 'CARE-1', t: w.no }; if (w && w.cost && s.cash < mine + m.cost + w.cost) return { ok: false, id: 'MON-3', t: `You need $${Math.round(mine + m.cost + w.cost)} for equipment and wrapping` }; }
  if (mine + m.cost && s.cash < mine + m.cost) return { ok: false, id: 'MON-3', t: `You need $${Math.round(mine + m.cost)} for equipment` };
  if (mine) cash(s, -mine, 'GEAR-1', `${j.gear} for J${j.n}`); const done = doShuffle(s, j, { ...p, l: c.o.l, w: c.o.w }); c.moved = done.m;
  { const w = p.care || {}, T = R.CARE.tie[w.tie] || R.CARE.tie.quick, e = wrapUp(s, j, w.wrap || wrapBest(s, j)); if (e) j.wrap = 'none'; if (T.min) pass(s, T.min, 'CARE-3', `J${j.n}: strapped down tight`); j.tie = T.t; j.tied = s.totals.miles; }
  j.got = s.t; j.film = !!s.ups.cam; j.geared = true; keepGear(s, [j.gear]); j.at = { sp: p.sp, x: p.x, y: p.y, l: c.o.l, w: c.o.w, h: c.o.h }; j.fresh = false; log(s, c.id, `Loaded J${j.n} ${j.item} in ${p.sp}. Load ${Math.round(load(s).pct * 100)}%`);
  if (j.wrong && j.measured) s.jobs.forEach(k => { if (!k.at && !k.show && !spot(s, { ...k, at: null, real: { L: k.L, W: k.W, H: k.H, wt: k.wt } }, '', true)) { k.free = true; log(s, 'WL-7', `J${k.n} no longer fits. You may cancel it without a penalty`); } });
  return c; }
const filmed = (s, j) => !!s.ups.cam && j.film !== false; // the camera only saw jobs loaded since you bought it
function inspect(s, j) {
  if (j.insp) return j.insp; const c = CUST[j.cust], late = s.t > j.due ? Math.ceil((s.t - j.due) / 1440) : 0, latePct = j.show ? Math.min(R.SHOW.lateMax, late * R.SHOW.late) : Math.min(R.JOB.lateMax, late * R.JOB.latePerDay);
  const seen = j.dmg + (j.pre || 0), notice = 6 - c.strict; let claim = 0, kind = '';
  if (seen >= notice) { claim = clamp(Math.ceil(seen * 1.5 / 5) * 5, 5, 60); kind = j.dmg >= notice ? 'real' : 'old'; }
  else if (c.honest <= 2 && roll(s) < (c.honest === 1 ? 0.7 : 0.35)) { claim = 5 * Math.round(uni(() => roll(s), 3, 6)); kind = 'false'; }
  j.insp = { late, lateCut: rnd5(j.pay * latePct), claim, cut: rnd5(j.pay * claim / 100), kind }; if (!claim && j.frag >= 4 && /foam|crate/.test(j.wrap)) { j.insp.nice = true; j.mood = clamp(j.mood + 1, 0, 6); } log(s, 'DROP-1', `J${j.n}: inspected. Damage ${j.dmg.toFixed(1)}, claim ${claim}%${late ? `, ${late} day(s) late` : ''}`); return j.insp;
}
function haggle(s, j, how) {
  const c = CUST[j.cust], I = j.insp; let r;
  if (how === 'split') { const p = clamp(c.haggle + 0.07 * (j.mood - 3) + 0.15, 0.1, 0.95); r = roll(s) < p ? { cut: rnd5(I.cut / 2), t: 'They agree to meet you halfway.' } : { mood: -1, t: 'They want the full deduction.' }; }
  if (how === 'photo') r = I.kind === 'old' || I.kind === 'false' ? { cut: 0, mood: I.kind === 'old' ? 1 : -1, t: I.kind === 'old' ? 'The photo shows it was there before. They apologize.' : 'The photo ends the argument.' } : { mood: -1, t: 'Your photo shows it was fine at pickup. That does not help you.' };
  if (how === 'film') r = I.kind === 'real' ? { mood: -1, t: 'The footage shows it happened on the road. That does not help you.' } : { cut: 0, mood: I.kind === 'old' ? 1 : 0, t: I.kind === 'old' ? 'The footage shows it was there when you loaded it. They apologize.' : 'The footage shows nothing happened to it. They drop the claim.' };
  if (how === 'firm') { const p = clamp(c.haggle * 0.7 + 0.07 * (j.mood - 3) - (I.kind === 'real' ? 0.15 : 0), 0.05, 0.8); r = roll(s) < p ? { cut: 0, mood: -1, t: 'They grumble, but pay in full.' } : { mood: -2, t: 'They dig in, and they are annoyed.' }; }
  if (r.mood) j.mood = clamp(j.mood + r.mood, 0, 6); if (r.cut !== undefined) { I.cut = r.cut; I.done = true; } (I.tried = I.tried || {})[how] = true; log(s, 'DROP-2', `J${j.n}: ${how}. ${r.t}`); return r;
}
function settle(s, j) {
  keepGear(s, [j.gear]); const c = CUST[j.cust], I = j.insp, pay = Math.max(0, j.pay - I.lateCut - I.cut); const why = [[I.late ? -Math.min(3, I.late) : 0, I.late > 1 ? `${I.late} days late` : 'Late'], [-(j.dmg >= 25 ? 3 : j.dmg >= 10 ? 2 : j.dmg >= 6 - c.strict ? 1 : 0), 'Damage'], [j.mood >= 5 ? 0.5 : j.mood <= 1 ? -1 : j.mood === 2 ? -0.5 : 0, j.mood >= 5 ? 'Great mood' : 'Bad mood'], [/Harsh|Threat/.test(c.style) ? -0.6 : /Gener|Glow/.test(c.style) ? 0.6 : 0, /Harsh|Threat/.test(c.style) ? 'Tough reviewer' : 'Generous reviewer'], [j.star || 0, 'Something that happened on the job']].filter(w => w[0]); let st = 5 + why.reduce((a, w) => a + w[0], 0);
  st = clamp(Math.round(st), 1, 5); let tip = 0; if (st === 5 && j.mood >= 4 && c.haggle >= 0.3) tip = rnd5(j.pay * 0.06);
  const text = I.late ? 'Arrived late.' : j.dmg >= 10 ? 'It got banged up on the way.' : st === 5 ? any(() => roll(s), ['On time, careful, friendly.', 'Exactly what I hoped for.', 'Would book again tomorrow.', 'Handled it like it was theirs.']) : st === 4 ? any(() => roll(s), ['Good job overall.', 'Solid. Minor hiccup.', 'No real complaints.']) : any(() => roll(s), ['It was fine, I guess.', 'Not a smooth experience.', 'Expected better.']);
  cash(s, pay + tip - (j.adv || 0), 'DROP-3', `J${j.n} delivered${tip ? ` with a $${tip} tip` : ''}`); review(s, j, st, text, { done: true, final: pay, tipped: tip, late: I.late, lateCut: I.lateCut, claim: I.claim, cut: I.cut, how: Object.keys(I.tried || {}), why }); s.totals.jobs++; s.totals.earned += pay + tip; let first = false; if (j.rid) { s.found = s.found || {}; first = !s.found[j.rid]; if (first) { s.found[j.rid] = { name: j.item, tier: j.rare, t: Math.round(s.t), pay: pay + tip, stars: st, from: j.from, to: j.to }; log(s, 'RARE-3', `${j.item} added to your collection`); } } drop(s, j.n); if (root.CONTRACT) { if (j.con) root.CONTRACT.dropped(s, j, I.late, pay); else root.CONTRACT.liked(s, j, st); } takeBack(s); return { pay, tip, stars: st, text, first };
}

/* ---------- CLK and SLP: the only code that moves the clock ---------- */
const hour = s => (s.t / 60) % 24, night = s => hour(s) >= R.SLP.nightFrom || hour(s) < R.SLP.nightTo;
function pass(s, min, id, why) { // sleeping, waiting and repairs
  if (min <= 0) return; const a = s.t; s.t += min; tickWorld(s, a); if (why) log(s, id, `${why}: ${(min / 60).toFixed(1)} hours`);
}
// Moving up starts at once, with credit for the unused days. Moving down waits for the next renewal
const subPrice = (s, t) => { const u = s.sub, c = R.SUBS[t]; return u && c.rank > R.SUBS[u.tier].rank ? c.week - Math.floor(R.SUBS[u.tier].week * Math.max(0, u.due - s.t) / 10080) : c.week; };
function joinSub(s, t) {
  const u = s.sub, c = R.SUBS[t]; if (!c) return ''; if (u && u.tier === t) { delete u.end; delete u.next; return ''; } if (u && c.rank < R.SUBS[u.tier].rank) { u.next = t; delete u.end; return ''; }
  const p = subPrice(s, t); if (s.cash < p) return 'Not enough cash'; s.sub = { tier: t, due: s.t + 10080 }; cash(s, -p, 'MON-2', `Subscribed to ${c.name}`); return '';
}
const quitSub = s => { if (s.sub) { s.sub.end = true; delete s.sub.next; } };
// brings careers from older versions up to date
function modern(s) { s.jobs.forEach(j => { if (j.at && j.tie === undefined) { j.tie = 80; j.tied = s.totals.miles; j.wrap = s.ups.blankets ? 'pads' : 'none'; } });  s.board = s.board.filter(b => jobOf(s, b)); /* listings are rebuilt from the item list, which can change between versions */ if (!s.fillAt && !s.show) fillBoard(s, true); /* careers from before listings had lives of their own get a board with a natural mix of ages */ if (s.ups.pro) { delete s.ups.pro; s.sub = { tier: 'premium', due: (Math.floor(s.t / 10080) + 1) * 10080, end: true }; log(s, 'MON-2', 'The Board Pro became Odd Loads Premium until your paid week ends'); } if (s.reg === undefined) { s.reg = rigLaw(veh(s), trl(s)) > 0; s.cdl = false; s.drove = 0; if (s.reg) log(s, 'LAW-1', 'Your rig needs federal registration now. Yours was filed for you, free'); } if (root.SHOW) root.SHOW.refresh(s); if (root.CONTRACT) root.CONTRACT.book(s); if (root.WORLD) root.WORLD.tick(s); return s; }
function tickWorld(s, a) { if (s.regDue && s.t >= s.regDue) { delete s.regDue; s.reg = true; log(s, 'LAW-1', 'Your federal registration came through'); } if (Math.floor(a / 60) !== Math.floor(s.t / 60)) fillBoard(s); while (Math.floor(s.t / 10080) > s.week) { s.week++; cash(s, -veh(ownNow(s)).week, 'MON-1', 'Weekly insurance and parking'); } while (s.note && s.t >= s.note.due) noteWeek(s); rentDue(s); if (s.show) root.SHOW.tick(s); if (root.CONTRACT) root.CONTRACT.tick(s); if (root.WORLD) root.WORLD.tick(s); takeBack(s); while (s.sub && s.t >= s.sub.due) { const u = s.sub; if (u.next) { u.tier = u.next; delete u.next; } const c = R.SUBS[u.tier]; if (u.end || s.cash < c.week) { log(s, 'MON-2', u.end ? `${c.name} ended` : `${c.name} canceled: not enough cash`); delete s.sub; } else { u.due += 10080; cash(s, -c.week, 'MON-2', `${c.name}, weekly`); } } while (s.club && s.t >= s.club.due) { const c = R.CLUB[s.club.tier]; if (s.club.end || s.cash < c.week) { log(s, 'CLUB-1', s.club.end ? `${c.name} ended` : 'Road Club canceled: not enough cash'); delete s.club; } else { s.club.due += 10080; s.club.paid = (s.club.paid || 0) + c.week; cash(s, -c.week, 'CLUB-1', `${c.name}, weekly`); } } }
// How well you sleep in what you drive
const isAuto = s => veh(s).fuel === 'Electric', bed = s => ({ ...R.SLP.van, to: s.ups.bunk ? R.GEAR.bunk : R.SLP.van.to + (s.ups.bed ? R.GEAR.bed : 0), ...(/Sleeper|Heavy-haul|Electric/.test(s.veh) ? { ...R.SLP.beds.sleeper, ...(s.ups.apu ? { to: R.GEAR.apu[0] } : {}) } : /Day cab/.test(s.veh) ? R.SLP.beds.day : {}) });
const motelCost = s => rnd5(R.SLP.motel.cost * region(here(s))[2]);
// What a rest would do now. full = stay parked long enough to reset legal driving hours, for rigs that have them
function restPlan(s, kind, full) {
  const k = kind === 'van' ? bed(s) : R.SLP[kind], to = kind === 'nap' ? k.tops[Math.min(s.naps || 0, k.tops.length - 1)] + (s.ups.fridge ? R.GEAR.nap : 0) : k.to, off = s.off || 0, more = lawful(s) && full && kind !== 'nap' ? Math.max(0, R.LAW.rest - off - k.hours) : 0, h = k.hours + more;
  return { h, to: Math.max(s.energy, to), top: to, gain: Math.max(0, to - s.energy), cost: kind === 'motel' ? motelCost(s) : 0, resets: lawful(s) && off + h >= R.LAW.rest };
}
function sleep(s, kind, full = true) {
  const p = restPlan(s, kind, full), nap = kind === 'nap'; if (p.cost && p.cost > s.cash) return 'Not enough cash for a motel'; if (p.cost) cash(s, -p.cost, 'SLP-4', 'Motel');
  pass(s, p.h * 60, nap ? 'SLP-5' : 'SLP-3', nap ? 'Nap' : kind === 'motel' ? 'Slept at a motel' : `Slept in the ${noun(s)}`); s.energy = p.to; s.off = (s.off || 0) + p.h;
  if (nap) s.naps = (s.naps || 0) + 1; else { delete s.kit; s.naps = 0; } if (p.resets || !lawful(s) && !nap) s.drove = 0; return '';
}
const here = s => s.trip ? s.trip.path[s.trip.i] : s.city;
function drive(s, to, job) { if (s.trip || s.jobs.some(j => j.out)) return; delete s.kit; const p = path(s.city, to); let legs = p.slice(1).map((c, i) => ROAD[p[i]][c]); if (to === s.city) { p.push(to); legs = [job ? job.mi : 20]; }
  s.trip = { to, path: p, legs, i: 0, at: 0, total: legs.reduce((a, b) => a + b, 0), done: 0, job: job ? job.n : 0 }; s.jobs.forEach(j => j.fresh = false); log(s, 'CLK-2', `Left ${s.city} for ${to}, ${s.trip.total} miles`); }
// The way to a city from wherever the truck is: on to the next city, or back to the last one if that is shorter. Everything is measured from the exact spot on the road
function wayTo(s, to) {
  const T = s.trip, whole = p => ({ path: p, legs: p.slice(1).map((c, i) => ROAD[p[i]][c]), at: 0, back: false }), end = w => { w.miles = w.legs.reduce((a, b) => a + b, 0) - w.at; return w; }; if (!T) return end(whole(path(s.city, to)));
  const a = T.path[T.i], b = T.path[T.i + 1], L = T.legs[T.i]; if (a === b) return end(whole(path(a, to))); // a delivery around town has not left the city
  const back = T.at + miles(a, to) < L - T.at + miles(b, to), w = whole(back ? path(a, to) : path(b, to)); w.path.unshift(back ? b : a); w.legs.unshift(L); w.at = back ? L - T.at : T.at; w.back = back; return end(w);
}
// Changing your mind on the road, without stopping in a city first
function divert(s, to, job) {
  const T = s.trip; if (!T || s.ev || to === T.to) return; const w = wayTo(s, to); if (!w.legs.length) { s.city = to; s.trip = null; return; }
  s.trip = { to, path: w.path, legs: w.legs, i: 0, at: w.at, total: w.miles + w.at, done: w.at, job: job && !(job.at && job.from === job.to) ? job.n : 0 }; log(s, 'CLK-2', `Changed course for ${to}, ${Math.round(w.miles)} miles`);
}
const left = s => s.trip ? s.trip.total - s.trip.done : 0;
const comfy = s => (s.ups.seat ? R.GEAR.seat : 1) * (s.ups.wall ? R.GEAR.wall[1] : 1); // how fast you tire, compared with a bare cab
// Moves the truck. Returns 'arrived', 'event', 'low', 'empty', 'tired' or ''.
function step(s, min) {
  const T = s.trip; if (!T || s.ev) return ''; if (!daylight(s) && oversize(s).length) return 'dark'; const P = R.PACE[s.pace], a = s.t, L = load(s); let mi = P.mph * min / 60; const rem = T.legs[T.i] - T.at; mi = Math.min(mi, rem); min = mi / P.mph * 60;
  s.t += min; T.at += mi; T.done += mi; s.totals.miles += mi; s.odo += mi; s.sinceEvt += mi; const d0 = s.drove || 0; s.off = 0; const au = isAuto(s) ? R.AUTO : null; s.drove = d0 + min / 60 * (au ? au.hours : 1);
  const f0 = s.fuel; s.fuel = Math.max(0, s.fuel - mi / mpg(s)); s.cond = Math.max(5, s.cond - mi / 300 * L.wear * (s.ups.care && !au ? R.GEAR.care : 1) * (s.ups.lube ? R.GEAR.lube : 1));
  const e0 = s.energy; s.energy = Math.max(0, s.energy - min / 60 * (night(s) ? R.SLP.nightDrain : R.SLP.dayDrain) * (au ? au.drain : 1) * comfy(s));
  s.jobs.forEach(j => { if (!j.at) { if (T.job === j.n) j.dead += mi; return; } const p = R.DMG.bumpPerMile * R.DMG.frag[j.frag] * P.dmg * ride(s, j) * guard(j) * mi; j.tie = Math.max(0, tieOf(j) - slip(s, j) * mi); if (roll(s) < p) { bump(s, j, uni(() => roll(s), 1, 5), tieOf(j) < R.CARE.tight ? 'It shifted under a loose strap' : 'A bump in the road'); log(s, 'DMG-1', `J${j.n} took a knock. Damage ${j.dmg.toFixed(1)}`); } });
  tickWorld(s, a);
  if (T.at >= T.legs[T.i] - 1e-6) { T.i++; T.at = 0; if (T.i >= T.legs.length || T.stop) { s.city = T.path[T.i]; s.trip = null; const jb = s.jobs.find(j => j.n === T.job && j.from === j.to && j.at); if (jb) jb.arr = true; log(s, 'CLK-2', `Arrived in ${s.city}`); return 'arrived'; } }
  if (au && s.selfCharge !== false && s.fuel > 0 && s.fuel <= veh(s).tank * au.stop) { const g = refuel(s); if (g > veh(s).tank * 0.1) { s.charged = Math.round(g); return 'charged'; } }
  if (!au && s.selfFuel && s.fuel > 0 && s.fuel * mpg(s) <= s.selfFuel && fuelRoom(s)) { const c = s.cash, g = refuel(s); s.filled = { g, cost: c - s.cash }; return 'fueled'; }
  if (s.fuel <= 0) { s.fuel = 0; s.ev = { id: 'empty' }; return 'event'; }
  if (s.energy <= 0) { s.ev = { id: 'asleep' }; return 'event'; }
  if (e0 >= R.SLP.drowsy && s.energy < R.SLP.drowsy) { log(s, 'SLP-2', 'Getting drowsy'); return 'tired'; }
  if (d0 < R.LAW.hours && s.drove >= R.LAW.hours && lawful(s)) { log(s, 'LAW-3', `${R.LAW.hours} hours driven since your last long rest`); return 'hours'; }
  if (s.selfCheck && T.i < T.legs.length && aboard(s).length && sinceTie(s) >= s.selfCheck) { s.checked = checkLoad(s); return 'checked'; }
  const tank = veh(s).tank; if (f0 >= tank / 6 && s.fuel < tank / 6 && !(!au && s.selfFuel && fuelRoom(s))) { log(s, 'FUEL-2', 'Low fuel'); return 'low'; }
  const e = nextEvent(s, mi, L); if (e) { s.ev = e; s.sinceEvt = 0; log(s, 'EVT-1', `Road event: ${EV[e.id].name}`); return 'event'; }
  return '';
}

/* ---------- road events and twists. Effects: h hours, d dollars, dmg to cargo, mood, en energy, c condition ---------- */
const hasOpenTarp = s => aboard(s).some(j => j.at.sp === 'trailer' && trl(s).type === 'Open' && j.wx === 'T') && !s.ups.tarp;
const motor = s => load(s).brk * (s.ups.engine ? R.GEAR.engine[0] : 1), cb = s => s.ups.cb ? R.GEAR.cb : 1;
const EV = {
  flat: { name: 'Flat tire', rate: s => 0.45 * load(s).brk * (s.cond < 60 ? 1.6 : 1) * (s.ups.air ? R.GEAR.air : 1), text: 'A thump, then a wobble. You roll onto the shoulder.', o: [{ t: 'Change it yourself', d: '1.5 hours, $25', h: 1.5, c$: -25, en: -6 }, { t: 'Call roadside help', d: '45 minutes, $160', h: 0.75, c$: -160 }] },
  heat: { name: 'Engine running hot', rate: s => isAuto(s) ? 0 : 0.3 * motor(s) * (s.cond < 50 ? 2.2 : s.cond < 70 ? 1.3 : 0.6), text: 'The needle is climbing and you can smell coolant.', o: [{ t: 'Pull over and let it cool', d: '1.5 hours, $15', h: 1.5, c$: -15 }, { t: 'Keep going', d: '50% chance it gets worse: $600 and 4 hours', p: 0.5, bad: { h: 4, c$: -600, c: -4, msg: 'It boiled over. Tow, hoses, thermostat.' }, ok: 'It settled down. Lucky.' }] },
  alt: { name: 'Battery light is on', rate: s => isAuto(s) ? 0 : s.cond < 65 ? 0.25 * motor(s) : 0.04, text: 'The dash is dimming. The alternator is giving up.', o: [{ t: 'Swap it in a parking lot', d: '3 hours, $210', h: 3, c$: -210, c: 3 }, { t: 'Pay a shop', d: '2 hours, $420', h: 2, c$: -420, c: 5 }] },
  dead: { name: 'The van has broken down', rate: s => (s.cond < 30 ? 0.9 : s.cond < 50 ? 0.45 : s.cond < 70 ? 0.18 : 0.04) * motor(s), text: 'A bang, a shudder, then nothing. You coast to the shoulder.', o: [] },
  lock: { name: 'Keys locked in the van', rate: () => 0.06, text: 'You step out to check the straps. The door clicks shut behind you.', o: [{ t: 'Call a locksmith', d: '1 hour, $110', h: 1, c$: -110 }, { t: 'Try a coat hanger', d: '1.5 hours, 40% chance you break the lock: $180', h: 1.5, p: 0.4, bad: { c$: -180, msg: 'The lock gave up before you did.' }, ok: 'Click. You will never tell anyone how long that took.' }] },
  stuck: { name: 'Stuck in the mud', rate: s => 0.07 * (load(s).pct > 0.7 ? 1.5 : 1), text: 'You pulled onto a soft shoulder to check the load. Now the wheels just spin.', o: [{ t: 'Pay for a winch-out', d: '1 hour, $150', h: 1, c$: -150 }, { t: 'Dig it out yourself', d: '2 hours, exhausting', h: 2, en: -14 }] },
  jam: { name: 'Traffic jam', rate: s => 1.3 * (s.ups.gps ? R.GEAR.gps : 1), text: 'Brake lights as far as you can see.', o: [{ t: 'Wait it out', d: 'About an hour', h: 1, en: -2 }, { t: 'Take the back roads', d: '25 minutes, bumpy: small damage risk', h: 0.4, p: 0.25, bad: { dmg: 3, msg: 'Potholes. Something shifted in the back.' }, ok: 'Quiet roads and a nice view.' }] },
  storm: { name: 'Thunderstorm', rate: () => 0.6, text: 'The sky goes green and the wipers cannot keep up.', o: [{ t: 'Wait under an overpass', d: '1 hour', h: 1 }, { t: 'Drive through it', d: '20% chance of cargo damage. Worse for uncovered loads', p: s => hasOpenTarp(s) ? 0.8 : 0.2, bad: { dmg: 5, msg: 'Hard braking and wet cargo.' }, ok: 'You come out the other side.' }] },
  strap: { name: 'Something is rattling', rate: s => aboard(s).length ? (0.1 + 1.1 * Math.max(0, 1 - Math.min(...aboard(s).map(tieOf)) / R.CARE.tight)) * R.PACE[s.pace].dmg : 0, text: 'That sound was not there ten miles ago.', o: [{ t: 'Stop and tighten everything', d: '20 minutes', h: 0.35, tie: true }, { t: 'Turn up the radio', d: '45% chance of cargo damage', p: 0.45, bad: { dmg: 8, msg: 'Something fell over back there.' }, ok: 'It was just a loose water bottle.' }] },
  rough: { name: 'Broken pavement ahead', rate: s => aboard(s).length ? 0.4 : 0, text: 'Patches on patches, for miles.', o: [{ t: 'Crawl through it', d: '40 minutes', h: 0.65 }, { t: 'Hold your speed', d: '60% chance your cargo takes a beating. Good wrapping and tight straps soften it', p: 0.6, bad: { dmg: 7, msg: 'Everything in the back jumped at once.' }, ok: 'Loud, but nothing moved.' }] },
  cheap: { name: 'Cheap fuel ahead', rate: s => !isAuto(s) && s.fuel < veh(s).tank * 0.75 ? 0.6 : 0, text: 'A hand-painted sign: 35 cents under everyone else.', o: [{ t: 'Fill up', d: '15 minutes', h: 0.25, fuel: 0.35 }, { t: 'Stay on schedule', d: 'No change' }] },
  closed: { name: 'Highway closed', rate: s => 0.22 * (s.ups.gps ? R.GEAR.gps : 1), text: 'Flares, cones, and a tired trooper waving everyone off.', o: [{ t: 'Take the detour', d: '1.5 hours, about 60 miles of fuel', h: 1.5, burn: 60 }, { t: 'Wait for it to open', d: '1 to 4 hours', h: s => 1 + 3 * roll(s) }] },
  deer: { name: 'Deer in the road', rate: s => night(s) ? 0.35 : 0.03, text: 'Eyes in the headlights.', o: [{ t: 'Brake hard', d: '35% chance the cargo shifts', p: 0.35, bad: { dmg: 5, msg: 'You missed it. The cargo did not miss the wall.' }, ok: 'It stares at you, then wanders off.' }, { t: 'Swerve', d: '25% chance of body damage', p: 0.25, bad: { c$: -350, c: -5, msg: 'You clipped the guardrail.' }, ok: 'Clean miss.' }] },
  ticket: { name: 'Blue lights behind you', rate: s => s.pace === 'fast' ? 0.9 * cb(s) : 0, text: '"Do you know how fast you were going?"', o: [{ t: 'Be polite', d: '20 minutes. 35% chance of just a warning', h: 0.35, p: 0.65, bad: { c$: -190, msg: 'A $190 ticket.' }, ok: 'A warning. Slow down.' }, { t: 'Argue', d: '40 minutes. 10% chance it works', h: 0.7, p: 0.9, bad: { c$: -280, msg: 'A $280 ticket and a lecture.' }, ok: 'He actually lets you go.' }] },
  tip: { name: 'Friendly trucker', rate: () => 0.25, text: 'A driver at the pump looks over your van and grins.', o: [{ t: 'Have a coffee together', d: '30 minutes, picks you up a little', h: 0.5, c$: -4, en: 8 }, { t: 'Wave and roll on', d: 'No change' }] },
  doze: { name: 'You drifted onto the rumble strip', rate: s => (s.energy < R.SLP.exhausted ? 9 : s.energy < R.SLP.drowsy ? 3 : 0) * (isAuto(s) ? R.AUTO.doze : 1), text: 'You do not remember the last two miles.', o: [{ t: 'Pull over and nap', d: '2 hours, some energy back', nap: true }, { t: 'Open the window and push on', d: '40% chance of a crash into the barrier', p: 0.4, bad: { c$: -700, c: -12, dmg: 14, h: 2, msg: 'You hit the barrier. Everyone is fine. The van is not.' }, ok: 'You make it a while longer.' }] },
  hours: { name: 'Logbook check', rate: s => lawful(s) && s.drove > R.LAW.hours ? 5 : 0, text: 'An officer waves you in and reads your log. You have driven past your legal hours.', o: [{ t: 'Take the fine and park', d: `$${R.LAW.hoursFine} and a required 10 hour rest`, c$: -R.LAW.hoursFine, sleep: 'van', full: true }] },
  scale: { name: 'Overweight at the scale', rate: (s, L) => lawful(s) && L.pct > 1 ? 2.5 : 0, text: 'The light turns red. Your rig weighs more than it is rated for.', o: [{ t: 'Pay the fine', d: `1 hour, $${R.LAW.overFine}`, h: 1, c$: -R.LAW.overFine }] },
  weigh: { name: 'Pulled into a weigh station', rate: caughtRisk, text: 'The officer walks around your load with a tape measure. "Where are your permits?"', o: [] },
  pilot: { name: 'Your pilot car is late', rate: s => aboard(s).some(j => j.pmt && j.pmt.pilot) ? 0.5 : 0, text: 'You cannot roll without it, and the driver is not answering.', o: [{ t: 'Wait', d: '1 to 3 hours', h: s => 1 + 2 * roll(s) }, { t: 'Call another one', d: '30 minutes, $400', h: 0.5, c$: -400 }] },
  bridge: { name: 'Low bridge ahead', rate: s => oversize(s).some(j => permitOf(s, j).tall) ? 0.6 * (s.ups.gps ? R.GEAR.gps : 1) * (s.ups.pole ? R.GEAR.pole : 1) : 0, text: 'The sign gives a height you do not like.', o: [{ t: 'Go around', d: '1.5 hours, about 40 miles of fuel', h: 1.5, burn: 40 }, { t: 'Creep under it', d: '30% chance you scrape the load', h: 0.3, p: 0.3, bad: { dmg: 12, msg: 'A long, slow screech from above.' }, ok: 'Two inches to spare. You start breathing again.' }] },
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
/* ---------- CLUB: the roadside plan ---------- */
const clubNow = s => !s.club ? '' : s.t >= s.club.from ? s.club.tier : s.club.was || ''; // the plan in force right now
const callsT = (s, k) => R.CLUB[k].calls === Infinity ? 'Unlimited calls' : `${clubLeft(s)} of ${R.CLUB[k].calls} calls left`, PLANS = ['basic', 'plus', 'plat'];
// All calls refill together, on the same day for every plan: day 29, day 57 and so on. Counting from the start of the career means rejoining or switching never refills them early
const clubBack = s => (Math.floor(s.t / (R.CLUB.days * 1440)) + 1) * R.CLUB.days * 1440, clubUsed = s => (s.calls || []).filter(t => t >= clubBack(s) - R.CLUB.days * 1440).length, clubLeft = s => { const c = clubNow(s); return c ? Math.max(0, R.CLUB[c].calls - clubUsed(s)) : 0; };
function towPlan(s) { const T = s.trip, back = T.at, on = T.legs[T.i] - T.at, a = on <= back; return { mi: Math.max(1, Math.round(a ? on : back)), to: T.path[T.i + (a ? 1 : 0)], ahead: a }; }
const fixCost = s => s.rent && s.rent.v ? 0 : rnd5(R.EVT.breakdown * repairCost(s) / R.MON.repairPerPoint); // bigger rigs have dearer breakdowns
const COVERED = ['flat', 'heat', 'alt', 'dead', 'empty', 'lock', 'stuck'];
// what a plan would do about this event, or null if it is not a roadside problem
function clubHelp(s, id, tier) {
  const C = R.CLUB[tier], free = (t, h) => ({ t: 'Call Road Club', d: t, h, c$: 0, club: true }); if (!C) return null;
  if (id === 'flat') return free('30 minutes, free tire change', 0.5); if (id === 'heat') return free('45 minutes, free. They top up the coolant and check the hoses', 0.75);
  if (id === 'lock') return free('30 minutes, free', 0.5); if (id === 'stuck') return free('45 minutes, free winch-out', 0.75);
  if (id === 'alt') return { ...free('1 hour. The visit is free, the part is $150', 1), c$: -150, c: 3 };
  if (id === 'empty') { const e = isAuto(s), n = e ? R.AUTO.rescue[0] : 5, g = C.gas ? 0 : Math.round(n * fuelPrice(here(s), veh(s).fuel, s.t)); return { ...free(`1 hour and ${n} ${unit(s)}, ${g ? `free delivery, $${g} for the ${e ? 'power' : 'fuel'}` : 'all free'}`, 1), c$: -g, gal: n }; }
  if (id === 'dead') { const w = towPlan(s), over = Math.max(0, w.mi - C.tow) * R.EVT.tow.mile, h = Math.round((3.75 + w.mi / 50) * 4) / 4; return { ...free(`Tow to ${w.to}, ${w.mi} miles, ${over ? `$${over} for the miles past ${C.tow}` : 'free'}. Then the repair: $${fixCost(s)}. ${h} hours in all`, h), c$: -over - fixCost(s), c: 6, tow: true }; }
  return null;
}
// The choices for the event on screen. The club comes first when it can help.
function evOpts(s) {
  const id = s.ev.id; let o = EV[id].o;
  if (id === 'dead') { const w = towPlan(s), fee = R.EVT.tow.hook + R.EVT.tow.mile * w.mi, h = Math.round((4 + w.mi / 50) * 4) / 4; o = [{ t: `Pay for a tow to ${w.to}`, d: `${w.mi} miles, $${fee}. Then the repair: $${fixCost(s)}. ${h} hours in all`, h, c$: -fee - fixCost(s), c: 6, tow: true }, { t: 'Fix it on the shoulder', d: '3.5 hours, $90. 45% chance it fails and you pay for the tow anyway', h: 3.5, c$: -90, en: -10, p: 0.45, bad: { h, c$: -fee - fixCost(s), c: 6, tow: true, msg: 'It ran for ten seconds.' }, ok: 'It is ugly, but it runs.' }]; }
  if (id === 'weigh') { const J = oversize(s), sts = [...new Set(J.flatMap(j => statesOn(path(here(s), j.to))))], fee = sts.reduce((a, x) => a + D.office[x][0], 0) * 2, tot = R.PMT.fine + fee; o = [{ t: 'Pay up and wait for emergency permits', d: `$${R.PMT.fine.toLocaleString('en-US')} fine, $${fee} for permits, 24 hours`, h: 24, c$: -tot, permit: sts, rested: true }, { t: 'Talk your way out of it', d: `15% chance it works. If not, the fine is $${(R.PMT.fine * 1.5).toLocaleString('en-US')}`, h: 0.5, p: 0.85, bad: { h: 24, c$: -R.PMT.fine * 1.5 - fee, permit: sts, rested: true, msg: 'He has heard them all. You wait for permits.' }, ok: 'He shakes his head and waves you through.' }]; }
  const U = s.ups;
  if (id === 'flat' && U.spare && !s.spareOut) o = [{ t: 'Put your spare on', d: `30 minutes, free. This uses it up, and a new one is $${sparePrice(s)}`, h: 0.5, spare: true }, ...o];
  if (id === 'deer' && U.guard) o = [o[0], { ...o[1], d: `25% chance you clip something. Your grille guard takes the worst of it: $${R.GEAR.guard[0]}`, bad: { c$: -R.GEAR.guard[0], c: -R.GEAR.guard[1], msg: 'You clipped the guardrail. The guard has a new scratch.' } }];
  if (id === 'lock' && U.key) o = [{ t: 'Use your hidden key', d: '5 minutes, free', h: 0.1 }];
  if (id === 'stuck' && U.boards) o = [{ t: 'Drive out on your traction boards', d: '20 minutes, free', h: 0.35 }];
  if (id === 'heat' && U.tools) o = [{ t: 'Fix it with your tools', d: '30 minutes, $15', h: 0.5, c$: -15 }];
  if (id === 'alt' && U.tools) o = [{ ...o[0], d: '1.5 hours, $150', h: 1.5, c$: -150 }, o[1]];
  if (id === 'dead' && U.tools) o = [o[0], { ...o[1], d: '2 hours, $90. 20% chance it fails and you pay for the tow anyway', h: 2, p: 0.2 }];
  if (id === 'empty' && U.can && !s.canOut && !isAuto(s)) o = [{ t: 'Pour in your spare can', d: `10 minutes, ${R.GEAR.can} gallons. It refills at your next fuel stop`, h: 0.17, gal: R.GEAR.can, can: true }];
  if (id === 'doze') { const n = restPlan(s, 'nap'), b = restPlan(s, 'van', false); o = [...(n.gain > 2 ? [{ ...o[0], d: `${n.h} hours, energy to ${Math.round(n.to)}%` }] : []), { t: 'Pull over and sleep in the van', d: `${b.h} hours, energy to ${Math.round(b.to)}%`, sleep: 'van' }, o[1]]; }
  if (id === 'asleep') { const b = restPlan(s, 'van', false); o = [{ ...o[0], d: `${b.h} hours, back to ${Math.round(b.to)}% energy` }]; }
  if (id === 'empty' && isAuto(s)) { const [k, c] = R.AUTO.rescue; o = [{ t: 'Call for a mobile charger', d: `2 hours, $${c} and ${k} kWh`, h: 2, c$: -c, gal: k }]; }
  const c = clubNow(s), help = c && clubLeft(s) ? clubHelp(s, id, c) : null; return help ? [{ ...help, d: `${help.d}. ${callsT(s, c)}` }, ...o] : o;
}
// Why the club is not on offer, for members only
function clubNote(s) { if (!s.club || !COVERED.includes(s.ev.id)) return ''; const c = clubNow(s); if (!c) return `Your Road Club cover starts in ${Math.ceil((s.club.from - s.t) / 60)} hours.`; return clubLeft(s) ? '' : `You have used all ${R.CLUB[c].calls} Road Club calls. They all refill on day ${Math.floor(clubBack(s) / 1440) + 1}.`; }
function joinClub(s, tier) {
  const C = R.CLUB[tier]; if (!C || !C.week) return ''; if (s.club && s.club.tier === tier) { delete s.club.end; return ''; } if (s.cash < C.week) return 'Not enough cash'; if (s.ev) return 'Deal with the road first';
  const was = clubNow(s), down = PLANS.indexOf(was) > PLANS.indexOf(tier); s.club = { tier, from: down ? s.t : s.t + R.CLUB.wait * 60, due: s.t + 10080, was: down ? '' : was, paid: ((s.club || {}).paid || 0) + C.week }; cash(s, -C.week, 'CLUB-1', `Joined ${C.name}`); return '';
}
const quitClub = s => { if (s.club) s.club.end = true; }; // runs to the end of the week already paid for
// Last 28 days of covered problems: what they cost, and what each plan would have saved on its best calls
function roadLog(s) {
  const L = (s.road || []).filter(r => r.t > s.t - R.CLUB.days * 1440), sum = (a, f) => a.reduce((x, r) => x + f(r), 0), out = { L, paid: sum(L, r => r.paid), hrs: sum(L, r => r.h), club: L.filter(r => r.club).length };
  for (const k of PLANS) { const g = L.map(r => ({ c: r.full - (r[k] || r.plus)[0], h: r.fh - (r[k] || r.plus)[1] })).sort((a, b) => b.c - a.c || b.h - a.h).slice(0, R.CLUB[k].calls); out[k] = { calls: g.length, cash: Math.max(0, sum(g, x => x.c)), hrs: Math.max(0, sum(g, x => x.h)) }; } return out;
}
function towIn(s) { const T = s.trip, w = towPlan(s), end = w.ahead && T.i + 1 >= T.path.length - 1; s.city = w.to; s.trip = null; if (end) { const jb = s.jobs.find(j => j.n === T.job && j.from === j.to && j.at); if (jb) jb.arr = true; } log(s, 'EVT-4', `Towed ${w.mi} miles to ${w.to}`); return w; }

// Paid help without a plan, to compare a club call against
const evPlain = (s, id, w) => id === 'dead' ? [R.EVT.tow.hook + R.EVT.tow.mile * w.mi + fixCost(s), 4 + w.mi / 50] : { flat: [160, 0.75], heat: [15, 1.5], alt: [420, 2], empty: [isAuto(s) ? R.AUTO.rescue[1] : 150, 2], lock: [110, 1], stuck: [150, 1] }[id];
function choose(s, o, j) {
  let msg = '', e = o, towed = null; const id0 = !j && s.ev ? s.ev.id : '', c0 = s.cash, t0 = s.t, cov = COVERED.includes(id0), would = cov ? PLANS.map(k => { const x = clubHelp(s, id0, k); return [-x.c$, x.h]; }) : null;
  if (o.club) { s.calls = [...(s.calls || []).filter(t => t > s.t - R.CLUB.days * 1440), s.t]; log(s, 'CLUB-2', `Road Club call: ${EV[id0].name}`); }
  const val = x => typeof x === 'function' ? x(s) : x;
  const run = x => { if (x.h) pass(s, val(x.h) * 60, 'CLK-3', o.t); if (x.c$) cash(s, x.c$, 'EVT-2', o.t); if (x.c) s.cond = clamp(s.cond + x.c, 5, 100); if (x.en) s.energy = clamp(s.energy + x.en, 1, 100); if (x.dmg) (j ? [j] : aboard(s)).forEach(k => { const d = x.dmg * R.DMG.frag[k.frag] / 1.2 * (j ? 1 : guard(k)); if (d > 0.3) bump(s, k, d, j ? j.tw : EV[id0] ? EV[id0].name : 'Trouble on the road'); }); if (x.tie) aboard(s).forEach(k => { k.tie = 100; k.tied = s.totals.miles; }); if (j && x.mood) j.mood = clamp(j.mood + x.mood, 0, 6); if (j && x.star) j.star = (j.star || 0) + x.star; if (x.gal) s.fuel += x.gal; if (x.can) s.canOut = true; if (x.spare) s.spareOut = true; if (x.burn) s.fuel = Math.max(0.5, s.fuel - x.burn / mpg(s)); if (x.fuel) { const p = fuelPrice(here(s), veh(s).fuel, s.t) - x.fuel, g = Math.min(veh(s).tank - s.fuel, Math.max(0, s.cash) / p); s.fuel += g; cash(s, -g * p, 'FUEL-1', `${g.toFixed(1)} gallons`); } if (x.permit) oversize(s).forEach(k => { const q = permitOf(s, k); k.pmt = { sts: [...new Set([...(k.pmt ? k.pmt.sts : []), ...x.permit])], ready: Math.round(s.t), w: Math.ceil(q.w), h: Math.ceil(q.h), heavy: q.heavy, pilot: k.pmt ? k.pmt.pilot : 0, paid: k.pmt ? k.pmt.paid : 0 }; log(s, 'PMT-4', `Emergency permits issued for J${k.n}`); }); if (x.rested) { s.energy = 100; s.drove = 0; } if (x.nap) sleep(s, 'nap'); if (x.sleep) sleep(s, x.sleep, !!x.full); if (x.tow && s.trip) towed = towIn(s); };
  run(e); if (o.p !== undefined) { if (roll(s) < val(o.p)) { run(o.bad); msg = o.bad.msg; } else { msg = o.ok; if (o.okc) cash(s, o.okc, 'EVT-2', o.t); } } log(s, 'EVT-2', `Chose: ${o.t}${msg ? '. ' + msg : ''}`);
  if (j && o.end) { if (o.end === 'bad') review(s, j, 1, 'Dropped me for a better offer.'); drop(s, j.n); }
  if (towed) msg = `${msg ? msg + ' ' : ''}You were towed ${towed.mi} miles to ${towed.to}, and the van is running again.`;
  // full = what this would have cost without a plan
  if (cov) { const paid = Math.max(0, c0 - s.cash), h = (s.t - t0) / 60; const alt = o.club ? evPlain(s, id0, towed) : [paid, h]; s.road = [...(s.road || []).filter(r => r.t > s.t - 60 * 1440), { t: s.t, id: id0, paid, h, club: !!o.club, full: alt[0], fh: alt[1], basic: would[0], plus: would[1], plat: would[2] }]; }
  if (!j) s.ev = null; return msg;
}

/* ---------- money, fuel, shop ---------- */
const unit = s => isAuto(s) ? 'kWh' : 'gallons';
// Worth stopping by itself: there is room for a tenth of a tank and the cash to pay for it
const fuelRoom = s => { const n = veh(s).tank * 0.1; return veh(s).tank - s.fuel >= n && s.cash >= n * fuelPrice(here(s), veh(s).fuel, s.t); };
const charging = s => R.AUTO.charge.map(m => Math.round(m * (s.ups.cool ? R.GEAR.cool : 1))); // minutes, from and to
function refuel(s, dollars) { const p = fuelPrice(here(s), veh(s).fuel, s.t), g = Math.min(veh(s).tank - s.fuel, Math.min(dollars || 1e9, Math.max(0, s.cash)) / p); if (g > 0.05) { s.fuel += g; cash(s, -g * p, 'FUEL-1', `${g.toFixed(isAuto(s) ? 0 : 1)} ${unit(s)} at $${p.toFixed(2)}`); if (s.canOut && !isAuto(s) && s.cash > R.GEAR.can * p) { delete s.canOut; cash(s, -R.GEAR.can * p, 'FUEL-1', 'Refilled the spare can'); } const [a, b] = isAuto(s) ? charging(s) : R.FUELSTOP; s.pump = a + Math.floor(roll(s) * (b - a + 1)); pass(s, s.pump, 'FUEL-3', isAuto(s) ? 'Stopped to charge' : 'Stopped for fuel'); } return g; }
const repairCost = s => rnd5(R.MON.repairPerPoint * Math.pow(veh(s).price / 5500, 0.35) * (isAuto(s) ? R.AUTO.fix : 1)); // dearer vehicles have dearer parts
function repair(s) { if (s.rent && s.rent.v) return; const c = repairCost(s), pts = Math.min(100 - s.cond, Math.max(0, s.cash) / c); if (pts < 0.5) return; cash(s, -pts * c, 'WEAR-2', `Repaired ${pts.toFixed(0)} points`); s.cond += pts; }
// which vehicles an upgrade goes on
const boxTruck = v => /box truck/.test(v.name), tractor = v => v.hitch === 'Fifth wheel', bunked = v => /Sleeper|Heavy-haul/.test(v.name), gas = v => v.fuel !== 'Electric', shut = v => v.L > 0 && !/pickup|dually|flatbed/i.test(v.name);
// on = which vehicles it goes on, group = heading in the shop, fit = bolted to this vehicle, so it is priced for its size and stays with it, not = where it is no use
const SHOP = [
  { id: 'blankets', group: 'Cargo', name: 'Moving blankets', price: 90, d: 'Wrap anything you carry, as often as you like. 35% fewer knocks to what they cover' },
  { id: 'straps', group: 'Cargo', name: 'Second set of straps', price: 140, d: '15% fewer knocks, and your straps stay tight about 65% longer' },
  { id: 'chest', group: 'Cargo', name: 'Freezer chest', price: 480, d: `Carries one chilled or frozen item. Outside ${CHEST.outL} x ${CHEST.outW} x ${CHEST.outH} in and ${CHEST.empty} lb, so it uses up floor space. Inside ${CHEST.L} x ${CHEST.W} x ${CHEST.H} in, up to ${CHEST.max} lb` },
  { id: 'tarp', group: 'Cargo', name: 'Weather tarp', price: 120, d: 'Protects tarp-friendly items on an open trailer' },
  { id: 'doors', group: 'Fitted to your vehicle', only: 'bus', name: 'Wide rear doors', price: R.DOORS.price, d: `A welder cuts out the narrow rear door and fits double doors. The opening goes from 34 to ${R.DOORS.w} inches wide. They stay with the bus when you trade it in` },
  { id: 'cam', group: 'Cargo', name: 'Cargo camera', price: 450, d: 'Films your cargo from loading to drop-off. Show the footage when a customer claims damage that was already there or made up. No pickup photo needed' },
  { id: 'adolly', group: 'Loading', name: 'Appliance dolly', price: 260, d: 'No more renting one, for loading or for moving cargo around' },
  { id: 'ramps', group: 'Loading', name: 'Loading ramps', price: 320, d: 'No more renting them for things that roll' },
  { id: 'pjack', group: 'Loading', name: 'Pallet jack', price: 480, d: 'No more renting one for pallets' },
  { id: 'forklift', group: 'Loading', only: 'truck', name: 'Truck-mounted forklift', price: 18500, d: 'Rides on the back of your truck and lifts up to 5,000 lb, so you skip those forklift rentals' },
  { id: 'key', group: 'Road trouble', name: 'Hidden spare key', price: 40, d: 'Lockouts take 5 minutes and cost nothing' },
  { id: 'can', group: 'Road trouble', not: 'electric', name: 'Spare fuel can', price: 60, d: 'Holds 5 gallons for when you run dry. It refills at your next fuel stop' },
  { id: 'boards', group: 'Road trouble', name: 'Traction boards', price: 120, d: 'Get out of the mud in 20 minutes, free' },
  { id: 'spare', group: 'Road trouble', name: 'Spare tire and jack', price: 190, d: 'Fixes one flat in 30 minutes, free. The jack is yours to keep, but each flat uses up the spare and you buy another' },
  { id: 'tools', group: 'Road trouble', name: 'Roadside tool kit', price: 350, d: 'Quicker, cheaper engine fixes. Shoulder repairs fail 20% of the time instead of 45%' },
  { id: 'bed', group: 'Driver', name: 'Sleeping kit', price: 280, d: 'A mattress, blinds and a fan. Sleeping in your vehicle reaches 75% instead of 70%. Cabs with a real bed do not need it, and day cabs have no room' },
  { id: 'gps', group: 'Driver', name: 'Truck GPS with live traffic', price: 420, d: 'Half as many traffic jams, closed highways and low bridges' },
  { id: 'seat', group: 'Driver', name: 'Air-ride seat', price: 650, d: 'You tire 12% slower while driving' },
  { id: 'care', group: 'Driver', not: 'electric', name: 'Home maintenance kit', price: 500, d: 'Oil, filters and grease. Your vehicle wears 15% slower' },
  { id: 'tires', group: 'Fitted to your vehicle', fit: true, name: 'Fuel-saver tires', price: 800, d: 'You go 6% farther on the same fuel or charge' },
  { id: 'bags', group: 'Fitted to your vehicle', fit: true, name: 'Air suspension', price: 1400, d: 'A softer ride, with 30% fewer knocks to your cargo' },
  { id: 'cb', group: 'Driver', name: 'CB radio', price: 160, d: 'Other drivers warn you about speed traps. 40% fewer stops when you drive fast' },
  { id: 'fridge', group: 'Driver', name: 'Travel fridge and coffee maker', price: 240, d: 'Real food and hot coffee on every break. Naps take you 6% higher' },
  { id: 'engine', group: 'Fitted to your vehicle', fit: true, on: v => gas(v) && /Poor|Fair/.test(v.rel), name: 'Rebuilt engine', price: 1500, d: 'New rings, seals, hoses and alternator for a tired motor. Half as many engine troubles, and 3% better mileage' },
  { id: 'wall', group: 'Fitted to your vehicle', fit: true, on: v => shut(v) && !boxTruck(v), name: 'Cab partition', price: 260, d: 'A steel wall between you and the cargo. 10% fewer knocks to what rides inside, and the quiet means you tire 5% slower' },
  { id: 'rails', group: 'Fitted to your vehicle', fit: true, on: shut, name: 'Wall rails for straps', price: 240, d: 'Steel tracks along both walls, so straps hook in right where you need them. Cargo inside stays tight about 65% longer' },
  { id: 'plug', group: 'Fitted to your vehicle', fit: true, on: v => /[Rr]efrigerated/.test(v.name), name: 'Plug-in cooling', price: 420, d: 'The cold box runs off a wall socket at stops instead of the engine. You go 4% farther on the same fuel' },
  { id: 'bunk', group: 'Fitted to your vehicle', fit: true, on: v => /bus|High-roof/.test(v.name), name: 'Fold-down bunk', price: 750, d: 'Folds flat against the wall when you load. Sleeping in your vehicle reaches 85%, with or without the sleeping kit' },
  { id: 'gate', group: 'Fitted to your vehicle', fit: true, on: boxTruck, name: 'Liftgate', price: 2000, d: 'A powered platform on the back that lifts up to 2,500 lb. No more renting a forklift or pallet jack for anything lighter than that' },
  { id: 'sway', group: 'Fitted to your vehicle', fit: true, on: v => kind(v) === 'pickup', name: 'Sway control hitch', price: 300, d: 'Keeps a trailer straight behind you in wind and on bad roads. 25% fewer knocks to what rides in your trailer' },
  { id: 'tank', group: 'Fitted to your vehicle', fit: true, on: v => gas(v) && (kind(v) === 'pickup' || /box truck|flatbed/.test(v.name)), name: 'Long-range fuel tank', price: 600, d: 'Holds half as much again, so you stop less and can wait for cheap fuel. It comes empty' },
  { id: 'guard', group: 'Fitted to your vehicle', fit: true, on: v => kind(v) === 'pickup' || kind(v) === 'truck' && !boxTruck(v), name: 'Grille guard', price: 320, d: 'Heavy steel bars up front. Clipping something when you swerve for a deer costs $60 instead of $350' },
  { id: 'aero', group: 'Fitted to your vehicle', fit: true, on: v => boxTruck(v) || tractor(v), name: 'Wind fairings', price: 900, d: 'Panels on the roof and sides that help it slip through the air. You go 6% farther on the same fuel or charge' },
  { id: 'air', group: 'Fitted to your vehicle', fit: true, on: v => kind(v) === 'truck', name: 'Automatic tire inflation', price: 450, d: 'Keeps every tire at the right pressure while you roll. 60% fewer flats' },
  { id: 'lube', group: 'Fitted to your vehicle', fit: true, on: v => kind(v) === 'truck', name: 'Automatic greasing system', price: 800, d: 'Pumps grease to every joint on a timer. It wears 20% slower, on top of a maintenance kit' },
  { id: 'apu', group: 'Fitted to your vehicle', fit: true, on: bunked, name: 'Quiet power unit for the bunk', price: 1700, d: 'Runs the heat, air and lights at night with the engine off. A night in your bunk reaches 100% instead of 90%, and you save 2% on fuel' },
  { id: 'pole', group: 'Fitted to your vehicle', fit: true, on: v => /Heavy-haul/.test(v.name), name: 'Height sensor kit', price: 400, d: 'Measures your load and checks it against the bridges ahead. 75% fewer low bridge surprises' },
  { id: 'pack', group: 'Fitted to your vehicle', fit: true, on: v => !gas(v), name: 'Extra battery pack', price: 3200, d: 'Holds 20% more, for fewer charging stops. It comes empty' },
  { id: 'cool', group: 'Fitted to your vehicle', fit: true, on: v => !gas(v), name: 'Battery cooling system', price: 1100, d: 'A cool battery takes power faster. Charging stops are about a third shorter' }
];
const goesOnto = (v, i) => (!i.only || i.only === kind(v)) && (!i.on || i.on(v)), madeFor = v => SHOP.filter(i => i.on && goesOnto(v, i));
const shopNow = s => SHOP.filter(i => goesOnto(veh(s), i) && !(i.not === 'electric' && isAuto(s)));
const gearPrice = (s, i) => i.fit ? Math.round(i.price * Math.pow(veh(s).price / 5500, 0.35) / 50) * 50 : i.price;
const sparePrice = s => rnd5(R.GEAR.tire * Math.pow(veh(s).price / 5500, 0.35)); // bigger vehicles take dearer tires
function buySpare(s) { if (!s.ups.spare || !s.spareOut) return ''; const p = sparePrice(s); if (s.cash < p) return 'Not enough cash'; delete s.spareOut; cash(s, -p, 'UPG-1', 'New spare tire'); return ''; }
const fitted = s => SHOP.filter(i => i.fit && s.ups[i.id]);
const TRAILERS = ['5x8 utility trailer', '5x8 enclosed trailer', '6x12 enclosed trailer', '7x16 enclosed trailer', '5x8 refrigerated trailer', '7x16 equipment trailer', '20-foot car hauler', '24-foot enclosed car trailer', '7x16 refrigerated trailer', '25-foot deckover trailer', '32-foot gooseneck flatbed', '40-foot gooseneck flatbed', '48-foot flatbed semi-trailer', '53-foot dry van semi-trailer', '53-foot refrigerated semi-trailer', '53-foot step-deck semi-trailer', 'Lowboy semi-trailer', 'Extendable multi-axle lowboy'], VEHICLES = ['Old cargo van', ...Object.keys(R.DEAL.lot)];
function buy(s, id) {
  const it = SHOP.find(x => x.id === id); if (!it || s.ups[id]) return ''; if (s.rent && s.rent.v && (it.fit || id === 'doors' || id === 'chest')) return 'That stays with a vehicle, so return your rental first'; if (it.only && kind(veh(s)) !== it.only) return `That only fits a ${it.only}`; if (it.on && !it.on(veh(s))) return `That does not fit your ${s.veh.toLowerCase()}`; if (it.not === 'electric' && isAuto(s)) return 'An electric truck has no use for that'; const price = gearPrice(s, it); if (s.cash < price) return 'Not enough cash';
  if (id === 'doors' && (s.trip || aboard(s).some(j => j.at.sp !== 'trailer'))) return s.trip ? 'Park in a city first' : 'Empty the bus first';
  if (id === 'chest') { // against the front wall, so it never sits between cargo and the door
    if (!vehSpace(veh(s)) || vehSpace(veh(s)).open) return 'It needs a covered vehicle, not an open bed'; const V = vehSpace(veh(s)), x = V.L - CHEST.outL, y = [0, V.W - CHEST.outW].find(q => !blocks(s, 'van').some(b => overlap({ x, y: q, l: CHEST.outL, w: CHEST.outW }, b))); if (y === undefined) return 'It goes against the front wall, and cargo is in the way'; if (CHEST.empty > load(s).vanLeft) return `Your ${noun(s)} is too full to add it`; s.ups.chest = { x, y, l: CHEST.outL, w: CHEST.outW }; } else s.ups[id] = true;
  cash(s, -price, 'UPG-1', it.name); return '';
}
function removeChest(s) { if (aboard(s).some(j => j.at.sp === 'chest')) return 'Empty it first'; delete s.ups.chest; cash(s, 240, 'UPG-2', 'Sold the freezer chest'); return ''; }
// Why this vehicle cannot pull this trailer, or ''. pullRoom is what the trailer could then carry
const pullRoom = (s, v, t) => Math.min(t.gvwr - t.empty, least(trailerLeft(v, t, weights(s).v, 0)).left);
function pullNo(s, v, t) { if (!v.hitch.toLowerCase().includes(t.hitch.toLowerCase())) return `A ${kind(v)} like this has the wrong hitch for it`; return pullRoom(s, v, t) < 100 ? `Too heavy for your ${kind(v)} to pull safely` : ''; }

/* ---------- DEAL: buying, trading in and financing vehicles ---------- */
const kind = v => /pickup|dually/.test(v.name) ? 'pickup' : /bus/.test(v.name) ? 'bus' : /van/i.test(v.name) ? 'van' : 'truck', noun = s => kind(veh(s));
const bought = s => s.own || { cond: 82, odo: 148200 }; // how it was when you got it
function tradeIn(s) { s = ownNow(s); const v = veh(s), b = bought(s); return Math.max(0, Math.round(v.price * R.DEAL.trade * (0.35 + 0.65 * Math.min(1.1, s.cond / b.cond)) * Math.max(0.35, 1 - (s.odo - b.odo) / R.DEAL.wearHalf) / 50) * 50) + (s.ups.doors ? R.DOORS.price * R.DOORS.back : 0) + fitted(s).reduce((a, i) => a + Math.round(gearPrice(s, i) * R.GEAR.back / 10) * 10, 0); }
// Yearly interest you qualify for, or null with the reason in t
function credit(s) { if (s.totals.jobs < R.DEAL.minJobs || isNew(s)) return { apr: null, t: `Lenders want to see at least ${R.DEAL.minJobs} finished deliveries and ${R.RAT.newUntil} reviews` }; if (s.note && s.note.miss) return { apr: null, t: 'Catch up on your current loan first' }; const r = rating(s), a = R.DEAL.apr.find(q => r >= q[0]); return a ? { apr: a[1] } : { apr: null, t: `Lenders want a rating of ${R.DEAL.apr[R.DEAL.apr.length - 1][0]} or better` }; }
const owed = s => s.note ? s.note.bal + s.note.late : 0;
// The whole deal in numbers. down 0 = pay in full; otherwise a share of the price, and your trade-in counts toward it
// Cash down. The lender's least counts the trade-in toward a share of the price ('min'). Any other choice is a share of what is left after the trade-in, so a bigger one always means more cash and a smaller loan
function downOf(q, down) { const rest = Math.max(0, q.v.price - q.equity), least = Math.min(rest, Math.max(0, Math.ceil(q.v.price * R.DEAL.least - q.equity))); return down === 'min' ? least : Math.max(least, Math.ceil(rest * down)); }
function quote(s, n, down, weeks) {
  const v = D.vehicles.find(x => x.name === n), trade = tradeIn(s), equity = trade - owed(s), q = { v, trade, owe: owed(s), equity };
  if (!down) return { ...q, cash: v.price - equity, loan: 0, pay: 0, interest: 0 };
  const rest = v.price - equity, put = downOf(q, down), loan = Math.max(0, rest - put), c = credit(s), i = (c.apr || 0) / 52, pay = loan ? Math.ceil(i ? loan * i / (1 - Math.pow(1 + i, -weeks)) : loan / weeks) : 0; return { ...q, cash: loan ? put : v.price - equity, loan, apr: c.apr, pay, weeks, interest: Math.max(0, pay * weeks - loan) };
}
// Things that stop a swap, whatever the price
function swapNo(s, n) {
  const v = D.vehicles.find(x => x.name === n); if (s.show) return 'Buying and selling waits until the show is over'; if (s.rent) return 'Return your rental first'; if (s.trip) return 'Park in a city first'; if (s.jobs.some(j => j.at)) return 'Deliver what is on board first'; if (n === s.veh) return 'You already drive this'; const law = lawNo(s, v, s.trailer ? trl(s) : null); if (law) return law; if (s.trailer) { const no = pullNo({ ...s, jobs: [], ups: {} }, v, trl(s)); if (no) return `It cannot pull your ${s.trailer}. Sell the trailer first`; } return '';
}
const chestFits = v => { const S = vehSpace(v); return !!S && !S.open && CHEST.outW <= S.dW && CHEST.outH <= S.dH && CHEST.outL <= S.L && CHEST.outW <= S.W; };
function putIn(s, v, cond, odo) { delete s.ups.doors; fitted(s).forEach(i => delete s.ups[i.id]); s.veh = v.name; s.cond = cond; s.odo = odo; s.own = { cond, odo }; s.fuel = v.tank; if (s.ups.chest) { if (chestFits(v)) s.ups.chest = { x: v.L - CHEST.outL, y: 0, l: CHEST.outL, w: CHEST.outW }; else { delete s.ups.chest; cash(s, 240, 'UPG-2', 'Sold the freezer chest'); } } }
function buyVehicle(s, n, down, weeks) {
  const lot = R.DEAL.lot[n] || (n === 'Old cargo van' ? [82, 148200] : null); if (!lot) return 'That is not for sale'; const no = swapNo(s, n); if (no) return no; if (down) { const c = credit(s); if (c.apr === null) return c.t; if (!R.DEAL.downs.includes(down) || !R.DEAL.weeks.includes(weeks)) return 'Pick a down payment and a length'; }
  const q = quote(s, n, down, weeks); if (q.cash > Math.max(0, s.cash)) return `You need $${Math.round(q.cash)} in cash`;
  const old = s.veh, was = rigStage(s); if (s.note) log(s, 'DEAL-3', `Loan on the ${old} paid off with the trade-in`); delete s.note; cash(s, -q.cash, 'DEAL-1', `Traded the ${old} for a ${n}`); putIn(s, q.v, lot[0], lot[1]); if (q.loan) { s.note = { bal: q.loan, apr: q.apr, pay: q.pay, due: s.t + 10080, late: 0, miss: 0 }; log(s, 'DEAL-2', `Financed $${Math.round(q.loan)} at ${(q.apr * 100).toFixed(1)}% for ${weeks} weeks, $${q.pay} a week`); } freshBoard(s, was); return '';
}
// One week of the loan. A missed payment adds a fee and stays owed; too many in a row and the lender takes the vehicle
function noteWeek(s) {
  const n = s.note, i = n.bal * n.apr / 52, back = n.miss * n.pay + n.late, want = Math.min(n.bal + i + n.late, n.pay + back); n.due += 10080; n.bal += i;
  if (s.cash >= want) { const toward = want - n.late; n.bal -= toward; n.late = 0; n.miss = 0; cash(s, -want, 'DEAL-2', 'Vehicle loan payment'); if (n.bal < 1) { delete s.note; log(s, 'DEAL-3', 'Vehicle loan paid off. It is all yours'); } return; }
  n.miss++; n.late += R.DEAL.late; log(s, 'DEAL-4', `Missed vehicle payment ${n.miss} of ${R.DEAL.misses}. $${R.DEAL.late} late fee`); if (n.miss >= R.DEAL.misses) n.repo = true;
}
const behind = s => s.note && s.note.miss ? Math.min(s.note.bal + s.note.late, s.note.miss * s.note.pay + s.note.late) : 0;
// Any amount toward the loan. Late money comes first, then what you owe. The weekly payment stays the same, so the loan just ends sooner
function payDown(s, amt) {
  const n = s.note, a = Math.min(Number(amt), owed(s)), b = behind(s); if (!n) return ''; if (!(a > 0)) return 'Enter an amount first'; if (s.cash < a) return 'Not enough cash'; if (a < b) return `You are behind, so pay at least $${Math.ceil(b)} first`;
  if (b) payNote(s, false); const x = Math.min(a - b, owed(s)); if (s.note && x > 0) { cash(s, -x, 'DEAL-2', 'Extra vehicle loan payment'); n.bal -= x; if (n.bal < 1) { delete s.note; log(s, 'DEAL-3', 'Vehicle loan paid off. It is all yours'); } } return '';
}
// Weeks and interest left if you owe this much and only make the weekly payment
function noteLeft(n, bal) { let w = 0, i = 0; while (bal >= 1 && w < 999) { const f = bal * n.apr / 52; i += f; bal = Math.max(0, bal + f - n.pay); w++; } return { weeks: w, interest: i }; }
function payNote(s, all) { const n = s.note; if (!n) return ''; const a = all ? n.bal + n.late : behind(s); if (!a) return ''; if (s.cash < a) return 'Not enough cash'; cash(s, -a, 'DEAL-2', all ? 'Vehicle loan paid off early' : 'Caught up on the vehicle loan'); n.bal -= a - n.late; n.late = 0; n.miss = 0; delete n.repo; if (n.bal < 1) delete s.note; return ''; }
// The lender waits until you are parked and empty. You are left with a worn minivan, so you can keep working
function takeBack(s) {
  if (!s.note || !s.note.repo || s.rent || s.trip || s.jobs.some(j => j.at)) return false; const left = Math.max(0, tradeIn(s) - owed(s)), old = s.veh, v = D.vehicles.find(x => x.name === 'Minivan, high mileage'); delete s.note; log(s, 'DEAL-5', `The lender took back the ${old}`); if (left) cash(s, left, 'DEAL-5', 'What was left after the loan');
  putIn(s, v, 60, 171000); if (s.trailer && pullNo({ ...s, jobs: [], ups: {} }, v, trl(s))) { const t = trl(s); s.trailer = null; cash(s, t.price * 0.6, 'UPG-3', `Sold ${t.name}`); } s.lost = old; return true;
}
function buyTrailer(s, n) { const t = D.trailers.find(x => x.name === n); if (s.show) return 'Buying and selling waits until the show is over'; if (s.rent) return 'Return your rental first'; if (s.trailer) return 'Sell your current trailer first'; if (s.cash < t.price) return 'Not enough cash'; const no = pullNo(s, veh(s), t) || lawNo(s, veh(s), t); if (no) return no; const was = rigStage(s); s.trailer = n; cash(s, -t.price, 'UPG-3', n); freshBoard(s, was); return ''; }
function sellTrailer(s) { if (s.show) return 'Buying and selling waits until the show is over'; if (s.rent) return 'Return your rental first'; if (aboard(s).some(j => j.at.sp === 'trailer')) return 'Empty it first'; const t = trl(s); cash(s, t.price * 0.6, 'UPG-3', `Sold ${t.name}`); s.trailer = null; return ''; }
/* ---------- RENT: vehicles and trailers by the day. Your own stay parked where you left them until you return the rental ---------- */
const RENTV = VEHICLES.filter(n => !/minivan|bus|Old cargo|Electric/i.test(n)), rentX = s => s.show ? 1 : R.RENT.x;
const dayRate = (s, x, trailer) => { const [a, b] = trailer ? R.RENT.trl : R.RENT.veh; return rnd5((a + b * Math.sqrt(x.price)) * rentX(s)); }, mileRate = (s, x) => Math.round((R.RENT.mile[0] + R.RENT.mile[1] * x.price) * rentX(s) * 100) / 100;
// the career as it would be in your own vehicle, for bills and trade-in value
function ownNow(s) { const o = s.rent && s.rent.own; return o ? { ...s, veh: o.veh, cond: o.cond, fuel: o.fuel, odo: o.odo, own: o.own, ups: { ...s.ups, ...o.ups }, rent: null } : s; }
function rentNo(s, n, trailer) {
  const x = (trailer ? D.trailers : D.vehicles).find(q => q.name === n), q = s.rent || {}; if (!x) return 'That is not for rent'; if (s.trip) return 'Park in a city first'; if (trailer ? aboard(s).some(j => j.at.sp === 'trailer') : s.jobs.some(j => j.at)) return 'Deliver what is on board first'; if (trailer ? q.t : q.v) return `Return the ${trailer ? 'trailer' : 'vehicle'} you are renting first`;
  if (trailer) { const no = pullNo(s, veh(s), x); if (no) return no; } else if (s.trailer && q.t && pullNo({ ...s, jobs: [], ups: {} }, x, trl(s))) return 'It cannot pull the trailer you are renting. Return that first';
  const keep = trailer ? x : s.trailer && !pullNo({ ...s, jobs: [], ups: {} }, x, trl(s)) ? trl(s) : null, law = lawNo(s, trailer ? veh(s) : x, keep); if (law) return law; return s.cash < dayRate(s, x, trailer) ? 'Not enough cash for the first day' : '';
}
function rentVeh(s, n) {
  const no = rentNo(s, n); if (no) return no; const v = D.vehicles.find(q => q.name === n), q = s.rent = s.rent || {}, was = rigStage(s), day = dayRate(s, v), up = {}; [...SHOP.filter(i => i.fit).map(i => i.id), 'doors', 'chest'].forEach(k => { if (s.ups[k]) { up[k] = s.ups[k]; delete s.ups[k]; } });
  q.own = { veh: s.veh, cond: s.cond, fuel: s.fuel, odo: s.odo, own: s.own, ups: up, city: s.city }; if (s.trailer && pullNo({ ...s, jobs: [], ups: {} }, v, trl(s))) { q.ownT = { n: s.trailer, city: s.city }; s.trailer = null; }
  delete s.own; s.veh = n; s.cond = R.RENT.cond; s.fuel = v.tank; s.odo = 21000 + Math.floor(roll(s) * 30000); q.v = { n, day, mile: mileRate(s, v), odo: s.odo, due: s.t + 1440, spent: day }; cash(s, -day, 'RENT-1', `Rented a ${n}, first day`); if (!s.show) freshBoard(s, was); return '';
}
function rentTrl(s, n) {
  const no = rentNo(s, n, true); if (no) return no; const t = D.trailers.find(q => q.name === n), q = s.rent = s.rent || {}, was = rigStage(s), day = dayRate(s, t, true); if (s.trailer) q.ownT = { n: s.trailer, city: s.city }; s.trailer = n; q.t = { n, day, due: s.t + 1440, spent: day }; cash(s, -day, 'RENT-1', `Rented a ${n}, first day`); if (!s.show) freshBoard(s, was); return '';
}
function rentDue(s) { const q = s.rent; if (!q) return; for (const x of [q.v, q.t]) while (x && s.t >= x.due) { x.due += 1440; x.spent += x.day; cash(s, -x.day, 'RENT-1', `${x.n}, another day`); } }
const rentMiles = s => s.rent && s.rent.v ? Math.max(0, Math.round((s.odo - s.rent.v.odo) * s.rent.v.mile)) : 0;
function rentMeter(s) { const m = rentMiles(s); if (m) { cash(s, -m, 'RENT-2', `Rental mileage, ${Math.round(s.odo - s.rent.v.odo)} miles`); s.rent.v.spent += m; s.rent.v.odo = s.odo; } }
// What returning would cost today: miles driven, a full tank, and having your own rig brought here
function rentBack(s, what) {
  const q = s.rent; if (!q) return null; const all = what !== 'trl' || !q.v, veh1 = all && q.v, far = (all && q.own ? miles(q.own.city, here(s)) : 0) || (all && q.ownT ? miles(q.ownT.city, here(s)) * 0.6 : 0);
  return { miles: veh1 ? rentMiles(s) : 0, fuel: veh1 ? Math.round(Math.max(0, veh(s).tank - s.fuel) * fuelPrice(here(s), veh(s).fuel, s.t)) : 0, fetch: rnd5(far * R.RENT.fetch), all };
}
function giveBack(s, what) {
  const q = s.rent, b = rentBack(s, what); if (!q) return ''; if (s.trip) return 'Park in a city first'; if (b.all ? s.jobs.some(j => j.at) : aboard(s).some(j => j.at.sp === 'trailer')) return 'Deliver what is on board first';
  if (!b.all) { s.trailer = null; delete q.t; if (q.ownT && !q.v) { s.trailer = q.ownT.n; delete q.ownT; } log(s, 'RENT-3', 'Returned the trailer'); return ''; }
  rentMeter(s); cash(s, -b.fuel, 'RENT-2', 'Filled the rental back up'); cash(s, -b.fetch, 'RENT-3', 'Your own rig brought to you'); if (q.t || q.ownT) s.trailer = q.ownT ? q.ownT.n : null;
  const o = q.own; if (o) { s.veh = o.veh; s.cond = o.cond; s.fuel = o.fuel; s.odo = o.odo; if (o.own) s.own = o.own; else delete s.own; Object.assign(s.ups, o.ups); } delete s.rent; log(s, 'RENT-3', `Returned the rental in ${s.city}`); takeBack(s); return '';
}
function loan(s) { if (s.loan || s.cash >= R.MON.loanBelow) return; s.loan = R.MON.repay; cash(s, R.MON.loan, 'MON-4', 'Loan'); }
function payLoan(s) { if (s.cash < s.loan) return 'Not enough cash'; cash(s, -s.loan, 'MON-4', 'Loan repaid'); s.loan = 0; return ''; }
function oddJob(s) { if (s.show) return; pass(s, R.MON.oddHours * 60, 'MON-5', 'Worked a day job'); s.energy = clamp(s.energy - 30, 1, 100); cash(s, R.MON.oddPay, 'MON-5', 'Day job'); }

root.G = { comfy, charging, madeFor, wayTo, divert, around, wayOut, mustMove, callsT, clubBack, downOf, lifeOf, worthOf, RIGS, rng, any, uni, norm, clamp, rnd5, money, roll, cash, bestOver, pilotCost, RENTV, dayRate, mileRate, rentNo, rentVeh, rentTrl, rentMiles, rentMeter, rentBack, giveBack, ownNow, personName, lowOf, CATS: [...new Set([...D.items.map(i => i[1]), ...(root.MAKES || []).map(k => k.cat)])].sort(), R, D, CITY, ROAD, ITEM, CHEST, CUST, EV, RARE, KIND, rareOf, rareFits, rareLock, isAuto, unit, restPlan, motelCost, TWP, TWD, SHOP, shopNow, gearPrice, sparePrice, buySpare, fitted, ownGear, covered, myCost, filmed, TRAILERS, VEHICLES, kind, noun, tradeIn, rigLaw, lawful, lawNo, applyReg, cdlNo, getCdl, hoursLeft, permitOf, permitPlan, permitState, getPermit, waitPermit, oversize, unpermitted, statesOn, office, daylight, parkNight, bed, credit, owed, quote, swapNo, chestFits, buyVehicle, behind, payNote, payDown, noteLeft, takeBack, pullNo, pullRoom, repairCost, rigStage, names, miles, path, region, fuelPrice, makeJob, jobOf, start, rating, isNew, locked, lowRating, fewDone, tier, maxJobs, estimate, subPrice, joinSub, quitSub, modern, veh, trl, spaces, aboard, load, blocks, roomFrom, roomAt, check, spot, fitsRig, mpg, accept, find, cancel, pickupTwist, dropTwist, measure, photo, nearest, standing, trying, stowLook, stowBest, stow, packed, shiftPlan, shift, gearHere, evOpts, clubNote, clubNow, clubLeft, clubUsed, clubHelp, joinClub, quitClub, roadLog, drop, canPick, canDrop, nextDrop, wrapOf, tieOf, wraps, wrapBest, wrapUp, wrapUnits, buySup, knockRisk, sinceTie, checkLoad, slack, shuffle, unload, traps, soonerThan, fair, ask, walk, cantFit, place, inspect, haggle, settle, hour, night, sleep, here, drive, left, step, choose, refuel, repair, buy, removeChest, buyTrailer, sellTrailer, loan, payLoan, oddJob, log, turns, dims, whyNot, vehSpace, trSpace, trailerLeft, least, goesOn, chestOK, smallest, pass, fillBoard };
})(typeof window !== 'undefined' ? window : globalThis);
