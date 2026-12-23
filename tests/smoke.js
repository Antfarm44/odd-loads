const {G}=require('./load.js'),fx=require('./fixtures.json');
let bad=0;for(const [n,vn,tn,f,rm] of fx){const it=G.ITEM[n],v=G.D.vehicles.find(x=>x.name==vn),t=tn&&G.D.trailers.find(x=>x.name==tn);const s=t?G.trSpace(t):G.vehSpace(v);
 const ok=(G.chestOK(it)&&!s.open)||G.turns(it).some(o=>!G.whyNot(it,o,s));const r=t?G.least(G.trailerLeft(v,t,0,0)).left:v.gvwr-v.curb-200;
 if(Math.abs(r-rm)>.01){bad++;if(bad<9)console.log('ROOM',vn,tn,r,rm)} if(ok!==f){bad++;if(bad<20)console.log('FIT',n,vn,tn,'js',ok,'py',f)}}
console.log('mismatches',bad,'of',fx.length);
let t0=Date.now();const s=G.start('Test','Kansas City, MO',42);console.log('start ms',Date.now()-t0,s.board.length,'save bytes',JSON.stringify(s).length);
const js=s.board.map(b=>G.jobOf(s,b));const by={};js.forEach(j=>(by[j.need]=by[j.need]||[]).push(j));
const med=a=>a.sort((x,y)=>x-y)[a.length>>1];for(const k in by)console.log(k,by[k].length,'pay',med(by[k].map(j=>j.pay)),'mi',med(by[k].map(j=>j.mi)),'pay/mi',med(by[k].map(j=>j.pay/j.mi)).toFixed(2));
const near=js.filter(j=>G.miles(s.city,j.from)<=300);console.log('near 300',near.length,'fit van',near.filter(j=>G.fitsRig(s,j).ok).length);
console.log(near.slice(0,12).map(j=>[j.title,j.pay,j.from,j.to,j.mi,`${j.L}x${j.W}x${j.H}`,j.wt,JSON.stringify(G.fitsRig(s,j))].join(' | ')).join('\n'));
