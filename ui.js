// Screens and input. All rules live in engine.js; this file only shows them and passes on taps.
(function () {
'use strict';
const G = window.G, $ = id => document.getElementById(id), R = G.R, gate = $('gate'); let KEY = ''; // KEY is set at sign-in, so two accounts on one device never mix
const esc = x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n0 = x => Math.round(x).toLocaleString('en-US'), usd = x => (x < 0 ? '-$' : '$') + n0(Math.abs(x));
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const when = t => { const d = Math.floor(t / 1440), m = Math.floor(t % 1440), h = Math.floor(m / 60); return `Day ${d + 1} ${DAYS[d % 7]}, ${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const hrs = h => h < 1 ? `${Math.round(h * 60)} min` : `${h.toFixed(h < 10 ? 1 : 0)} hours`;
// miles from where the van really is, even between cities
const away = c => { const T = s.trip; if (!T) return G.miles(s.city, c); if (c === T.to) return G.left(s); const a = T.path[T.i], b = T.path[T.i + 1]; return Math.min(T.at + G.miles(a, c), T.legs[T.i] - T.at + G.miles(b, c)); };
const clean = j => { const t = j.title.replace('URGENT: ', '').replace(/^Need (.*) moved$/, '$1'); return t[0].toUpperCase() + t.slice(1); };
const COVER = { E: 'Must stay covered', T: 'A tarp is fine', O: 'Open is fine', C: 'Keep chilled, 35°F', F: 'Keep frozen, 0°F' }, FRAG = ['', 'Tough', 'Sturdy', 'Careful', 'Fragile', 'Extremely fragile'];
let s = null, sheet = null, playing = false, speed = 5, show = 40;
const F0 = { near: 300, wt: '', L: '', W: '', H: '', pay: '', mi: '', days: '', wx: '', gear: '', cat: '', reg: '', sort: 'near', fit: false, open: false };
let ui = { tab: 'jobs', f: { ...F0 }, fopen: false };
const app = $('app'), panel = $('panel'), dlg = $('sheet');

/* ---------- saving ---------- */
let sentAt = 0, sentText = '', syncNote = '', syncing = false;
const mark = () => { try { localStorage.setItem(KEY + '.sent', sentText); } catch (e) { } };
const bare = c => JSON.stringify({ ...c, saved: 0 });
function save(now) { if (!s) return; s.saved = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(s)); localStorage.setItem(KEY + '.ui', JSON.stringify({ f: ui.f, speed })); } catch (e) { } if (Account.email && (now || Date.now() - sentAt > 15000)) sync(); }
// sends this career to the account, unless nothing changed
async function sync(force) {
  if (!Account.email || !s || syncing || (sheet && sheet.k === 'which')) return; const t = bare(s); if (t === sentText && !force) return; syncing = true; sentAt = Date.now();
  try { const r = await Account.push(JSON.stringify(s), force); if (r === 'ok') { sentText = t; mark(); syncNote = `Saved at ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`; } else if (r === 'conflict') { syncing = false; await look(); } } catch (e) { syncNote = 'Could not reach your account just now. This device still has your career.'; } syncing = false; const n = $('synced'); if (n) n.textContent = syncNote;
}
// checks whether another device has played on
async function look() { if (!Account.email || !s || (sheet && sheet.k === 'which')) return; try { const c = await Account.pull(); if (!c) return sync(); const other = revive(c.text); if (!other) return Account.took(c.rev); if (!s || bare(s) === sentText) take(other, c.rev); else { playing = false; openSheet({ k: 'which', other, rev: c.rev }); } } catch (e) { syncNote = 'Could not reach your account just now. This device still has your career.'; } }
function take(c, rev) { s = c; sentText = bare(s); mark(); if (rev !== undefined) Account.took(rev); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } playing = false; ui.tab = s.trip ? 'trip' : 'jobs'; closeSheet(); draw(); fit(); if (s.ev) openSheet({ k: 'event' }); toast('Career loaded'); }
function revive(j) { try { const x = JSON.parse(j); return x && x.v === R.VERSION && x.board ? x : null; } catch (e) { return null; } }
function loadLocal() { try { const u = JSON.parse(localStorage.getItem(KEY + '.ui') || 'null'); if (u) { ui.f = { ...F0, ...u.f }; speed = u.speed || 5; } return revive(localStorage.getItem(KEY)); } catch (e) { return null; } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { playing = false; save(true); drawTrip(); } else look(); }); addEventListener('pagehide', () => { save(true); });

let tt; function toast(t) { $('toast').textContent = t; clearTimeout(tt); tt = setTimeout(() => $('toast').textContent = '', 3800); }

/* ---------- top strip ---------- */
function top() {
  if (!s) return; $('clock').textContent = when(s.t); $('cash').textContent = usd(s.cash); $('stars').textContent = G.isNew(s) ? 'New' : `${G.rating(s).toFixed(2)} stars`;
  const e = $('mE'), f = $('mF'), fp = s.fuel / G.veh(s).tank * 100; e.querySelector('u').style.width = s.energy + '%'; e.classList.toggle('low', s.energy < R.SLP.drowsy); f.querySelector('u').style.width = fp + '%'; f.classList.toggle('low', fp < 25); e.setAttribute('aria-label', `Energy ${Math.round(s.energy)}%`); f.setAttribute('aria-label', `Fuel ${Math.round(fp)}%`);
}

/* ---------- map ---------- */
const svg = $('svg'); let vb = [0, 0, 975, 610], goal = null;
function buildMap() {
  const C = G.CITY; svg.innerHTML = `<path class="land" d="${G.D.land}"/><path class="st" d="${G.D.lines}"/><g>${G.D.edges.map(e => `<line class="rc" x1="${C[e[0]].x}" y1="${C[e[0]].y}" x2="${C[e[1]].x}" y2="${C[e[1]].y}"/>`).join('')}${G.D.edges.map(e => `<line class="rd" x1="${C[e[0]].x}" y1="${C[e[0]].y}" x2="${C[e[1]].x}" y2="${C[e[1]].y}"/>`).join('')}</g><g id="mr"></g><g id="mc">${G.names.map(n => `<circle class="c" data-a="city" data-v="${esc(n)}" cx="${C[n].x}" cy="${C[n].y}"><title>${esc(n)}</title></circle>`).join('')}</g><g id="ml"></g><g id="mp"></g><g id="mv"></g>`;
}
function setVB(v) { const r = svg.clientWidth / Math.max(1, svg.clientHeight) || 1.6; let [x, y, w, h] = v; if (w / h < r) { const k = h * r; x -= (k - w) / 2; w = k; } else { const k = w / r; y -= (k - h) / 2; h = k; } vb = [x, y, w, h]; svg.setAttribute('viewBox', vb.map(k => k.toFixed(1)).join(' ')); scaleMap(); }
function scaleMap() { const px = vb[2] / Math.max(1, svg.clientWidth); svg.querySelectorAll('.c').forEach(c => { const z = G.CITY[c.dataset.v].size; c.setAttribute('r', (2.2 + z * 0.7) * px); });
  const lim = px > 1.6 ? 5 : px > 1 ? 4 : px > 0.6 ? 2 : 1, used = []; let h = ''; const need = new Set(s ? [s.city, ...(s.trip ? [s.trip.to] : []), ...s.jobs.map(j => j.at ? j.to : j.from)] : []);
  [...G.names].sort((a, b) => need.has(b) - need.has(a) || G.CITY[b].size - G.CITY[a].size).forEach(n => { const c = G.CITY[n]; if (!need.has(n) && c.size < lim) return; if (c.x < vb[0] || c.x > vb[0] + vb[2] || c.y < vb[1] || c.y > vb[1] + vb[3]) return; const t = n.slice(0, -4), fs = 13 * px, w = t.length * fs * 0.52; const off = (s && n === s.city && !s.trip ? 24 : 7) * px; let x = c.x + off; if (x + w > vb[0] + vb[2]) x = c.x - off - w; const b = [x, c.y - fs / 2, x + w, c.y + fs / 2]; if (used.some(u => u[0] < b[2] && b[0] < u[2] && u[1] < b[3] && b[1] < u[3])) return; used.push(b); h += `<text x="${x.toFixed(1)}" y="${(c.y + fs * 0.35).toFixed(1)}" style="font-size:${fs.toFixed(2)}px">${esc(t)}</text>`; });
  $('ml').innerHTML = h; drawVan(); drawPins(); }
function pos() { if (!s) return null; if (!s.trip) return G.CITY[s.city]; const T = s.trip, a = G.CITY[T.path[T.i]], b = G.CITY[T.path[T.i + 1]] || a, k = T.at / T.legs[T.i] || 0; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, l: b.x < a.x }; }
function drawVan() { const p = pos(); if (!p) return; const k = vb[2] / Math.max(1, svg.clientWidth) * 1.15; $('mv').innerHTML = `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.l ? -k : k} ${k})"><circle r="17" fill="#ffc600" stroke="#141414" stroke-width="2.5"/><path d="M-10 -5h11v9h-11zM2 -3h4l4 4v3h-8z" fill="#141414"/><circle cx="-5.5" cy="5" r="2.8" fill="#141414" stroke="#ffc600"/><circle cx="5" cy="5" r="2.8" fill="#141414" stroke="#ffc600"/></g>`; }
function drawPins() { if (!s) return; const k = vb[2] / Math.max(1, svg.clientWidth); $('mp').innerHTML = s.jobs.map(j => { const c = G.CITY[j.at ? j.to : j.from]; return `<path class="pin" transform="translate(${c.x} ${c.y}) scale(${k})" d="M0 0C-3 -8 -9 -11 -9 -18A9 9 0 0 1 9 -18C9 -11 3 -8 0 0Z"/>`; }).join(''); }
function drawRoute() { const T = s && s.trip, p = T ? T.path.map(c => G.CITY[c].x + ',' + G.CITY[c].y).join(' ') : ''; $('mr').innerHTML = T ? `<polyline class="rt" points="${p}"/><polyline class="rt y" points="${p}"/>` : ''; }
function fit() { if (!s) return setVB([0, 0, 975, 610]); const P = [pos(), ...(s.trip ? s.trip.path.map(c => G.CITY[c]) : s.jobs.map(j => G.CITY[j.at ? j.to : j.from]))]; let a = Math.min(...P.map(p => p.x)), b = Math.max(...P.map(p => p.x)), c = Math.min(...P.map(p => p.y)), d = Math.max(...P.map(p => p.y)); const m = 45, w = Math.max(b - a, 170), h = Math.max(d - c, 110); setVB([(a + b) / 2 - w / 2 - m, (c + d) / 2 - h / 2 - m, w + 2 * m, h + 2 * m]); }
function zoom(k) { const [x, y, w, h] = vb; if (w * k > 1500 || w * k < 60) return; setVB([x + w * (1 - k) / 2, y + h * (1 - k) / 2, w * k, h * k]); }
{ let g = null; svg.addEventListener('pointerdown', e => { g = { x: e.clientX, y: e.clientY, v: [...vb], id: e.pointerId, moved: false }; }); svg.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.moved && Math.hypot(dx, dy) < 6) return; if (!g.moved) { g.moved = true; svg.setPointerCapture(e.pointerId); } const k = vb[2] / svg.clientWidth; vb[0] = g.v[0] - dx * k; vb[1] = g.v[1] - dy * k; svg.setAttribute('viewBox', vb.join(' ')); }); const end = () => { if (g && g.moved) { scaleMap(); svg.dataset.drag = 1; setTimeout(() => delete svg.dataset.drag, 0); } g = null; }; svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end); svg.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.15 : 0.87); }, { passive: false }); }
const roSize = new ResizeObserver(() => { if (svg.clientWidth) fit(); }); roSize.observe(svg);

/* ---------- jobs ---------- */
function list() {
  const f = ui.f, from = G.here(s), out = [];
  for (const b of s.board) { const j = G.jobOf(s, b), d = away(j.from); if (f.near && d > +f.near) continue; if (f.open && G.locked(s, j)) continue; if (f.wt && j.wt > +f.wt || f.L && j.L > +f.L || f.W && j.W > +f.W || f.H && j.H > +f.H || f.pay && j.pay < +f.pay || f.mi && j.mi > +f.mi || f.days && j.days < +f.days) continue;
    if (f.wx && (f.wx === 'cold' ? !'CF'.includes(j.wx) : j.wx !== f.wx)) continue; if (f.gear === 'none' && j.gearCost || f.gear === 'free' && j.yours) continue; if (f.cat && j.cat !== f.cat) continue; if (f.reg && G.D.sr[j.to.slice(-2)] !== f.reg) continue;
    out.push({ j, d }); }
  const key = { near: x => x.d * 1000 - x.j.pay / 100, pay: x => -x.j.pay, rate: x => -x.j.pay / (x.j.mi + x.d + 1), short: x => x.j.mi }[f.sort]; out.sort((a, b) => key(a) - key(b)); return out;
}
const sizeT = j => `${j.L} x ${j.W} x ${j.H} in, ${n0(j.wt)} lb`;
function drawJobs() {
  const f = ui.f; let L = list(); if (s.ups.pro && f.fit) L = L.filter(x => G.fitsRig(s, x.j).ok); const n = L.length, sel = (id, o) => `<select id="f-${id}" data-f="${id}">${o.map(([v, t]) => `<option value="${v}"${String(f[id]) === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select>`, inp = (id, t) => `<label for="f-${id}">${t}<input id="f-${id}" data-f="${id}" inputmode="numeric" value="${esc(f[id])}" placeholder="Any"></label>`;
  const act = ['wt', 'L', 'W', 'H', 'pay', 'mi', 'days', 'wx', 'gear', 'cat', 'reg'].filter(k => f[k] !== '').length;
  panel.innerHTML = `<div class="row sp"><h2>The Board${s.ups.pro ? ' Pro' : ''}</h2><button class="quiet" data-a="fopen" aria-expanded="${ui.fopen}">Filters${act ? ` (${act})` : ''}</button></div><p class="dim">${n} jobs near ${esc(G.here(s))}. Browsing takes no game time.</p>
  <div class="filters"><label for="f-near">Pickup within${sel('near', [[100, '100 miles'], [200, '200 miles'], [300, '300 miles'], [500, '500 miles'], [900, '900 miles'], ['', 'Anywhere']])}</label><label for="f-sort">Sort by${sel('sort', [['near', 'Closest'], ['pay', 'Highest pay'], ['rate', 'Best pay per mile'], ['short', 'Shortest trip']])}</label>
  ${ui.fopen ? `${inp('wt', 'Most weight (lb)')}${inp('L', 'Most length (in)')}${inp('W', 'Most width (in)')}${inp('H', 'Most height (in)')}${inp('pay', 'Least pay ($)')}${inp('mi', 'Longest trip (miles)')}${inp('days', 'At least this many days')}<label for="f-wx">Cover${sel('wx', [['', 'Any'], ['E', 'Must stay covered'], ['T', 'Tarp is fine'], ['O', 'Open is fine'], ['cold', 'Chilled or frozen']])}</label><label for="f-gear">Loading equipment${sel('gear', [['', 'Any'], ['none', 'No rental needed'], ['free', 'Nothing for me to pay']])}</label><label for="f-cat">Category${sel('cat', [['', 'Any'], ...[...new Set(G.D.items.map(i => i[1]))].sort().map(c => [esc(c), esc(c)])])}</label><label for="f-reg">Drop-off region${sel('reg', [['', 'Any'], ...Object.keys(G.D.reg).map(c => [c, c])])}</label><div style="align-self:end"><button data-a="fclear" style="width:100%">Clear filters</button></div>` : ''}
  <label class="chk"><input type="checkbox" id="f-open" data-f="open"${f.open ? ' checked' : ''}> Hide jobs that need a higher rating</label>${s.ups.pro ? `<label class="chk"><input type="checkbox" id="f-fit" data-f="fit"${f.fit ? ' checked' : ''}> Hide jobs that don't fit my rig</label>` : ''}</div>
  ${L.slice(0, show).map(({ j, d }) => { const lk = G.locked(s, j), fr = s.ups.pro ? G.fitsRig(s, j) : null; return `<button class="job${lk ? ' lock' : ''}" data-a="open" data-n="${j.n}"><span class="row sp" style="flex-wrap:nowrap;align-items:start"><h3>${esc(j.title)}</h3><span class="pay num">${usd(j.pay)}</span></span><span>${esc(j.from)} to ${esc(j.to)}, ${n0(j.mi)} miles</span><br><small>${d ? `${n0(d)} miles away` : 'Right here'}. ${sizeT(j)}. ${j.days} ${j.days > 1 ? 'days' : 'day'} to deliver.${lk ? ` Needs a ${j.minr} rating.` : ''}</small>${fr ? `<br><small class="${fr.ok ? 'good' : 'bad'}">${fr.ok ? 'Fits your rig' : esc(fr.t)}</small>` : ''}</button>`; }).join('') || '<p style="padding:24px 0">No jobs match. Try a wider pickup distance or clear the filters.</p>'}
  ${n > show ? `<p style="padding-top:14px"><button data-a="more" style="width:100%">Show more</button></p>` : ''}`;
}
const boardJob = n => { const b = s.board.find(x => x[0] === n); return b && G.jobOf(s, b); };
function rigLine() { return G.spaces(s).map(S => `<p class="fine"><b>${esc(S.label)}</b>: inside ${S.L} x ${S.W} x ${S.H} in${S.box ? '' : S.open ? ', open sides' : `, door ${S.dW} wide x ${S.dH} high`}</p>`).join('') + `<p class="fine">You can add ${n0(Math.max(0, G.load(s).vanLeft))} lb to the van${s.trailer ? ` and ${n0(Math.max(0, G.load(s).trLeft))} lb to the trailer` : ''}.</p>`; }
function jobSheet(j) {
  const d = away(j.from), lk = G.locked(s, j), fr = s.ups.pro ? G.fitsRig(s, j) : null;
  return `<div class="row sp" style="flex-wrap:nowrap;align-items:start"><h2>${esc(j.title)}</h2><h2 class="num">${usd(j.pay)}</h2></div><p>"${esc(j.desc)}"</p><dl class="facts" style="margin:0"><dt>Pickup</dt><dd>${esc(j.from)}, ${n0(d)} miles away</dd><dt>Drop-off</dt><dd>${esc(j.to)}, ${n0(j.mi)} miles</dd><dt>Listed size</dt><dd>${j.L} long x ${j.W} wide x ${j.H} high (in)</dd><dt>Listed weight</dt><dd>${n0(j.wt)} lb</dd><dt>On its side?</dt><dd>${j.tip ? 'Yes, it can be tipped' : 'No, keep it upright'}</dd><dt>Cover</dt><dd>${COVER[j.wx]}</dd><dt>Handling</dt><dd>${FRAG[j.frag]}</dd><dt>Condition</dt><dd>${esc(j.cond)}</dd><dt>Deliver in</dt><dd>${j.days} ${j.days > 1 ? 'days' : 'day'} from now</dd><dt>Equipment</dt><dd>${esc(j.gear)}${j.gearCost ? `, about ${usd(j.gearCost)}. ${j.payer === 'you' ? 'You pay' : j.payer === 'customer' ? 'Customer pays' : 'Split evenly'}` : ', no rental'}</dd><dt>Customer</dt><dd>${esc(j.who)} ${j.hist ? `${j.bad} of ${j.hist} past listings were wrong` : 'First time shipping'}</dd><dt>Past drivers say</dt><dd>${esc(j.prior)}</dd></dl><hr><div><h3>Your rig</h3>${rigLine()}${fr ? `<p class="${fr.ok ? 'good' : 'bad'}"><b>${fr.ok ? 'Fits, if the listing is right' : esc(fr.t)}</b></p>` : ''}</div><div class="row"><button class="go grow" data-a="accept" data-n="${j.n}"${lk ? ' disabled' : ''}>${lk ? `Needs a ${j.minr} rating` : 'Accept job'}</button><button data-a="close">Back</button></div>`;
}

/* ---------- trip ---------- */
const roadHtml = '<canvas id="road" aria-hidden="true"></canvas>';
function drawTrip() {
  if (!s || ui.tab !== 'trip') return; const T = s.trip;
  if (T) { const mi = G.left(s), h = mi / R.PACE[s.pace].mph, range = s.fuel * G.mpg(s);
    panel.innerHTML = `<div class="stack2">${roadHtml}<div><h2>To ${esc(T.to)}</h2><p id="tl" class="num"></p></div><div class="speed" role="group" aria-label="Speed"><button data-a="pause" aria-pressed="${!playing}">Pause</button>${R.CLK.speeds.map(x => `<button data-a="speed" data-v="${x}" aria-pressed="${playing && speed === x}">${x}x</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="Pace">${Object.keys(R.PACE).map(p => `<button data-a="pace" data-v="${p}" aria-pressed="${s.pace === p}">${p[0].toUpperCase() + p.slice(1)} ${R.PACE[p].mph}</button>`).join('')}</div><p class="fine">Gentle protects cargo and saves fuel. Fast risks tickets and knocks.</p>
    <div class="row"><button class="grow" data-a="fuel">Stop for fuel</button><button class="grow" data-a="rest">Stop to rest</button><button class="grow" data-a="nextcity"${T.stop ? ' disabled' : ''}>${T.stop ? 'Stopping ahead' : 'End at next city'}</button></div>${jobsBlock()}</div>`; tripLine(); startRoad(); }
  else panel.innerHTML = `<div class="stack2"><div><h2>${esc(s.city)}</h2><p class="dim">${G.night(s) ? 'Night' : 'Day'}. Fuel here is $${G.fuelPrice(s.city, G.veh(s).fuel, s.t).toFixed(2)} a gallon.</p></div>${jobsBlock()}<div class="row"><button class="grow" data-a="fuel">Fill up</button><button class="grow" data-a="rest">Rest</button></div>${s.jobs.length ? '' : '<button class="go" data-a="tab" data-v="jobs">Find a job</button>'}<p class="fine">You can also tap any city on the map to drive there.</p></div>`;
}
function tripLine() { const T = s.trip, e = $('tl'); if (!T || !e) return; const mi = G.left(s), h = mi / R.PACE[s.pace].mph; e.textContent = `${n0(mi)} miles left, ${hrs(h)} of driving. Fuel for about ${n0(s.fuel * G.mpg(s))} miles.`; }
function dueT(j) { const h = (j.due - s.t) / 60; return h < 0 ? `<b class="bad">Late by ${hrs(-h)}</b>` : `<span class="${h < 12 ? 'bad' : ''}">Due in ${h > 48 ? Math.floor(h / 24) + ' days' : hrs(h)}</span>`; }
const bk = j => { if (!j.at) return ''; const m = G.shuffle(s, j); return m.items.length ? ` Behind the ${esc(names2(m.items))}: ${mins(m.min)} extra to unload.` : ''; };
function jobsBlock() {
  if (!s.jobs.length) return '<p>No jobs booked yet.</p>';
  return `<div>${s.jobs.map(j => { const to = j.at ? j.to : j.from, here = !s.trip && s.city === to, pk = G.canPick(s, j), dp = G.canDrop(s, j); return `<div style="padding:12px 0;border-top:1.5px solid var(--line)"><div class="row sp" style="flex-wrap:nowrap"><h3>${esc(clean(j))}</h3><b class="num">${usd(j.pay)}</b></div><p class="fine">${j.at ? 'On board' : 'Waiting for pickup'}. ${j.at ? 'Drop-off' : 'Pickup'} in ${esc(to)}${here ? '' : `, ${n0(away(to))} miles`}. ${dueT(j)}${bk(j)}</p>${s.trip ? '' : `<div class="row" style="margin-top:8px">${pk ? `<button class="go grow" data-a="pickup" data-n="${j.n}">Go to pickup</button>` : dp ? `<button class="go grow" data-a="drop" data-n="${j.n}">Make the delivery</button>` : `<button class="go grow" data-a="plan" data-v="${esc(to)}" data-n="${j.n}">Drive to ${j.at ? 'drop-off' : 'pickup'}</button>`}${j.at ? '' : `<button data-a="cancelask" data-n="${j.n}">Cancel job</button>`}</div>`}</div>`; }).join('')}</div>`;
}
function planSheet(to, n) {
  const j = n && G.find(s, n), local = to === s.city, mi = local ? (j ? j.mi : 20) : G.miles(s.city, to), h = mi / R.PACE[s.pace].mph, gal = mi / G.mpg(s), p = local ? [] : G.path(s.city, to), nights = Math.floor(h / 11), eta = s.t + (h + nights * 10) * 60;
  return `<h2>Drive to ${esc(to)}</h2><dl class="facts" style="margin:0"><dt>Distance</dt><dd>${n0(mi)} miles</dd><dt>Driving time</dt><dd>${hrs(h)}${nights ? `, plus about ${nights} ${nights > 1 ? 'nights' : 'night'} of sleep` : ''}</dd><dt>Arrive around</dt><dd>${when(eta)}</dd><dt>Fuel needed</dt><dd>${gal.toFixed(1)} gallons. You have ${s.fuel.toFixed(1)}</dd>${j ? `<dt>Deadline</dt><dd>${when(j.due)}</dd>` : ''}${p.length > 2 ? `<dt>By way of</dt><dd>${p.slice(1, -1).map(c => esc(c.slice(0, -4))).join(', ')}</dd>` : ''}</dl>${s.energy < 45 ? '<p class="bad">You are already tired. Consider resting first.</p>' : ''}<div class="row"><button class="go grow" data-a="drive" data-v="${esc(to)}" data-n="${n || ''}">Start driving</button><button data-a="close">Back</button></div>`;
}
function restSheet() { const m = Math.round(R.SLP.motel.cost * G.region(G.here(s))[2] / 5) * 5; return `<h2>Rest</h2><p>Energy is ${Math.round(s.energy)}%. Below ${R.SLP.drowsy}% you get drowsy. Night driving tires you faster.</p><button class="opt" data-a="sleep" data-v="motel"${s.cash < m ? ' disabled' : ''}>Motel, ${usd(m)}<span>10 hours. Energy back to 100%</span></button><button class="opt" data-a="sleep" data-v="van">Sleep in the van, free<span>10 hours. Energy back to 80%</span></button><button class="opt" data-a="sleep" data-v="nap">Nap, free<span>2 hours. Adds 20% energy</span></button><button data-a="close">Back</button>`; }

/* the road view */
let rafR = 0, dist = 0;
function startRoad() { cancelAnimationFrame(rafR); const c = $('road'); if (!c) return; const dpr = Math.min(2, devicePixelRatio || 1); c.width = c.clientWidth * dpr; c.height = 112 * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr); paintRoad(c, x); }
function mix(a, b, k) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); }
function paintRoad(c, x) {
  if (!c.isConnected) return; const W = c.clientWidth, H = 112, h = G.hour(s), day = Math.max(0, Math.min(1, h < 12 ? (h - 5) / 2 : (20.5 - h) / 2)), dusk = Math.max(0, 1 - Math.abs(h < 12 ? h - 6 : h - 19.5) / 1.6);
  const g = x.createLinearGradient(0, 0, 0, 74); g.addColorStop(0, mix('#0b1830', '#7db9da', day)); g.addColorStop(1, mix(mix('#1c2f45', '#d3e9ee', day), '#f2a65a', dusk * 0.8)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (day < 0.4) { x.fillStyle = `rgba(255,255,255,${0.8 - day * 2})`; for (let i = 0; i < 26; i++) x.fillRect((i * 97.3) % W, (i * 31.7) % 48, 1.4, 1.4); }
  const hill = (sp, base, amp, col, f) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W + 8; i += 8) { const q = (i + dist * sp) * f; x.lineTo(i, base - amp * (0.5 + 0.5 * Math.sin(q) * Math.cos(q * 0.43 + 1))); } x.lineTo(W, H); x.fill(); };
  hill(0.06, 70, 34, mix('#16293a', '#9dbfb4', day), 0.011); hill(0.18, 78, 22, mix('#13271f', '#6f9f73', day), 0.019); hill(0.4, 84, 9, mix('#0e1f17', '#4d8557', day), 0.03);
  x.fillStyle = mix('#0d1b14', '#3d7048', day); for (let i = -1; i < W / 130 + 1; i++) { const q = i * 130 - (dist * 0.75) % 130 + 30; x.beginPath(); x.moveTo(q, 85); x.lineTo(q + 9, 58); x.lineTo(q + 18, 85); x.fill(); }
  x.fillStyle = mix('#1a1e20', '#555c5e', day); x.fillRect(0, 84, W, 28); x.fillStyle = mix('#8d8456', '#f4df8a', day); for (let i = -1; i < W / 44 + 1; i++) x.fillRect(i * 44 - (dist * 1.6) % 44, 98, 22, 2.6);
  const vx = W * 0.42, b = playing ? Math.sin(dist * 0.35) * 0.7 : 0, vy = 95 + b;
  if (day < 0.5) { const l = x.createLinearGradient(vx + 66, 0, vx + 220, 0); l.addColorStop(0, 'rgba(255,240,180,.55)'); l.addColorStop(1, 'rgba(255,240,180,0)'); x.fillStyle = l; x.beginPath(); x.moveTo(vx + 64, vy - 13); x.lineTo(vx + 220, vy - 24); x.lineTo(vx + 220, vy + 12); x.lineTo(vx + 64, vy - 6); x.fill(); }
  const wheel = (a, r) => { x.fillStyle = '#111'; x.beginPath(); x.arc(a, vy + b * -1, r, 0, 7); x.fill(); x.fillStyle = '#b8bfc2'; x.beginPath(); x.arc(a, vy - b, r * 0.45, 0, 7); x.fill(); };
  if (s.trailer) { x.fillStyle = '#2a2f31'; x.fillRect(vx - 34, vy - 5, 36, 3); if (/enclosed/.test(s.trailer)) { x.fillStyle = mix('#5e6a70', '#dfe5e6', day); x.fillRect(vx - 82, vy - 37, 60, 33); x.fillStyle = 'rgba(0,0,0,.14)'; x.fillRect(vx - 82, vy - 14, 60, 10); } else { x.fillStyle = '#6b4a2c'; x.fillRect(vx - 82, vy - 9, 60, 5); x.fillStyle = '#2a2f31'; x.fillRect(vx - 82, vy - 20, 2, 12); x.fillRect(vx - 24, vy - 20, 2, 12); x.fillRect(vx - 82, vy - 20, 60, 2); if (G.aboard(s).some(j => j.at.sp === 'trailer')) { x.fillStyle = '#c8321f'; x.fillRect(vx - 72, vy - 28, 36, 19); } } wheel(vx - 52, 7); }
  x.fillStyle = mix('#7a4a22', '#e8932f', day); x.beginPath(); x.moveTo(vx, vy - 38); x.lineTo(vx + 42, vy - 38); x.quadraticCurveTo(vx + 50, vy - 37, vx + 55, vy - 23); x.lineTo(vx + 66, vy - 19); x.lineTo(vx + 67, vy - 5); x.lineTo(vx, vy - 5); x.fill();
  x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(vx, vy - 14, 67, 9); x.fillStyle = mix('#26333a', '#bfe0ea', day); x.beginPath(); x.moveTo(vx + 33, vy - 34); x.lineTo(vx + 42, vy - 34); x.lineTo(vx + 50, vy - 22); x.lineTo(vx + 33, vy - 22); x.fill(); x.strokeStyle = 'rgba(0,0,0,.25)'; x.strokeRect(vx + 4, vy - 33, 24, 22); x.fillStyle = '#ffe9a8'; x.fillRect(vx + 63, vy - 17, 4, 5); x.fillStyle = '#c8321f'; x.fillRect(vx, vy - 20, 2.5, 6); wheel(vx + 14, 7.5); wheel(vx + 52, 7.5);
}

/* ---------- the driving loop: the page only moves the clock here ---------- */
let cruise = speed, last = 0, carry = 0, saveAt = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (!s || !s.trip || !playing || sheet || ui.tab !== 'trip') return;
  carry += dt * speed * R.CLK.gameMinPerSec; dist += dt * (40 + speed * 14); let r = '';
  while (carry >= 0.5 && !r && s.trip) { carry -= 0.5; r = G.step(s, 0.5); }
  top(); drawVan(); tripLine(); $('map').classList.toggle('night', G.night(s)); const c = $('road'); if (c) paintRoad(c, c.getContext('2d'));
  if (now - saveAt > 4000) { saveAt = now; save(); }
  if (r) { carry = 0; if (r === 'arrived') arrive(); else if (r === 'event') { cruise = speed; speed = 1; openSheet({ k: 'event' }); } else { speed = 1; playing = false; drawTrip(); toast(r === 'low' ? 'Fuel is getting low' : 'You are getting drowsy. Rest soon.'); } save(true); }
}
function arrive() { playing = false; const T = s.city, j = G.nextDrop(s) || s.jobs.find(k => G.canPick(s, k)); draw(); fit(); if (j) openSheet({ k: j.at ? 'drop' : 'pick', n: j.n }); else toast(`Arrived in ${T}`); }

/* ---------- floor plans ---------- */
function planSvg(S, B, me) { // rear door is on the left; length runs left to right
  const L = S.L * (S.open ? 1.12 : 1), pad = 14, W = Math.max(S.W, me ? me.w : 0), box = `${-pad} ${-pad} ${L + pad * 2} ${W + pad * 2 + 6}`;
  const lab = (b, t) => b.l > 16 && b.w > 9 ? `<text x="${b.x + 3}" y="${b.y + 8}">${esc(t.length * 3 > b.l - 5 ? t.slice(0, Math.max(3, Math.floor((b.l - 6) / 3))) : t)}</text>` : '';
  return `<svg class="plan" data-sp="${S.id}" viewBox="${box}" role="img" aria-label="Floor plan of ${esc(S.label)}"><rect class="fl" x="0" y="0" width="${S.L}" height="${S.W}"/>${S.box ? '' : `<line class="dr" x1="0" x2="0" y1="${S.open ? 0 : (S.W - S.dW) / 2}" y2="${S.open ? S.W : (S.W + S.dW) / 2}"/>`}${B.map(b => `<rect class="${b.chest ? 'ch' : 'it'}${b.hot ? ' hot' : ''}"${b.j ? ` data-j="${b.j.n}"` : ''} x="${b.x}" y="${b.y}" width="${b.l}" height="${b.w}"/>${lab(b, b.chest ? 'Freezer chest' : b.j.item)}`).join('')}${me ? `<rect class="me${me.ok ? '' : ' no'}" id="me" x="${me.x}" y="${me.y}" width="${me.l}" height="${me.w}"/>${lab(me, me.t)}` : ''}<text class="d" x="0" y="-4">Rear door</text><text class="d" x="0" y="${W + 11}">${S.L} in long, ${S.W} in wide, ${S.H} in high</text></svg>`;
}
function meter() { const L = G.load(s), p = L.pct, c = p > 0.9 ? 'hi' : p > 0.7 ? 'mid' : ''; return `<div><div class="row sp"><b>Load meter</b><b class="num">${Math.round(p * 100)}%</b></div><div class="bar ${c}"><i style="width:${Math.min(100, p * 100)}%"></i></div><p class="fine" style="margin-top:4px">You can add ${n0(Math.max(0, L.vanLeft))} lb to the van${s.trailer ? `, or ${n0(Math.max(0, L.trLeft))} lb to the trailer (limited by ${L.trWhy})` : ''}. ${p > 1 ? 'Overloaded: heavy wear and breakdowns.' : p > 0.9 ? 'Heavy wear, some breakdown risk.' : p > 0.7 ? 'Faster wear.' : ''}</p></div>`; }

/* ---------- unloading order: words for what the rules found ---------- */
const mins = m => m < 60 ? `${m} min` : `${(m / 60).toFixed(1).replace('.0', '')} ${m === 60 ? 'hour' : 'hours'}`, names2 = l => l.map(k => k.item.toLowerCase()).join(', ');
const costT = m => `${mins(m.min)}${m.cost ? ` and ${usd(m.cost)} to rent a ${m.rent.join(' and ').toLowerCase()}` : ''}`;
function orderInfo(j, P, c) {
  if (!c.ok) return { hot: [], html: '', btn: 'Load here' }; const m = G.shuffle(s, j, { ...P, l: c.o.l, w: c.o.w }), t = G.traps(s, j, P, c.o); let html = '';
  if (m.items.length) html += `<p class="bad">In the way now: the ${esc(names2(m.items))}. Moving it out and back takes ${costT(m)}.</p>`;
  if (t.length) html += `<p class="warn"><b>Blocks: ${t.map(k => `${esc(k.item.toLowerCase())} (${esc(k.to.slice(0, -4))})`).join(', ')}.</b> ${s.ups.pro ? (t.some(k => G.soonerThan(s, k, j)) ? 'You will likely reach that stop first, so unloading there will cost extra time.' : 'That stop is farther than this one, so this should come off first.') : 'Fine if this one comes off first.'}</p>`;
  return { hot: [...m.items, ...t].map(k => k.n), html, btn: m.items.length ? `Move and load, ${mins(m.min)}` : 'Load here' };
}
/* ---------- pickup ---------- */
const optBtn = (o, i, a, n) => `<button class="opt${i ? '' : ' go'}" data-a="${a}" data-i="${i}" data-n="${n || ''}">${esc(o.t)}<span>${esc(o.d || '')}</span></button>`;
function pickSheet(S) {
  const j = G.find(s, S.n); if (!j) return ''; const tw = G.pickupTwist(j), head = `<h2>Pickup: ${esc(clean(j))}</h2>`;
  if (tw) return `<div class="sign"><h2>${esc(j.tw)}</h2><p>${esc(tw.text)}</p></div>${tw.o.map((o, i) => optBtn(o, i, 'ptw', j.n)).join('')}`;
  if (!S.load) { const off = j.measured && j.wrong, f = off && !j.reported ? G.fair(s, j) : null;
    return `${head}<p>${esc(j.who)} is waiting beside it. Loading and checking take no game time.</p><dl class="facts" style="margin:0"><dt>Listed</dt><dd>${sizeT(j)}</dd>${j.measured ? `<dt>Measured</dt><dd class="${off ? 'bad' : 'good'}">${sizeT(j.real)}</dd>` : ''}${j.crack ? '<dt>Photo shows</dt><dd class="bad">An old crack on one side</dd>' : ''}</dl><div class="row"><button class="grow" data-a="measure" data-n="${j.n}"${j.measured ? ' disabled' : ''}>${j.measured ? 'Measured' : 'Measure and weigh it'}</button><button class="grow" data-a="photo" data-n="${j.n}"${j.photo ? ' disabled' : ''}>${j.photo ? 'Photo taken' : 'Take a photo'}</button></div>
    ${f ? `<hr><h3>The listing is wrong</h3><p>A fair price for the difference is <b>${usd(f.total)}</b>${f.displaced ? `, including ${usd(f.displaced)} for a booked job that will no longer fit` : ''}.</p>${S.msg ? `<p class="bad">${esc(S.msg)}</p>` : ''}<button class="opt go" data-a="ask" data-v="1" data-n="${j.n}">Ask for ${usd(f.total)} more<span>They usually agree</span></button><button class="opt" data-a="ask" data-v="1.5" data-n="${j.n}">Ask for ${usd(f.total * 1.5)} more<span>Pushing it</span></button><button class="opt" data-a="ask" data-v="2.25" data-n="${j.n}">Ask for ${usd(f.total * 2.25)} more<span>Long shot</span></button><button class="opt" data-a="keep" data-n="${j.n}">Take it at the same price<span>The customer will be happier</span></button><button class="opt" data-a="walk" data-n="${j.n}">Report it and walk away<span>They cannot rate you, and you are paid for the drive here</span></button>` : `${S.ok ? `<p class="good"><b>${esc(S.ok)}</b></p>` : ''}<button class="go" data-a="toload" data-n="${j.n}">Load it up</button>`}<button data-a="close">Leave for now</button>`; }
  const sp = G.spaces(s), P = S.p, c = G.check(s, j, P.sp, P.x, P.y, P.rot, P.tip), o = c.o || G.turns(G.dims(j)).find(k => k.rot === P.rot && k.tip === P.tip), Sp = sp.find(k => k.id === P.sp), O = orderInfo(j, P, c);
  return `<h2>Load it up</h2><p class="fine">Drag the yellow box, or let the game find a spot. The rear door is on the left.</p>${sp.length > 1 ? `<div class="seg">${sp.map(k => `<button data-a="space" data-v="${k.id}" aria-pressed="${k.id === P.sp}">${k.id === 'van' ? 'Van' : k.id === 'trailer' ? 'Trailer' : 'Freezer chest'}</button>`).join('')}</div>` : ''}${planSvg(Sp, G.blocks(s, P.sp, j.n).map(b => ({ ...b, hot: b.j && O.hot.includes(b.j.n) })), { x: P.x, y: P.y, l: o.l, w: o.w, ok: c.ok, t: j.item })}<p>Standing ${o.h} in high and ${o.w} in wide. ${Sp.open || Sp.box ? '' : `Door is ${Sp.dW} wide x ${Sp.dH} high.`}</p><p class="${c.ok ? 'good' : 'bad'}" id="verdict"><b>${esc(c.t)}</b></p><div id="order">${O.html}</div><div class="row"><button class="grow" data-a="turn">Turn</button>${j.tip && P.sp !== 'chest' ? '<button class="grow" data-a="tip">Tip on side</button>' : ''}<button class="grow" data-a="auto">Find a spot</button></div>${j.yours && !j.geared ? `<p>Loading needs: ${esc(j.gear.toLowerCase())}. Your cost is <b>${usd(j.yours)}</b> for both ends.</p>` : ''}<button class="go" data-a="placeit"${c.ok ? '' : ' disabled'}>${O.btn}</button><button data-a="cantask" data-n="${j.n}">It won't fit</button>`;
}
{ let g = null; dlg.addEventListener('pointerdown', e => { if (e.target.id !== 'me') return; const v = e.target.closest('svg'), m = v.getScreenCTM(); g = { k: 1 / m.a, x: e.clientX, y: e.clientY, p: { ...sheet.p } }; e.preventDefault(); });
  addEventListener('pointermove', e => { if (!g || !sheet || !sheet.p) return; const S = G.spaces(s).find(k => k.id === sheet.p.sp), j = G.find(s, sheet.n), o = G.turns(G.dims(j)).find(k => k.rot === sheet.p.rot && k.tip === sheet.p.tip); const cl = (v, m) => Math.max(0, Math.min(Math.max(0, m), Math.round(v))); sheet.p.x = cl(g.p.x + (e.clientX - g.x) * g.k, S.L * (S.open ? 1.12 : 1) - o.l); sheet.p.y = cl(g.p.y + (e.clientY - g.y) * g.k, S.W - o.w); const c = G.check(s, j, sheet.p.sp, sheet.p.x, sheet.p.y, sheet.p.rot, sheet.p.tip), r = $('me'); if (r) { r.setAttribute('x', sheet.p.x); r.setAttribute('y', sheet.p.y); r.classList.toggle('no', !c.ok); const t = r.nextElementSibling; if (t && !t.classList.contains('d')) { t.setAttribute('x', sheet.p.x + 3); t.setAttribute('y', sheet.p.y + 8); } $('verdict').className = c.ok ? 'good' : 'bad'; $('verdict').textContent = c.t; const pb = dlg.querySelector('[data-a=placeit]'), O = orderInfo(j, sheet.p, c); pb.disabled = !c.ok; pb.textContent = O.btn; $('order').innerHTML = O.html; dlg.querySelectorAll('.plan [data-j]').forEach(q => q.classList.toggle('hot', O.hot.includes(+q.dataset.j))); } });
  addEventListener('pointerup', () => { if (g) { g = null; if (sheet) drawSheet(); } }); }

// starting position: up against the front wall
function front(j, sp, rot, tip) { const S = G.spaces(s).find(k => k.id === sp), o = G.turns(G.dims(j)).find(k => k.rot === rot && k.tip === tip) || G.turns(G.dims(j))[0]; return { sp, x: S.box ? 0 : Math.max(0, S.L - o.l), y: 0, rot: o.rot, tip: o.tip }; }

/* ---------- drop-off ---------- */
function blockedSheet(j, m, S) { const first = m.items.find(k => G.canDrop(s, k) && !G.shuffle(s, k).items.length), sp = j.at.sp === 'chest' ? 'van' : j.at.sp, Sp = G.spaces(s).find(k => k.id === sp);
  return `<h2>${esc(clean(j))} is blocked</h2><p>The ${esc(names2(m.items))} ${m.items.length > 1 ? 'have' : 'has'} to come off first, then go back on. That takes <b>${costT(m)}</b>.</p>${planSvg(Sp, G.blocks(s, sp).map(b => ({ ...b, hot: b.j && m.items.includes(b.j) })))}${S.msg ? `<p>${esc(S.msg)}</p>` : ''}${S.err ? `<p class="bad">${esc(S.err)}</p>` : ''}${first ? `<button class="go" data-a="drop" data-n="${first.n}">Deliver the ${esc(first.item.toLowerCase())} first</button>` : ''}<button class="${first ? '' : 'go'}" data-a="unload" data-n="${j.n}">Move and reload, ${mins(m.min)}${m.cost ? `, ${usd(m.cost)}` : ''}</button><p class="fine">Each item you move has a small chance of a knock.</p><button data-a="close">Not now</button>`; }
function dropSheet(S) {
  if (S.done) { const r = S.done; return `<h2>${usd(r.pay + r.tip)} earned</h2>${r.tip ? `<p class="good">That includes a ${usd(r.tip)} tip.</p>` : ''}<p><b>${r.stars} of 5 stars</b> from ${esc(r.who)}: "${esc(r.text)}"</p><p class="dim">Your rating: ${G.isNew(s) ? `New, ${s.reviews.length} of ${R.RAT.newUntil} reviews` : G.rating(s).toFixed(2)}. Cash: ${usd(s.cash)}.</p><button class="go" data-a="afterdrop">Continue</button>`; }
  const j = G.find(s, S.n); if (!j) return ''; const tw = G.dropTwist(j); if (tw) return `<div class="sign"><h2>${esc(j.tw)}</h2><p>${esc(tw.text)}</p></div>${tw.o.map((o, i) => optBtn(o, i, 'dtw', j.n)).join('')}`;
  if (!j.out && !j.insp) { const m = G.shuffle(s, j); if (m.items.length) return blockedSheet(j, m, S); }
  const I = G.inspect(s, j), t = I.tried || {}, due = j.pay - I.lateCut - I.cut, mood = ['Furious', 'Annoyed', 'A bit cold', 'Neutral', 'Friendly', 'Happy', 'Delighted'][Math.round(j.mood)];
  return `<h2>Drop-off: ${esc(clean(j))}</h2>${S.msg ? `<p><b>${esc(S.msg)}</b></p>` : `<p>${esc(j.who)} ${I.claim ? 'walks around it slowly, then points.' : 'looks it over and nods.'}</p>`}<dl class="facts" style="margin:0"><dt>Agreed pay</dt><dd>${usd(j.pay)}</dd>${I.late ? `<dt>Late</dt><dd class="bad">${I.late} ${I.late > 1 ? 'days' : 'day'}, -${usd(I.lateCut)}</dd>` : ''}${I.claim ? `<dt>Damage claim</dt><dd class="${I.cut ? 'bad' : 'good'}">${I.cut ? `${I.claim}% claimed, -${usd(I.cut)}` : 'Dropped'}</dd>` : ''}<dt>You get</dt><dd>${usd(due)}</dd><dt>Customer</dt><dd>${mood}</dd></dl>${I.cut && !I.done ? `${j.photo ? `<button class="opt" data-a="haggle" data-v="photo" data-n="${j.n}"${t.photo ? ' disabled' : ''}>Show the pickup photo<span>Settles it if the damage is old or made up</span></button>` : '<p class="fine">You did not take a photo at pickup, so you cannot prove its condition.</p>'}<button class="opt" data-a="haggle" data-v="split" data-n="${j.n}"${t.split ? ' disabled' : ''}>Offer to split it<span>Lose half the deduction if they agree</span></button><button class="opt" data-a="haggle" data-v="firm" data-n="${j.n}"${t.firm ? ' disabled' : ''}>Hold firm<span>Could save it all, but likely annoys them</span></button>` : ''}<button class="go" data-a="settle" data-n="${j.n}">${I.cut && !I.done ? `Accept ${usd(due)}` : 'Finish the job'}</button>`;
}

/* ---------- rig ---------- */
function drawRig() {
  const V = G.veh(s), T = G.trl(s), tank = V.tank, fix = (100 - s.cond) * R.MON.repairPerPoint;
  panel.innerHTML = `<div class="stack2"><h2>${esc(V.name)}${T ? ` and ${esc(T.name)}` : ''}</h2>${meter()}${G.spaces(s).map(S => `<div><h3>${esc(S.label)}</h3>${planSvg(S, G.blocks(s, S.id).map(b => S.box ? { ...b, x: 0, y: 0 } : b))}<p class="fine" style="margin-top:6px">Inside: ${S.L} long x ${S.W} wide x ${S.H} high (in). ${S.box ? 'Loads from the top. Up to 110 lb.' : S.open ? 'Open sides. Cargo may hang 12% past the end.' : `Door opening: ${S.dW} wide x ${S.dH} high (in).`}</p></div>`).join('')}
  <dl class="facts" style="margin:0"><dt>Van can carry</dt><dd>${n0(V.gvwr - V.curb - R.CAP.driver)} lb</dd><dt>Can tow</dt><dd>${n0(V.tow)} lb</dd>${T ? `<dt>Trailer holds</dt><dd>${n0(T.gvwr - T.empty)} lb</dd>` : ''}<dt>Mileage now</dt><dd>${G.mpg(s).toFixed(1)} mpg</dd><dt>Fuel</dt><dd>${s.fuel.toFixed(1)} of ${tank} gallons</dd><dt>Condition</dt><dd class="${s.cond < 50 ? 'bad' : ''}">${Math.round(s.cond)}%</dd><dt>Odometer</dt><dd>${n0(s.odo)} miles</dd></dl>
  <div class="row"><button class="grow" data-a="fuel">Fill up</button><button class="grow" data-a="repair"${s.trip || s.cash < R.MON.repairPerPoint || s.cond > 98 ? ' disabled' : ''}>Repair, ${usd(Math.min(fix, Math.max(0, s.cash)))}</button></div>
  <hr><h2>Shop</h2>${G.SHOP.map(i => `<div class="row sp" style="flex-wrap:nowrap;align-items:start"><div><h3>${i.name}, ${usd(i.price)}${i.week ? ' a week' : ''}</h3><p class="fine">${i.d}.</p></div>${s.ups[i.id] ? (i.id === 'chest' ? '<button data-a="sellchest">Sell, $240</button>' : i.id === 'pro' ? '<button data-a="stoppro">Stop</button>' : '<b class="good">Owned</b>') : `<button data-a="buy" data-v="${i.id}"${s.cash < i.price ? ' disabled' : ''}>Buy</button>`}</div>`).join('')}
  ${G.TRAILERS.map(n => { const t = G.D.trailers.find(x => x.name === n), own = s.trailer === n; return `<div class="row sp" style="flex-wrap:nowrap;align-items:start"><div><h3>${esc(n)}, ${usd(t.price)}</h3><p class="fine">Inside ${t.L} x ${t.W} x ${t.H} in${t.type === 'Open' ? ', open sides' : `, door ${t.dW} wide x ${t.dH} high`}. Holds ${n0(t.gvwr - t.empty)} lb. Mileage drops to ${Math.round(t.keep * 100)}%.</p></div>${own ? `<button data-a="selltrailer">Sell, ${usd(t.price * 0.6)}</button>` : `<button data-a="buytrailer" data-v="${esc(n)}"${s.trailer || s.trip || s.cash < t.price ? ' disabled' : ''}>Buy</button>`}</div>`; }).join('')}</div>`;
}

/* ---------- account ---------- */
function acctBlock() { return `<div><h2>Your account</h2><p class="fine">Signed in as ${esc(Account.email)}. Sign in on another device to continue there.</p><p class="fine" id="synced">${esc(syncNote || 'Your career saves to your account as you play.')}</p></div><button data-a="signout">Sign out</button>`; }
// the first page: sign in, create an account, forgot password, or set a new one
const GATE = {
  in: ['Sign in', '', 'Sign in', 'current-password'], up: ['Create your account', 'Your career saves to it, so you can play on any device.', 'Create account', 'new-password'],
  forgot: ['Reset your password', 'Enter your account email and we will send you a link.', 'Send the link', ''], reset: ['Choose a new password', 'Your other devices will need it the next time they sign in.', 'Save password', 'new-password']
};
function openGate(mode, note, good) {
  const [h, t, b, ac] = GATE[mode], old = $('gmail') ? $('gmail').value : ''; app.hidden = true; gate.hidden = false; gate.dataset.mode = mode;
  gate.innerHTML = `<div class="gsign"><h1>Odd Loads</h1><p>One old van. A country full of strange cargo.</p></div><form id="gform" novalidate><h2>${h}</h2>${t ? `<p class="dim">${t}</p>` : ''}
  ${mode === 'reset' ? `<input type="email" autocomplete="username" value="${esc(Account.email || '')}" hidden>` : `<label for="gmail">Email<input id="gmail" type="email" inputmode="email" autocomplete="${ac === 'current-password' ? 'username' : 'email'}" autocapitalize="none" spellcheck="false" value="${esc(old)}"></label>`}
  ${ac ? `<label for="gpass">${mode === 'reset' ? 'New password' : 'Password'}<input id="gpass" type="password" autocomplete="${ac}"></label>` : ''}${ac === 'new-password' ? '<p class="fine">At least 8 characters.</p>' : ''}
  <p id="gerr" role="alert" class="${good ? 'good' : 'bad'}">${esc(note || '')}</p><button class="go" id="ggo">${b}</button>
  ${mode === 'in' ? '<button type="button" data-a="gate" data-v="up">Create account</button><button type="button" class="quiet" data-a="gate" data-v="forgot">Forgot password?</button>' : mode === 'reset' ? '' : '<button type="button" data-a="gate" data-v="in">Back to sign in</button>'}</form>`;
}
const gsay = (t, good) => { const n = $('gerr'); if (n) { n.textContent = t; n.className = good ? 'good' : 'bad'; } };
gate.addEventListener('submit', async e => {
  e.preventDefault(); const mode = gate.dataset.mode, b = $('ggo'), label = b.textContent, mail = $('gmail'), pass = $('gpass');
  if (mail && !/^\S+@\S+\.\S+$/.test(mail.value.trim())) return gsay('Enter your email address.'); if (pass && !pass.value) return gsay('Enter a password.');
  b.disabled = true; b.textContent = 'One moment...'; gsay('');
  try {
    if (mode === 'in') { await Account.signIn(mail.value, pass.value); return await enter(); }
    if (mode === 'up') { if (await Account.signUp(mail.value, pass.value)) return await enter(); return openGate('in', 'Check your email and open the link to finish, then sign in.', true); }
    if (mode === 'forgot') { await Account.forgot(mail.value); gsay('If that email has an account, a reset link is on its way. Check spam too.', true); }
    if (mode === 'reset') { await Account.setPassword(pass.value); await enter(); toast('New password saved'); return; }
  } catch (x) { gsay(x.say || 'Something went wrong. Try again in a moment.'); }
  if (b.isConnected) { b.disabled = false; b.textContent = label; }
});
// signed in: open the career on this device, or fetch it from the account
async function enter() {
  KEY = Account.slot; s = loadLocal(); sentText = localStorage.getItem(KEY + '.sent') || ''; syncNote = '';
  if (!s) { gate.innerHTML = '<div class="gsign"><h1>Odd Loads</h1><p>Loading your career...</p></div>'; let c;
    try { c = await Account.pull(); } catch (e) { gate.innerHTML = `<div class="gsign"><h1>Odd Loads</h1></div><form><h2>Could not load your career</h2><p>${esc(e.say || 'Try again in a moment.')}</p><button type="button" class="go" data-a="retry">Try again</button></form>`; return; }
    const other = c && revive(c.text); show_(); if (other) return take(other, c.rev); if (c) Account.took(c.rev); openSheet({ k: 'start' }); fit(); return; }
  show_(); ui.tab = s.trip ? 'trip' : 'jobs'; draw(); fit(); if (s.ev) openSheet({ k: 'event' }); look();
}
function show_() { gate.hidden = true; gate.innerHTML = ''; app.hidden = false; }
Account.onLost = () => { if (s) { playing = false; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } } s = null; closeSheet(); openGate('in', 'You were signed out. Sign in to continue. Your career is safe.'); };
const sum = c => `${esc(c.name)}: ${when(c.t)}, ${usd(c.cash)}, ${c.totals.jobs} jobs done`;

/* ---------- more ---------- */
function drawMore() {
  const q = ui.q || '';
  panel.innerHTML = `<div class="stack2"><h2>${esc(s.name)}</h2><dl class="facts" style="margin:0"><dt>Jobs done</dt><dd>${s.totals.jobs}</dd><dt>Earned</dt><dd>${usd(s.totals.earned)}</dd><dt>Miles driven</dt><dd>${n0(s.totals.miles)}</dd>${s.loan ? `<dt>Loan owed</dt><dd class="bad">${usd(s.loan)}</dd>` : ''}</dl>
  <div class="row">${s.loan ? `<button class="grow" data-a="payloan"${s.cash < s.loan ? ' disabled' : ''}>Pay back ${usd(s.loan)}</button>` : `<button class="grow" data-a="loan"${s.cash >= R.MON.loanBelow ? ' disabled' : ''}>Borrow ${usd(R.MON.loan)}</button>`}<button class="grow" data-a="odd"${s.trip ? ' disabled' : ''}>Work a day job, ${usd(R.MON.oddPay)}</button></div><p class="fine">Loans open up below ${usd(R.MON.loanBelow)} and cost ${usd(R.MON.repay - R.MON.loan)}. A day job takes ${R.MON.oddHours} hours.</p>
  <hr>${acctBlock()}<hr><h2>Reviews</h2>${s.reviews.length ? s.reviews.slice(-8).reverse().map(r => `<p><b>${r.stars} of 5</b> from ${esc(r.who)}, ${esc(r.item.toLowerCase())}<br>"${esc(r.text)}"</p>`).join('') : '<p class="dim">None yet. Finish a job to get your first one.</p>'}
  <hr><h2>Report a problem</h2><label for="rep" class="fine">Say what looked wrong, then paste the copied report into your chat with Claude. It includes your career and the log.</label><textarea id="rep" rows="3">${esc(ui.rep || '')}</textarea><button class="go" data-a="report">Copy report</button>
  <hr><h2>What's new</h2>${window.UPDATES.map(u => `<div><h3>Version ${u.v}, ${u.when}</h3><ul style="margin:6px 0 0;padding-left:20px">${u.items.map(i => `<li>${i}</li>`).join('')}</ul></div>`).join('')}
  <hr><h2>Log</h2><p class="fine">Each line carries the ID of the rule behind it. The rulebook explains every ID.</p><div>${s.log.slice(-60).reverse().map(l => `<div class="logl"><span class="dim num">${when(l[0]).replace('Day ', 'D').replace(/ \w+,/, '')}</span><b>${l[1]}</b><span>${esc(l[2])}</span></div>`).join('')}</div>
  <hr><button data-a="newask">Start a new career</button></div>`;
}

/* ---------- sheets ---------- */
function openSheet(o) { sheet = o; drawSheet(); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
function closeSheet() { sheet = null; if (dlg.open) dlg.close(); }
dlg.addEventListener('cancel', e => { if (!s || (sheet && (sheet.k === 'event' || sheet.k === 'start' || sheet.k === 'which' || sheet.done))) e.preventDefault(); else { sheet = null; } });
const conf = (h, t, a, n, y) => `<h2>${h}</h2><p>${t}</p><div class="row"><button class="go grow" data-a="${a}" data-n="${n || ''}">${y}</button><button class="grow" data-a="back">Go back</button></div>`;
function drawSheet() {
  const S = sheet; if (!S) return; let h = '';
  if (S.k === 'start') h = `<h2>Start your shipping company</h2><p>You have an old cargo van, ${usd(R.MON.start)}, and a job board full of strange things people need moved. Check that a job fits before you take it.</p><label for="co">Company name<input id="co" maxlength="30" value="Odd Loads Hauling"></label><label for="home">Starting city<select id="home">${[...G.names].sort().map(n => `<option${n === 'Kansas City, MO' ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label><button class="go" data-a="begin">Start</button>${s ? '<button data-a="close">Keep my current career</button>' : ''}`;
  if (S.k === 'job') { const j = boardJob(S.n); if (!j) { closeSheet(); return toast('That job is gone'); } h = jobSheet(j); }
  if (S.k === 'plan') h = planSheet(S.to, S.n); if (S.k === 'rest') h = restSheet(); if (S.k === 'pick') h = pickSheet(S); if (S.k === 'drop') h = dropSheet(S);
  if (S.k === 'event') { const E = s.ev && G.EV[s.ev.id]; h = S.msg ? `<h2>${esc(S.name)}</h2><p>${esc(S.msg)}</p><button class="go" data-a="resume">Keep driving</button>` : `<div class="sign"><h2>${esc(E.name)}</h2><p>${esc(E.text)}</p></div>${E.o.map((o, i) => optBtn(o, i, 'ev')).join('')}`; }
  if (S.k === 'msg') h = `<h2>${esc(S.h)}</h2><p>${esc(S.t)}</p><button class="go" data-a="${S.next || 'close'}">Continue</button>`;
  if (S.k === 'cancel') h = conf('Cancel this job?', G.find(s, S.n).free ? 'A wrong listing took its space, so there is no penalty.' : G.find(s, S.n).fresh ? 'You have not started driving, so there is no penalty.' : 'The customer will leave a 2-star mark.', 'cancel', S.n, 'Cancel the job');
  if (S.k === 'cant') { const j = G.find(s, S.n), kn = j.measured && j.wrong; h = conf('Leave it behind?', kn ? 'The listing was wrong, so they cannot rate you, and you are paid for the drive here.' : j.measured ? 'The listing was right, so this counts as your mistake: no pay, and a 2-star mark.' : 'You have not measured it. If the listing was right, this counts as your mistake: no pay, and a 2-star mark.', 'cant', S.n, 'Leave it'); }
  if (S.k === 'which') h = `<h2>Which career do you want?</h2><p>This device and your account have different careers. The one you don't pick is replaced.</p><button class="opt" data-a="usecloud">Use the one in my account<span>${sum(S.other)}</span></button><button class="opt" data-a="usehere">Use the one on this device<span>${sum(s)}</span></button>`;
  if (S.k === 'signout') h = conf('Sign out?', 'Your career stays in your account and is removed from this device.', 'signoutgo', '', 'Sign out');
  if (S.k === 'new') h = conf('Start over?', 'This replaces your current career. It cannot be undone.', 'new', '', 'Start over');
  $('sheetin').innerHTML = h;
}
function draw() { if (!s) return; app.dataset.tab = ui.tab; document.querySelectorAll('#tabs button').forEach(b => { b.setAttribute('aria-selected', b.dataset.v === ui.tab); if (b.dataset.v === 'trip') b.textContent = s.jobs.length ? `Trip (${s.jobs.length})` : 'Trip'; }); top(); $('map').classList.toggle('night', G.night(s)); drawRoute(); ({ jobs: drawJobs, trip: drawTrip, rig: drawRig, more: drawMore })[ui.tab](); drawVan(); drawPins(); }
const go = t => { ui.tab = t; if (t !== 'trip') playing = false; draw(); panel.scrollTop = 0; };

/* ---------- every tap comes through here ---------- */
const A = {
  tab: d => { show = 40; go(d.v); if (d.v === 'trip') fit(); }, fopen: () => { ui.fopen = !ui.fopen; drawJobs(); }, fclear: () => { ui.f = { ...F0, near: ui.f.near, sort: ui.f.sort }; drawJobs(); }, more: () => { show += 40; drawJobs(); },
  open: d => openSheet({ k: 'job', n: +d.n }), close: () => { closeSheet(); draw(); }, back: () => { const S = sheet; if (S.from) openSheet(S.from); else closeSheet(); },
  accept: d => { const e = G.accept(s, +d.n); if (e) return toast(e); closeSheet(); if (s.trip) { draw(); toast('Job booked'); } else { go('trip'); fit(); toast('Job booked. Your deadline is running.'); } },
  cancelask: d => openSheet({ k: 'cancel', n: +d.n }), cancel: d => { G.cancel(s, +d.n); closeSheet(); draw(); },
  city: d => { if (svg.dataset.drag || !s) return; if (s.trip) return toast('End this trip first to change course'); if (d.v === s.city) return toast(`You are in ${s.city}`); openSheet({ k: 'plan', to: d.v }); },
  plan: d => openSheet({ k: 'plan', to: d.v, n: +d.n }), drive: d => { G.drive(s, d.v, d.n ? G.find(s, +d.n) : null); closeSheet(); playing = true; go('trip'); fit(); },
  pause: () => { playing = false; drawTrip(); }, speed: d => { speed = +d.v; playing = true; drawTrip(); }, pace: d => { s.pace = d.v; drawTrip(); }, nextcity: () => { s.trip.stop = true; drawTrip(); },
  fuel: () => { const g = G.refuel(s); toast(g > 0.05 ? `Added ${g.toFixed(1)} gallons` : s.cash <= 0 ? 'No cash for fuel' : 'The tank is already full'); draw(); }, rest: () => openSheet({ k: 'rest' }), sleep: d => { const e = G.sleep(s, d.v); if (e) return toast(e); closeSheet(); draw(); toast(`Rested. It is ${when(s.t)}`); },
  ev: d => { const E = G.EV[s.ev.id], o = E.o[+d.i], msg = G.choose(s, o); top(); if (msg) openSheet({ k: 'event', name: E.name, msg }); else A.resume(); }, resume: () => { closeSheet(); speed = cruise; playing = true; draw(); },
  pickup: d => openSheet({ k: 'pick', n: +d.n }), ptw: d => { const j = G.find(s, +d.n), o = G.TWP[j.tw].o[+d.i]; j.tdone = true; const msg = G.choose(s, o, j); draw(); if (o.end) { closeSheet(); return toast('Job closed'); } if (msg) openSheet({ k: 'msg', h: j.tw, t: msg, next: 'topick' }); else openSheet({ k: 'pick', n: j.n }); if (msg) sheet.n = j.n; }, topick: () => openSheet({ k: 'pick', n: sheet.n }),
  measure: d => { const j = G.find(s, +d.n); G.measure(s, j); sheet.ok = j.wrong ? '' : 'The listing is right.'; drawSheet(); }, photo: d => { G.photo(s, G.find(s, +d.n)); drawSheet(); },
  ask: d => { const j = G.find(s, +d.n), r = G.ask(s, j, +d.v); if (r.ok) { sheet.msg = ''; sheet.ok = `They agreed to ${usd(r.amt)} more. Pay is now ${usd(j.pay)}.`; } else sheet.msg = `They refused ${usd(r.amt)}.`; drawSheet(); }, keep: d => { const j = G.find(s, +d.n); j.reported = 'kept'; j.mood = Math.min(6, j.mood + 1); G.log(s, 'WL-5', `J${j.n}: took it at the same price`); sheet.ok = 'They are grateful.'; drawSheet(); },
  walk: d => { const p = G.walk(s, G.find(s, +d.n)); closeSheet(); draw(); toast(`Walked away. Paid ${usd(p)} for the drive.`); },
  toload: () => { const j = G.find(s, sheet.n); sheet.load = true; sheet.p = G.spot(s, j) || front(j, 'van', 0, 0); drawSheet(); },
  space: d => { { const j = G.find(s, sheet.n); sheet.p = G.spot(s, j, d.v) || front(j, d.v, 0, 0); } drawSheet(); }, turn: () => { sheet.p = front(G.find(s, sheet.n), sheet.p.sp, 1 - sheet.p.rot, sheet.p.tip); drawSheet(); }, tip: () => { sheet.p = front(G.find(s, sheet.n), sheet.p.sp, sheet.p.rot, 1 - sheet.p.tip); drawSheet(); },
  auto: () => { const j = G.find(s, sheet.n), p = G.spot(s, j, sheet.p.sp) || G.spot(s, j); if (p) sheet.p = p; else toast('There is no spot where it fits'); drawSheet(); },
  placeit: () => { const j = G.find(s, sheet.n), c = G.place(s, j, sheet.p); if (!c.ok) return toast(c.t); closeSheet(); ui.tab = 'trip'; draw(); fit(); toast(c.moved && c.moved.items.length ? `Loaded after ${mins(c.moved.min)} of moving things${c.moved.hurt ? `. The ${names2(c.moved.hurt)} took a small knock` : ''}` : `Loaded. Load meter reads ${Math.round(G.load(s).pct * 100)}%`); const k = s.jobs.find(x => G.canPick(s, x)); if (k) openSheet({ k: 'pick', n: k.n }); },
  cantask: d => openSheet({ k: 'cant', n: +d.n, from: { ...sheet } }), cant: d => { const j = G.find(s, +d.n), wr = j.wrong, p = G.cantFit(s, j); closeSheet(); draw(); toast(wr ? `The listing was wrong. You are paid ${usd(p)} for the drive.` : 'Left it behind. That one counts against you.'); },
  drop: d => openSheet({ k: 'drop', n: +d.n }), dtw: d => { const j = G.find(s, +d.n), o = G.TWD[j.tw].o[+d.i]; j.tdone = true; const msg = G.choose(s, o, j); draw(); openSheet({ k: 'drop', n: j.n, msg }); }, haggle: d => { const r = G.haggle(s, G.find(s, +d.n), d.v); sheet.msg = r.t; drawSheet(); },
  unload: d => { const j = G.find(s, +d.n), r = G.unload(s, j); top(); if (!r.ok) sheet.err = r.t; else sheet.msg = r.m.hurt ? `Unloaded. The ${names2(r.m.hurt)} took a small knock.` : `Unloaded in ${mins(r.m.min)}. Everything else is back in place.`; drawSheet(); },
  settle: d => { const j = G.find(s, +d.n), r = G.settle(s, j); sheet.done = { ...r, who: j.who }; draw(); drawSheet(); save(true); }, afterdrop: () => { closeSheet(); const j = G.nextDrop(s) || s.jobs.find(k => G.canPick(s, k)); if (j) openSheet({ k: j.at ? 'drop' : 'pick', n: j.n }); else go(s.jobs.length ? 'trip' : 'jobs'); },
  repair: () => { G.repair(s); draw(); toast('Repaired'); }, buy: d => { const e = G.buy(s, d.v); toast(e || 'Bought'); draw(); }, sellchest: () => { toast(G.removeChest(s) || 'Sold'); draw(); }, stoppro: () => { delete s.ups.pro; ui.f.fit = false; draw(); }, buytrailer: d => { toast(G.buyTrailer(s, d.v) || 'Trailer hitched up'); draw(); }, selltrailer: () => { toast(G.sellTrailer(s) || 'Sold'); draw(); },
  loan: () => { G.loan(s); draw(); }, payloan: () => { toast(G.payLoan(s) || 'Loan repaid'); draw(); }, odd: () => { G.oddJob(s); draw(); toast(`Earned ${usd(R.MON.oddPay)}`); },
  gate: d => openGate(d.v), retry: () => enter(),
  usecloud: () => take(sheet.other, sheet.rev), usehere: () => { closeSheet(); draw(); sync(true); toast('Keeping this device\'s career'); },
  signout: () => openSheet({ k: 'signout' }), signoutgo: async () => { playing = false; try { const r = await Account.push(JSON.stringify(s)); if (r === 'conflict') { closeSheet(); return look(); } if (r !== 'ok') throw 0; } catch (e) { closeSheet(); return toast('Could not save to your account, so you are still signed in. Try again.'); } const k = KEY; s = null; await Account.signOut(); sentText = ''; try { ['', '.sent', '.rev', '.ui'].forEach(x => localStorage.removeItem(k + x)); } catch (e) { } closeSheet(); openGate('in', 'Signed out. Your career is saved to your account.', true); },
  report: async () => { const text = $('rep').value.trim(); if (!text) return toast('Write a few words first'); try { await navigator.clipboard.writeText('ODD LOADS REPORT ' + JSON.stringify({ text: text.slice(0, 2000), at: new Date().toISOString(), version: window.UPDATES[0].v, career: { ...s, board: s.board.length } })); $('rep').value = ui.rep = ''; toast('Copied. Paste it into your chat with Claude.'); } catch (x) { toast('Could not copy it. Describe the problem in the chat instead.'); } },
  newask: () => openSheet({ k: 'new' }), new: () => openSheet({ k: 'start' }), begin: () => { s = G.start($('co').value.trim() || 'Odd Loads Hauling', $('home').value); closeSheet(); go('jobs'); fit(); save(true); },
  zin: () => zoom(0.7), zout: () => zoom(1.4), zfit: fit
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = A[b.dataset.a]; if (f) { f(b.dataset); save(); } });
panel.addEventListener('change', e => { const k = e.target.dataset.f; if (!k) return; ui.f[k] = k === 'fit' || k === 'open' ? e.target.checked : e.target.value; show = 40; const id = e.target.id; drawJobs(); const n = $(id); if (n) n.focus(); save(); });
panel.addEventListener('input', e => { if (e.target.id === 'rep') ui.rep = e.target.value; });

buildMap(); requestAnimationFrame(loop);
Account.begin().then(w => w === 'in' ? enter() : openGate(w === 'reset' ? 'reset' : w === 'badlink' ? 'forgot' : 'in', w === 'badlink' ? 'That link has expired or was already used. Send a new one.' : '')).catch(() => openGate('in'));
window.GAME = { get s() { return s; } };
})();
