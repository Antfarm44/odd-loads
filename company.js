// Your own company: drivers from the living world who keep their own rigs, work under your name and give you a share of their profit.
// s.co = { name, t0, off: office size, due: next weekly settlement, pot: your share so far this week, fix: repairs you owe a part of, made: all time, hist: past weeks [in, out], news, unread }.
// A hired driver carries the terms on their own record: d.co = { cut, p: extra benefits as letters (i insurance, f big repairs), t0, mood, made, bye: [when, why] }. Numbers are in R.CO. Nothing here draws anything.
(function (root) {
'use strict';
const G = root.G, R = G.R, C = R.CO, X = root.WORLD, { clamp } = G, DAY = 1440, WEEK = 7 * DAY;
// a fixed number from 0 to 1 for a person, and another one for each week
const hash = x => { let h = 2166136261; for (const c of x) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return G.rng(h >>> 0)(); };
const team = s => s.npc ? s.npc.d.filter(d => d.co) : [], has = (d, k) => !!d.co && d.co.p.includes(k), size = s => s.co ? C.office[s.co.off].most : 0;

/* ---------- CO-6: the memberships you need yourself: Plus or Premium, and Road Club Platinum ---------- */
const member = s => G.tier(s) > 0 && !!s.club && s.club.tier === 'plat', memberNo = s => member(s) ? '' : `Hiring takes ${[G.tier(s) ? '' : `${R.SUBS.plus.name} or Premium`, s.club && s.club.tier === 'plat' ? '' : R.CLUB.plat.name].filter(Boolean).join(', and ')}`;
// called whenever the world moves. on = 0 without the memberships, 1 with Plus, 2 with Premium. Older terms lose their letters for memberships, because everyone gets yours now
function check(s) { team(s).forEach(d => { d.co.p = d.co.p.replace(/[pg]/g, ''); }); s.co.on = member(s) ? G.tier(s) : 0; }
const plan = s => G.tier(s) > 1 ? 2 : 1, seat = s => C.club + C.sub[plan(s)];

/* ---------- CO-1: starting out ---------- */
const startNo = s => s.co ? 'You already have a company' : s.totals.jobs < C.jobs ? `Finish ${C.jobs} deliveries first. You have ${s.totals.jobs}` : G.isNew(s) || G.rating(s) < C.rating ? `You need a rating of ${C.rating} or better` : s.cash < C.fee ? `You need $${C.fee.toLocaleString('en-US')} in cash` : '';
function start(s, name) {
  const no = startNo(s); if (no) return no; name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 32); if (name.length < 2) return 'Give it a name first';
  G.cash(s, -C.fee, 'CO-1', `Started ${name}`); s.co = { name, t0: Math.round(s.t), off: 0, due: Math.round(s.t + WEEK), pot: 0, fix: 0, made: 0, hist: [], news: [], unread: 0 }; s.npc.next = 0; return '';
}
function office(s, k) {
  const o = C.office[k], up = k > s.co.off; if (!o || k === s.co.off) return ''; if (up && s.cash < o.price) return `You need $${o.price.toLocaleString('en-US')} in cash`; if (team(s).length > o.most) return `You have more than ${o.most} drivers`;
  if (up) G.cash(s, -o.price, 'CO-1', `Moved into the ${o.name.toLowerCase()}`); s.co.off = k; return '';
}

/* ---------- CO-2: what a driver earns alone, and what joining is worth to them ---------- */
const weekly = (s, d) => Math.max(150, d.wk !== undefined ? d.wk : d.got * 0.65 / Math.max(1, (s.t - d.born) / WEEK));
const insure = d => X.V[d.v].week / 2, bigOf = (d, k) => (0.012 + (1 - X.CAST[d.id].k) * 0.03) * 1200 * (0.7 + X.stage(d) * 0.5) * k;
// each part as a share of their profit
function gains(s, d, p) {
  const w = weekly(s, d), fresh = clamp(1 - d.n / 100, 0, 1), P = k => p.includes(k); if (d.co && !s.co.on) return { name: 0, rate: 0, fuel: 0, seat: 0, prem: 0, ins: 0, fix: 0 };
  return { name: fresh * (G.rating(s) >= 4.5 ? 0.08 : 0.04), rate: C.gain.rate, fuel: C.gain.fuel, seat: C.gain.seat, prem: plan(s) > 1 ? C.gain.prem : 0, ins: P('i') ? Math.min(0.12, insure(d) / w) : 0, fix: P('f') ? Math.min(0.08, bigOf(d, 3) / w) : 0 };
}
const pride = d => hash(d.id) * C.pride + (!X.nextRig(d) && !d.owe && d.cash > 30000 ? 0.05 : 0);
const need = d => 0.15 * clamp(1 - d.n / 200, 0, 1) + (d.cash < 1500 || d.owe > d.cash * 2 ? 0.05 : 0);
// the biggest share they would agree to. More benefits, a bonus, or a shaky start raise it. Experience and money in the bank lower it
function limit(s, d, p, bonus) { const g = Object.values(gains(s, d, p)).reduce((a, x) => a + x, 0); return Math.max(0, g - C.keep) / (1 + g) + need(d) - pride(d) + Math.min(0.08, (bonus || 0) / (weekly(s, d) * 10)); }
const most = (s, d, p, bonus) => C.cuts.filter(c => c <= limit(s, d, p, bonus) + 1e-9).pop() || 0;
// for somebody you already have, their recent earnings come to include the benefits, over about four weeks
function deal(s, d, cut, p) { const g = gains(s, d, p), up = 1 + g.name + g.rate + g.fuel + g.seat + g.prem, w = weekly(s, d), inc = w * (d.co ? 1 + (up - 1) * clamp(1 - (s.t - d.co.t0) / (4 * WEEK), 0, 1) : up) * cut, cost = seat(s) + (p.includes('i') ? insure(d) : 0) + (p.includes('f') ? bigOf(d, 3) : 0); return { inc, cost, net: inc - cost, alone: w }; }

/* ---------- CO-3: who is looking, hiring and changing terms ---------- */
// about one in four never want a boss. The rest look for a company some weeks, more often when things are tight
const looking = (s, d) => !d.co && !d.b && !X.crew(s, d.id).length && !d.show && d.n >= 3 && !(d.ex && s.t - d.ex < C.back * DAY) && hash(d.id + 'x') > 0.25 && hash(d.id + Math.floor(s.t / WEEK)) < 0.35 + need(d) * 1.6 && most(s, d, 'if', 0) > 0;
const pool = s => s.npc ? s.npc.d.filter(d => looking(s, d)) : [];
function offer(s, id, cut, p, bonus) {
  const d = X.find(s, id); if (!s.co) return 'Start a company first'; p = [...'if'].filter(k => p.includes(k)).join(''); if (!d) return 'They are not driving any more'; if (!C.cuts.includes(cut)) return 'Pick a share'; const name = X.CAST[id].name.split(' ')[0];
  check(s); if (d.co) { if (d.co.bye && d.co.bye[1] === 'own') return `${name} has already decided`; if (cut > d.co.cut && cut > limit(s, d, p, 0)) return `${name} would not agree to that`; d.co.cut = cut; d.co.p = p; const m = aim(s, d); if (d.co.bye && m >= 45) { delete d.co.bye; d.co.mood = 50; news(s, d, 'stay'); } return ''; }
  if (!s.co.on) return memberNo(s); if (!looking(s, d)) return `${name} is not looking for a company right now`; if (team(s).length >= size(s)) return 'You have no room for another driver. Move to a bigger office first'; if (cut > limit(s, d, p, bonus) + 1e-9) return `${name} wants to keep more than that`; if (bonus > Math.max(0, s.cash)) return 'Not enough cash for the bonus';
  if (bonus) { G.cash(s, -bonus, 'CO-3', `Signing bonus for ${X.CAST[id].name}`); d.cash += bonus; s.co.made -= bonus; } d.co = { cut, p, t0: Math.round(s.t), mood: 70, made: 0 }; news(s, d, 'join'); s.co.unread = 0; return '';
}
function part(s, id) { const d = X.find(s, id); if (!d || !d.co) return ''; delete d.co; d.ex = Math.round(s.t); news(s, d, 'let'); s.co.unread = 0; return ''; }
function news(s, d, k, x) { const N = s.co.news; N.unshift([Math.round(s.t), d.id, k, ...(x === undefined ? [] : [x])]); N.length = Math.min(N.length, 20); s.co.unread++; }

/* ---------- CO-4: staying happy, and leaving ---------- */
// where their mood is heading: the gap between the share you take and the most they would agree to today
const aim = (s, d) => clamp(62 + (limit(s, d, d.co.p, 0) - d.co.cut) * 320 - (s.co.on ? 0 : 70), 0, 100);
function moods(s, r) {
  for (const d of team(s)) { const q = d.co; if (q.bye && q.bye[1] === 'cover' && s.co.on) { delete q.bye; q.mood = 50; news(s, d, 'stay'); } if (q.bye) continue; q.mood = Math.round(q.mood + (aim(s, d) - q.mood) * 0.35);
    if (!X.nextRig(d) && !d.owe && d.cash > C.own && s.t - q.t0 > 8 * WEEK && r() < 0.05) { q.bye = [Math.round(s.t + 14 * DAY), 'own']; news(s, d, 'own'); } else if (q.mood < 30) { const why = s.co.on ? 'pay' : 'cover'; q.bye = [Math.round(s.t + WEEK), why]; news(s, d, why); } }
}

/* ---------- CO-5: the weekly settlement ---------- */
const costs = s => { const L = team(s), o = C.office[s.co.off]; return { office: o.week, seats: s.co.on ? L.length * seat(s) : 0, ins: Math.round(L.reduce((a, d) => a + (s.co.on && has(d, 'i') ? insure(d) : 0), 0)), fix: Math.round(s.co.fix) }; };
function settle(s, r) {
  const c = s.co; for (const d of team(s)) if (d.co.bye && d.co.bye[0] <= s.t) { news(s, d, 'left', d.co.bye[1]); delete d.co; d.ex = Math.round(s.t); }
  const k = costs(s), out = k.office + k.seats + k.ins + k.fix, inn = Math.round(c.pot); c.pot = c.fix = 0; c.made += inn - out; c.hist.unshift([inn, out]); c.hist.length = Math.min(c.hist.length, 12); c.due += WEEK; G.cash(s, inn - out, 'CO-5', `${c.name}, weekly settlement`); moods(s, r);
}
// called by the world when a hired driver finishes a trip. Trips that lose money are theirs alone
function paid(s, d, net) { if (net <= 0) return 0; const x = Math.round(net * d.co.cut); s.co.pot += x; d.co.made += x; return x; }
const gone = (s, d, k) => { if (d.co && s.co) news(s, d, k); };
root.COMPANY = { member, memberNo, check, team, has, size, startNo, start, office, weekly, gains, limit, most, deal, looking, pool, offer, part, aim, costs, settle, paid, gone, seat, plan };
})(typeof window !== 'undefined' ? window : globalThis);
