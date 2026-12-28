const {G,Bot,ROUTE}=require('./load.js');
function doPickup(s,j){for(let k=0;k<12;k++){if(!s.jobs.includes(j)||j.at)return;const a=Bot.atPickup(s,j);
 if(a.do=='twist'){j.tdone=true;G.choose(s,G.TWP[j.tw].o[a.i],j)}else if(a.do=='measure')G.measure(s,j);else if(a.do=='photo')G.photo(s,j);
 else if(a.do=='ask'){st.wrong++;j.asked=true;if(G.ask(s,j,a.x).ok)st.paidmore++}else if(a.do=='keep')j.reported='kept';else if(a.do=='walk'){G.walk(s,j);st.walk++}else if(a.do=='cant'){G.cantFit(s,j);st.cant++}else if(a.do=='load'){const c=G.place(s,j,a.p);if(!c.ok)throw Error('place '+c.t);if(c.moved&&c.moved.items.length)st.loadshuf=(st.loadshuf||0)+1}}}
function doDrop(s,j){for(let k=0;k<12;k++){if(!s.jobs.includes(j))return;const a=Bot.atDrop(s,j);
 if(a.do=='twist'){j.tdone=true;G.choose(s,G.TWD[j.tw].o[a.i],j)}else if(a.do=='unload'){const m=G.shuffle(s,j),t=s.t,c=s.cash,r=G.unload(s,j);if(!r.ok){st.unpaid=(st.unpaid||0)+1;s.cash+=m.cost;G.unload(s,j)}else if(Math.abs(s.t-t-m.min)>1e-6)throw Error('time');st.shuf=(st.shuf||0)+1;st.shufmin=(st.shufmin||0)+m.min;st.shufcost=(st.shufcost||0)+m.cost}else if(a.do=='inspect'){G.inspect(s,j);if(j.insp.kind)st['claim_'+j.insp.kind]=(st['claim_'+j.insp.kind]||0)+1;if(j.insp.late)st.late++}else if(a.do=='haggle')G.haggle(s,j,a.how);else{const r=G.settle(s,j);st.stars[r.stars]++}}}
let st;const fresh=()=>({stars:[0,0,0,0,0,0],wrong:0,paidmore:0,walk:0,cant:0,late:0,ev:{},sleep:0,odd:0,loan:0,accept:0});
function run(seed,jobs,city){return cont(G.start('T',city||G.names[seed*7%G.names.length],seed),jobs)}
function cont(s,jobs){let n=0;const seed=s.seed;
 while(s.totals.jobs<jobs&&n++<4e5){const b=Bot.broken(s);if(b.length)throw Error(seed+' '+b.join());const a=Bot.decide(s);
  if(a.do=='event'){st.ev[s.ev.id]=(st.ev[s.ev.id]||0)+1;G.choose(s,G.evOpts(s)[a.i])}
  else if(a.do=='fuel'){if(G.refuel(s)<.05&&s.trip)G.step(s,5)}else if(a.do=='go')G.step(s,3);else if(a.do=='sleep'){G.sleep(s,a.kind,a.full);st.sleep++}
  else if(a.do=='deliver')doDrop(s,s.jobs.find(j=>j.n==a.n));else if(a.do=='pickup')doPickup(s,s.jobs.find(j=>j.n==a.n));
  else if(a.do=='park')G.parkNight(s);else if(a.do=='reg'){const e=G.applyReg(s);if(e)throw Error(e)}else if(a.do=='permit'){const j=G.find(s,a.n);if(G.getPermit(s,j)){if(!j.at)G.cancel(s,j.n);else{s.cash+=5000;st.broke=(st.broke||0)+1}}st.permits=(st.permits||0)+1}else if(a.do=='permitwait')G.waitPermit(s,G.find(s,a.n));
  else if(a.do=='loan'){G.loan(s);st.loan++}else if(a.do=='payloan')G.payLoan(s);else if(a.do=='odd'){G.oddJob(s);st.odd++}else if(a.do=='repair')G.repair(s);
  else if(a.do=='buy'){const e=G.buy(s,a.id);if(e)throw Error(e)}else if(a.do=='veh'){const e=G.buyVehicle(s,a.id,a.fin?'min':0,a.fin?52:0);if(e)throw Error(e)}else if(a.do=='paynote'){const e=G.payNote(s,true);if(e)throw Error(e)}else if(a.do=='selltr'){const e=G.sellTrailer(s);if(e)throw Error(e)}else if(a.do=='cdl'){const e=G.getCdl(s);if(e)throw Error(e)}else if(a.do=='trailer'){const e=G.buyTrailer(s,a.id);if(e)throw Error(e)}
  else if(a.do=='accept'){const e=G.accept(s,a.n);if(e)throw Error(e);st.accept++}else if(a.do=='reroute')ROUTE.reroute(s,a.to,a.n);else if(a.do=='drive')G.drive(s,a.to,G.find(s,a.n))}
 return s}
module.exports={run,cont,fresh,set:x=>st=x,get:()=>st};
if(require.main===module){const med=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
for(const J of [15]){st=fresh();const N=40,o=[];const t=Date.now();for(let i=1;i<=N;i++)o.push(run(i,J));
 console.log(J,'jobs x',N,'ms',Date.now()-t,'cash p10/50/90',[.1,.5,.9].map(q=>[...o.map(s=>Math.round(s.cash))].sort((a,b)=>a-b)[Math.floor(q*N)]),'days',med(o.map(s=>s.t/1440)).toFixed(1),'rating',med(o.map(G.rating)).toFixed(2),'earned/job',Math.round(med(o.map(s=>s.totals.earned/s.totals.jobs))),'mi/job',Math.round(med(o.map(s=>s.totals.miles/s.totals.jobs))),'trailers',o.filter(s=>s.trailer).length);console.log(JSON.stringify(st))}
const s=run(3,4);console.log(s.log.slice(-45).map(l=>l.join(' ')).join('\n'))}
