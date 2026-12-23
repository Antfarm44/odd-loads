// Unloading order: hand-worked cases with known answers
const {G}=require('./load.js'),A=require('assert');
const mk=(n,o)=>({n,item:'x'+n,from:'Cincinnati, OH',to:o.to||'Atlanta, GA',L:o.l,W:o.w,H:30,wt:o.wt,real:{L:o.l,W:o.w,H:30,wt:o.wt},tip:false,wx:'E',frag:1,gear:o.g,dmg:0,yours:0,cat:'',tw:'',pay:100,at:{sp:o.sp||'van',x:o.x,y:o.y,l:o.l,w:o.w,h:30}});
const S=()=>{const s=G.start('t','Cincinnati, OH',5);s.cash=5000;return s};
{const s=S(),mel=mk(1,{x:72,y:0,l:48,w:40,wt:1360,g:'Pallet jack'}),rec=mk(2,{x:0,y:0,l:38,w:38,wt:95,g:'Hand dolly'});s.jobs=[mel,rec];
 let m=G.shuffle(s,mel);A.deepEqual([m.items.length,m.min,m.cost],[1,20,0]);A.equal(G.shuffle(s,rec).items.length,0);
 mel.at.x=0;rec.at.x=60;m=G.shuffle(s,rec);A.equal(m.min,20);A(m.cost>=45&&m.cost<=60,'jack '+m.cost);A.deepEqual([...m.rent],['Pallet jack']);
 const t=s.t,c=s.cash;A(G.unload(s,rec).ok);A.equal(s.t-t,20);A.equal(c-s.cash,m.cost);A.equal(mel.at.x,0,'goes back to the same place');}
{const s=S(),a=mk(1,{x:80,y:0,l:30,w:20,wt:50,g:'Your own two hands'}),b=mk(2,{x:40,y:10,l:30,w:20,wt:50,g:'Your own two hands'}),c=mk(3,{x:0,y:25,l:30,w:20,wt:50,g:'Your own two hands'});s.jobs=[a,b,c];
 A.equal(G.shuffle(s,a).items.length,2,'chain: c blocks b blocks a');A.equal(G.shuffle(s,b).items.length,1);b.at.y=30;A.equal(G.shuffle(s,a).items.length,0,'side by side does not block');}
{const s=S(),a=mk(1,{x:80,y:0,l:30,w:40,wt:900,g:'Warehouse forklift'}),b=mk(2,{x:0,y:0,l:48,w:40,wt:1000,g:'Pallet jack'});s.jobs=[a,b];A.equal(G.shuffle(s,a).cost,0,'forklift already on site moves the pallet');b.gear='Piano board and helper';A(G.shuffle(s,a).cost>0,'but not a piano');}
{const s=S();s.trailer='5x8 utility trailer';const a=mk(1,{sp:'trailer',x:50,y:0,l:40,w:40,wt:900,g:'Warehouse forklift'}),b=mk(2,{sp:'trailer',x:0,y:0,l:40,w:40,wt:200,g:'Loading ramps'});s.jobs=[a,b];A.equal(G.shuffle(s,a).items.length,0,'side lift');b.at.x=50;a.at.x=0;A.equal(G.shuffle(s,b).items.length,1,'rolls out the back');}
{const s=S();s.cash=2000;A.equal(G.buy(s,'chest'),'');A.equal(s.ups.chest.x+s.ups.chest.l,120,'chest on the front wall');const a=mk(1,{sp:'chest',x:0,y:0,l:26,w:18,wt:50,g:'Your own two hands'}),b=mk(2,{x:0,y:0,l:40,w:40,wt:200,g:'Hand dolly'});s.jobs=[a,b];A.equal(G.shuffle(s,a).items.length,1,'cargo blocks the chest');A.equal(G.shuffle(s,b).items.length,0,'chest blocks nothing');}
{const s=S();s.cash=10;const a=mk(1,{x:60,y:0,l:30,w:40,wt:90,g:'Hand dolly'}),b=mk(2,{x:0,y:0,l:48,w:40,wt:1000,g:'Pallet jack'});s.jobs=[a,b];const t=s.t,r=G.unload(s,a);A(!r.ok&&s.t===t&&s.cash===10&&!a.out,'no money, nothing changes');}
console.log('unloading order: all cases pass');
