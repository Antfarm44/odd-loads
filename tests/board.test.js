// The job board stays varied: no item crowds it, texts read cleanly, and it holds for a year
const {G}=require('./load.js'),A=require('assert');const txt=new Set();let N=0,worst=0;
for(let q=1;q<=6;q++){const s=G.start('T','Kansas City, MO',q);for(let d=0;d<(q===1?365:10);d++){G.pass(s,1440);A.equal(s.board.filter(b=>!b[3]).length>=690,true);const c={},at={};for(const b of s.board){if(b[3])continue;const j=G.jobOf(s,b);A(j);c[j.item]=(c[j.item]||0)+1;if(d%30===0){N++;txt.add(j.desc);A(!/[{}|—]|undefined/.test(j.title+j.desc),j.title+' / '+j.desc)}}worst=Math.max(worst,...Object.values(c))}}
console.log('jobs read',N,'different messages',txt.size,'most of one item at once',worst);A(worst<=7);A(txt.size/N>.4);
for(const k in G.D.reason)A(new Set(G.D.reason[k]).size===G.D.reason[k].length&&G.D.reason[k].length>=20,k);
console.log('board: all pass');
