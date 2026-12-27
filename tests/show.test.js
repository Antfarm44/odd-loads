// Haul or Nothing and rentals: money, rules, and whole weeks played by a simple driver. node show.test.js [weeks]
const c=require('./load.js'),A=require('assert'),G=c.G,H=c.SHOW,R=G.R,N=+process.argv[2]||16;
const mk=(seed,o={})=>{const s=G.start('x','Kansas City, MO',seed);Object.assign(s,{cash:6000,reg:true,t:6000},o);c.WORLD.tick(s);s.totals.jobs=12;for(let i=0;i<6;i++)s.reviews.push({stars:5,who:'x',text:'',item:'Box',t:0});return s};
/* rentals in everyday play */
{const s=mk(5);s.ups.tires=true;const c0=s.cash;A.equal(G.rentVeh(s,'16-foot box truck'),'');A.equal(s.veh,'16-foot box truck');A(!s.ups.tires,'fitted gear stays behind');const d=G.dayRate(s,G.D.vehicles.find(v=>v.name==='16-foot box truck'));A.equal(c0-s.cash,d);G.pass(s,3*1440+5);A.equal(Math.round(c0-s.cash)>=4*d,true,'a day charge every 24 hours');
 A.match(G.swapNo(s,'Half-ton pickup'),/Return/);A.match(G.rentNo(s,'26-foot box truck'),/Return/);const wk=G.veh(G.ownNow(s)).name;A.equal(wk,'Old cargo van');
 s.odo+=500;s.city='Denver, CO';const b=G.rentBack(s);A(b.miles>0&&b.fetch>0);const c1=s.cash;A.equal(G.giveBack(s),'');A.equal(Math.round(c1-s.cash),b.miles+b.fuel+b.fetch);A.equal(s.veh,'Old cargo van');A(s.ups.tires);A(!s.rent);
 // a trailer the rental cannot pull waits with the van, and comes back
 const t=mk(6,{veh:'Half-ton pickup',trailer:'7x16 equipment trailer'});A.equal(G.rentVeh(t,'16-foot box truck'),'');const kept=t.trailer;A.equal(G.giveBack(t),'');A.equal(t.trailer,'7x16 equipment trailer');A.equal(t.veh,'Half-ton pickup');
 A.equal(G.rentTrl(t,'7x16 enclosed trailer'),'');A.equal(t.trailer,'7x16 enclosed trailer');A.equal(G.giveBack(t,'trl'),'');A.equal(t.trailer,'7x16 equipment trailer');A(!t.rent);
 A.match(G.rentNo(mk(7),'Sleeper tractor'),/ommercial license/);A.match(G.rentNo({...mk(7),reg:false},'16-foot box truck'),/registration/);
 // the lender cannot take a rental, and gets the right vehicle afterwards
 const q=mk(8,{veh:'High-roof cargo van'});q.note={bal:9000,late:0,pay:200,apr:.1,due:1e9,miss:3,repo:true};G.rentVeh(q,'16-foot box truck');G.takeBack(q);A.equal(q.veh,'16-foot box truck');G.giveBack(q);A.equal(q.veh,'Minivan, high mileage')}
/* every show shipment is somebody's specialty */
A(Object.values(H.LOVE).every(v=>H.LOVES[v]));
/* joining */
{const s=mk(9);s.totals.jobs=2;A.match(H.joinNo(s),/finished deliveries/);s.totals.jobs=12;s.cash=100;A.match(H.joinNo(s),/at least/);s.cash=5000;A.equal(H.join(s),'');A(s.show.live);{const n=s.show.cast.length;A(n>=2&&n<=7);A.equal(new Set(s.show.cast.map(x=>x.id)).size,n);A(s.show.intro)}A.match(G.accept(s,s.board[0][0]),/closed/);
 const l=H.liveLot(s);{const n=s.show.cast.length;A.equal(s.show.lots.length,6+(n>5)+(n>6)-(n<3))}A.match(H.bid(s,100),/not open/);H.start(s);A.match(H.bid(s,l.open+500),/go down/);A.match(H.bid(s,'abc'),/Enter/);A.equal(H.bid(s,H.nextBid(l)),'');A(l.last.you);A.equal(s.cash,5000,'bidding is free');while(H.liveLot(s))H.quit(s);A(!s.show.live);
 const j=JSON.stringify(s);A(j.length<700000);const t=JSON.parse(j);A.deepEqual(JSON.stringify(H.board(t)),JSON.stringify(H.board(s)),'a saved week loads the same')}
/* the clock: it never gets longer, the lowest bid at the end wins, a last-second bid stands, and it comes out the same at any frame rate */
{const mk2=n=>{const s=mk(200+n);H.join(s);return s};let late=0,total=0,low=0,again=0;for(let n=0;n<12;n++){const s=mk2(n),t=JSON.parse(JSON.stringify(s));let l;while(l=H.liveLot(s)){H.start(s);let c=l.clk,g=0,p=l.cur,bidAt=0;A.equal(c,R.SHOW.clock*1000);while(l.st==='up'&&g++<9000){H.run(s,17);A(l.clk<=c,'time only runs down');if(l.cur<p){bidAt=l.clk;A(l.cur<=p-5)}c=l.clk;p=l.cur}A(g<R.SHOW.clock*62);if(l.by){total++;if(bidAt<5000)late++;A.equal(l.price,p);A.equal(l.by,l.lead);low+=l.price/l.open}}
 while(l=H.liveLot(t)){H.start(t);while(l.st==='up')H.run(t,1000)}A.deepEqual(t.show.lots.map(l=>[l.by,l.price]),s.show.lots.map(l=>[l.by,l.price]))}
 for(let n=0;n<12;n++){const s=mk2(n),l=H.liveLot(s);H.start(s);while(l.clk>500)H.run(s,250);A.equal(H.bid(s,l.cur-5),l.lead==='you'?'':'');const p=l.cur;H.run(s,250);H.run(s,250);A.equal(l.st,'sold');if(l.by==='you'&&l.price===p)again++;A.equal(s.jobs.filter(j=>j.show).length,l.by==='you'?1:0)}
 A(again>=10,'a snipe wins: '+again);A(late>total*.25&&late<total,'late bids '+late+' of '+total);console.log(`auctions: ${total} sold at ${(low/total*100).toFixed(0)}% of the opening price, ${late} with a bid in the last 5 seconds`)}
/* a week begun before the change keeps its three auctions */
{const s=mk(31);H.join(s);delete s.show.one;s.show.lots=[];s.show.next=0;s.show.live=false;H.tick(s);A(s.show.lots.length>=2);while(H.liveLot(s))H.quit(s);A(H.nextRound(s)>0);A.equal(H.ahead({...s,t:s.show.t0+20*60}).cities.length>1,true);G.pass(s,30*60+5);A(s.show.live,'the second auction opens');while(H.liveLot(s))H.quit(s);A(H.nextRound(s)>0)}
/* whole weeks. Bids a fair price, rents what it needs, drives legally */
const drive=(s,to,j)=>{G.drive(s,to,j);let g=0;while(s.trip&&g++<60000){const r=G.step(s,5);if(s.show&&s.show.live)auction(s);if(s.ev){const o=G.evOpts(s);G.choose(s,o.find(x=>!x.no)||o[0]);s.ev=null}else if(r==='low'||s.fuel/G.veh(s).tank<.25)G.refuel(s);if(r==='tired'||r==='hours'||s.energy<30)G.sleep(s,'motel')&&G.sleep(s,'van');if(r==='dark')G.parkNight(s);if(!s.show)break}if(s.trip&&!s.show)s.trip=null};
let won=0,bids=0;function auction(s){let l;while(l=H.liveLot(s)){H.start(s);const m=H.mine(s,l),max=m&&m.slack>2&&m.sum<s.cash*.9?(m.sum+m.wage)*1.15:0;let g=0;while(l.st==='up'&&g++<200){if(!max||l.lead!=='you'&&H.nextBid(l)<max){H.quit(s);break}if(l.lead!=='you'&&g%4===0){bids++;A.equal(H.bid(s,H.nextBid(l)),'')}H.run(s,500)}if(l.by==='you')won++}}
const load=(s,j)=>{const p=G.spot(s,j);if(!p)return false;const c=G.place(s,j,p);return c.ok};
const res=[],stat={fail:0,done:0,side:0,late:0};
for(let i=0;i<N;i++){const s=mk(100+i*7,{t:6000+i*500,cdl:i%4===3});const cash0=s.cash;let ext=0;A.equal(H.join(s),'');auction(s);let g=0;
 while(s.show&&g++<80){const j=[...s.jobs].sort((a,b)=>a.due-b.due)[0];if(!j){const q=H.sides(s);if(q.length&&H.sidesLeft(s)){H.takeSide(s,q[0].n);stat.side++;continue}G.pass(s,180);if(s.show&&s.show.live)auction(s);continue}
  if(!j.at&&!G.fitsRig(s,j).ok&&!s.trip){if(s.rent)G.giveBack(s);const m=H.plan({at:s.city,t:s.t,v:G.veh(s),t0:G.trl(s),can:(v,t)=>!G.lawNo(s,v,t)},{...j,...(j.measured?j.real:{})});if(!m){G.cancel(s,j.n);stat.fail++;continue}if(!m.own){if(m.q.v.name!==s.veh)G.rentVeh(s,m.q.v.name);if(m.q.t&&m.q.t.name!==s.trailer)G.rentTrl(s,m.q.t.name)}if(!G.fitsRig(s,j).ok){G.cancel(s,j.n);stat.fail++;continue}}
  if(G.permitState(s,j)==='missing')G.getPermit(s,j);
  if(!j.at&&s.city!==j.from)drive(s,j.from,j);if(!s.show)break;if(!s.jobs.includes(j))continue;if(!j.at&&s.city!==j.from)continue;j.tdone=true;G.measure(s,j);if(['missing','wrong'].includes(G.permitState(s,j)))G.getPermit(s,j);
  if(!j.at&&!load(s,j)){if(!G.fitsRig(s,j).ok&&j.wrong&&!j.again){j.again=1;continue}G.cantFit(s,j);stat.fail++;continue}if(G.permitState(s,j)==='waiting')G.waitPermit(s,j);if(!s.show)break;
  if(j.from!==j.to){drive(s,j.to,j);if(!s.show)break;if(s.city!==j.to)continue}else j.arr=true;j.tdone=true;const I=G.inspect(s,j);if(I.late)stat.late++;G.settle(s,j);if(!s.jobs.length)stat.done++;if(s.rent&&!s.jobs.length&&s.show)G.giveBack(s);if(s.show&&s.show.live)auction(s)}
 A(!s.show,'the week ended');const F=s.finale,me=F.L.find(x=>x.id==='you');A(F.L.every((x,k)=>!k||F.L[k-1].net>=x.net));A(F.L.every(x=>x.net===Math.round(Object.values(x.led).reduce((a,b)=>a+b,0))));A(me.led.pay===undefined||Number.isFinite(me.net));
 const spent=s.log.slice(s.log.map(l=>l[1]).lastIndexOf('SHOW-9')+1).some(l=>/\$/.test(l[2])); // a week can end halfway through a stop that costs money
 if(!F.rented&&!F.left&&!s.loan&&!spent)A.equal(Math.round(s.cash-cash0-F.prize),me.net,'profit matches the money, seed '+i+' '+JSON.stringify(me.led));A.equal(s.shows.n,1);A(s.shows.next>s.t);res.push([F.rank,me.net,F.L[0].net,me.lots])}
/* a much later season keeps drawing new faces */
// nine shows in a row from a world of about 15 drivers still bring in most of them
{const s=mk(77,{cash:1e6}),seen=new Set();for(let i=0;i<9;i++){s.shows&&(s.shows.next=0);s.jobs=[];A.equal(H.join(s),'');s.show.cast.forEach(x=>seen.add(x.id));H.finish(s);delete s.finale}A(seen.size>=12,'only '+seen.size)}
console.log(`rentals and the show: pass. ${N} weeks: won ${won} lots with ${bids} bids, delivered ${stat.done}, late ${stat.late}, gave up ${stat.fail}, side jobs ${stat.side}`);console.log('rank, my profit, best profit, lots:',res.map(r=>r.join('/')).join('  '));
