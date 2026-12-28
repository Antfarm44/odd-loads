// Jobs along the route (Premium): node way.test.js. Checks time, space, fairness and that picks stay put until the next stop
const {G,ROUTE,SHOW}=require('./load.js'),S=require('./sim.js'),A=require('assert'),R=G.R,sum=a=>a.reduce((x,y)=>x+y,0);
const RIG=[['Old cargo van',null],['Half-ton pickup','7x16 enclosed trailer'],['26-foot box truck',null],['Sleeper tractor','53-foot dry van semi-trailer'],['Electric self-driving semi','53-foot step-deck semi-trailer'],['One-ton dually','40-foot gooseneck flatbed']];
function career(v,t,i,sub='premium'){const s=G.start('T',G.names[i*37%G.names.length],i);s.veh=v;s.trailer=t;s.reg=s.cdl=true;s.t=20*1440+480;for(let k=0;k<8;k++)s.reviews.push({stars:5,who:'x',text:'',item:'b',t:0});s.totals.jobs=30;s.cash=90000;s.board=[];G.fillBoard(s,true);if(sub)G.joinSub(s,sub);s.fuel=G.veh(s).tank;return s}
function book(s,min=500){for(const e of s.board){const j=G.jobOf(s,e);if(!j.rare&&!G.locked(s,j)&&G.fitsRig(s,j).ok&&!G.permitOf(s,j)&&j.mi>min&&j.mi/62*1.9+20<j.days*24&&G.miles(s.city,j.from)<350){A.equal(G.accept(s,j.n),'');return G.find(s,j.n)}}}
/* only Premium, never on the show, and nothing without a route */
{const s=career(...RIG[0],1,'plus');book(s);A.equal(ROUTE.look(s).state,'off');A(!s.along);const p=career(...RIG[0],1);A.equal(ROUTE.look(p).state,'none');A(!p.along,'picks are not used up without a route');book(p);p.show={};A.equal(ROUTE.look(p).state,'off');delete p.show;A.equal(ROUTE.look(p).state,'ok')}
/* every pick is honest, on many boards */
let n=0,none=0,picks=0,ms=0,worst=0;const extra=[];
for(const [v,t] of RIG)for(let i=1;i<=7;i++){const s=career(v,t,i),b=book(s);if(!b)continue;const dice=s.r,a=Date.now(),L=ROUTE.look(s),d=Date.now()-a;ms+=d;worst=Math.max(worst,d);n++;A.equal(s.r,dice,'the career keeps its luck');A(L.picks.length<=R.ALONG.picks);if(!L.picks.length)none++;
 for(const w of L.picks){picks++;extra.push(w.extra);A(!w.j.rare&&!G.locked(s,w.j)&&!G.permitOf(s,w.j));A(w.extra<=ROUTE.most(L.B)+.01);A(w.net>0&&w.own>=R.ALONG.spare);A(w.tight.h>=Math.min(R.ALONG.spare,L.B.spare.get(b.n).h)-.01,'the booked job stays on time');
  A(G.fitsRig({...s,jobs:[]},w.j).ok,'fits by listed size');A(!ROUTE.packs(s,w.seq).fail.size);w.seq.forEach((q,k)=>{if(q.k==='d')A(w.T[k]<=q.x.due);if(k)A(w.T[k]>=w.T[k-1])});A(w.seq.findIndex(q=>q.k==='p'&&q.x.n===w.j.n)<w.seq.findIndex(q=>q.k==='d'&&q.x.n===w.j.n))}
 /* the same picks until the next stop, also after a reload and after time passes */
 const was=[...s.along.n],c=s.along.c;G.pass(s,90);const s2=JSON.parse(JSON.stringify(s)),again=ROUTE.look(s2);A.deepEqual([...s2.along.n],was);A(again.picks.every(w=>was.includes(w.j.n)));A(!again.fresh);
 /* booking one never brings in another, and the rest are checked again */
 if(L.picks[0]&&s2.board.some(x=>x[0]===was[0])){A.equal(G.accept(s2,was[0]),'');const m=ROUTE.look(s2);A(m.picks.every(w=>was.slice(1).includes(w.j.n)));A(!m.picks.some(w=>w.tight.h<0))}
 s.city=G.names.find(x=>x!==c);A(ROUTE.look(s).fresh)}
A(picks>n,'usually something to show');A(none>0,'and sometimes nothing');
/* a tight deadline leaves no room for anything that takes time */
{let seen=0;for(let i=1;i<=7;i++){const s=career(...RIG[2],i),b=book(s);if(!b)continue;const B=ROUTE.route(s),end=B.T[B.seq.length-1];b.due=end+30;delete s.along;const L=ROUTE.look(s);A.equal(L.picks.length,0,'half an hour to spare is not enough');b.due=end+60*(R.ALONG.spare+R.ALONG.slack*B.miles/62+1.6);delete s.along;ROUTE.look(s).picks.forEach(w=>{seen++;A(w.T[w.seq.findIndex(q=>q.k==='d'&&q.x.n===b.n)]<=b.due-R.ALONG.spare*60+1)})}}
/* a rig with no floor left, or no weight left: nothing is picked up before the first drop-off */
for(const full of ['floor','weight']){let seen=0;for(let i=1;i<=7;i++){const s=career(...RIG[2],i),b=book(s);if(!b)continue;s.city=b.from;const V=G.spaces(s)[0];Object.assign(b.real,full==='floor'?{L:V.L-1,W:V.W-1,H:60,wt:500}:{L:60,W:60,H:60,wt:Math.floor(G.load({...s,jobs:[]}).vanLeft)-20});b.at={sp:V.id,x:0,y:0,l:b.real.L,w:b.real.W,h:60};b.measured=true;b.frag=1;
  for(const w of ROUTE.look(s).picks){if(full==='weight'&&w.j.wt<=20)continue;seen++;const f=k=>w.seq.findIndex(q=>q.k===k&&q.x.n===(k==='p'?w.j.n:b.n));A(f('p')>f('d'),full)}}}
/* time on paper: legal hours, sleep, daylight and charging */
{const s=career(...RIG[3],2),x={n:1,from:s.city,to:G.names.reduce((a,c)=>{const m=G.miles(s.city,c);return m>1200&&m<1400?c:a},s.city),due:1e9,at:{sp:'trailer'}},mi=G.miles(s.city,x.to);A(mi>1000);const seq=[{x,k:'d',c:x.to}],go=(o,wide)=>{const q={...s,...o};const B=ROUTE.route({...q,jobs:[]});return ROUTE.drive({...q,jobs:[]},B.S,seq,new Set(wide?[x]:[]))},a=go({}),h=mi/62;
 A.equal(a.nights,Math.floor(h/11));A(Math.abs((a.T[0]-s.t)/60-h-10*a.nights-.25)<1.2,'11 hours of driving, then 10 of rest');const b=go({drove:10.5});A(b.T[0]>=a.T[0]-1);A(go({energy:36}).T[0]>a.T[0]+200,'tired drivers sleep first');A(go({pace:'gentle'}).T[0]>a.T[0]);const w=go({},true);A(w.T[0]>a.T[0]);const at=w.T[0]/60%24;A(at>=6&&at<=20.01,'wide loads only move by day')}
/* the plan against real driving: the test driver follows it for a while and is hardly ever late */
{let late=0,done=0,err=[];for(const [v,t] of RIG.slice(1,4)){const st=S.fresh();S.set(st);const s=career(v,t,3);s.useway=1;s.nochest=s.noup=1;S.cont(s,s.totals.jobs+22);late+=st.late;done+=22}A(late<=done*.06,`${late} late of ${done}`);console.log(`followed the plan for ${done} deliveries, ${late} late`)}
A(ms/n<80,`${ms/n} ms`);console.log(`along the route: pass. ${n} routes, ${picks} picks, ${none} with none, ${Math.round(sum(extra)/extra.length)} extra miles on average, ${Math.round(ms/n)} ms each, slowest ${worst}`);
