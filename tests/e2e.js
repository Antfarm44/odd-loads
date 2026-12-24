const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
let F;
const jobsWanted=+(process.argv[2]||4);
(async()=>{F=await require('./fakebase')(8123);const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});let bad=0;
for(const [name,w,h,touch] of [['phone',390,780,true],['desk',1280,800,false]]){
 const c=await b.newContext({bypassCSP:true,viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,colorScheme:touch?'light':'dark'}),p=await c.newPage();const err=[];p.on('pageerror',e=>err.includes(e.message)||err.push(e.message));p.on('console',m=>m.type()=='error'&&!/favicon|404/.test(m.text())&&err.push(m.text()));
 await p.context().route('https://*.supabase.co/**',F.route);await p.goto('http://localhost:8123/');await p.click('[data-v=up]');await p.fill('#gmail',Math.random()+'@x.com');await p.fill('#gpass','long password');await p.click('#ggo');await p.waitForSelector('#co');await p.addScriptTag({path:'bot.js'});const shot=n=>p.screenshot({path:`shots/${name}-${n}.png`});await p.waitForTimeout(400);await shot('0start');
 const seen=new Set();const once=async n=>{if(!seen.has(n)){seen.add(n);await p.waitForTimeout(150);await shot(n)}};
 const tap=async q=>{const l=p.locator(q).first();await l.scrollIntoViewIfNeeded({timeout:3000});touch?await l.tap({timeout:3000}):await l.click({timeout:3000})};
 await tap('[data-a=begin]');await once('1jobs');
 await p.evaluate(()=>{ // clock must not move while browsing
  window.t0=GAME.s.t});await tap('[data-a=fopen]');await once('2filters');await p.selectOption('#f-near','500');await tap('.job');await once('3job');await p.waitForTimeout(600);await tap('[data-a=close]');const moved=await p.evaluate(()=>GAME.s.t-t0);if(moved)err.push('CLK-1 clock moved while browsing');
 await tap('[data-a=fopen]');await tap('#tabs [data-v=rig]');await once('4rig');await tap('#tabs [data-v=more]');await once('5more');
 let n=0,fail=0;while(n++<900){const st=await p.evaluate(()=>{const s=GAME.s,d=document.getElementById('sheet').open,br=Bot.broken(s);const q=x=>!!document.querySelector('#sheet '+x);let a=null;
   const jid=document.querySelector('#sheet [data-n]')?.dataset.n;const j=s.jobs.find(k=>String(k.n)==jid)||null;
   if(d){if(q('[data-a=stowgo]'))a={sel:'#sheet [data-a=stowgo]',w:'stow'};else if(q('[data-a=resume]'))a={sel:'#sheet [data-a=resume]',w:'eventmsg'};else if(q('[data-a=ev]'))a={sel:`#sheet [data-a=ev][data-i="${Bot.safest(s,G.evOpts(s))}"]`,w:'event'};else if(q('[data-a=afterdrop]'))a={sel:'#sheet [data-a=afterdrop]',w:'paid'};
    else if(q('[data-a=ptw],[data-a=dtw]')){const k=q('[data-a=ptw]')?'ptw':'dtw';a={sel:`#sheet [data-a=${k}][data-i="${Bot.safest(s,(k=='ptw'?G.TWP:G.TWD)[j.tw].o)}"]`,w:'twist'+k}}
    else if(q('[data-a=topick]'))a={sel:'#sheet [data-a=topick]',w:'msg'};else if(q('[data-a=unload]'))a={sel:q('[data-a=drop]')?'#sheet [data-a=drop]':'#sheet [data-a=unload]',w:'blocked'};else if(q('[data-a=placeit]')){const ok=!document.querySelector('[data-a=placeit]').disabled;if(ok)a={sel:'#sheet [data-a=placeit]',w:'loadok'};else if(window._auto==jid)a={sel:'#sheet [data-a=cantask]',w:'loadno'};else{window._auto=jid;a={sel:'#sheet [data-a=auto]',w:'load'}}}
    else if(q('[data-a=cant]'))a={sel:'#sheet [data-a=cant]',w:'cant'};else if(q('[data-a=measure]')){const x=Bot.atPickup(s,j);a={sel:x.do=='measure'?'#sheet [data-a=measure]':x.do=='photo'?'#sheet [data-a=photo]':q('[data-a=ask]')?(j.asked?'#sheet [data-a=walk]':'#sheet [data-a=ask][data-v="1"]'):'#sheet [data-a=toload]',w:q('[data-a=ask]')?'wrong':'pickup'};if(q('[data-a=ask]')&&x.do!='photo')j.asked=true}
    else if(q('[data-a=settle]')){const x=Bot.atDrop(s,j);a={sel:x.do=='haggle'?`#sheet [data-a=haggle][data-v=${x.how}]`:'#sheet [data-a=settle]',w:'drop'+(j.insp.claim?'claim':'')}}
    else if(q('[data-a=drive]'))a={sel:'#sheet [data-a=drive]',w:'plan'};else if(q('[data-a=accept]'))a={sel:'#sheet [data-a=accept]',w:'accept'};else if(q('[data-a=sleep]'))a={sel:'#sheet [data-a=sleep][data-v=van]',w:'rest'};else a={sel:'?'+document.getElementById('sheetin').innerText.slice(0,80)}}
   else{const x=Bot.decide(s);const tab=document.getElementById('app').dataset.tab;const T=t=>({sel:`#tabs [data-v=${t}]`});
    if(x.do=='reg'){G.applyReg(s);a={wait:1}}else if(x.do=='permit'){if(G.getPermit(s,G.find(s,x.n)))s.cash+=3000;a={wait:1}}else if(x.do=='permitwait'){G.waitPermit(s,G.find(s,x.n));a={wait:1}}else if(x.do=='park'){a=document.querySelector('[data-a=parknight]')?{sel:'[data-a=parknight]'}:{wait:1}}
    else if(x.do=='go'){if(tab!='trip')a=T('trip');else a=document.querySelector('[data-a=speed][data-v="20"][aria-pressed=true]')?{wait:1}:{sel:'[data-a=speed][data-v="20"]',w:'drive'}}
    else if(x.do=='fuel'){a=tab!='trip'?T('trip'):{sel:'#panel [data-a=fuel]'}}else if(x.do=='sleep')a=tab!='trip'?T('trip'):{sel:'#panel [data-a=rest]'};
    else if(x.do=='deliver')a=tab!='trip'?T('trip'):{sel:'#panel [data-a=drop]'};else if(x.do=='pickup')a=tab!='trip'?T('trip'):{sel:'#panel [data-a=pickup]'};else if(x.do=='drive')a=tab!='trip'?T('trip'):{sel:`#panel [data-a=plan][data-n="${x.n}"]`};
    else if(x.do=='accept')a=tab!='jobs'?T('jobs'):document.querySelector(`.job[data-n="${x.n}"]`)?{sel:`.job[data-n="${x.n}"]`}:document.querySelector('[data-a=more]')?{sel:'[data-a=more]'}:{widen:1};
    else if(x.do=='repair')a=tab!='rig'?T('rig'):{sel:'[data-a=repair]'};else if(x.do=='buy')a=tab!='rig'?T('rig'):{sel:`[data-a=buy][data-v=${x.id}]`};else if(x.do=='trailer')a=tab!='rig'?T('rig'):{sel:`[data-a=buytrailer][data-v="${x.id}"]`};else if(x.do=='loan')a=tab!='more'?T('more'):{sel:'[data-a=loan]'};else if(x.do=='odd')a=tab!='more'?T('more'):{sel:'[data-a=odd]'};else if(x.do=='payloan')a=tab!='more'?T('more'):{sel:'[data-a=payloan]'}}
   return{a,br,done:s.totals.jobs,cash:s.cash,over:document.documentElement.scrollWidth>innerWidth}});
  if(st.br.length)err.push('RULE '+st.br.join());if(st.over)err.push('page wider than screen');if(st.done>=jobsWanted)break;if(err.length>5)break;
  if(st.a.w)await once('p-'+st.a.w);if(st.a.wait){await p.waitForTimeout(500);continue}if(st.a.widen){await p.selectOption('#f-near','');continue}
  if(st.a.sel[0]=='?'){err.push('stuck '+st.a.sel);break}try{await tap(st.a.sel);fail=0}catch(e){if(++fail>3){err.push('tap failed '+st.a.sel);await shot('fail');break}}await p.waitForTimeout(60)}
 const fin=await p.evaluate(()=>({jobs:GAME.s.totals.jobs,cash:Math.round(GAME.s.cash),day:(GAME.s.t/1440).toFixed(1),rate:G.rating(GAME.s).toFixed(2),t:GAME.s.t}));
 await p.reload();await p.waitForTimeout(400);const t2=await p.evaluate(()=>window.GAME&&GAME.s&&GAME.s.t).catch(()=>-1);if(Math.abs(t2-fin.t)>30)err.push('save did not survive refresh '+t2+' '+fin.t);await once('9after');
 console.log(name,'steps',n,JSON.stringify(fin),'screens',[...seen].join(' '),'\n  errors:',err.length?err.join(' | '):'none');bad+=err.length;await c.close()}
await b.close();setTimeout(()=>process.exit(bad?1:0),50);process.exit(bad?1:0)})();
