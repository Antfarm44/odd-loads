// Changing course on the road (CLK-2): from the exact spot, on or back, whichever is shorter. node divert.test.js
const c=require('./load.js'),A=require('assert'),G=c.G,any=(r,L)=>L[Math.floor(r()*L.length)],r=G.rng(5);G.R.EVT.minGap=1e9;let back=0,on=0,ends=0;
for(let i=0;i<250;i++){const s=G.start('x',any(r,G.names),i+1);s.jobs=[];s.reg=true;const top=()=>{s.cash=5000;s.fuel=G.veh(s).tank;s.energy=100;s.drove=0;s.cond=100};top();let to=any(r,G.names);if(to===s.city)continue;G.drive(s,to);
 for(let k=0;k<4;k++){for(let n=Math.floor(r()*250);n&&s.trip;n--){top();G.step(s,3)}if(!s.trip)break;const T=s.trip,a=T.path[T.i],b=T.path[T.i+1],L=T.legs[T.i],x=T.at,m0=s.totals.miles;do to=any(r,G.names);while(to===T.to);const w=G.wayTo(s,to),best=Math.min(x+G.miles(a,to),L-x+G.miles(b,to));A(Math.abs(w.miles-best)<.01);w.back?back++:on++;
  G.divert(s,to);const N=s.trip;A.equal(N.to,to);A(Math.abs(G.left(s)-best)<.01);A.equal(s.totals.miles,m0,'nothing happens to the truck itself');A.equal(N.legs.length,N.path.length-1);A(N.legs.every((d,i)=>G.ROAD[N.path[i]][N.path[i+1]]===d),'real roads');A(N.at>=0&&N.at<=N.legs[0]+1e-6);A(new Set([a,b]).has(G.here(s)))}
 // and it really gets there, over exactly that many miles
 if(s.trip){const m=s.totals.miles,d=G.left(s),to=s.trip.to;for(let g=0;s.trip&&g<9000;g++){top();if(G.step(s,3)==='dark')break}A(!s.trip);A.equal(s.city,to);A(Math.abs(s.totals.miles-m-d)<.5);ends++}}
A(back>40&&on>40&&ends>100);
/* turning straight back to where you came from, and doing nothing when already headed there */
{const s=G.start('x','Denver, CO',3);s.jobs=[];const b=Object.keys(G.ROAD['Denver, CO'])[0];G.drive(s,b);G.step(s,10);const x=s.trip.at;G.divert(s,b);A.equal(s.trip.at,x);G.divert(s,'Denver, CO');A(Math.abs(G.left(s)-x)<1e-6);A(G.wayTo(s,b).back);G.step(s,60);A(!s.trip);A.equal(s.city,'Denver, CO')}
/* a delivery around town: leaving for another city starts from town, and driving to a local job never counts as delivering it */
{const s=G.start('x','Denver, CO',3);s.jobs=[{n:9,from:'Denver, CO',to:'Denver, CO',mi:30,at:{},frag:1,tie:100,dmg:0,wt:10,real:{wt:10,L:1,W:1,H:1},L:1,W:1,H:1}];const j=s.jobs[0];G.drive(s,'Denver, CO',j);A.equal(s.trip.legs[0],30);s.trip.at=s.trip.done=10;const o='Pueblo, CO';G.divert(s,o);A.equal(Math.round(G.left(s)),Math.round(G.miles('Denver, CO',o)));G.divert(s,'Denver, CO',j);A.equal(s.trip?s.trip.job:0,0)}
console.log(`changing course: all pass. ${on} went on, ${back} turned around, ${ends} arrived`);
