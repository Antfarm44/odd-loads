# name,stage,license,price,curb,GVWR,GCWR,maxtow,L,W,H,doorW,doorH,mpg,fuel,tank,hitch,reliability,wear$/mi,note
V=[
("Minivan, high mileage",1,"None",3200,4300,6000,8300,3500,86,48,42,48,40,21,"Gas",20,"Ball","Poor",.16,"Cheapest way back in after going broke"),
("Old cargo van",1,"None",5500,5000,7000,10000,4500,120,52,52,50,50,16,"Gas",30,"Ball","Poor",.15,"Suggested starting vehicle"),
("Retired church bus",2,"None",7800,6700,9500,10000,3000,170,72,72,34,70,12,"Gas",35,"Ball","Poor",.19,"Huge and cheap, but the rear door is narrow"),
("Midsize pickup",2,"None",21000,4400,6000,10000,5500,60,44,60,44,60,21,"Gas",21,"Ball","Good",.11,"Light trailer hauler, open bed"),
("High-roof cargo van",2,"None",34000,5300,9000,10000,4700,140,54,76,60,72,18,"Gas",24,"Ball","Good",.12,"Standing room and a tall door"),
("Refrigerated cargo van",2,"None",39000,5900,9000,10000,4000,122,48,66,54,62,15,"Gas",24,"Ball","Good",.14,"Small chilled or frozen loads, no trailer needed"),
("Half-ton pickup",2,"Federal registration",33000,5000,7000,15000,10000,78,50,60,50,60,20,"Gas",28,"Ball","Good",.13,"First truck that can pull a real trailer"),
("Three-quarter-ton diesel pickup",3,"Federal registration",52000,7100,10000,23000,15000,96,50,60,50,60,18,"Diesel",34,"Ball or gooseneck","Good",.16,"Heavy towing without a CDL"),
("One-ton dually",3,"Federal registration",68000,7900,14000,40000,30000,96,50,60,50,60,16,"Diesel",36,"Ball or gooseneck","Great",.19,"Needs a CDL with the biggest trailers"),
("16-foot box truck",3,"Federal registration",36000,9000,14500,20500,6000,192,92,80,88,76,11,"Gas",33,"Ball","Fair",.20,"Enclosed, square and easy to load"),
("18-foot refrigerated box truck",3,"x",66000,12500,19500,25500,6000,216,88,84,84,80,9.5,"Diesel",50,"Ball","Good",.24,"Several cold pallets at once, no CDL"),
("26-foot box truck",3,"Federal registration",59000,14500,25999,25999,10000,312,96,97,92,92,9,"Diesel",60,"Ball","Fair",.26,"Largest straight truck without a CDL"),
("Medium-duty flatbed truck",4,"CDL",74000,11500,19500,43000,28000,192,96,96,96,96,10,"Diesel",60,"Ball or gooseneck","Great",.25,"Open deck, strong gooseneck puller"),
("Day cab tractor",4,"CDL",62000,16000,52000,80000,64000,0,0,0,0,0,7.2,"Diesel",120,"Fifth wheel","Fair",.27,"No bed, so you pay for motels"),
("Sleeper tractor",4,"CDL",118000,19000,52000,80000,61000,0,0,0,0,0,7.4,"Diesel",240,"Fifth wheel","Good",.24,"Sleep in the cab for free"),
("Heavy-haul tractor",5,"CDL",215000,23000,66000,160000,137000,0,0,0,0,0,5.6,"Diesel",250,"Fifth wheel","Great",.42,"Overweight loads need permits"),
("Electric self-driving semi",4,"CDL",300000,23000,52000,82000,59000,0,0,0,0,0,.68,"Electric",900,"Fifth wheel","Excellent",.12,"Drives itself, charges itself, and rarely breaks down"), # mpg is miles per kWh, tank is kWh
]
# name,stage,price,empty,GVWR,type,L,W,H,doorW,doorH,deckH,hitch,share,mpg factor,note
T=[
("5x8 utility trailer",1,900,700,2990,"Open",96,60,72,60,72,22,"Ball",.12,.88,"First trailer most players buy"),
("5x8 enclosed trailer",1,2600,1000,2990,"Enclosed",96,58,60,54,56,20,"Ball",.12,.78,"Weather protection for small loads"),
("6x12 enclosed trailer",2,4900,1500,3500,"Enclosed",144,70,72,64,68,20,"Ball",.12,.72,"Light but roomy"),
("7x16 enclosed trailer",2,9800,2700,7000,"Enclosed",192,82,78,78,74,22,"Ball",.12,.62,"The all-rounder"),
("5x8 refrigerated trailer",2,9500,1500,3500,"Refrigerated",90,54,68,50,66,20,"Ball",.12,.74,"The cheapest way into cold freight"),
("7x16 equipment trailer",2,5200,2100,7000,"Open",192,82,110,82,110,26,"Ball",.12,.76,"Ramps included, open to weather"),
("20-foot car hauler",2,7400,2600,9900,"Open",240,83,108,83,108,28,"Ball",.12,.70,"Ramps and a winch mount"),
("24-foot enclosed car trailer",3,21000,4800,9990,"Enclosed",288,98,84,94,80,24,"Ball",.12,.52,"For cars that must not get wet"),
("7x16 refrigerated trailer",3,28000,3900,9900,"Refrigerated",186,76,82,74,78,24,"Ball",.12,.56,"Four cold pallets behind a pickup"),
("25-foot deckover trailer",3,12500,5200,14000,"Open",300,102,104,102,104,36,"Ball",.12,.62,"Wide deck above the wheels"),
("32-foot gooseneck flatbed",3,19500,7600,25990,"Open",384,102,102,102,102,38,"Gooseneck",.20,.55,"Usually needs a CDL"),
("40-foot gooseneck flatbed",4,27500,9600,30000,"Open",480,102,102,102,102,38,"Gooseneck",.20,.50,"The hotshot trucker's favorite"),
("48-foot flatbed semi-trailer",4,34000,10500,68000,"Open",576,102,100,102,100,60,"Fifth wheel",.45,.95,"Long, legal-size freight"),
("53-foot dry van semi-trailer",4,38000,14500,68000,"Enclosed",630,99,108,94,106,48,"Fifth wheel",.45,.95,"Many small jobs in one run"),
("53-foot refrigerated semi-trailer",4,79000,15500,68000,"Refrigerated",624,97,102,94,100,50,"Fifth wheel",.45,.94,"Full cold loads. Also hauls dry freight"),
("53-foot step-deck semi-trailer",4,46000,12500,68000,"Open",504,102,122,102,122,40,"Fifth wheel",.45,.92,"Tall loads that still fit under bridges"),
("Lowboy semi-trailer",5,92000,20000,110000,"Open",348,102,140,102,140,22,"Fifth wheel",.45,.88,"Heavy machinery. Wide loads may overhang"),
("Extendable multi-axle lowboy",5,168000,32000,137000,"Open",600,102,140,102,140,24,"Fifth wheel",.45,.82,"Houses, boats and other bad ideas"),
]
E_=[ # name, how you get it, lifts lb, buy, rent/day low, high, delivery, note, source
("Your own two hands","Always",75,0,0,0,0,"One person. A helper doubles it","Game value"),
("Hand dolly","Tutorial reward",300,0,0,0,0,"Upright boxes and small appliances","Game value"),
("Moving blankets and straps","Buy",0,140,0,0,0,"Lowers damage chance. Straps wear out","Game value"),
("Appliance dolly","Buy or rent",700,260,15,30,0,"Strapped, for tall heavy items","Game value"),
("Piano board and helper","Rent",1100,0,90,220,0,"Needed for pianos and heavy antiques","Game value"),
("Loading ramps","Buy or rent",1500,320,25,45,0,"For things that roll","Game value"),
("Electric winch","Buy",5000,850,0,0,0,"Loads vehicles that don't run","Game value"),
("Pallet jack","Buy or rent",5000,480,35,70,0,"Flat ground only","Game value"),
("Liftgate","Upgrade",1600,3900,0,0,0,"Installed on a box truck","Game value"),
("Warehouse forklift","Rent",5000,18500,150,350,120,"Needs firm ground","Cat Rental lists $100-$600/day for forklifts"),
("Heavy forklift","Rent",15000,0,450,600,250,"Machinery and big crates","Top of the Cat Rental forklift range"),
("Boom truck with operator","Rent",20000,0,800,1400,250,"Reaches over fences","Based on a small crane at $300-$600/day plus operator"),
("Mobile crane with crew","Rent",50000,0,2000,4500,700,"Book ahead","Bigge: large cranes can exceed $2,000/day"),
]
E_.insert(2,("Loading dock","Included",60000,0,0,0,0,"Palletized full loads. The warehouse crew loads it","Game value"))
EQ={e[0]:e for e in E_}
def need_equipment(it,wt):
    if it['hand']=='D': return 'Loading dock'
    if it['hand']=='P': return 'Pallet jack' if wt<=5000 else 'Loading dock'
    if it['hand']=='R':
        if wt>15000: return "Drives itself on"
        return "Electric winch" if wt>1500 else "Loading ramps"
    if wt<=75: return "Your own two hands"
    if wt<=300: return "Hand dolly"
    if wt<=1100 and ('iano' in it['name'] or it['name'] in("Marble bust","Bronze statue","Antique safe")): return "Piano board and helper"
    if wt<=700 and it['L']<=130: return "Appliance dolly"
    if wt<=5000: return "Warehouse forklift"
    if wt<=15000: return "Heavy forklift"
    if wt<=20000 and it['L']<=300: return "Boom truck with operator"
    return "Mobile crane with crew"
DR=200
def room(v,t,inveh=0,intr=0,adj=True):
    """extra lb that can go on the trailer (or in the vehicle when t is None)"""
    pay=v[5]-v[4]-DR-inveh
    if t is None: return min(pay,v[6]-v[4]-DR-inveh)
    a=t[4]-t[3]-intr
    b=min(v[6]-v[4]-DR-inveh-t[3]-intr, v[7]-t[3]-intr)
    c=pay/t[13]-t[3]-intr
    return min(a,b,c)
def hitch_ok(v,t): return t is None or t[12] in v[16] or (t[12]=="Gooseneck" and "gooseneck" in v[16])
def lic(v,t):
    gvs=v[5]+(t[4] if t else 0)
    comb=gvs
    if (t and t[4]>10000 and comb>=26001) or v[5]>=26001: return "CDL"
    return "Federal registration" if comb>=10001 else "None"
def is_cold(v,t): return "efrigerated" in (t[0] if t else v[0])
def chest(it): return it['wx'] in "CF" and it['wt']<=110 and max(it['L'],it['W'],it['H'])<=44
def reefer_gph(v,t):
    n=t[0] if t else v[0]
    return .8 if "semi" in n else .5 if ("7x16" in n or "18-foot" in n) else .3
def fits(it,v,t):
    """returns (fits, overwide inches, loaded height in)"""
    if t is None:
        if v[8]==0: return None
        L,W,H,dW,dH=v[8:13]; deck=30; openv='pickup' in v[0] or 'dually' in v[0] or 'flatbed' in v[0]
    else:
        L,W,H,dW,dH=t[6:11]; deck=t[11]; openv=t[5]=="Open"
    if openv and it['wx'] in "ECF": return None
    if it['wx'] in "CF" and not is_cold(v,t) and not chest(it): return None
    ors=[(it['L'],it['W'],it['H']),(it['W'],it['L'],it['H'])]
    if it['tip']=="Y": ors+=[(it['L'],it['H'],it['W']),(it['H'],it['L'],it['W'])]
    best=None
    for l,w,h in ors:
        if l>L*(1.12 if openv else 1): continue
        if openv:
            maxw=W
            if w>maxw:
                if deck and W>=102 and it['wt']>1500 and (l,w)==(it['L'],it['W']) and w-102<=80: pass   # wide loads may overhang on full-width decks
                else: continue
            hh=h+deck
            if hh>198: continue
            r=(max(0,w-102),hh)
        else:
            if w>min(W,dW) or h>min(H,dH): continue
            r=(0,0)
        if best is None or r<best: best=r
    return best
