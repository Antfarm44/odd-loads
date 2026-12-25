const {chromium}=require('playwright'),A=require('assert');
(async()=>{const F=await require('./fakebase')(8127),b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}),errs=[];
const c=await b.newContext({viewport:{width:390,height:800},hasTouch:true}),p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>/Content Security|Refused/.test(m.text())&&errs.push(m.text()));await c.route('https://*.supabase.co/**',F.route);
await p.goto('http://localhost:8127/');await p.click('[data-v=up]');await p.fill('#gmail','a@x.com');await p.fill('#gpass','long password');await p.click('#ggo');await p.waitForSelector('#co');await p.click('[data-a=begin]');
const tap=q=>p.locator(q).first().click({timeout:4000}),shot=async(n,full)=>{await p.waitForTimeout(150);await p.screenshot({path:`shots/r-${n}.png`})},T=()=>p.evaluate(()=>GAME.s.t),t0=await T();
A.match(await p.locator('#f-from option').first().textContent(),/Here \(Kansas City/);const base=await p.textContent('#panel');
await p.selectOption('#f-from','Denver, CO');A.match(await p.textContent('#panel'),/jobs near Denver, CO/);A.match(await p.locator('.job small').first().textContent(),/Denver, \d+ from you/);await shot('1city');
await p.selectOption('#f-from','');A.equal((await p.textContent('#panel')).length,base.length,'back to where I am');
await tap('.job:not(.lock)');await tap('[data-a=room]');A.match(await p.textContent('#sheetin'),/For the .*listed.*120 in long x 52 in wide, up to the front wall/s);await shot('2empty');await tap('[data-a=back]');A.match(await p.textContent('#sheetin'),/Accept job/);await tap('[data-a=accept]');
A.match(await p.textContent('#panel'),/\d+ x \d+ x \d+ in, [\d,]+ lb \(listed\)/);await tap('[data-a=mine]');A.match(await p.textContent('#sheetin'),/Listed size.*Deadline/s);A(!/Accept job/.test(await p.textContent('#sheetin')));await shot('3details');await tap('#sheet [data-a=close]');
// put two real items in the van
await p.evaluate(()=>{const s=GAME.s,k=s.jobs[0],mk=(n,item,x,y,l,w,h)=>({...k,low:undefined,n,item,title:'Need '+item+' moved',to:n==901?'Denver, CO':'Omaha, NE',L:l,W:w,H:h,wt:120,real:{L:l,W:w,H:h,wt:120},at:{sp:'van',x,y,l,w,h,rot:0,tip:0},gear:'Hands only'});s.jobs.push(mk(901,'Leather recliner',80,0,40,36,41),mk(902,'Stack of tires',48,24,26,28,30))});
await tap('#tabs [data-v=trip]');await shot('4trip');await tap('#tabs [data-v=rig]');await shot('5rig');await tap('#panel [data-a=room]');let x=await p.textContent('#sheetin');A.match(x,/80 in long x 24 in wide, up to the leather recliner/);A.match(x,/48 in long x 28 in wide, up to the stack of tires/);A.match(x,/Still to pick up/);await shot('6rear');
for(const v of ['front','left','right']){await tap(`[data-a=side][data-v=${v}]`);await shot('7'+v)}
const at=async(X,Y)=>{const r=await p.evaluate(([X,Y])=>{const m=document.getElementById('tape').getScreenCTM();return[m.a*X+m.e,m.d*Y+m.f]},[X,Y]);await p.mouse.click(...r)};
await at(20,10);A.match(await p.textContent('#sheetin'),/48 long x 52 wide/);await shot('8spot');await at(100,10);A.match(await p.textContent('#sheetin'),/Leather recliner takes up 40 long x 36 wide/);await shot('9item');await tap('[data-a=back]');A(!await p.evaluate(()=>document.getElementById('sheet').open));
A.equal(await T(),t0,'measuring and searching take no time');
await tap('#tabs [data-v=jobs]');A.match(await p.innerHTML('#f-from'),/Your stops/);await p.selectOption('#f-from','Omaha, NE');await p.evaluate(()=>document.querySelector('circle[data-v="Denver, CO"]').dispatchEvent(new MouseEvent('click',{bubbles:true})));await tap('[data-a=nearby]');A.equal(await p.inputValue('#f-from'),'Denver, CO');
await p.reload();await p.waitForSelector('#f-from');A.equal(await p.inputValue('#f-from'),'','starts at the current city');
console.log('new screens: all pass. errors:',errs.join('|')||'none');process.exit(errs.length)})().catch(e=>{console.log('FAIL',e.stack.slice(0,700));process.exit(1)});
