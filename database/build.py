import random,collections,statistics as S,json
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment
from openpyxl.utils import get_column_letter as CL
from openpyxl.worksheet.datavalidation import DataValidation
from gen import *
wb=Workbook(); A="Arial"
HF=Font(name=A,bold=True,color="FFFFFF",size=10); HP=PatternFill("solid",fgColor="1F3A4D"); HB=PatternFill("solid",fgColor="8A4B2A"); INP=PatternFill("solid",fgColor="FFF2B3")
B=Font(name=A,size=10); BB=Font(name=A,size=10,bold=True)
def table(name,heads,rows,widths,fmts={},wrap=(),row0=1,title=None,behind=None,freeze="B"):
    ws=wb.create_sheet(name); r=row0
    if title: ws.cell(1,1,title).font=B; ws.cell(1,1).alignment=Alignment(wrap_text=False); r=3
    for j,h in enumerate(heads,1):
        c=ws.cell(r,j,h); c.font=HF; c.fill=HB if behind and j>=behind else HP; c.alignment=Alignment(wrap_text=True,vertical="center")
        ws.column_dimensions[CL(j)].width=widths[j-1] if j<=len(widths) else 12
    ws.row_dimensions[r].height=32
    for i,row in enumerate(rows,r+1):
        for j,v in enumerate(row,1):
            c=ws.cell(i,j,v.replace("{r}",str(i)) if isinstance(v,str) and v.startswith("=") else v); c.font=B
            c.alignment=Alignment(vertical="top",wrap_text=j in wrap)
            if j in fmts: c.number_format=fmts[j]
    ws.freeze_panes=f"{freeze}{r+1}"
    ws.auto_filter.ref=f"A{r}:{CL(len(heads))}{r+len(rows)}"
    return ws
FR={1:"1 Tough",2:"2 Sturdy",3:"3 Careful",4:"4 Fragile",5:"5 Extremely fragile"}
SG={1:"1 Rookie",2:"2 Side hustle",3:"3 Full-time",4:"4 Pro hauler",5:"5 Heavy haul"}
D0='$#,##0'; N0='#,##0'
# ---------- postings
rng=random.Random(20261224); P=[]
for s in range(1,6): P+=[posting(rng,s) for _ in range(80)]
rng.shuffle(P)
rows=[]
for n,p in enumerate(P,1):
    rows.append([f"J{n:03}",p['title'],p['pay'],p['fr'],p['to'],p['mi'],p['wt'],p['L'],p['W'],p['H'],p['dl'],FR[p['frag']],p['wx'],p['equip'],p['ecost'] or None,p['who'] if p['ecost'] else "No rental",p['permit'],p['cond'],p['desc'],p['who_post'],p['minr'] or "Any",p['exp'],
      SG[p['stage']],p['cat'],p['cust'],p['twist'],p['rig'],p['lic'],p['cost'],"=C{r}-AC{r}","=C{r}/F{r}",p["reach"],p["wrong"] or "Correct",p["still"] or None])
ws=table("Postings",["Job","Title","Pay","Pickup","Drop-off","Miles","Weight (lb)","Length (in)","Width (in)","Height (in)","Days to deliver","Fragility","Cover or temperature","Loading equipment","Equipment estimate","Who pays for it","Permit","Condition","Description","Posted by","Minimum rating","Hours until it expires","HIDDEN: career stage","HIDDEN: category","HIDDEN: customer type","HIDDEN: twist","HIDDEN: smallest rig that works","HIDDEN: license for that rig","HIDDEN: estimated cost","HIDDEN: profit","HIDDEN: pay per mile","HIDDEN: empty miles you could drive to the pickup and still break even","HIDDEN: true size if the listing is wrong","HIDDEN: still fits that rig?"],rows,
 [7,38,10,20,20,8,10,9,9,9,10,18,18,26,12,12,14,22,60,12,10,11,14,20,20,28,44,18,11,11,10,18,30,12],{3:D0,6:N0,7:N0,8:N0,9:N0,10:N0,15:D0,29:D0,30:'$#,##0;-$#,##0',31:'$0.00',32:N0},behind=23,freeze="C")
# ---------- calculator
vs=table("Vehicles",["Vehicle","Career stage","Price","Can carry (lb)","Can tow (lb)","Empty weight (lb)","Max loaded weight (lb)","Max with trailer (lb)","Cargo length (in)","Cargo width (in)","Cargo height (in)","Door width (in)","Door height (in)","MPG empty","Fuel","Tank (gal)","Hitch","Reliability","Wear cost per mile","Weekly insurance and parking","Notes"],
 [[v[0],SG[v[1]],v[3],f"=G{{r}}-F{{r}}-{DR}",v[7],v[4],v[5],v[6],*(x or None for x in v[8:13]),v[13],v[14],v[15],v[16],v[17],v[18],WEEK[n],v[19]] for n,v in enumerate(V)],[32,15,11,11,11,11,12,12,10,10,10,10,10,9,9,9,18,11,11,12,56],{3:D0,**{k:N0 for k in range(4,14)},14:'0.0',19:'$0.00',20:D0})
ts=table("Trailers",["Trailer","Career stage","Price","Max cargo (lb)","Empty weight (lb)","Max loaded weight (lb)","Type","Length (in)","Width (in)","Height (in)","Door width (in)","Door height (in)","Deck height (in)","Hitch","Share of weight on hitch","MPG kept","Notes"],
 [[t[0],SG[t[1]],t[2],"=F{r}-E{r}",t[3],t[4],t[5],*t[6:12],t[12],t[13],t[14],t[15]] for t in T],[36,15,11,11,11,12,11,9,9,9,9,9,9,14,12,10,50],{3:D0,**{k:N0 for k in range(4,14)},15:'0%',16:'0%'})
nv,nt=len(V)+1,len(T)+1
c=wb.create_sheet("Load calculator")
def put(a,v,f=B,fmt=None,fill=None,wrap=False):
    x=c[a]; x.value=v; x.font=f
    if fmt: x.number_format=fmt
    if fill: x.fill=fill
    x.alignment=Alignment(vertical="center",horizontal="left",wrap_text=wrap)
c.column_dimensions['A'].width=40; c.column_dimensions['B'].width=38; c.column_dimensions['C'].width=62
put("A1","Load calculator",Font(name=A,size=14,bold=True)); put("A2","Change the yellow cells. This is the exact math the game would use.")
put("A4","Vehicle"); put("B4","Half-ton pickup",B,None,INP); put("A5","Trailer"); put("B5","7x16 enclosed trailer",B,None,INP)
put("A6","Cargo already in the trailer (lb)"); put("B6",1000,B,N0,INP); put("A7","Cargo already in the vehicle (lb)"); put("B7",0,B,N0,INP)
dv=DataValidation(type="list",formula1=f"=Vehicles!$A$2:$A${nv}",allow_blank=False); c.add_data_validation(dv); dv.add("B4")
dt=DataValidation(type="list",formula1=f"=Trailers!$A$2:$A${nt}",allow_blank=False); c.add_data_validation(dt); dt.add("B5")
VL=lambda col:f"INDEX(Vehicles!${col}$2:${col}${nv},MATCH($B$4,Vehicles!$A$2:$A${nv},0))"
TL=lambda col:f"INDEX(Trailers!${col}$2:${col}${nt},MATCH($B$5,Trailers!$A$2:$A${nt},0))"
put("A9","What the player sees",BB)
put("A10","You can add to the trailer (lb)",BB); put("B10",'=IF(B21="No","Wrong hitch",MAX(0,FLOOR(MIN(B16:B19),10)))',Font(name=A,size=14,bold=True),N0)
put("A11","Limited by"); put("B11",'=IF(B21="No","The hitch does not match",IF(MIN(B16:B19)=B16,"Your trailer",IF(MIN(B16:B19)=B17,"Your vehicle\'s total weight limit",IF(MIN(B16:B19)=B18,"Your vehicle\'s towing limit","Weight on your hitch"))))')
put("A12","Load meter"); put("B12",'=IF(B21="No","-",(B6+B7)/MAX(1,B6+B7+MAX(0,MIN(B16:B19)))+MAX(0,-MIN(B16:B19))/MAX(1,B6+B7))',B,'0%')
put("C12",'=IF(B21="No","",IF(B12>1,"Overloaded: severe wear, blowouts, fines",IF(B12>=0.9,"Heavy wear, some breakdown risk",IF(B12>=0.7,"Faster wear","Normal wear"))))')
put("A13","License needed"); put("B13",f"=IF(OR({VL('G')}>=26001,AND({TL('F')}>10000,{VL('G')}+{TL('F')}>=26001)),\"CDL\",IF({VL('G')}+{TL('F')}>=10001,\"Federal registration\",\"None\"))")
put("A15","The four limits behind that number",BB)
put("A16","Room left in the trailer (lb)"); put("B16",f"={TL('F')}-{TL('E')}-B6",B,N0); put("C16","Trailer's max loaded weight, minus its empty weight and cargo")
put("A17","Room left in the total weight limit (lb)"); put("B17",f"={VL('H')}-{VL('F')}-{DR}-B7-{TL('E')}-B6",B,N0); put("C17",f"Combined limit, minus vehicle, {DR} lb driver and gear, trailer and all cargo")
put("A18","Room left in the towing limit (lb)"); put("B18",f"={VL('E')}-{TL('E')}-B6",B,N0); put("C18","Tow rating, minus the trailer and its cargo")
put("A19","Room left on the hitch (lb)"); put("B19",f"=({VL('D')}-B7)/{TL('O')}-{TL('E')}-B6",B,N0); put("C19","Part of the trailer rests on the vehicle, so cargo in the bed uses this up")
put("A21","Hitch matches?"); put("B21",f"=IF(ISNUMBER(SEARCH({TL('N')},{VL('Q')})),\"Yes\",\"No\")")
put("A23","Will one item fit in an empty trailer?",BB)
for i,(l,v) in enumerate([("Item length (in)",84),("Item width (in)",37),("Item height (in)",34)]): put(f"A{24+i}",l); put(f"B{24+i}",v,B,N0,INP)
put("A27","Size check",BB)
fit=lambda L,W:f"AND({L}<={TL('H')},{W}<=MIN({TL('I')},{TL('K')}),B26<=MIN({TL('J')},{TL('L')}))"
put("B27",f'=IF(OR({fit("B24","B25")},{fit("B25","B24")}),"Fits","Does not fit")',BB); put("C27","Checks both directions, and the door as well as the inside. It does not tip items on their side.")
# ---------- rating
g=wb.create_sheet("Rating test"); 
for col,w in zip("ABCDE",[16,12,14,4,60]): g.column_dimensions[col].width=w
def gp(a,v,f=B,fmt=None,fill=None):
    x=g[a]; x.value=v; x.font=f
    if fmt: x.number_format=fmt
    if fill: x.fill=fill
gp("A1","Rating test",Font(name=A,size=14,bold=True)); gp("A2","Change the yellow star ratings and settings to see how the score reacts.")
gp("A4","Oldest weight"); gp("B4",.25,B,'0%',INP); gp("C4","The least any review can ever count, compared with a new one")
gp("A5","Fade per job"); gp("B5",.93,B,'0%',INP); gp("C5","How much of the extra recent weight is kept after each new job")
gp("A7","Game rating",BB); gp("B7","=SUMPRODUCT(B13:B52,C13:C52)/SUM(C13:C52)",Font(name=A,size=14,bold=True),'0.00')
gp("A8","Plain average"); gp("B8","=AVERAGE(B13:B52)",B,'0.00'); gp("A9","Last 10 jobs only"); gp("B9","=AVERAGE(B43:B52)",B,'0.00')
gp("C9","For comparison. This one would forget the bad start completely.")
for j,h in enumerate(["Job (oldest first)","Stars","Weight"],1):
    x=g.cell(12,j,h); x.font=HF; x.fill=HP
stars=[1,2,1,3,2,4,3,4,3,4,4,5,4,4,5,4,5,5,4,5,4,5,5,5,4,5,5,4,5,5,5,4,5,5,5,5,4,5,5,5]
for i,s in enumerate(stars):
    r=13+i; gp(f"A{r}",i+1); gp(f"B{r}",s,B,None,INP); gp(f"C{r}",f"=$B$4+(1-$B$4)*$B$5^({len(stars)}-A{r})",B,'0%')
g.freeze_panes="A13"
# ---------- rules
R=[
("Driving hours","Max driving per shift","11 hours","Then 10 hours off","FMCSA hours-of-service summary"),
("Driving hours","Workday window","14 hours","Loading and waiting count against it, so slow customers cost you","FMCSA hours-of-service summary"),
("Driving hours","Break","30 minutes after 8 hours of driving","Fuel stops and loading count as the break","FMCSA hours-of-service summary"),
("Driving hours","Weekly limit (60/70 hours)","Left out","Real, but it adds bookkeeping without adding choices","Game choice"),
("Driving hours","Who must follow the log","Rigs rated 10,001 lb and up","Vehicle rating plus trailer rating","FMCSA hours-of-service guide"),
("Driving hours","Smaller rigs","No log, but a fatigue meter","You may drive tired. Crash and damage risk climbs past 80%","Game choice"),
("Driving hours","Breaking the log","Allowed, at your own risk","Fines and lost time if a weigh station or inspection catches it","Game choice"),
("License","Start of game","None","Any rig rated under 10,001 lb combined","Simplified"),
("License","Federal registration","$300, 3-7 game days","Unlocks rigs rated 10,001 lb and up","FMCSA: $300 per operating authority. Wait time is a game value"),
("License","CDL","$4,500, 10 jobs at 4.0 or better, then a short test","Needed at 26,001 lb combined with a trailer over 10,000 lb","FMCSA Class A thresholds. Price and job count are game values"),
("License","Simplification to know about","Vans need no paperwork","In real life, hauling for hire across state lines can require authority even with a small van","Game choice"),
("Permits","When you need one","Over 8.5 ft wide, 13.5 ft tall loaded, or 80,000 lb total","One rule for all 48 states","Matches Iowa and Minnesota limits. Real limits vary a little"),
("Permits","What it costs","One fee for each state you cross","Doubled when the load is overweight","Fees: see Permit offices"),
("Permits","How long it takes","The slowest office on your route","You apply to all of them at once","Game choice"),
("Permits","Office backlog","Rerolled every game week","Normal, Busy (adds half its swing) or Backed up (adds all of it)","Game choice"),
("Permits","Rush service","2x fee, half the wait","Not offered when an office is backed up","Game choice"),
("Permits","Travel limits","Daylight only, no major holidays","Permitted loads only","Simplified from common state rules"),
("Permits","Pilot car","One, over 12 ft wide, at about $2.25 a mile","Can be late","Published ranges run about $1.50-$3.50 a mile"),
("Permits","Skipping the permit","Possible, but risky","Weigh stations catch you. Big fine, and the load is held until permits arrive","Game choice"),
("Load","Under 70%","Normal wear","","Starting value"),
("Load","70-90%","Wear x1.5","","Starting value"),
("Load","90-100%","Wear x2.5","Breakdown chance x1.5","Starting value"),
("Load","Over 100%","Wear x5","Breakdown chance x3, blowouts, fines, possible cargo damage","Starting value"),
("Rating","How reviews are weighted","25% + 75% x 0.93^(jobs since)","A new review counts fully. An old one never drops below 25%","Your decision. See Rating test"),
("Rating","First jobs","Shown as New until 3 reviews","One bad first job cannot lock you out","Proposal"),
("Damage","What raises the chance","Fragility, rough roads, fast pace, old straps, load shifts","","Proposal"),
("Damage","What lowers it","Blankets, good straps, re-checking at stops, gentle pace","","Proposal"),
("Pace","Gentle / Normal / Fast","55 / 62 / 70 mph","Fast burns more fuel, adds damage risk and speeding tickets","Starting value"),
("Going broke","Safety net","Local jobs and a high-interest loan","You can always get back on the road","Proposal"),
]
table("Rules",["Area","Rule","Setting","Details","Where it comes from"],R,[15,30,46,64,52],{},wrap=(3,4,5))
off=[(SN[s],SR[s],*office(s),"Published single-trip fee" if s in FEE else "Game value") for s in sorted(ADJ,key=lambda x:SN[x])]
table("Permit offices",["State","Region","Fee","Normal wait (days)","Extra days when backed up","Weekends","Fee source"],[[a,b,f,d,sw,w,src] for a,b,f,d,sw,w,src in off],[18,18,9,13,14,18,26],{3:D0,4:'0.00'})
k=wb.create_sheet("Clock test")
for col,w_ in zip("ABCDE",[46,16,16,16,60]): k.column_dimensions[col].width=w_
def kp(a,v,f=B,fmt=None,fill=None):
    x=k[a]; x.value=v; x.font=f; x.alignment=Alignment(horizontal="left",vertical="top",wrap_text=a[0]=="B" and False)
    if fmt: x.number_format=fmt
    if fill: x.fill=fill
kp("A1","Clock test",Font(name=A,size=14,bold=True)); kp("A2","Change the yellow cells to feel out the pace.")
for r_,l_,v_,m_ in [(4,"Trip length (miles)",800,N0),(5,"Average speed (mph)",62,N0),(6,"Game minutes per real second at 1x",1,'0.0'),(7,"Fast speed",5,'0"x"'),(8,"Fastest speed",20,'0"x"')]: kp(f"A{r_}",l_); kp(f"B{r_}",v_,B,m_,INP)
for j,h in enumerate(["How long it takes","Game hours","Real minutes at 1x","Real minutes, fast","Real minutes, fastest"],1):
    x=k.cell(10,j,h); x.font=HF; x.fill=HP; x.alignment=Alignment(wrap_text=True,vertical="center")
k.row_dimensions[10].height=32
CK=[("This trip: driving","=B4/B5"),("This trip: 30-minute breaks","=INT(B11/8)*0.5"),("This trip: 10-hour rests","=INT((B11-0.001)/11)*10"),("This trip: total","=SUM(B11:B13)"),("Cross-country, 2,800 miles, driving only","=2800/B5"),("A job that expires in 4 hours",4),("A job that expires in 3 days",72),("A 2-day permit wait",48),("One game week",168)]
for n_,(l_,v_) in enumerate(CK):
    q=11+n_; kp(f"A{q}",l_); kp(f"B{q}",v_,B,'0.0'); kp(f"C{q}",f"=B{q}*60/$B$6/60",B,'0.0'); kp(f"D{q}",f"=C{q}/$B$7",B,'0.0'); kp(f"E{q}",f"=C{q}/$B$8",B,'0.0')
kp("A21","Rests, waits and loading get a skip button, so you would rarely sit through them.")
for j,h in enumerate(["Situation","What the clock does"],1):
    x=k.cell(23,j,h); x.font=HF; x.fill=HP
for n_,(l_,v_) in enumerate(CLOCK): kp(f"A{24+n_}",l_); kp(f"B{24+n_}",v_)
table("Wrong listings",["Step","What you do or what happens","Result or cost","Why, or what to know"],[list(x) for x in WRONG],[26,42,66,74],{})
table("App features",["Feature","Free","Pro","Notes"],[list(x) for x in APP],[56,9,9,72],{})
# ---------- items etc
rows=[]
for i in ITEMS:
    lo,hi=.9**2.2*.93,1.1**2.2*1.07; 
    rows.append([i['name'],i['cat'],SG[NEED[i['name']]],i['L'],i['W'],i['H'],i['wt'],rnd5(i['wt']*lo),rnd5(i['wt']*hi),FR[i['frag']],i['stack'].replace("Y","Yes").replace("N","No"),i['tip'].replace("Y","Yes").replace("N","No"),{"E":"Enclosed only","T":"Tarp is fine","O":"Open is fine","C":"Keep chilled, 35°F","F":"Keep frozen, 0°F"}[i['wx']],need_equipment(i,i['wt']),i['val'],{1:"Common",2:"Uncommon",3:"Rare",4:"Very rare"}[i['rar']],", ".join(i['var'])])
table("Items",["Item","Category","First stage it appears","Typical length (in)","Typical width (in)","Typical height (in)","Typical weight (lb)","Lightest (lb)","Heaviest (lb)","Fragility","Stackable","Can be tipped","Cover or temperature","Loading equipment","Typical value","Rarity","Versions"],rows,[30,22,15,10,10,10,10,10,10,18,10,10,19,26,11,11,56],{**{k:N0 for k in range(4,10)},15:D0})
table("Equipment",["Equipment","How you get it","Lifts up to (lb)","Buy price","Rent per day, low","Rent per day, high","Delivery fee","Notes","Where the price comes from"],[[e[0],e[1],e[2] or None,e[3] or None,e[4] or None,e[5] or None,e[6] or None,e[7],e[8]] for e in E_],[32,16,11,10,11,11,10,42,52],{3:N0,4:D0,5:D0,6:D0,7:D0})
table("Regions",["Region","Gas ($/gal)","Diesel ($/gal)","Equipment price vs. normal","Job supply vs. normal","States"],[[k,*v,", ".join(RS[k].split())] for k,v in REG.items()],[20,12,12,14,14,60],{2:'$0.000',3:'$0.000',4:'0%',5:'0%'})
table("Cities",["City","State","Region","Job supply (1-5)","Latitude","Longitude","Roads out"],[[c_['label'],SN[c_['st']],SR[c_['st']],c_['size'],c_['lat'],c_['lon'],"; ".join(f"{k} ({m} mi)" for k,m in sorted(G[c_['label']].items(),key=lambda x:x[1]))] for c_ in CIT],[24,18,18,10,10,10,130],{5:'0.00',6:'0.00'})
tot=sum(x[1] for x in CUST)
table("Customers",["Customer type","Share of jobs","Inspection strictness (1-5)","Honesty (1-5)","Patience (1-5)","Room to negotiate","Pay vs. normal","Review style","Clue in their past reviews"],[[x[0],x[1]/tot,x[2],x[3],x[4],x[5]/100,x[6],x[7],x[8]] for x in CUST],[24,10,12,10,10,12,10,30,50],{2:'0%',6:'0%',7:'0%'})
table("Twists",["Twist","When","Applies to","Relative chance","What happens","Choice A","Choice B","Main effect"],[[x[0],x[1],(", ".join(ONLY[x[0]]) if x[0] in ONLY and x[0]!='It does not start' else x[2]),*x[3:]] for x in TW],[30,10,22,10,56,42,36,34],{})
table("Road events",["Event","Average times per 1,000 miles","When it can happen","Effect","Your choices"],[[x[0],x[1] if x[1] else "Only when triggered",x[2],x[3],x[4]] for x in RD],[26,16,50,42,48],{2:'0.00'})
table("Drop-off",["What you can do","When it is available","Effect on pay","Effect on the customer","Good to know"],[list(x) for x in NEG],[28,26,48,44,54],{})
table("Upgrades",["Upgrade","Price","Unlocks","What it does"],[[x[0],x[1] or "Free",x[2],x[3]] for x in UP],[28,10,22,74],{2:D0})
fl=[[k,r] for k,x in REASON.items() for r in x]
table("Posting text",["Category","Line used in descriptions"],fl,[24,70],{})
# ---------- freshness test
def fresh(stage,n=300,seed=5):
    r=random.Random(seed+stage); q=[posting(r,stage) for _ in range(n)]
    return q
fr={}
for s in range(1,6):
    q=fresh(s,1000)
    fr[s]=dict(items=len({p['item'] for p in q[:100]}),loss=sum(p['profit']<0 for p in q)/1000,reach=S.median(p['reach'] for p in q),same=1000-len({(p['title'].replace("URGENT: ",""),p['fr'],p['to']) for p in q}),pay=S.median(p['pay'] for p in q),prof=S.median(p['profit'] for p in q),mi=S.median(p['mi'] for p in q),top=max(collections.Counter(p['item'] for p in q[:100]).values()))
print(fr)
w=wb["Sheet"]; w.title="Start here"; w.column_dimensions['A'].width=30
for k in "BCDEFG": w.column_dimensions[k].width=15
w["A1"]="Shipping game database"; w["A1"].font=Font(name=A,size=16,bold=True)
w["A2"]="Every number here is meant to be edited. The game will read these tables."; w["A2"].font=B
r=4
def head(r,hs):
    for j,h in enumerate(hs,1):
        x=w.cell(r,j,h); x.font=HF; x.fill=HP; x.alignment=Alignment(wrap_text=True,vertical="center")
    w.row_dimensions[r].height=46
w.cell(r,1,"What to look at first").font=BB; r+=1
for a,b in [("Postings","400 sample jobs. Players see the blue columns. The brown HIDDEN columns are for us"),("Load calculator","Pick a rig and see how much more it can carry, and why"),("Rating test","Change the stars and see how the score reacts"),("Clock test","See how long trips, rests and deadlines take at each speed"),("Wrong listings","What happens when an item is bigger or heavier than posted"),("App features","What the free app does and what Pro adds"),("Rules","Driving hours, licenses, permits, wear and ratings"),("All other sheets","The lists that postings and trips are built from")]:
    w.cell(r,1,a).font=B; w.cell(r,2,b).font=B; r+=1
r+=1; w.cell(r,1,"Freshness test: 1,000 generated jobs at each stage (fixed results, not formulas)").font=BB; r+=1
head(r,["Career stage","Different items in 100 jobs","Most repeats of one item in 100 jobs","Median pay","Median profit after trip costs","Median miles","Loses money before the drive to pickup"]); r+=1
for s in range(1,6):
    f=fr[s]
    for j,(v,m) in enumerate([(SG[s],None),(f['items'],None),(f['top'],None),(f['pay'],D0),(f['prof'],D0),(f['mi'],N0),(f['loss'],'0.0%')],1):
        x=w.cell(r,j,v); x.font=B; x.alignment=Alignment(horizontal="left")
        if m: x.number_format=m
    r+=1
r+=1; w.cell(r,1,"How much is in it").font=BB; r+=1
for a,sh in [("Items","Items"),("Cities","Cities"),("Vehicles","Vehicles"),("Trailers","Trailers"),("Customer types","Customers"),("Twists","Twists"),("Road events","Road events")]:
    w.cell(r,1,a).font=B; x=w.cell(r,2,f"=COUNTA('{sh}'!A2:A1000)"); x.font=B; x.alignment=Alignment(horizontal="left"); r+=1
r+=1; w.cell(r,1,"Where the real numbers come from").font=BB; r+=1
for a,b in [("Fuel prices","U.S. Energy Information Administration, week of December 21, 2026"),("Hours and licenses","Federal Motor Carrier Safety Administration"),("Permit limits and fees","Iowa, Minnesota and Tennessee transportation departments. Other fees are game values"),("Refrigeration","Fuel use of about 0.8 gallons an hour on a full-size unit, from CCJ. Smaller units are game values"),("Equipment","Cat Rental and Bigge price guides, with game values where noted"),("Vehicles, trailers and items","My estimates of typical sizes and weights, with made-up model names. Not manufacturer data"),("Distances","Estimated from city locations and a simplified road map. 11 of 14 test routes landed within 10% of approximate real mileage, the worst about 20% off")]:
    w.cell(r,1,a).font=B; w.cell(r,2,b).font=B; r+=1
order=["Start here","Postings","Load calculator","Rating test","Clock test","Wrong listings","App features","Rules","Permit offices","Items","Vehicles","Trailers","Equipment","Regions","Cities","Customers","Twists","Road events","Drop-off","Upgrades","Posting text"]
wb._sheets=[wb[o] for o in order]; wb.active=0
for s in wb: s.sheet_view.tabSelected=(s.title=="Start here")
import os; os.makedirs("/mnt/user-data/outputs",exist_ok=True)
wb.save("/mnt/user-data/outputs/Shipping game database.xlsx")
# checks
c_=collections.Counter
print("titles",len({p['title'] for p in P}),"permits",c_(p['permit'] for p in P),"twists",len({p['twist'] for p in P}),"loss1",sum(p['profit']<0 for p in P),"cust",len({p['cust'] for p in P}),"local",sum(p['local'] for p in P),"neg pay",min(p['pay'] for p in P))
late=[p for p in P if p['dl']*24<(p['drive']+10*int(p['drive']/11))]; print("impossible deadlines",len(late))
wr=[p for p in P if p['wrong']]; print('wrong',len(wr),'still fit',sum(p['still']=='Yes' for p in wr),'losses',sum(p['profit']<0 for p in P),[(p['title'],p['profit']) for p in P if p['profit']<0],'cold',sum('Keep' in p['wx'] for p in P),'pallet/full',sum(p['cat']=='Pallets' for p in P))
print("over cap",sum(p['load']>1 for p in P),"min pay/mi",min(p['pay']/p['mi'] for p in P if not p['local']))
print([p['title'] for p in P[:70]])
