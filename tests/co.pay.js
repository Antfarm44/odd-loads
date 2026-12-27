// What hiring is worth to both sides, a week, by size of rig. node co.pay.js <plus|premium> [careers, such as 3,6]. Rerun after touching R.CO or world.js
const c=require('./load.js'),{G,WORLD:X,COMPANY:K}=c,R=G.R;const plan=process.argv[2]||'plus';
// every driver is hired at the most they would accept, for 12 weeks, against the same career where nobody is
const kinds={1:'Van',2:'Pickup',3:'Box truck / big pickup',4:'Semi',5:'Heavy'};const T={};
for(const k of (process.argv[3]||'3,6,9,12,15').split(',').map(Number)){const mk=()=>{const s=G.start('T','Kansas City, MO',k);for(let d=0;d<100;d++){s.cash=5e3;G.pass(s,1440)}for(let i=0;i<8;i++)s.reviews.push({stars:5,who:'x',text:'',item:'b',t:0});s.totals.jobs=60;s.sub={tier:plan,due:1e12};s.club={tier:'plat',from:0,due:1e12};return s};
 const a=mk(),b=mk(),keep={};b.co={name:'x',off:0,due:1e12,pot:0,fix:0,made:0,news:[],hist:[],unread:0,on:0,t0:0};K.check(b);
 for(const d of b.npc.d){let best=null;for(const p of ['','i','f','if']){const cut=K.most(b,d,p,0),x=K.deal(b,d,cut,p).net;if(cut&&(!best||x>best[0]))best=[x,cut,p]}const ok=best;const st=X.stage(d);d.co={cut:ok?ok[1]:.05,p:ok?ok[2]:'',t0:0,mood:70,made:0,bye:[1e12,'x']};keep[d.id]={st,cut:d.co.cut,no:!ok,est:ok&&ok[0],p:d.co.p,wk:K.weekly(b,d)}}
 const N={a:{},b:{}};
 // profit from trips only
 for(const [s,n] of [[a,'a'],[b,'b']])for(let h=0;h<84*6;h++){s.npc.d.forEach(d=>{d._q=d.q});G.pass(s,240);s.npc.d.forEach(d=>{if(d._q&&d.q!==d._q)N[n][d.id]=(N[n][d.id]||0)+X.profit(d._q);delete d._q})}
 for(const id in keep){const q=keep[id],d=X.find(b,id);if(!d||!X.find(a,id))continue;const k=q.st,t=T[k]=T[k]||{n:0,no:0,cut:0,alone:0,them:0,me:0,wk:0};t.n++;if(q.no){t.no++;continue}t.cut+=q.cut;t.alone+=(N.a[id]||0)/12;t.them+=((N.b[id]||0)-d.co.made)/12;t.me+=d.co.made/12-K.seat(b)-(q.p.includes('i')?X.V[d.v].week/2:0);}}
console.log(plan,'memberships for a driver',R.CO.club+R.CO.sub[plan==='premium'?2:1]);for(const k in T){const t=T[k],m=t.n-t.no;console.log(kinds[k].padEnd(24),'drivers',t.n,'would not join',t.no,'share',(t.cut/m*100).toFixed(0)+'%','alone',Math.round(t.alone/m),'with you',Math.round(t.them/m),'you',Math.round(t.me/m))}
