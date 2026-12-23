import random,math
from items import load,REASON,COND
from world import *
from fleet import *
from content import *
ITEMS=load()
cid={c['label']:c for c in CIT}
RIGS=[(v,t) for v in V for t in [None]+T if hitch_ok(v,t) and not(t is None and v[8]==0) and room(v,t)>300]
def rigcost(v,t,mi_load=0,reg=None):
    mpg=v[13]*(t[14] if t else 1)
    price=3.324 if v[14]=="Gas" else 4.786
    return price/mpg+v[18]
def smallest(it,maxstage=5):
    best=None
    for v,t in RIGS:
        st=max(v[1],t[1] if t else 1)
        f=fits(it,v,t)
        if not f or room(v,t)<it['wt']: continue
        if f[0]>0 or f[1]>162: st=max(st,4)
        if f[0]>24 or f[1]>174: st=5
        k=(st+(.25 if lic(v,t)!="None" and st<3 else 0),max(0,f[1]-162),rigcost(v,t),v[3]+(t[2] if t else 0))
        if best is None or k<best[0]: best=(k,v,t,f)
    return best
NEED={i['name']:int(smallest(i)[0][0]) for i in ITEMS}
MARKET={1:1.05,2:1.60,3:2.30,4:3.25,5:5.50}   # market pay per loaded mile for a full load, by stage
BASEFEE={1:70,2:120,3:200,4:400,5:1200}
ONLY={"Bees are awake":["Beehive colony boxes"],
"Fuel tank is full":["Skid steer loader","Mini excavator","Full-size excavator","Bulldozer","Forklift","Sawmill"],
"Not packed at all":["Apartment of moving boxes","Dorm room load","Box of dishes","Holiday decoration lot","Model train layout","Comic book collection","Dollhouse"],
"Still full of water":["Hot tub","Sailboat","Pontoon boat","Bass boat hull","Wooden speedboat"],
"Tuned yesterday":["Upright piano","Baby grand piano","Concert grand piano","Harp in case","Double bass"],
"Doorway too narrow":["Three-seat sofa","Antique armoire","Roll-top desk","China cabinet","Executive conference table","Dining table"],
"Occupied by animals":["Chicken coop","Horse-drawn carriage","Hay baler","Livestock chute","Feed pallets","Compact tractor","Farm tractor"],
"Missing key parts":["Pool table","Trampoline","Air hockey table","Foosball table","Boxing ring","Treadmill","Skateboard halfpipe section","Bowling lane section"],
"Wants help setting it up":["Pool table","Trampoline","Air hockey table","Foosball table","Boxing ring","Treadmill","Skateboard halfpipe section","Bowling lane section","Pinball machine","Arcade cabinet"],
"Alarm will not stop":["Compact car","Classic muscle car","Exotic sports car"],
"Paperwork missing":["Compact car","Classic muscle car","Exotic sports car","Vintage pickup truck","Hearse","Cruiser motorcycle","Food truck","Ice cream truck"],
"It does not start":[i["name"] for i in ITEMS if i["cat"]=="Vehicles"]}
def tw_ok(t,it):
    if t[2]=="Cold loads": return it["wx"] in "CF"
    if t[0]=="Asks to ride along" and it["hand"]=="D": return False
    if t[0]=="Third-floor walk-up" and (it["wt"]>500 or it["hand"]=="R"): return False
    return it["name"] in ONLY[t[0]] if t[0] in ONLY else t[2] in("Any",it["cat"])
def rnd5(x): return int(round(x/5)*5)
def money(x): return int(round(x/5)*5) if x<2000 else int(round(x/25)*25)
def posting(rng,stage,items=ITEMS):
    """stage = how far the player has got (1-5). Higher stages still see small jobs."""
    mix={1:{1:1},2:{1:35,2:65},3:{1:15,2:35,3:50},4:{1:8,2:17,3:30,4:45},5:{1:5,2:10,3:20,4:35,5:30}}[stage]
    target=rng.choices(list(mix),list(mix.values()))[0]
    pool=[i for i in items if abs(NEED[i['name']]-target)<=(0 if target in(4,5) else 1)]
    for _ in range(400):
        it0=rng.choices(pool,[ {1:10,2:6,3:3,4:1.3}[i['rar']]*(2.2 if i['cat']=="Home and Small Loads" and stage<3 else 1) for i in pool])[0]
        z=rng.triangular(-1,1,0)
        s=1+.10*z
        rot=it0['cat'] in("Vehicles","Boats and Water","Farm","Machinery")
        it=dict(it0); 
        for k in "LWH": it[k]=max(4,round(it0[k]*(s if k=="L" else 1+.06*z)*rng.uniform(.98,1.02)))
        if it0['hand'] in "PD": it['L'],it['W']=it0['L'],it0['W']
        it['wt']=rnd5(it0['wt']*(s**2.2)*rng.uniform(.93,1.07)) or 5
        b=smallest(it)
        if not b: continue
        st=int(b[0][0])
        if st!=target: continue
        break
    else: raise RuntimeError
    cond=rng.choices(list(COND),[c[1] for c in COND.values()])[0]
    if it0['cat'] in("Building and Garden",) and cond.startswith("Freshly"): cond="Good, minor scuffs"
    goods=it0['cat'] in('Pallets','Food and Cold Goods') or it0['hand']=='D'
    if goods: cond=rng.choice(['Sealed','Shrink-wrapped','Packed and labeled'])
    var=rng.choice(it0['var'])
    val=it0['val']*(1 if goods else COND[cond][0])*rng.uniform(.75,1.35)*(1+.2*z)
    # route: earlier stages lean local
    a=rng.choices(CIT,[c['size']*REG[SR[c['st']]][3] for c in CIT])[0]
    D,_p=tree(a['label'])
    pref={1:260,2:480,3:800,4:1100,5:900}[stage]
    dest=[c for c in CIT if c is not a]
    w=[c['size']*math.exp(-((math.log(D[c['label']])-math.log(pref))**2)/(2*.75**2))/D[c['label']] for c in dest]
    local=rng.random()<(.12 if stage==1 else .04)
    if local: d=a; mi=rng.randint(6,42); path=[a['label']]; sts=[a['st']]
    else:
        d=rng.choices(dest,w)[0]; mi,path,sts=route(a['label'],d['label'])
    _,v,t,(ow,hh)=b
    equip=need_equipment(it,it['wt'])
    c=rng.choices(CUST,[x[1]*(1.6 if (x[0]=="Collector" and it0['cat']=="Art and Antiques") or (x[0]=="Business account" and it0['cat'] in("Machinery","Medical and Lab","Restaurant and Retail")) else 1) for x in CUST])[0]
    # equipment cost: both ends
    e=EQ.get(equip); ends=0; ecost=0; who="-"
    if e and e[5]>0 or equip=="Drives itself on":
        pass
    if e and e[5]>0:
        for x in (a,d): ecost+=((e[4]+e[5])/2+e[6])*REG[SR[x['st']]][2]
        ecost=money(ecost)
        who=rng.choices(["You","Customer","Split"],[5,3,2] if ecost<900 else [2,7,1.5])[0]
    yours={"You":1,"Customer":0,"Split":.5}.get(who,0)*ecost
    # deadline
    drive=mi/ (62 if it['wt']<5000 else 55)
    legal=drive if drive<11 else drive+10*int(drive/11)
    need=legal/24
    urg=rng.choices(["Flexible","Standard","Tight","Urgent"],[4,6,2.2,1 if c[0]!="Rushed event planner" else 8])[0]
    if it0['name']=="Wedding cake": urg="Urgent"
    dl=max(1,math.ceil(need*{"Flexible":3.2,"Standard":2.0,"Tight":1.35,"Urgent":1.05}[urg]+{"Flexible":5,"Standard":2,"Tight":.6,"Urgent":.2}[urg]))
    # permits (one shared rule: over 8.5 ft wide, 13.5 ft loaded height, or 80,000 lb gross)
    gross=v[4]+DR+(t[3] if t else 0)+it['wt']
    why=[]
    if ow>0: why.append("Wide")
    if hh>162: why.append("Tall")
    if gross>80000: why.append("Heavy")
    pfee=sum(office(s)[0]*(2 if "Heavy" in why else 1) for s in sts) if why else 0
    pdays=max(office(s)[1] for s in sts) if why else 0
    esc=0 if it['W']<=144 else 1
    escc=money(max(350,mi*2.25))*esc
    if why: dl+=math.ceil(pdays+max(office(s)[2] for s in sts)+1)
    # pay
    cap=room(v,t); 
    share=min(1,max(it['wt']/cap, it['L']*it['W']/((t[6]*t[7]) if t else v[8]*v[9])))
    pay=BASEFEE[st]*(.55+.45*share)+mi*MARKET[st]*(.38+.62*share)
    if mi<60: pay*=1.15
    pay*=1+.07*(it0['frag']-1)
    pay*={"Flexible":.93,"Standard":1,"Tight":1.15,"Urgent":1.38}[urg]
    pay*=c[6]*{1:1,2:1.04,3:1.1,4:1.18}[it0['rar']]
    pay*=.93+.07*REG[SR[a['st']]][3]
    pay+=min(val*.012,900)
    if it0['wx'] in 'CF': pay*=1.13
    gen=rng.lognormvariate(-.04,.29 if st<4 else .20); gen=max(.5,min(1.9,gen)); pay*=gen
    # customers usually remember the extra costs, but not always
    pay+=yours*rng.choices([1.08,.7,0],[7,2.5,.5] if ecost<900 else [30,1,0])[0]+(pfee+escc)*rng.choices([1.10,.8,0],[20,1.5,.2])[0]
    pay=money(pay)
    # running cost
    fr=[REG[SR[s]][0 if v[14]=="Gas" else 1] for s in sts]; fp=sum(fr)/len(fr)
    mpg=v[13]*(t[14] if t else 1)*(1-.18*min(1,it['wt']/cap))
    fuel=mi/mpg*fp; wear=mi*v[18]*(1+.8*max(0,it['wt']/cap-.7))
    nights=0 if drive<=11 else int(drive/11)
    sleep=0 if "Sleeper" in v[0] or "Heavy-haul" in v[0] else nights*85
    cool=0
    if it0['wx'] in 'CF' and not chest(it):
        cool=(drive+10*int(drive/11)+2)*reefer_gph(v,t)*sum(REG[SR[s]][1] for s in sts)/len(sts)
        pay=money(pay+cool)
    cost=fuel+wear+sleep+yours+pfee+escc+cool
    empty=fp/(v[13]*(t[14] if t else 1))+v[18]
    tw="None"
    if rng.random()<.45:
        o=[x for x in TW if tw_ok(x,it0)]
        tw=rng.choices(o,[x[3]*(1.8 if x[2]!="Any" else 1) for x in o])[0][0]
    real=dict(it); wrong=''; still=''
    if tw=="Bigger than listed":
        k=rng.uniform(1.10,1.25)
        for q in ("LWH" if it0['hand'] not in "PD" else "H"): real[q]=round(it[q]*(k if q!="W" else 1+(k-1)*.6))
    if tw=="Heavier than listed": real['wt']=rnd5(it['wt']*rng.uniform(1.15,1.35))
    if tw in("Bigger than listed","Heavier than listed"):
        wrong=f"{real['L']:.0f} x {real['W']:.0f} x {real['H']:.0f} in, {real['wt']:,} lb"
        still="Yes" if fits(real,v,t) and room(v,t)>=real['wt'] else "No"
    minr=0 if (val<6000 and it0['frag']<5 and it0['rar']<3) else (3.5 if val<20000 else 4.2 if val<80000 else 4.6)
    if stage==1: minr=min(minr,3.5)
    art=var+" "+it0['name'].lower() if var[0].islower() or var[0].isdigit() else var+" "+it0['name'].lower()
    low=it0['name'].lower()
    for h in("full load of ","box of ","crate of ","pallet of ","set of "):
        if low.startswith(h): art=h+var+" "+low[len(h):]
    if var.startswith("with "): art=low+" "+var
    for h in("two pallets of ","three pallets of ","four pallets of ","six pallets of ","eight pallets of ","case of ","cooler of "):
        if low.startswith(h): art=h+var+" "+low[len(h):]
    art=art.replace("t-shirts","T-shirts").replace("christmas","Christmas")
    art=art.replace(" ac unit"," AC unit").replace("mri ","MRI ").replace("x-ray","X-ray").replace("cnc","CNC").replace("flat-screen tv","flat-screen TV").replace(" utv"," UTV").replace("atv","ATV").replace("persian","Persian")
    title=rng.choices([art[0].upper()+art[1:], f"Need {art} moved", f"{art[0].upper()+art[1:]} to {d['city']}", f"{art[0].upper()+art[1:]}, {cond.split(',')[0].lower()}"],[4,2,2,0 if goods or cond.startswith('Unknown') else 1.5] if not local else [4,2,0,0 if goods or cond.startswith('Unknown') else 1.5])[0]
    if urg=="Urgent": title="URGENT: "+title[0].upper()+title[1:]
    desc=rng.choice(REASON[it0['cat']])
    if rng.random()<.62: desc+=" "+rng.choice(REASON['Any'])
    if it0['wx']=="E" and rng.random()<.6: desc+=rng.choice([" Must stay dry."," Enclosed only, please."," No open trailers."])
    exp=rng.choice([4,6,8,12,18,24,36,48,72])
    if urg=="Urgent": exp=min(exp,rng.choice([3,4,6,8]))
    return dict(wrong=wrong,still=still,cool=round(cool),reach=round(max(0,pay-cost)/empty),stage=stage,need=st,title=title,desc=desc,item=it0['name'],cat=it0['cat'],fr=a['label'],to=d['label'],mi=mi,states=len(sts),L=it['L'],W=it['W'],H=it['H'],wt=it['wt'],frag=it0['frag'],cond=cond,wx={"E":"Enclosed only","T":"Tarp is fine","O":"Open is fine","C":"Keep chilled, 35°F","F":"Keep frozen, 0°F"}[it0['wx']],val=money(val),equip=equip,ecost=ecost,who=who,urg=urg,dl=dl,exp=exp,minr=minr,who_post=rng.choice(FN)+" "+rng.choice("ABCDEFGHJKLMNPRSTW")+".",
      pay=pay,permit=" + ".join(why) or "No",pfee=pfee,esc=escc,cust=c[0],twist=tw,rig=v[0]+(" + "+t[0] if t else ""),lic=lic(v,t),load=it['wt']/cap,fuel=round(fuel),wear=round(wear),sleep=sleep,yours=round(yours),cost=round(cost),profit=round(pay-cost),drive=drive,via=path,local=local,sts=sts)
if __name__=="__main__":
    import collections,statistics as S
    rng=random.Random(7)
    for st in range(1,6):
        P=[posting(rng,st) for _ in range(1500)]
        pr=[p['profit'] for p in P]; q=S.quantiles(pr,n=10)
        hr=[p['profit']/(p['drive']+2) for p in P]
        print("stage",st,"miles",S.median(p['mi'] for p in P),"pay",S.median(p['pay'] for p in P),"profit p10/50/90",[round(q[i]) for i in(0,4,8)],"loss",f"{sum(x<0 for x in pr)/len(pr):.0%}","median reach",S.median(p["reach"] for p in P),"$/hr",round(S.median(hr)),"items seen",len({p['item'] for p in P}),"needs",dict(collections.Counter(p['need'] for p in P)),"permit",sum(p['permit']!="No" for p in P))
    for p in [posting(rng,1) for _ in range(6)]+[posting(rng,3) for _ in range(4)]+[posting(rng,5) for _ in range(4)]:
        print({k:p[k] for k in("title","desc","fr","to","mi","L","W","H","wt","pay","cost","profit","equip","who","dl","rig","permit","twist","lic")})
