// Turning and tipping never lands on other cargo when there is open floor for it
const {G}=require('./load.js'),A=require('assert');let q=11;const rnd=n=>(q=(q*16807)%2147483647)%n;
const s=G.start('T','Kansas City, MO',3);s.trailer='5x8 utility trailer';let ok=0,tight=0;
const mk=(n,L,W,H,tip)=>({n,item:'I'+n,L,W,H,wt:20,real:{L,W,H,wt:20},tip,wx:'O',gear:'Hands only',frag:1});
for(let t=0;t<4000;t++){const sp=t%2?'van':'trailer',S=G.spaces(s).find(k=>k.id===sp);s.jobs=[];for(let i=0;i<rnd(5);i++){const k=mk(i+1,8+rnd(45),8+rnd(40),10,false),x=rnd(S.L-k.L+1),y=rnd(S.W-k.W+1);if(s.jobs.some(b=>x<b.at.x+b.at.l&&b.at.x<x+k.L&&y<b.at.y+b.at.w&&b.at.y<y+k.W))continue;k.at={sp,x,y,l:k.L,w:k.W,h:10};s.jobs.push(k)}
 const j=mk(99,6+rnd(70),6+rnd(44),6+rnd(44),true);s.jobs.push(j);
 for(const o of G.turns(G.dims(j))){if(o.w>S.W||o.l>S.L)continue;const p=G.nearest(s,j,sp,rnd(S.L),rnd(S.W),o.rot,o.tip);const B=G.blocks(s,sp,99),hit=(x,y)=>B.some(b=>x<b.x+b.l&&b.x<x+o.l&&y<b.y+b.w&&b.y<y+o.w);
  A(p.x>=0&&p.y>=0&&p.y+o.w<=S.W);if(!p.tight){A(!hit(p.x,p.y));ok++}else{tight++;const mx=S.L*(S.open?1.12:1)-o.l;for(let x=0;x<=mx;x++)for(let y=0;y<=S.W-o.w;y++)A(hit(x,y),'said tight but there is room')}}}
console.log('turning: all pass.',ok,'found a free place,',tight,'truly had none');
