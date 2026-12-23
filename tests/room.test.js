// The tape measure against a brute-force count of empty floor
require('./load.js');const A=require('assert'),G=globalThis.G||require('./load.js').G;
let seed=7;const rnd=n=>(seed=(seed*16807)%2147483647)%n;
const s=G.start('T','Kansas City, MO',1);const S=G.spaces(s)[0];A.deepEqual(G.roomFrom(s,'van','rear').map(q=>[q.a,q.b,q.d]),[[0,S.W,S.L]]);
let checked=0;for(let t=0;t<300;t++){s.jobs=[];const n=rnd(6);for(let i=0;i<n;i++){const l=8+rnd(50),w=8+rnd(40),x=rnd(S.L-l+1),y=rnd(S.W-w+1);if(s.jobs.some(j=>x<j.at.x+j.at.l&&j.at.x<x+l&&y<j.at.y+j.at.w&&j.at.y<y+w))continue;s.jobs.push({n:i+1,item:'I'+i,at:{sp:'van',x,y,l,w,h:10}})}
 const full=(x,y)=>s.jobs.some(j=>x>j.at.x&&x<j.at.x+j.at.l&&y>j.at.y&&y<j.at.y+j.at.w);
 for(const side of ['rear','front','left','right']){const end=side=='rear'||side=='front',Q=G.roomFrom(s,'van',side);A.equal(Q[0].a,0);A.equal(Q[Q.length-1].b,end?S.W:S.L);Q.forEach((q,i)=>{if(i)A.equal(q.a,Q[i-1].b);for(let c=q.a+.5;c<q.b;c++){let d=0;const far=end?S.L:S.W;while(d<far){const k=side=='rear'||side=='left'?d+.5:far-d-.5;if(end?full(k,c):full(c,k))break;d++}A.equal(d,q.d,side);checked++}})}
 for(let k=0;k<5;k++){const x=rnd(S.L)+.5,y=rnd(S.W)+.5,r=G.roomAt(s,'van',x,y);A.equal(!!r.on,full(x,y));if(r.on)continue;const b=r.box;for(let i=b.x+.5;i<b.x+b.l;i++)for(let j=b.y+.5;j<b.y+b.w;j++)A(!full(i,j));A(b.x<=x&&x<=b.x+b.l&&b.y<=y&&y<=b.y+b.w);let l=1,a=x,z=x;while(z+1<S.L&&!full(z+1,y)){z++;l++}while(a-1>0&&!full(a-1,y)){a--;l++}A.equal(l,r.long);checked++}}
console.log('tape measure: all',checked,'checks pass');
