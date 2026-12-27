// Resting, the electric semi, and rare listings
const {G}=require('./load.js'),A=require('assert'),near=(a,b,e=.01)=>A(Math.abs(a-b)<e,a+' vs '+b),E='Electric self-driving semi';
require('./load.js').WORLD=0; // this file lives through years to check rare listings. The other drivers have npc.test.js
const S=(v,t)=>{const s=G.start('T','Kansas City, MO',7);s.cash=9e5;s.reg=s.cdl=true;if(v){s.veh=v;s.trailer=t||null;s.fuel=G.veh(s).tank;s.cond=95}return s};
// naps top out lower each time, and never take energy away
{const s=S(),t=s.t;s.energy=10;G.sleep(s,'nap');A.equal(s.energy,50);G.sleep(s,'nap');A.equal(s.energy,50);A.equal(s.t-t,240);s.energy=10;G.sleep(s,'nap');A.equal(s.energy,30);G.sleep(s,'nap');A.equal(s.energy,30);G.sleep(s,'van');A.equal(s.energy,70);s.energy=10;G.sleep(s,'nap');A.equal(s.energy,50,'a real sleep brings naps back')}
{const s=S();s.energy=20;const t=s.t,c=s.cash;G.sleep(s,'van');A.equal(s.energy,70);A.equal(s.t-t,360);A.equal(s.cash,c);s.energy=20;G.sleep(s,'motel');A.equal(s.energy,100);A.equal(s.t-t,840);A(s.cash<c&&s.cash>c-100);s.energy=95;G.sleep(s,'van');A.equal(s.energy,95);s.cash=5;A.match(G.sleep(s,'motel'),/Not enough/)}
// legal hours: a full stay resets them, a short one does not, and back-to-back rests add up
{const s=S('26-foot box truck');s.drove=9;s.energy=40;let t=s.t;G.sleep(s,'motel',false);A.equal(s.t-t,480);A.equal(s.drove,9);t=s.t;G.sleep(s,'nap');A.equal(s.drove,0,'8 + 2 hours');s.off=0;s.drove=9;t=s.t;G.sleep(s,'van',true);A.equal(s.t-t,600);A.equal(s.drove,0);s.drove=5;G.drive(s,'Denver, CO');G.step(s,1);A.equal(s.off,0)}
// the electric semi: same trip against a diesel sleeper
const trip=v=>{const s=S(v,'53-foot dry van semi-trailer');s.energy=100;G.drive(s,'Denver, CO');const c=s.cash,e=s.energy;let ch=0,h=0;while(s.trip){const f=s.fuel,t=s.t,r=G.step(s,1);s.ev=null;if(r==='charged'){ch++;A(s.pump>=30&&s.pump<=40);A(s.fuel>890)}if(s.trip&&s.energy<20)s.energy=20}return{ch,used:100-s.energy,drove:s.drove,wear:95-s.cond,power:(s.totals.miles/G.mpg(s))*G.fuelPrice('Kansas City, MO',G.veh(s).fuel,0),fix:G.repairCost(s)}};
{const a=trip('Sleeper tractor'),b=trip(E);A(b.used<a.used*.6);near(b.drove,a.drove/2,.2);A(b.wear<a.wear*.6);A(b.power<a.power*.65);A(b.fix<a.fix);console.log('Denver trip, diesel then electric:',a,b)}
{const s=S(E,'53-foot dry van semi-trailer');s.fuel=140;G.drive(s,'Denver, CO');let r='',n=0;while(r!=='charged'&&n++<500){r=G.step(s,1);s.ev=null}A.equal(r,'charged');A(s.fuel>895);s.fuel=136;s.selfCharge=false;n=0;while(n++<20){r=G.step(s,1);s.ev=null;A.notEqual(r,'charged')}s.ev={id:'empty'};A.match(G.evOpts(s)[0].d,/kWh/);s.fuel=0;G.choose(s,G.evOpts(s)[0]);A.equal(s.fuel,60)}
{const s=S(E,'53-foot dry van semi-trailer');s.fuel=130;s.cash=0;G.drive(s,'Denver, CO');for(let i=0;i<30;i++){A.notEqual(G.step(s,1),'charged');s.ev=null}for(const k of ['heat','alt','cheap'])A.equal(G.EV[k].rate(s,G.load(s)),0,k)}
A.equal(G.VEHICLES.map(n=>G.D.vehicles.find(v=>v.name===n)).sort((a,b)=>b.price-a.price)[0].name,E,'most expensive');
// tired events always offer something that helps
{const s=S();G.drive(s,'Denver, CO');s.naps=5;s.energy=32;s.ev={id:'doze'};const o=G.evOpts(s);A(!o.some(x=>x.nap));G.choose(s,o[0]);A.equal(s.energy,70);s.ev={id:'asleep'};s.energy=0;G.choose(s,G.evOpts(s)[0]);A.equal(s.energy,70)}
// rare listings
for(const k in G.RARE)A(G.RARE[k].need,k+' fits nothing');for(const k in G.KIND){let ok=0;for(let i=1;i<=200;i++){const x=G.rareOf(k+'-'+i*37);if(x.need)ok++;A(!/[{}|]/.test(x.name+x.text),x.name);A.equal(G.rareOf(k+'-'+i*37).name,x.name)}A(ok>=180,k+' often fits nothing: '+ok)}A.equal(G.rareOf('nope-1'),null);
const rares=s=>s.board.filter(b=>b[3]).map(b=>G.jobOf(s,b));
{const s=S();G.pass(s,3*1440);for(let h=0;h<900&&new Set(rares(s).map(j=>j.rare)).size<2;h++)G.pass(s,60);for(let i=0;i<9;i++)s.reviews.push({stars:5});const R1=rares(s).find(j=>j.rare===1),R2=rares(s).find(j=>j.rare===2);A(R1&&R2);A.match(G.accept(s,R1.n),/Odd Loads Plus/);G.joinSub(s,'plus');A.match(G.accept(s,R2.n),/Odd Loads Premium/);if(R1.minj){A(G.locked(s,R1));A.match(G.accept(s,R1.n),/finished deliveries/)}s.totals.jobs=400;A.equal(G.locked(s,R1),false);A.equal(G.accept(s,R1.n),'');G.joinSub(s,'premium');A.equal(G.accept(s,R2.n),'');A(R2.pay>=900&&R1.pay>=450);A.equal(R1.tw,'');
 const j=G.find(s,R1.n);j.at={sp:'van',x:0,y:0,l:9,w:9,h:9};s.city=j.to;G.unload(s,j);G.inspect(s,j);const r=G.settle(s,j);A.equal(r.first,true);A.equal(s.found[R1.rid].pay,r.pay+r.tip);
 // saves come back the same, and a delivered item never comes back
 const c=JSON.parse(JSON.stringify(s));A.deepEqual(rares(c).map(x=>x.pay),rares(s).map(x=>x.pay));for(let d=0;d<150;d++){G.pass(s,1440);const L=rares(s).map(x=>x.rid);A(!L.includes(R1.rid));A.equal(new Set(L).size,L.length);A(rares(s).filter(x=>x.rare===1).length<=G.R.RARE[1].max)}
 // every fixed haul done: new ones still come at the same pace, for years, for small rigs too
 for(const k in G.RARE)s.found[k]=s.found[k]||{};const seen=[new Set(),new Set()],fit=new Set();for(let d=0;d<730;d++){G.pass(s,1440);for(const x of rares(s)){if(d<5)continue;A(!G.RARE[x.rid]);seen[x.rare-1].add(x.rid);if(G.rareFits(s,G.rareOf(x.rid)))fit.add(x.rid)}}console.log('two years after the last fixed haul:',seen.map(x=>x.size),'fit an old van:',fit.size);A(seen[0].size>300&&seen[1].size>90&&fit.size>200)}
// a career saved before this version
{const s=S();delete s.rareAt;s.board=s.board.filter(b=>!b[3]);G.modern(s);G.pass(s,60);A(rares(s).length);A.equal(G.restPlan(s,'nap').top,50)}
console.log('rest, electric semi, rare listings: all pass');
