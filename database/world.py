import math,heapq
# city,state,lat,lon,size 1-5 (how many jobs)
C="""Seattle WA 47.61 -122.33 4;Spokane WA 47.66 -117.43 2;Portland OR 45.52 -122.68 4;Eugene OR 44.05 -123.09 2;Medford OR 42.33 -122.87 1;Bend OR 44.06 -121.31 1;Boise ID 43.62 -116.20 2;Idaho_Falls ID 43.49 -112.04 1;Sacramento CA 38.58 -121.49 3;San_Francisco CA 37.77 -122.42 4;Fresno CA 36.74 -119.78 2;Los_Angeles CA 34.05 -118.24 5;San_Diego CA 32.72 -117.16 4;Redding CA 40.59 -122.39 1;Reno NV 39.53 -119.81 2;Las_Vegas NV 36.17 -115.14 3;Elko NV 40.83 -115.76 1;Phoenix AZ 33.45 -112.07 4;Tucson AZ 32.22 -110.97 2;Flagstaff AZ 35.20 -111.65 1;Salt_Lake_City UT 40.76 -111.89 3;St._George UT 37.10 -113.58 1;Billings MT 45.78 -108.50 1;Missoula MT 46.87 -113.99 1;Great_Falls MT 47.50 -111.30 1;Cheyenne WY 41.14 -104.82 1;Casper WY 42.85 -106.32 1;Denver CO 39.74 -104.99 4;Grand_Junction CO 39.06 -108.55 1;Pueblo CO 38.25 -104.61 1;Albuquerque NM 35.08 -106.65 2;Las_Cruces NM 32.32 -106.78 1;El_Paso TX 31.76 -106.49 2;Lubbock TX 33.58 -101.86 2;Amarillo TX 35.22 -101.83 1;Dallas TX 32.78 -96.80 5;San_Antonio TX 29.42 -98.49 3;Houston TX 29.76 -95.37 5;Midland TX 32.00 -102.08 1;Oklahoma_City OK 35.47 -97.52 3;Tulsa OK 36.15 -95.99 2;Wichita KS 37.69 -97.34 2;Hays KS 38.88 -99.33 1;Kansas_City MO 39.10 -94.58 3;St._Louis MO 38.63 -90.20 3;Springfield MO 37.21 -93.29 1;Omaha NE 41.26 -95.93 2;North_Platte NE 41.12 -100.77 1;Sioux_Falls SD 43.55 -96.73 1;Rapid_City SD 44.08 -103.23 1;Fargo ND 46.88 -96.79 1;Bismarck ND 46.81 -100.78 1;Minneapolis MN 44.98 -93.27 4;Duluth MN 46.79 -92.10 1;Des_Moines IA 41.59 -93.62 2;Milwaukee WI 43.04 -87.91 3;Green_Bay WI 44.51 -88.01 1;Chicago IL 41.88 -87.63 5;Peoria IL 40.69 -89.59 1;Indianapolis IN 39.77 -86.16 3;Fort_Wayne IN 41.08 -85.14 1;Detroit MI 42.33 -83.05 4;Grand_Rapids MI 42.96 -85.67 2;Traverse_City MI 44.76 -85.62 1;Cleveland OH 41.50 -81.69 3;Columbus OH 39.96 -83.00 3;Cincinnati OH 39.10 -84.51 3;Louisville KY 38.25 -85.76 2;Lexington KY 38.04 -84.50 1;Nashville TN 36.16 -86.78 3;Memphis TN 35.15 -90.05 2;Knoxville TN 35.96 -83.92 2;Little_Rock AR 34.75 -92.29 2;Fayetteville AR 36.06 -94.16 1;New_Orleans LA 29.95 -90.07 2;Shreveport LA 32.53 -93.75 1;Jackson MS 32.30 -90.18 1;Birmingham AL 33.52 -86.80 2;Mobile AL 30.69 -88.04 1;Atlanta GA 33.75 -84.39 5;Savannah GA 32.08 -81.09 2;Jacksonville FL 30.33 -81.66 2;Tallahassee FL 30.44 -84.28 1;Orlando FL 28.54 -81.38 3;Tampa FL 27.95 -82.46 3;Miami FL 25.76 -80.19 4;Charleston SC 32.78 -79.93 2;Greenville SC 34.85 -82.39 1;Charlotte NC 35.23 -80.84 3;Raleigh NC 35.78 -78.64 2;Asheville NC 35.60 -82.55 1;Richmond VA 37.54 -77.44 2;Roanoke VA 37.27 -79.94 1;Norfolk VA 36.85 -76.29 2;Charleston_ WV 38.35 -81.63 1;Morgantown WV 39.63 -79.96 1;Baltimore MD 39.29 -76.61 3;Wilmington DE 39.74 -75.55 1;Philadelphia PA 39.95 -75.17 4;Pittsburgh PA 40.44 -80.00 3;Harrisburg PA 40.27 -76.89 1;Erie PA 42.13 -80.09 1;Newark NJ 40.74 -74.17 3;New_York NY 40.71 -74.01 5;Albany NY 42.65 -73.75 2;Buffalo NY 42.89 -78.88 2;Syracuse NY 43.05 -76.15 1;Hartford CT 41.77 -72.67 2;Providence RI 41.82 -71.41 1;Boston MA 42.36 -71.06 4;Springfield_ MA 42.10 -72.59 1;Burlington VT 44.48 -73.21 1;Manchester NH 42.99 -71.46 1;Portland_ ME 43.66 -70.26 1;Bangor ME 44.80 -68.77 1"""
CIT=[]
for r in C.split(";"):
    a=r.split(" "); CIT.append(dict(city=a[0].strip("_").replace("_"," "),st=a[1],lat=float(a[2]),lon=float(a[3]),size=int(a[4])))
for c in CIT: c['label']=f"{c['city']}, {c['st']}"
NB="""WA:ID,OR;OR:WA,ID,NV,CA;CA:OR,NV,AZ;NV:OR,ID,UT,AZ,CA;ID:WA,OR,NV,UT,WY,MT;MT:ID,WY,SD,ND;WY:MT,ID,UT,CO,NE,SD;UT:ID,WY,CO,AZ,NV;AZ:CA,NV,UT,NM;CO:WY,NE,KS,OK,NM,UT;NM:AZ,CO,OK,TX;TX:NM,OK,AR,LA;OK:TX,NM,CO,KS,MO,AR;KS:CO,NE,MO,OK;NE:SD,IA,MO,KS,CO,WY;SD:ND,MN,IA,NE,WY,MT;ND:MT,SD,MN;MN:ND,SD,IA,WI;IA:MN,WI,IL,MO,NE,SD;MO:IA,IL,KY,TN,AR,OK,KS,NE;AR:MO,TN,MS,LA,TX,OK;LA:TX,AR,MS;WI:MN,IA,IL,MI;IL:WI,IA,MO,KY,IN;IN:IL,KY,OH,MI;MI:WI,IN,OH;OH:MI,IN,KY,WV,PA;KY:IL,IN,OH,WV,VA,TN,MO;TN:KY,VA,NC,GA,AL,MS,AR,MO;MS:TN,AL,LA,AR;AL:TN,GA,FL,MS;GA:TN,NC,SC,FL,AL;FL:GA,AL;SC:NC,GA;NC:VA,SC,GA,TN;VA:MD,WV,KY,TN,NC;WV:OH,PA,MD,VA,KY;MD:PA,DE,VA,WV;DE:MD,PA,NJ;PA:NY,NJ,DE,MD,WV,OH;NJ:NY,PA,DE;NY:VT,MA,CT,NJ,PA;CT:NY,MA,RI;RI:CT,MA;MA:NY,CT,RI,NH,VT;VT:NY,MA,NH;NH:VT,MA,ME;ME:NH"""
ADJ={x.split(":")[0]:x.split(":")[1].split(",") for x in NB.split(";")}
for s in ADJ:
    for t in ADJ[s]: assert s in ADJ[t],(s,t)
SN=dict(x.split("=") for x in "WA=Washington;OR=Oregon;CA=California;NV=Nevada;ID=Idaho;MT=Montana;WY=Wyoming;UT=Utah;AZ=Arizona;CO=Colorado;NM=New Mexico;TX=Texas;OK=Oklahoma;KS=Kansas;NE=Nebraska;SD=South Dakota;ND=North Dakota;MN=Minnesota;IA=Iowa;MO=Missouri;AR=Arkansas;LA=Louisiana;WI=Wisconsin;IL=Illinois;IN=Indiana;MI=Michigan;OH=Ohio;KY=Kentucky;TN=Tennessee;MS=Mississippi;AL=Alabama;GA=Georgia;FL=Florida;SC=South Carolina;NC=North Carolina;VA=Virginia;WV=West Virginia;MD=Maryland;DE=Delaware;PA=Pennsylvania;NJ=New Jersey;NY=New York;CT=Connecticut;RI=Rhode Island;MA=Massachusetts;VT=Vermont;NH=New Hampshire;ME=Maine".split(";"))
# region: gas, diesel (EIA week of 12/21/26), equipment multiplier (game value), job demand
REG={"California":(4.988,6.293,1.30,1.10),"West Coast":(3.814,5.150,1.15,1.05),"Rocky Mountain":(2.975,4.695,1.00,.90),"Midwest":(3.028,4.603,.95,1.00),"Gulf Coast":(2.920,4.438,.88,1.00),"Lower Atlantic":(3.124,4.718,.95,1.00),"Central Atlantic":(3.518,5.469,1.25,1.10),"New England":(3.326,5.404,1.20,1.05)}
RS={"California":"CA","West Coast":"WA OR NV AZ","Rocky Mountain":"MT ID WY UT CO","Midwest":"ND SD NE KS OK MN IA MO WI IL IN MI OH KY TN","Gulf Coast":"NM TX AR LA MS AL","Lower Atlantic":"WV VA NC SC GA FL","Central Atlantic":"NY PA NJ DE MD","New England":"CT RI MA VT NH ME"}
SR={s:r for r,x in RS.items() for s in x.split()}
assert set(SR)==set(ADJ)
# permit offices: fee, typical days, swing days, weekends
FEE={"IA":35,"MN":15,"TN":20}
def office(s):
    h=sum(ord(c)*(i*7+3) for i,c in enumerate(s))
    lo,hi={"California":(60,120),"West Coast":(30,90),"Rocky Mountain":(25,85),"Midwest":(25,80),"Gulf Coast":(30,85),"Lower Atlantic":(20,75),"Central Atlantic":(45,115),"New England":(30,95)}[SR[s]]
    fee=FEE.get(s) or lo+5*round((hi-lo)*((h%17)/16)/5)
    days=[.25,.5,.5,1,1,1,2,2,3][h%9]; swing=[1,1,2,2,3,4][h%6]
    return fee,days,swing,("Closed" if h%4 else "Auto-issue only")
def hav(a,b):
    p=math.pi/180; d=math.sin((b['lat']-a['lat'])*p/2)**2+math.cos(a['lat']*p)*math.cos(b['lat']*p)*math.sin((b['lon']-a['lon'])*p/2)**2
    return 7918*math.asin(d**.5)
BAD={frozenset(x) for x in [("Milwaukee, WI","Grand Rapids, MI"),("Chicago, IL","Grand Rapids, MI"),("Milwaukee, WI","Traverse City, MI"),("Green Bay, WI","Traverse City, MI"),("Green Bay, WI","Grand Rapids, MI"),("Cleveland, OH","Detroit, MI"),("Erie, PA","Detroit, MI"),("Buffalo, NY","Detroit, MI"),("Duluth, MN","Traverse City, MI"),("Tampa, FL","Tallahassee, FL"),("Tampa, FL","Mobile, AL"),("Tampa, FL","New Orleans, LA")]}
F=1.17
G={c['label']:{} for c in CIT}
def link(a,b,m): G[a][b]=m; G[b][a]=m
for i,a in enumerate(CIT):
    for b in CIT[i+1:]:
        d=hav(a,b); k=frozenset((a['label'],b['label']))
        if k in BAD: continue
        mid=dict(lat=(a['lat']+b['lat'])/2,lon=(a['lon']+b['lon'])/2)
        if all(hav(mid,c)>=d/2*.80 for c in CIT if c is not a and c is not b): link(a['label'],b['label'],round(d*F))
link("Chicago, IL","Grand Rapids, MI",178); link("Fort Wayne, IN","Detroit, MI",165); link("Cleveland, OH","Detroit, MI",170); link("Tampa, FL","Tallahassee, FL",275)
def stpath(a,b):
    if a==b: return [a]
    q=[[a]]
    seen={a}
    while q:
        p=q.pop(0)
        for n in ADJ[p[-1]]:
            if n==b: return p+[n]
            if n not in seen: seen.add(n); q.append(p+[n])
_c={}
def tree(a):
    if a in _c: return _c[a]
    D={a:0};P={};h=[(0,a)]
    while h:
        d,u=heapq.heappop(h)
        if d>D[u]: continue
        for v,m in G[u].items():
            if d+m<D.get(v,9e9): D[v]=d+m;P[v]=u;heapq.heappush(h,(d+m,v))
    _c[a]=(D,P); return D,P
def route(a,b):
    D,P=tree(a); path=[b]
    while path[-1]!=a: path.append(P[path[-1]])
    path=path[::-1]; st=[path[0][-2:]]
    for x,y in zip(path,path[1:]):
        for s in stpath(x[-2:],y[-2:])[1:]: st.append(s)
    o=[]
    for s in st:
        if s not in o: o.append(s)
    return D[b],path,o
if __name__=="__main__":
    print(len(CIT),len({c['label'] for c in CIT}),"edges",sum(map(len,G.values()))//2, "min degree",min((len(v),k) for k,v in G.items()), "reach",len(tree("Miami, FL")[0]))
    for a,b,r in [("Los Angeles, CA","New York, NY",2790),("Chicago, IL","Detroit, MI",283),("Seattle, WA","Miami, FL",3300),("Raleigh, NC","Philadelphia, PA",410),("Dallas, TX","Houston, TX",239),("Denver, CO","Salt Lake City, UT",520),("Atlanta, GA","Boston, MA",1075),("Portland, ME","Raleigh, NC",810),("Minneapolis, MN","Chicago, IL",408),("Tampa, FL","New Orleans, LA",655),("Boise, ID","Billings, MT",620),("Kansas City, MO","Denver, CO",605),("Milwaukee, WI","Grand Rapids, MI",270),("Philadelphia, PA","New York, NY",95)]:
        d,p,s=route(a,b); print(a,b,"game",d,"real ~",r,f"{d/r-1:+.0%}",s)
