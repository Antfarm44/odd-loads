const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),step=require('./step');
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
 let n=0,fail=0;while(n++<900){const st=await p.evaluate(step);
  if(st.br.length)err.push('RULE '+st.br.join());if(st.over)err.push('page wider than screen');if(st.done>=jobsWanted)break;if(err.length>5)break;
  if(st.a.w)await once('p-'+st.a.w);if(st.a.wait){await p.waitForTimeout(500);continue}if(st.a.widen){await p.selectOption('#f-near','');continue}
  if(st.a.sel[0]=='?'){err.push('stuck '+st.a.sel);break}try{await tap(st.a.sel);fail=0}catch(e){if(++fail>3){err.push('tap failed '+st.a.sel);await shot('fail');break}}await p.waitForTimeout(60)}
 const fin=await p.evaluate(()=>({jobs:GAME.s.totals.jobs,cash:Math.round(GAME.s.cash),day:(GAME.s.t/1440).toFixed(1),rate:G.rating(GAME.s).toFixed(2),t:GAME.s.t}));
 await p.reload();await p.waitForTimeout(400);const t2=await p.evaluate(()=>window.GAME&&GAME.s&&GAME.s.t).catch(()=>-1);if(Math.abs(t2-fin.t)>30)err.push('save did not survive refresh '+t2+' '+fin.t);await once('9after');
 console.log(name,'steps',n,JSON.stringify(fin),'screens',[...seen].join(' '),'\n  errors:',err.length?err.join(' | '):'none');bad+=err.length;await c.close()}
await b.close();setTimeout(()=>process.exit(bad?1:0),50);process.exit(bad?1:0)})();
