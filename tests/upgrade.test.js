// Upgrades made for one kind of vehicle: who can fit them, and that each does what its text says
const {G}=require('./load.js'),A=require('assert'),R=G.R,near=(a,b,e=.01)=>A(Math.abs(a-b)<e,a+' vs '+b);
const S=(veh,...g)=>{const s=G.start('T','Kansas City, MO',7);s.cash=2e5;s.reg=s.cdl=true;s.veh=veh;s.fuel=G.veh(s).tank;g.forEach(k=>A.equal(G.buy(s,k),'',k+' on '+veh));return s};
// every vehicle has some, all can be bought once, stay with the vehicle, and nothing goes on the wrong one
for(const v of G.D.vehicles){const s=S(v.name),L=G.madeFor(v);A(L.length>=3,v.name+' has '+L.length);const ids=G.shopNow(s).map(i=>i.id);for(const i of L){A(ids.includes(i.id));A.equal(G.buy(s,i.id),'');const c=s.cash;G.buy(s,i.id);A.equal(s.cash,c)}A.equal(G.fitted(s).length,L.length);A(G.tradeIn(s)>G.tradeIn(S(v.name)));for(const i of G.SHOP.filter(i=>i.on&&!L.includes(i))){A(!ids.includes(i.id));A.match(G.buy(s,i.id),/does not fit/)}console.log(v.name+': '+L.map(i=>`${i.name} $${G.gearPrice(s,i)}`).join(', '))}
{const s=S('Half-ton pickup','tank','sway');A.equal(G.buyVehicle(s,'16-foot box truck',0),'');A(!s.ups.tank&&!s.ups.sway);A.equal(s.fuel,33)}
// fuel and range
near(G.mpg(S('Sleeper tractor','aero'))/G.mpg(S('Sleeper tractor')),1.06);near(G.mpg(S('Old cargo van','engine'))/G.mpg(S('Old cargo van')),1.03);
{const s=S('Half-ton pickup','tank');A.equal(G.veh(s).tank,42);A.equal(s.fuel,28);G.refuel(s);near(s.fuel,42);A.equal(G.veh(S('Half-ton pickup')).tank,28);const e=S('Electric self-driving semi','pack','cool');A.equal(G.veh(e).tank,1080);A(G.charging(e)[1]<30);const t=e.t;e.fuel=100;G.refuel(e);A(e.t-t<=26&&e.t-t>=19)}
near(G.mpg(S('Refrigerated cargo van','plug'))/G.mpg(S('Refrigerated cargo van')),1.04);
// sleep
for(const [v,k,a,b] of [['High-roof cargo van','bunk',70,85],['Sleeper tractor','apu',90,100]]){A.equal(G.bed(S(v)).to,a);A.equal(G.bed(S(v,k)).to,b)}
{const s=S('Old cargo van','fridge');s.energy=20;A.equal(G.restPlan(s,'nap').to,56)}
// getting tired, wear, knocks and straps
{const run=(v,...g)=>{const s=S(v,...g);s.cond=90;G.drive(s,'Denver, CO');for(let i=0;i<200;i++){G.step(s,1);s.ev=null}return{e:100-s.energy,c:90-s.cond}},a=run('Old cargo van'),b=run('Old cargo van','wall'),c=run('26-foot box truck'),d=run('26-foot box truck','lube');near(b.e/a.e,.95);near(d.c/c.c,.8)}
{const j={frag:3,at:{sp:'van'}},t={frag:3,at:{sp:'trailer'}},k=(s,j)=>-Math.log(1-G.knockRisk(s,j,1,'none',100,0)),v='Half-ton pickup',tr=(...g)=>{const s=S(v,...g);s.trailer='6x12 enclosed trailer';return s};near(k(tr('sway'),t)/k(tr(),t),.75);near(k(tr('sway'),j)/k(tr(),j),1);near(k(S('Old cargo van','wall'),j)/k(S('Old cargo van'),j),.9);A(G.knockRisk(S('Old cargo van','rails'),j,900,'none',100,0)<G.knockRisk(S('Old cargo van'),j,900,'none',100,0))}
// loading: the liftgate stands in for a forklift up to its limit
{const mk=(gear,wt)=>({n:1,item:'x',gear,yours:90,real:{L:30,W:30,H:30,wt}}),s=S('16-foot box truck','gate');for(const [g,w,c] of [['Warehouse forklift',2400,0],['Pallet jack',2400,0],['Warehouse forklift',2600,90],['Piano board and helper',600,90],['Mobile crane with crew',2000,90]])A.equal(G.myCost(s,mk(g,w)),c,g+w)}
// road trouble comes up less often, and a grille guard makes a swerve cheap
{const rate=(id,s)=>G.EV[id].rate(s,G.load(s));const T=(id,v,k,x,set)=>{const a=S(v),b=S(v,k);[a,b].forEach(s=>set&&set(s));near(rate(id,b)/rate(id,a),x)};T('flat','Day cab tractor','air',.4);for(const id of ['heat','dead'])T(id,'Old cargo van','engine',.5);T('ticket','Old cargo van','cb',.6,s=>s.pace='fast')}
{const s=S('One-ton dually','guard');s.ev={id:'deer'};const o=G.evOpts(s)[1];A.equal(o.bad.c$,-60);const q=S('One-ton dually');q.ev={id:'deer'};A.equal(G.evOpts(q)[1].bad.c$,-350)}
console.log('upgrades: all pass');
