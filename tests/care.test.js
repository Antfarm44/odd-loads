// wrapping, straps, checking the load, and what they do to damage
const A=require('assert');const {G}=require('./load.js');const R=G.R;
const S=()=>{const s=G.start('T','Omaha, NE',5);s.cash=5000;return s};
const job=(s,x={})=>{const b=s.board.find(b=>{const j=G.jobOf(s,b);return j.need===1&&!j.wrong&&!j.minr&&!j.minj&&!j.gearCost&&!j.tw&&j.L<40&&'EO'.includes(j.wx)&&G.spot(s,{...j,at:null})});A.equal(G.accept(s,b[0]),'');const j=s.jobs.at(-1);Object.assign(j,{from:'Omaha, NE',to:'Boise, ID',frag:4,mi:1200},x);return j};
{const s=S(),j=job(s),p=G.spot(s,j),t=s.t;A(G.place(s,j,p).ok);A.equal(s.t,t,'quick straps and no wrapping take no time');A.equal(j.wrap,'none');A.equal(j.tie,70)}
{const s=S(),j=job(s),p=G.spot(s,j),n=G.wrapUnits(j),c=s.cash,t=s.t;const w=G.wraps(s,j).find(k=>k.id==='bubble');A.equal(w.buy,n);A.equal(w.cost,Math.ceil(n*9*1.5));A(G.wraps(s,j).find(k=>k.id==='pads').no);
 A.equal(G.buySup(s,'bubble',5),'');A.equal(s.sup.bubble,5);A.equal(s.cash,c-45);A(G.place(s,j,{...p,care:{wrap:'bubble',tie:'tight'}}).ok);A.equal(j.wrap,'bubble');A.equal(s.sup.bubble,5-Math.min(5,n));A.equal(j.tie,100);A(s.t-t>=25);}
{const s=S(),j=job(s),p=G.spot(s,j);s.cash=3;const r=G.place(s,j,{...p,care:{wrap:'crate',tie:'quick'}});A(!r.ok&&!j.at,'cannot afford the crate, so nothing happened');A.equal(s.cash,3);A(!G.place(s,j,{...p,care:{wrap:'pads',tie:'quick'}}).ok,'no blankets yet');s.ups.blankets=true;A(G.place(s,j,p).ok);A.equal(j.wrap,'pads','blankets go on by themselves once owned')}
// the estimate on the loading screen matches what happens on the road
const base=(()=>{const s=S();s.fuel=1e6;job(s);s.board=[];s.nextJob=1e6;return JSON.stringify(s)})();const drive=(care,every,N=400)=>{let hit=0,d=0,est=0,ch=0;for(let i=0;i<N;i++){const s=JSON.parse(base);s.r=i*7919+13;const j=s.jobs[0];s.selfCheck=every;A(G.place(s,j,{...G.spot(s,j),care}).ok);j.wt=j.real.wt;const mi=G.miles('Omaha, NE','Boise, ID');est=G.knockRisk(s,j,mi,care.wrap,R.CARE.tie[care.tie].t,every);s.rate=0;for(const k in G.EV)G.EV[k]._r=G.EV[k]._r||G.EV[k].rate,G.EV[k].rate=()=>0;G.drive(s,'Boise, ID',j);s.t=0;let k=0;while(s.trip&&k++<9999){s.energy=100;s.fuel=20;s.drove=0;if(G.step(s,5)==='checked')ch++}A(!s.trip);if((j.hits||[]).length)hit++;d+=j.dmg}for(const k in G.EV)G.EV[k].rate=G.EV[k]._r;return{hit:hit/N,est,d:d/N,ch:ch/N}};
const a=drive({wrap:'none',tie:'quick'},0),b=drive({wrap:'none',tie:'tight'},200),c=drive({wrap:'foam',tie:'tight'},200),d=drive({wrap:'crate',tie:'tight'},200);
console.log('Omaha to Boise, fragile item. nothing done',a,'tight and checked',b,'with foam',c,'in a crate',d);
for(const x of [a,b,c,d])A(Math.abs(x.hit-x.est)<.08,'the estimate is honest');A(b.d<a.d*.65&&c.d<b.d*.5&&d.d<a.d*.12);A(b.ch>=4);
{const s=S(),j=job(s);G.place(s,j,G.spot(s,j));j.tie=20;j.hits=[{d:3,why:'x',mi:1}];const t=s.t,q=G.checkLoad(s);A.equal(q.min,14);A.equal(s.t,t+14);A.equal(q.was[0].tie,20);A.equal(j.tie,100);
 G.drive(s,'Boise, ID',j);G.step(s,60);A(j.tie<100&&G.sinceTie(s)>40);A(G.wrapUp(s,j,'foam'),'no store on the road');s.sup={foam:12};A.equal(G.wrapUp(s,j,'foam'),'');A.equal(j.wrap,'foam');
 // road trouble is softened by good packing
 const dm=(w,t)=>{j.wrap=w;j.tie=t;j.dmg=0;s.ev={id:'rough'};G.choose(s,{t:'x',p:1,bad:{dmg:7,msg:''}});return j.dmg};A(dm('none',10)>dm('none',100)*2);A(dm('crate',100)<.6);s.ev={id:'strap'};j.tie=5;G.choose(s,G.evOpts(s)[0]);A.equal(j.tie,100)}
{const s=S(),j=job(s);s.ups.blankets=true;j.at={sp:'van',x:0,y:0,l:j.L,w:j.W,h:j.H};G.modern(s);A.equal(j.wrap,'pads');A.equal(j.tie,80)}
{const s=S(),j=job(s);G.place(s,j,{...G.spot(s,j),care:{wrap:'foam',tie:'tight'}});j.cust=Object.keys(G.CUST).find(k=>G.CUST[k].honest>2);j.mood=3;j.insp=null;const I=G.inspect(s,j);A(I.nice&&j.mood===4,'they notice good packing')}
// stopping for fuel by itself at the range you picked
for(const k in G.EV)G.EV[k]._r=G.EV[k].rate,G.EV[k].rate=()=>0;
for(const at of [0,50,100,150,200]){const s=S();s.selfFuel=at;s.fuel=G.veh(s).tank;G.drive(s,'Boise, ID');const T=G.veh(s).tank;let low=0,n=0,k=0;while(s.trip&&!s.ev&&k++<9999){s.energy=100;s.drove=0;const c=s.cash,r=G.step(s,.5);if(r==='low')low++;if(r==='fueled'){n++;const left=(T-s.filled.g)*G.mpg(s);A(left<=at&&left>at-2,at+' '+left);A(Math.abs(s.fuel-T)<.01&&Math.abs(c-s.cash-s.filled.cost)<1e-6&&s.pump>=5)}}
 if(at){A(!s.trip&&n>=2&&!low,'gets there without a warning');}else A(s.ev.id==='empty'&&low===1)}
{const s=S();s.cash=4;s.selfFuel=200;s.fuel=180/G.mpg(s);const f=s.fuel;G.drive(s,'Boise, ID');let k=0,low=0,n=0;while(!s.ev&&k++<999){s.energy=100;const r=G.step(s,1);if(r==='low')low++;if(r==='fueled')n++}A(low===1&&!n&&s.cash===4,'too poor to stop, so it warns you as before')}
for(const k in G.EV)G.EV[k].rate=G.EV[k]._r;
console.log('wrapping, straps and fuel stops: all pass');
