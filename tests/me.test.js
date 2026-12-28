// Your own card on the show: numbers and words worked out from real deliveries. node me.test.js [show] prints the cards
const S=require('./sim.js'),c=require('./load.js'),A=require('assert'),{G,ME}=c,H=c.SHOW,D=1440;S.set(S.fresh());
const seen={};const good=(s,n)=>{const j0=JSON.stringify(s),m=ME.me(s);A.equal(JSON.stringify(s),j0,'looking changes nothing');A.equal(JSON.stringify(ME.me(s)),JSON.stringify(m),'the same every time');A(m.c>=.3&&m.c<1&&m.k>=.3&&m.k<1&&m.s>=.75&&m.s<=1.15);A(m.tag&&m.about&&!/undefined|NaN|null|—/.test(m.tag+m.about),m.about);A(!m.love||H.LOVES[m.love]);for(const k of ['b','w','l','v','x'])A(m.say[k].length);seen[m.voice]=(seen[m.voice]||0)+1;if(process.argv[2])console.log(`${n}: ${m.voice} k${m.k.toFixed(2)} c${m.c.toFixed(2)} s${m.s.toFixed(2)} ${m.love||'-'} | ${m.tag} | ${m.about}`);return m};
/* a brand new career, and careers played by the test driver */
A.equal(good(G.start('T','Cincinnati, OH',3),'new').voice,'green');const L=[];for(let i=1;i<=12;i++){const s=S.run(i,i<4?8:35);L.push(s);good(s,'career '+i)}
/* asking for different words keeps the numbers */
{const s=L[8],a=ME.me(s),w=new Set();for(let i=0;i<8;i++){s.me=i;const m=ME.me(s);A.deepEqual([m.k,m.c,m.s,m.love],[a.k,a.c,a.s,a.love]);w.add(m.tag+m.about)}A(w.size>=4,'words '+w.size);s.me=0}
/* worked by hand: how you drive decides who you are */
const made=(o,n=40)=>{const s=G.start('T','Cincinnati, OH',7);s.totals.jobs=n;for(let i=0;i<n;i++)s.reviews.push({stars:5,who:'Ann B.',item:'Sofa',t:i*D+(o.used||.6)*2*D,d:{title:'Sofa',cat:o.cat||'Furniture',from:'Atlanta, GA',to:'Miami, FL',mi:600,days:2,acc:i*D,L:80,W:36,H:30,wt:o.wt||150,frag:o.frag||2,dmg:o.dmg||0,late:o.late||0,final:300,tipped:0,done:true}});s.totals.miles=600*n*(o.empty||1.2);return s};
const V=o=>{const m=good(made(o),JSON.stringify(o));return m};
A.equal(V({dmg:.2,used:.6}).voice,'careful');A.equal(V({dmg:9,used:.6,empty:1.8}).voice,'rough');A.equal(V({dmg:2.8,used:.2,empty:1.6}).voice,'quick');A.equal(V({dmg:3.5,used:.95,empty:1.9}).voice,'slow');A.equal(V({dmg:3.5,used:.6,empty:1}).voice,'sharp');A.equal(V({dmg:3.5,used:.6,empty:4}).voice,'loose');
A.equal(V({cat:'Vehicles'}).love,'wheels');A.equal(V({wt:4000}).love,'heavy');A.equal(V({cat:'Food and Cold Goods'}).love,'food');A.equal(V({}).love,'');A(V({dmg:9}).c<V({dmg:1}).c);A(V({used:.9}).s<V({used:.3}).s);A(V({empty:3}).k<V({empty:1.1}).k);
{const s=made({dmg:3.5,used:.6,empty:1.9});s.shows={n:3,wins:2,hist:[],met:{},recent:[]};A.equal(good(s,'winner').voice,'champ')}
/* older reviews without details, from long careers, do no harm */
{const s=made({});s.reviews.forEach((r,i)=>{if(i<38)delete r.d});good(s,'old reviews');s.reviews.forEach(r=>delete r.d);good(s,'no details')}
/* on the show: your bids have words, no line comes up twice on one shipment, and they change nothing about the bidding */
{const mk=me=>{const s=made({dmg:.2});s.cash=6000;s.reg=true;s.t=60*D;s.me=me;c.WORLD.tick(s);A.equal(H.join(s),'');return s},play=s=>{let said=0,l;while(l=H.liveLot(s)){H.start(s);let g=0;while(l.st==='up'&&g++<400){if(g%12===0&&H.fav(s,l)!=='you'&&l.cur>l.open*.6)H.bid(s,H.winBid(s,l));H.run(s,250)}const mine=l.talk.filter(q=>q[0]==='you'&&q[1]).map(q=>q[1]);A.equal(new Set(mine).size,mine.length);said+=mine.length}return said};
 const a=mk(0),b=mk(1);A(play(a)>3);play(b);A.deepEqual(a.show.lots.map(l=>[l.by,l.price]),b.show.lots.map(l=>[l.by,l.price]));H.finish(a);A(a.finale.L.find(x=>x.id==='you').say)}
const lines=Object.values(ME.VOICE).flatMap(v=>Object.values(v).flatMap(t=>t.split('|')));A.equal(new Set(lines).size,lines.length,'no line is used twice');A(!lines.some(l=>/—|–/.test(l)));console.log('your own card: all pass.',JSON.stringify(seen));
