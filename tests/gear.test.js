// Everything in the Gear shop does what it says
const {G}=require('./load.js'),A=require('assert'),near=(a,b,e=.01)=>A(Math.abs(a-b)<e,a+' vs '+b);
const S=(...g)=>{const s=G.start('T','Kansas City, MO',7);s.cash=5e4;g.forEach(k=>A.equal(G.buy(s,k),'',k));return s};
// buying: every item once, at the price shown
{const s=S();for(const i of G.shopNow(s)){const c=s.cash,p=G.gearPrice(s,i);A.equal(G.buy(s,i.id),'',i.id);near(s.cash,c-p);G.buy(s,i.id);near(s.cash,c-p)}A(!G.shopNow(s).some(i=>i.id==='forklift'||i.id==='doors'));A.match(G.buy(s,'forklift'),/only fits a truck/)}
// owned equipment replaces the rental and the fee
{const mk=(gear,wt=300)=>({n:1,item:'x',gear,yours:90,gearCost:90,payer:'you',pay:500,mi:100,real:{L:30,W:30,H:30,wt},L:30,W:30,H:30,wt,wx:'O',tip:false,from:'Kansas City, MO',to:'Denver, CO',frag:1});
 for(const [k,g] of [['adolly','Appliance dolly'],['ramps','Loading ramps'],['pjack','Pallet jack']]){const s=S(k),j=mk(g);A.equal(G.myCost(s,j),0);A.equal(G.myCost(S(),j),90);s.jobs=[j];const c=s.cash;A.equal(G.place(s,j,G.spot(s,j)).ok,true);A.equal(s.cash,c);A.equal(j.yours,0);A(!G.gearHere(s).includes(g))}
 const s=S();s.reg=true;s.veh='26-foot box truck';A.equal(G.buy(s,'forklift'),'');A.equal(G.myCost(s,mk('Warehouse forklift',4000)),0);A.equal(G.myCost(s,mk('Pallet jack',1000)),0);A.equal(G.myCost(s,mk('Heavy forklift',9000)),90);A.equal(G.myCost(s,mk('Piano board and helper',600)),90);s.veh='Old cargo van';A.equal(G.myCost(s,mk('Warehouse forklift',4000)),90,'no use on a van')}
// road trouble
{const first=(s,id)=>{s.ev={id};return G.evOpts(s)[0]},go=s=>{G.drive(s,'Denver, CO');while(s.trip.at<30){G.step(s,1);s.ev=null}return s};
 const s=go(S('spare','key','boards','tools','can'));for(const id of ['flat','lock','stuck']){const o=first(s,id),c=s.cash;G.choose(s,o);A.equal(s.cash,c,id);A(o.h<=.5)}
 s.ev={id:'dead'};A.equal(G.evOpts(s)[1].p,.2);const q=go(S());q.ev={id:'dead'};A.equal(G.evOpts(q)[1].p,.45) }
{const s=S('can');G.drive(s,'Denver, CO');s.fuel=0;s.ev={id:'empty'};const o=G.evOpts(s)[0];A(o.can);G.choose(s,o);A.equal(s.fuel,5);s.ev={id:'empty'};A(!G.evOpts(s)[0].can,'only once');s.ev=null;G.refuel(s);s.ev={id:'empty'};A(G.evOpts(s)[0].can,'refilled')}
// driving
{const run=(...g)=>{const s=S(...g);G.drive(s,'Denver, CO');for(let i=0;i<200;i++){G.step(s,1);s.ev=null}return{e:100-s.energy,f:22-s.fuel,c:82-s.cond,mpg:G.mpg(s)}},a=run(),b=run('seat','tires','care');near(b.e/a.e,.88);near(a.f/b.f,1.06);near(b.c/a.c,.85)}
{const s=S('gps'),t=S();for(const k of ['jam','closed'])near(G.EV[k].rate(s),G.EV[k].rate(t)/2);A.equal(G.bed(S('bed')).to,75);const q=S('bed');q.veh='Sleeper tractor';A.equal(G.bed(q).to,90)}
// the camera settles old and made-up damage, never real damage or the late fee
{const seen={};for(let i=1;i<400;i++){const s=S('cam');s.r=i*7919;const j={n:1,cust:Object.keys(G.CUST).find(k=>G.CUST[k].honest===1),due:s.t-100,pay:500,dmg:i%3?0:20,pre:i%3===1?20:0,mood:3},I=G.inspect(s,j);if(!I.cut)continue;const late=I.lateCut;A(late>0);A(G.filmed(s,j));G.haggle(s,j,'film');seen[I.kind]=(seen[I.kind]||0)+1;A.equal(I.lateCut,late);if(I.kind==='real'){A(I.cut>0);A.equal(j.mood,2)}else{A.equal(I.cut,0);A.equal(j.mood,I.kind==='old'?4:3)}}A(seen.real&&seen.old&&seen.false,JSON.stringify(seen))}
A.equal(G.filmed(S('cam'),{film:false}),false,'loaded before the camera');A.equal(G.filmed(S(),{}),false);
// fitted upgrades stay behind and count toward the trade-in; the rest moves over
{const s=S();const t0=G.tradeIn(s);G.buy(s,'tires');G.buy(s,'bags');G.buy(s,'seat');A.equal(G.tradeIn(s),t0+880);s.reg=true;A.equal(G.buyVehicle(s,'High-roof cargo van',0),'');A(!s.ups.tires&&!s.ups.bags&&s.ups.seat);A(G.gearPrice(s,G.SHOP.find(i=>i.id==='tires'))>800)}
{const s=S();s.veh='Electric self-driving semi';A(!G.shopNow(s).some(i=>i.id==='can'));A.match(G.buy(s,'can'),/no use/)}
{const s=S('spare');G.drive(s,'Denver, CO');const opts=()=>{s.ev={id:'flat'};return G.evOpts(s)};A(opts()[0].spare&&opts().length===3);const c=s.cash;G.choose(s,opts()[0]);A.equal(s.cash,c);A(s.spareOut&&s.ups.spare);A(!opts().some(o=>o.spare),'one use');G.choose(s,opts()[0]);s.cash=10;A.match(G.buySpare(s),/cash/);s.cash=500;A.equal(G.buySpare(s),'');A.equal(s.cash,440);G.buySpare(s);A.equal(s.cash,440);A(opts()[0].spare);s.veh='Sleeper tractor';A(G.sparePrice(s)>100)}
{const run=k=>{const s=S();s.veh='Electric self-driving semi';s.fuel=G.veh(s).tank;if(k)s.ups.care=true;G.drive(s,'Denver, CO');for(let i=0;i<100;i++){G.step(s,1);s.ev=null}return s.cond};A.equal(run(true),run(false),'the kit does nothing on the electric semi');const s=S();s.veh='Electric self-driving semi';A(!G.shopNow(s).some(i=>i.id==='care'));A.match(G.buy(s,'care'),/no use/)}
console.log('gear: all pass');
