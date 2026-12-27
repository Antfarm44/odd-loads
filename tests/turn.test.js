// Turning and tipping never lands on other cargo when there is open floor for it
const {G}=require('./load.js'),A=require('assert');let q=11;const rnd=n=>(q=(q*16807)%2147483647)%n;
const s=G.start('T','Kansas City, MO',3);s.trailer='5x8 utility trailer';let ok=0,tight=0;
const mk=(n,L,W,H,tip)=>({n,item:'I'+n,L,W,H,wt:20,real:{L,W,H,wt:20},tip,wx:'O',gear:'Hands only',frag:1});
for(let t=0;t<4000;t++){const sp=t%2?'van':'trailer',S=G.spaces(s).find(k=>k.id===sp);s.jobs=[];for(let i=0;i<rnd(5);i++){const k=mk(i+1,8+rnd(45),8+rnd(40),10,false),x=rnd(S.L-k.L+1),y=rnd(S.W-k.W+1);if(s.jobs.some(b=>x<b.at.x+b.at.l&&b.at.x<x+k.L&&y<b.at.y+b.at.w&&b.at.y<y+k.W))continue;k.at={sp,x,y,l:k.L,w:k.W,h:10};s.jobs.push(k)}
 const j=mk(99,6+rnd(70),6+rnd(44),6+rnd(44),true);s.jobs.push(j);
 for(const o of G.turns(G.dims(j))){if(o.w>S.W||o.l>S.L)continue;const p=G.nearest(s,j,sp,rnd(S.L),rnd(S.W),o.rot,o.tip);const B=G.blocks(s,sp,99),hit=(x,y)=>B.some(b=>x<b.x+b.l&&b.x<x+o.l&&y<b.y+b.w&&b.y<y+o.w);
  A(p.x>=0&&p.y>=0&&p.y+o.w<=S.W);if(!p.tight){A(!hit(p.x,p.y));ok++}else{tight++;const mx=S.L*(S.open?1.12:1)-o.l;for(let x=0;x<=mx;x++)for(let y=0;y<=S.W-o.w;y++)A(hit(x,y),'said tight but there is room')}}}
console.log('turning: all pass.',ok,'found a free place,',tight,'truly had none');
// too wide for the door but not for the inside: it goes in the narrow way and turns there. Too big every way: still refused
{let n=0,spots=0;for(const t of G.D.trailers.filter(t=>t.type!=='Open'&&t.dW<t.W&&t.L>t.W)){s.jobs=[];s.trailer=t.name;const S=G.spaces(s).find(k=>k.id==='trailer'),mk1=(L,W)=>{const j=mk(5,L,W,20,false);s.jobs=[j];return j};
 A(/^(FIT-OK|CAP)/.test(G.check(s,mk1(S.W,S.dW-10),'trailer',0,0,1,0).id),t.name+' turns inside');const p=G.spot(s,s.jobs[0],'trailer',false,{rot:1,tip:0});A(!p||p.rot===1,'Find a spot turns it');spots+=!!p;A.match(G.check(s,mk1(S.W,S.dW+1),'trailer',0,0,1,0).t,/too wide for the door/);A.match(G.check(s,mk1(S.L,S.W+1),'trailer',0,0,0,0).t,/too wide/);
 if(S.H>=S.dH&&S.W>S.dW){const j=mk(6,S.W,S.dW-10,20,false);s.jobs=[j];A.match(G.check(s,j,'trailer',0,1,1,0).t,/outside/)}n++}
 A(n>0&&spots>0);// the reason given is about the trailer, not the pickup bed in front of it
{const {G}=require('./load.js'),A=require('assert'),s=G.start('t','Cincinnati, OH',5),j={n:1,item:'Box',from:'Atlanta, GA',to:'Miami, FL',L:71,W:51,H:104,wt:600,tip:false,wx:'O',frag:3,gear:'Hand dolly',dmg:0,pay:900},f=(t,o={})=>{s.trailer=t;return G.fitsRig(s,{...j,...o})};s.veh='Half-ton pickup';
 A.equal(f('7x16 refrigerated trailer').t,'Your trailer: 26 in too tall for the door. It has to stay upright');A.equal(f(null).t,'1 in too wide inside');A(f('7x16 refrigerated trailer',{tip:true}).ok);A(f('7x16 equipment trailer').ok);A.equal(f('7x16 equipment trailer',{wx:'E'}).t,'It has to stay covered');A.equal(f('7x16 refrigerated trailer',{H:60,L:400}).t,'Your trailer: 214 in too long')}
console.log('turning inside: pass on',n,'trailers')}
