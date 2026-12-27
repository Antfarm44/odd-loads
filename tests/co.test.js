// Your own company: hiring, terms, the weekly settlement and people leaving. node co.test.js [days] [career] also prints what a company makes
const c=require('./load.js'),A=require('assert'),{G,WORLD:X,COMPANY:K}=c,R=G.R,DAYS=+process.argv[2]||200,ONE=+process.argv[3]||0;
const mk=n=>{const s=G.start('T','Kansas City, MO',n);for(let d=0;d<40;d++){s.cash=5000;G.pass(s,1440)}for(let i=0;i<8;i++)s.reviews.push({stars:5,who:'x',text:'',item:'b',t:0});s.totals.jobs=40;s.cash=60000;G.joinSub(s,'plus');G.joinClub(s,'plat');s.cash=60000;return s};
if(!ONE){
/* starting */
{const s=G.start('T','Kansas City, MO',1);A.match(K.start(s,'Acme'),/deliveries first/);const t=mk(1);t.cash=100;A.match(K.start(t,'Acme'),/in cash/);t.cash=9000;A.match(K.start(t,' '),/name/);A.equal(K.start(t,'  Acme   Hauling '),'');A.equal(t.co.name,'Acme Hauling');A.equal(t.cash,6500);A.match(K.start(t,'B'),/already/)}
const s=mk(2);A.equal(K.start(s,'Acme'),'');let P=K.pool(s);A(P.length>0,'somebody is looking');A(P.length<s.npc.d.length,'not everybody is');
/* benefits and bonuses raise what they agree to, and stronger drivers agree to less */
for(const d of s.npc.d){const l=(p,b)=>K.limit(s,d,p,b);A(l('pif',0)>l('p',0)&&l('p',0)>l('',0)&&l('',4000)>l('',0));const o={...d,n:d.n+200,cash:5e4,owe:0};A(K.limit(s,o,'p',0)<l('p',0))}
/* hiring */
const d=P.sort((a,b)=>K.most(s,b,'p',0)-K.most(s,a,'p',0))[0],top=K.most(s,d,'p',0);A(top>=.1);const over=R.CO.cuts.find(x=>x>K.limit(s,d,'p',500));if(over)A.match(K.offer(s,d.id,over,'p',500),/keep more/);const c0=s.cash,dc=d.cash;A.equal(K.offer(s,d.id,top,'p',500),'');A.equal(s.cash,c0-500);A.equal(d.cash,dc+500);A.equal(K.team(s).length,1);A(!K.looking(s,d));
/* the settlement adds up, and it lands once a week */
{const b=s.cash,due=s.co.due;let got=0;const p0=K.paid;while(s.t<due-60){G.pass(s,60)}const k=K.costs(s),pot=s.co.pot,m0=d.co?d.co.made:0;A.equal(k.seats,R.CO.seat+R.CO.prem);A(m0>=pot);const w0=s.week,c1=s.cash;G.pass(s,61+0);const bill=s.log.filter(l=>l[1]==='CO-5');A.equal(bill.length,1);A.equal(s.co.hist.length,1);A.equal(s.co.hist[0][1],k.office+k.seats+k.ins+k.fix);A(s.co.due===due+10080);A.equal(s.co.made,s.co.hist[0][0]-s.co.hist[0][1]-500)}
/* room */
{let q;for(let i=0;i<40&&K.team(s).length<2;i++){q=K.pool(s)[0];if(q&&K.most(s,q,'pif',0))A.equal(K.offer(s,q.id,K.most(s,q,'pif',0),'pif',0),'');G.pass(s,1440)}for(let i=0;i<40&&!(q=K.pool(s)[0]);i++)G.pass(s,1440);A.equal(K.team(s).length,2);A.match(K.offer(s,q.id,.05,'pif',0),/no room/);s.cash=1e5;A.equal(K.office(s,1),'');A.match(K.offer(s,q.id,.35,'',0),/keep more/);A.equal(K.office(s,0),'')}
/* a share that is too big: they get restless, give notice, and can be talked into staying */
{const x=K.team(s)[0];x.co.cut=.35;x.co.p='';for(let i=0;i<60&&!x.co.bye;i++){x.owe=0;G.pass(s,1440)}A(x.co.bye&&x.co.bye[1]==='pay','gave notice');A.match(K.offer(s,x.id,.4,'pif',0),/share/);A.equal(K.offer(s,x.id,.05,'pif',0),'');A(!x.co.bye,'stays');x.co.cut=.35;x.co.p='';for(let i=0;i<90&&x.co;i++)G.pass(s,1440);A(!x.co,'left');A(!K.looking(s,x),'does not come straight back');A(s.co.news.some(e=>e[1]===x.id&&e[2]==='left'))}
/* letting go, saving, and old careers */
{const x=K.team(s)[0];if(x){K.part(s,x.id);A(!x.co)}const t=JSON.parse(JSON.stringify(s));G.modern(t);G.pass(t,5000);G.pass(s,5000);A.equal(JSON.stringify(t.co),JSON.stringify(s.co));const o=mk(3);A(!o.co&&K.team(o).length===0)}
/* hiring takes Plus or Premium and Road Club Platinum. If they lapse, benefits and their cost stop and people start to leave, until you have both again */
{const t=mk(6);K.start(t,'Acme');let q;for(let i=0;i<40&&!(q=K.pool(t)[0]);i++)G.pass(t,1440);for(const [sub,club,no] of [[null,'plat',/Plus or Premium$/],['plus','plus',/Platinum$/],[null,null,/Premium, and Road Club Platinum/]]){const k=JSON.parse(JSON.stringify(t));if(!sub)delete k.sub;if(!club)delete k.club;else k.club.tier=club;A.match(K.offer(k,q.id,.05,'pif',0),no)}A.equal(K.offer(t,q.id,.05,'pif',0),'');const a=K.costs(t).seats;A.equal(a,450);delete t.club;G.pass(t,60);A.equal(t.co.on,0);A.equal(K.costs(t).seats,0);for(let i=0;i<70&&!q.co.bye;i++){t.cash=9e4;G.pass(t,1440)}A(q.co.bye&&q.co.bye[1]==='cover');G.joinSub(t,'plus');G.joinClub(t,'plat');t.co.due=Math.round(t.t+200);G.pass(t,300);A(q.co&&!q.co.bye,'stays once they are back')}
/* terms agreed before the business account changed */
{const t=mk(7);K.start(t,'Acme');const q=t.npc.d[0];q.co={cut:.1,p:'pg',t0:t.t,mood:70,made:0};G.pass(t,60);A.equal(q.co.p,'p')}
/* a hired driver is still there after a crowded career is brought down */
{const t=mk(4);K.start(t,'Acme');const q=t.npc.d.sort((a,b)=>a.n-b.n)[0];q.co={cut:.1,p:'',t0:t.t,mood:70,made:0};const r=X.dice(t.npc);while(t.npc.d.length<50)X.arrive(t,r);delete t.npc.fit;G.pass(t,60);A(X.find(t,q.id)&&X.find(t,q.id).co)}
}
/* what a company makes when it is run sensibly */
const row=(k,first)=>{const s=mk(k);s.totals.jobs=60;K.start(s,'Acme');const own1=()=>s.sub&&s.club?R.SUBS[s.sub.tier].week+R.CLUB.plat.week:0;let joins=0,own=0,pay=0,quit=0;const wk=[];let seen=0;const day0=s.t/1440;while(s.t/1440<DAYS){s.cash=Math.max(s.cash,40000);const n=K.team(s).length;if(n>=K.size(s)&&s.co.off<2&&s.t/1440>[70,150][s.co.off])K.office(s,s.co.off+1);
 for(const d of K.pool(s)){if(K.team(s).length>=K.size(s))break;let b=null;for(const p of ['','p','pi','pif'])  {const cut=K.most(s,d,p,0);if(!cut)continue;const x=K.deal(s,d,cut,p).net;if(!b||x>b[0])b=[x,cut,p]}if(b&&b[0]>80&&K.offer(s,d.id,b[1],b[2],0)==='')joins++}
 for(const d of K.team(s))if(d.co.bye&&d.co.bye[1]==='pay'){const m=K.most(s,d,d.co.p,0);if(m)K.offer(s,d.id,m,d.co.p,0)}
 G.pass(s,1440);while(s.co.hist.length&&s.co.due!==seen){seen=s.co.due;const h=s.co.hist[0];wk.push(h[0]-h[1]-own1())}}
 const q=(a,b)=>{const L=wk.slice(a,b);return Math.round(L.reduce((x,y)=>x+y,0)/Math.max(1,L.length))},ev=k=>s.co.news.filter(e=>e[2]===k).length;console.log(`career ${k}: a week after your own memberships: early ${q(0,4)}, middle ${q(Math.floor(wk.length/2)-2,Math.floor(wk.length/2)+2)}, late ${q(-5)}, drivers ${K.team(s).length}, joined ${joins}, shares ${K.team(s).map(d=>d.co.cut*100|0).join(' ')}, recent news ${['own','pay','stay','left','quit'].map(x=>x+' '+ev(x)).join(', ')}, made ${s.co.made}, ${(JSON.stringify(s.co).length/1e3).toFixed(1)} KB`);return s.co.made};
const M=(ONE?[ONE]:[5]).map(row);A(M.every(x=>x>0),'a sensible company pays');console.log('company: all pass');
