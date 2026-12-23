// Every road on the map must stay on land, checked every few hundred yards against the coastline the game draws
const {G}=require('./load.js'),A=require('assert');const C=G.CITY,R=G.D.land.split(/(?=M)/).map(r=>r.replace(/[MZ]/g,'').split('L').map(p=>p.split(',').map(Number))).filter(r=>r.length>3);
const land=(x,y)=>{let c=false;for(const r of R)for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[d,e]=r[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
const near=(x,y)=>land(x,y)||[[.35,0],[-.35,0],[0,.35],[0,-.35]].some(([a,b])=>land(x+a,y+b)); // about a mile of slack for the shoreline itself
const BRIDGE={'Sacramento, CA|San Francisco, CA':8}; // the Bay Bridge, in miles
let n=0;const E=new Set(G.D.edges.map(e=>e[0]+'|'+e[1]));for(const k in G.D.bends)A(E.has(k),k);
for(const [a,b,m] of G.D.edges){const P=[[C[a].x,C[a].y],...(G.D.bends[a+'|'+b]||[]),[C[b].x,C[b].y]];let wet=0,T=0;P.slice(1).forEach((q,i)=>{const l=Math.hypot(q[0]-P[i][0],q[1]-P[i][1]),N=Math.ceil(l*12)+2;T+=l;for(let k=0;k<=N;k++){n++;if(!near(P[i][0]+(q[0]-P[i][0])*k/N,P[i][1]+(q[1]-P[i][1])*k/N))wet+=l/N}});const w=wet/T*m;A(w<=(BRIDGE[a+'|'+b]||0),`${a} to ${b}: ${w.toFixed(1)} miles over water`)}
console.log('roads: all',G.D.edges.length,'stay on land.',n,'points checked');
