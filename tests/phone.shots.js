// Pictures of the main screens at phone size: node phone.shots.js <prefix> [width height]
const {chromium}=require('playwright'),{execFileSync}=require('child_process');
(async()=>{const T=process.argv[2]||'p',W=+process.argv[3]||390,H=+process.argv[4]||664,F=await require('./fakebase')(8133),b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}),c=await b.newContext({viewport:{width:W,height:H},hasTouch:true,isMobile:true,deviceScaleFactor:1.5}),p=await c.newPage(),errs=[],names=[];p.on('pageerror',e=>errs.push(e.message));await c.route('https://*.supabase.co/**',F.route);
const shot=async n=>{await p.waitForTimeout(200);await p.evaluate(()=>{document.getElementById('toast').textContent=''});const f=`shots/${T}-${n}.png`;await p.screenshot({path:f});names.push(f);const o=await p.evaluate(()=>{const w=innerWidth;return [...document.querySelectorAll('#panel *,#sheetin *,#top *,#tabs *')].filter(e=>e.offsetParent&&!e.closest('svg')&&e.getBoundingClientRect().right>w+1).length});if(o)console.log(n,'runs off the side:',o)};
const tap=q=>p.locator(q).first().click({timeout:5000});
await p.goto('http://localhost:8133/');await shot('0gate');await p.click('[data-v=up]');await p.fill('#gmail','a@x.com');await p.fill('#gpass','long password');await p.click('#ggo');await p.waitForSelector('#co');await shot('1new');await p.click('[data-a=begin]');await p.waitForTimeout(300);
await shot('2jobs');await p.evaluate(()=>{const e=document.querySelector('#panel .job');e&&e.scrollIntoView()});await shot('3list');await tap('#panel .job');await shot('4job');await p.keyboard.press('Escape');
await tap('#tabs [data-v=trip]');await shot('5trip');await p.evaluate(()=>{const s=GAME.s;G.drive(s,'Miami, FL')});await tap('#tabs [data-v=jobs]');await tap('#tabs [data-v=trip]');await shot('6road');await p.evaluate(()=>{GAME.s.ev={id:'flat'}});await p.waitForTimeout(100);await p.evaluate(()=>{GAME.s.ev=null;GAME.s.trip=null});
await tap('#tabs [data-v=rig]');await shot('7rig');await tap('[data-a=dealer]');await shot('8deal');await tap('[data-a=deal]');await shot('9cmp');await p.keyboard.press('Escape');await tap('#tabs [data-v=more]');await shot('a-more');
await tap('#tabs [data-v=rig]');await tap('[data-a=room]');await shot('b-room');await p.keyboard.press('Escape');
await tap('#tabs [data-v=jobs]');await tap('[data-a=fopen]');await shot('c-filters');
await p.evaluate(()=>{const s=GAME.s;for(const b of s.board){const j=G.jobOf(s,b);if(j.from===s.city&&!G.locked(s,j)&&G.fitsRig(s,j).ok){G.accept(s,j.n??j);break}}});await tap('#tabs [data-v=trip]');await shot('d-booked');if(await p.locator('[data-a=pickup]').count()){await tap('[data-a=pickup]');await shot('e-pickup');for(let i=0;i<9;i++){const q=p.locator('#sheetin button.go:not([disabled])').first();if(!await q.count())break;await q.click();await p.waitForTimeout(150);if(await p.locator('#sheetin svg.plan').count()){await shot('f-load');break}}}
await p.keyboard.press('Escape');await tap('#tabs [data-v=more]');await tap('[data-a=size][data-v=large]');await p.addStyleTag({content:'input,select,textarea{font-size:16px!important}'});await tap('#tabs [data-v=jobs]');await tap('[data-a=fopen]');await p.evaluate(()=>{const s=GAME.s;s.cash=128450;s.t+=120*1440+870;for(let i=0;i<8;i++)s.reviews.push({stars:5,who:'x',text:'',item:'Box',t:0})});await tap('#tabs [data-v=trip]');await tap('#tabs [data-v=jobs]');await shot('g-large');console.log('header height',await p.evaluate(()=>document.getElementById('top').offsetHeight),await p.innerText('#top'));
console.log('errors',errs.join('|')||'none');
execFileSync('python3',['-c',`
from PIL import Image
import sys
a=[Image.open(f) for f in sys.argv[2:]];k=6;w,h=a[0].size
r=(len(a)+k-1)//k;i=Image.new('RGB',((w+12)*k,(h+12)*r),'#888')
for n,x in enumerate(a):i.paste(x,((n%k)*(w+12),(n//k)*(h+12)))
i.thumbnail((2000,2000));i.save(sys.argv[1])`,`shots/${T}.png`,...names]);process.exit(0)})().catch(e=>{console.log('FAIL',e.stack.slice(0,600));process.exit(1)});
