// How each of the other drivers likes to work: what they are after, what they say no to, and how they fit several loads into one trip.
// Everything about a person here comes from their id, so nothing is saved. Numbers are in R.WAYS. Nothing here draws anything. Loaded before world.js, which uses it.
(function (root) {
'use strict';
const G = root.G, R = G.R, W = R.WAYS, D = G.D, { miles } = G, CAST = Object.fromEntries(root.CAST.map(a => [a.id, a]));
const V = Object.fromEntries(D.vehicles.map(v => [v.name, v])), T = Object.fromEntries(D.trailers.map(t => [t.name, t])), OLD = 'Old cargo van', semi = v => /tractor/i.test(v);
// a fixed number from 0 to 1 for a person
const hash = x => { let h = 2166136261; for (const c of x) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return G.rng(h >>> 0)(); };

/* ---------- WAY-1: what they are after ---------- */
// calm: happy where they are for months. steady: a step at a time. driven: the biggest rig they can get. boss: the same, and then drivers of their own
const AIM = { calm: 'An easy pace and no pressure', steady: 'Building up slowly and carefully', driven: 'The biggest rig and the best money', boss: 'A company with drivers of their own' };

/* ---------- WAY-2: what they say no to ---------- */
const LIMIT = {
  breaks: { t: 'Anything that breaks easily', if: C => C.love !== 'fragile' && C.love !== 'history' && C.c < 0.8, no: j => j.frag > 3 },
  heavy: { t: 'Loads over 1,500 pounds', if: (C, a, top) => top < 3 && !/heavy|wheels/.test(C.love) && !C.t && a !== 'boss' && a !== 'driven', no: j => j.wt > 1500 },
  lifts: { t: 'Work with forklifts and cranes', if: (C, a, top) => top < 4 && !/heavy|wheels/.test(C.love) && a !== 'boss' && a !== 'driven', no: j => /forklift|crane|boom/i.test(j.gear) },
  far: { t: 'Trips over 500 miles', if: (C, a, top) => top < 4 && a !== 'boss' && a !== 'driven', no: j => j.mi > 500 },
  home: { t: 'Work far from home', if: (C, a, top) => top < 4 && a !== 'boss' && a !== 'driven', no: (j, C) => miles(C.home, j.from) > W.home || miles(C.home, j.to) > W.home },
  tow: { t: 'Towing a trailer', if: C => !C.t && C.v !== OLD, no: () => false },
  cdl: { t: 'Driving a semi', if: (C, a) => (a === 'driven' || a === 'boss') && !semi(C.v), no: () => false },
  one: { t: 'More than one load at a time', if: (C, a) => a !== 'boss' && a !== 'driven', no: () => false }
};
const made = {};
function style(id) {
  if (made[id]) return made[id]; const C = CAST[id], h = hash(id + 'aim'), top = Math.max(V[C.v].stage, C.t ? T[C.t].stage : 1), b = W.aims, aim = h < b[0] && C.k >= 0.6 ? 'boss' : h < b[1] ? 'driven' : h < b[2] ? 'steady' : 'calm';
  const L = Object.keys(LIMIT).filter(k => LIMIT[k].if(C, aim, top)).sort((x, y) => hash(id + x) - hash(id + y)), n = hash(id + 'no') < W.fussy[0] ? 0 : hash(id + 'no') < W.fussy[1] ? 1 : 2; return made[id] = { aim, no: L.slice(0, n) };
}
const okay = (id, j) => style(id).no.every(k => !LIMIT[k].no(j, CAST[id])), wont = id => style(id).no.map(k => LIMIT[k].t);

/* ---------- WAY-3: does it all fit at once? Rows across the floor, nothing stacked, weight counted ---------- */
const size = j => [j.L, j.W, j.H, j.wt, j.tip ? 1 : 0, j.wx, j.hand ? 1 : 0], item = z => ({ L: z[0], W: z[1], H: z[2], wt: z[3], tip: !!z[4], wx: z[5], hand: !!z[6] });
function into(it, q, S) {
  if (S.wt + it.wt > q.room || !G.goesOn(it, q)) return false; let best = null; for (const o of G.turns(it)) { if (G.whyNot(it, o, q.s)) continue; for (const r of S.rows) if (r.w + o.w <= q.s.W) { const add = Math.max(0, o.l - r.l); if (S.l + add <= q.s.L && (!best || add < best.add)) best = { add, r, o }; } if (S.l + o.l <= q.s.L && (!best || o.l < best.add)) best = { add: o.l, r: null, o }; }
  if (!best) { if (!S.rows.length && !S.wt) { S.l = q.s.L; S.wt = it.wt; S.rows.push({ l: q.s.L, w: q.s.W }); return true; } return false; } // a single load may stick out past an open bed
  if (best.r) { best.r.w += best.o.w; best.r.l += best.add; } else S.rows.push({ l: best.o.l, w: best.o.w }); S.l += best.add; S.wt += it.wt; return true;
}
// rigs = what they can fill, the biggest last: the vehicle by itself, and the trailer behind it
function packs(list, rigs) { const S = rigs.map(() => ({ rows: [], l: 0, wt: 0 })); return list.map(item).sort((a, b) => b.L * b.W - a.L * a.W).every(it => { for (let i = rigs.length - 1; i >= 0; i--) if (into(it, rigs[i], S[i])) return true; return false; }); }

/* ---------- WAY-4: stops. Each load x is { w: what, a: from, b: to, p: loaded at, d: delivered at, due, z: size, pay, h: damage, c: contract, m: a mistake } ---------- */
const stops = L => L.flatMap(x => [{ x, k: 'p', c: x.a, t: x.p }, ...(x.m === 'gone' ? [] : [{ x, k: 'd', c: x.b, t: x.d }])]).sort((a, b) => a.t - b.t || (a.k === 'd' ? -1 : 1));
// when they reach each stop from here, with a night's rest after every 11 hours at the wheel and time to load at every stop
function times(at, t, seq, mph) { let m = 0, c = at; return seq.map((q, i) => { m += miles(c, q.c); c = q.c; if (q.k === 'p') t += q.x.e || 0; return t + m / mph * 60 + 480 * Math.floor(m / mph / 11) + W.stop * (i + 1); }); }
const length = (at, seq) => { let m = 0, c = at; for (const q of seq) { m += miles(c, q.c); c = q.c; } return m; };
// the best way to work a new load into the stops ahead: the shortest detour where everything still fits and nothing gets there late
function fit(at, t, seq, aboard, x, rigs, mph, most) {
  const base = length(at, seq), hop = (c, i) => { const a = i ? seq[i - 1].c : at, b = seq[i]; return miles(a, c) + (b ? miles(c, b.c) - miles(a, b.c) : 0); }; let best = null;
  for (let i = 0; i <= seq.length; i++) { if (hop(x.a, i) > most) continue; for (let k = i; k <= seq.length; k++) {
    if (k === seq.length && i === seq.length) continue; const S = [...seq.slice(0, i), { x, k: 'p', c: x.a }, ...seq.slice(i, k), { x, k: 'd', c: x.b }, ...seq.slice(k)], extra = length(at, S) - base; if (extra > most || best && extra >= best.extra) continue;
    const T = times(at, t, S, mph); if (S.some((q, n) => q.k === 'd' && T[n] > q.x.due)) continue; const on = new Set(aboard); if (!S.every(q => { if (q.k === 'd') { on.delete(q.x); return true; } on.add(q.x); return packs([...on].map(y => y.z), rigs); })) continue; best = { S, extra, T }; } }
  return best;
}
// a quick look before the full check: is the job anywhere near the way they are going?
const near = (at, seq, j, most) => { let p = Infinity, d = Infinity, a = at; for (const q of seq) { const m = miles(a, q.c); p = Math.min(p, miles(a, j.from) + miles(j.from, q.c) - m); if (p <= most) d = Math.min(d, miles(a, j.to) + miles(j.to, q.c) - m, miles(q.c, j.to)); a = q.c; } return p + d <= most; };
root.WAYS = { style, okay, wont, AIM, hash, size, packs, stops, times, length, fit, near, semi };
})(typeof window !== 'undefined' ? window : globalThis);
