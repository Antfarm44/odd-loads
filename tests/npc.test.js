// The other drivers: their careers, the board, saving and the show. node npc.test.js [days]
const c=require('./load.js'),A=require('assert'),G=c.G,X=c.WORLD,H=c.SHOW,R=G.R,days=+process.argv[2]||45;
/* everyone in the cast can be drawn, and nobody is in there twice */
{const ids=new Set(),nm=new Set();for(const a of c.CAST){A(!ids.has(a.id)&&!nm.has(a.name),a.id);ids.add(a.id);nm.add(a.name);A(G.names.includes(a.home),a.id+' '+a.home);A(H.LOVES[a.love],a.id);for(const k of 'bwltdvx')A(a.say[k].length&&a.say[k].every(Boolean),a.id+' '+k);for(const x of X.ladder(a.id))A(X.rigsOf({v:x[0],t:x[1]}).length,a.id+' '+x);const L=X.ladder(a.id),z=L[L.length-1];A.equal(z[0],a.v);A.equal(z[1]||null,a.t||null)}}
const s=G.start('x','Denver, CO',11);A.equal(s.npc.d.length,R.WORLD.first);A(s.npc.d.every(d=>d.v==='Old cargo van'&&d.n===0&&d.got===0&&!d.t),'everyone starts at zero');
// their dice are their own: the player's luck is the same with or without them
{const w=c.WORLD,a=G.start('x','Denver, CO',11);c.WORLD=0;const b=G.start('x','Denver, CO',11);b.cash=a.cash=4000;G.pass(b,3000);c.WORLD=w;G.pass(a,3000);A.equal(a.r,b.r)}
let near=0,h=0,slow=0;for(;h<days*3;h++){s.cash=5000;const a=Date.now();G.pass(s,480);slow=Math.max(slow,Date.now()-a);A(s.board.length>R.JOB.board*.9,'the board stays full');near+=s.board.filter(b=>G.miles('Denver, CO',G.jobOf(s,b).from)<300).length;for(const d of s.npc.d){A(d.next>s.t,'nobody is stuck: '+d.id);A(Number.isFinite(d.cash)&&Number.isFinite(d.r)&&d.r<=5);const w=X.where(d,s.t);A(w.at?G.CITY[w.at]:G.CITY[w.from]&&G.CITY[w.to]);A(!/undefined|NaN/.test(X.doing(d,s.t)));A(X.story(d,s.t).every(e=>typeof X.word(e)==='string'&&!/undefined/.test(X.word(e))))}}
const D=s.npc.d,kb=JSON.stringify(s.npc).length/1e3;A(new Set(D.map(d=>d.id)).size===D.length);A(near/h>10,'work is left near the player');A(D.some(d=>d.v!=='Old cargo van'),'somebody moved up');A(kb<D.length*.75,'small enough to save: '+kb);
/* the same career loads the same */
{const t=JSON.parse(JSON.stringify(s));G.pass(t,900);G.pass(s,900);A.equal(JSON.stringify(t.npc),JSON.stringify(s.npc))}
/* a long jump and an old save */
{const t=JSON.parse(JSON.stringify(s));G.pass(t,30*1440);A(t.npc.d.every(d=>d.next>t.t));delete t.npc;G.modern(t);A.equal(t.npc.d.length,R.WORLD.first)}
/* the number of drivers follows the plan, and a crowded older career is brought down once */
A(D.length<=X.goal(s)+1&&D.length>=X.goal(s)-3,'close to the plan: '+D.length+' of '+X.goal(s));A.equal(X.goal({t:180*1440}),25);
{const t=JSON.parse(JSON.stringify(s));t.t=163*1440;t.npc.d.forEach(d=>{d.next=t.t+60+d.n;d.seen=t.t;delete d.q});const r=X.dice(t.npc);while(t.npc.d.length<65)X.arrive(t,r);const best=[...t.npc.d].sort((a,b)=>b.n-a.n).slice(0,10).map(d=>d.id);delete t.npc.fit;G.modern(t);A.equal(t.npc.d.length,X.goal(t));A(best.every(id=>X.find(t,id)),'familiar people stay');A(t.npc.news.every(e=>X.find(t,e[1])||X.CAST[e[1]]));G.pass(t,20*1440);A(t.npc.d.length<=X.goal(t)+1&&t.npc.d.length>=20,'stays there: '+t.npc.d.length)}
/* the show takes people from the world and gives them back with their week in the books */
s.reg=true;s.totals.jobs=20;for(let i=0;i<6;i++)s.reviews.push({stars:5,who:'x',text:'',item:'Box',t:0});let back=0,first=0,size=[];
for(let k=0;k<8;k++){s.cash=9000;if(s.shows)s.shows.next=0;A.equal(H.join(s),'');const C=s.show.cast.map(x=>x.id),was=Object.fromEntries(C.map(id=>[id,{...X.find(s,id)}]));size.push(C.length);C.forEach(id=>{A(X.find(s,id).show);was[id].sh?back++:first++});let g=0;while(s.show&&g++<900){while(H.liveLot(s))H.quit(s);G.pass(s,240)}A(!s.show);const F=s.finale;delete s.finale;
 for(const id of C){const d=X.find(s,id);if(!d)continue;A(!d.show&&d.sh,id);A.equal(d.sh[0],((was[id].sh||[0])[0])+1);A(d.n>=was[id].n);A(d.sh[2]<=C.length+1)}A.equal(F.L.length,C.length+1)}
A(first>5&&back>1,'new and known faces: '+first+' '+back);A(size.slice(3).every(n=>n>=R.SHOW.cast[0]&&n<=R.SHOW.cast[1]),'cast settles: '+size);
const q=(a,p)=>a.sort((x,y)=>x-y)[Math.floor((a.length-1)*p)],rigs={};D.forEach(d=>rigs[d.v]=(rigs[d.v]||0)+1);
console.log(`the other drivers: pass. day ${days}: ${D.length} driving, ${Object.keys(s.npc.gone).length} quit, earned ${[0,.5,1].map(p=>q(D.map(d=>d.got),p)).join('/')}, ${kb.toFixed(0)} KB, slowest 8 hours ${slow} ms, shows of ${size}, ${first} first-timers and ${back} returning`);console.log(JSON.stringify(rigs));
