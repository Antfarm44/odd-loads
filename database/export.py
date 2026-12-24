import sys,json; sys.path.insert(0,'/home/claude/ship')
from gen import *
D=dict(items=[[i['name'],i['cat'],i['L'],i['W'],i['H'],i['wt'],i['val'],i['frag'],i['stack'],i['tip'],i['wx'],i['hand'],i['rar'],i['var'],NEED[i['name']],need_equipment(i,i['wt'])] for i in ITEMS],
 vehicles=[dict(name=v[0],stage=v[1],price=v[3],curb=v[4],gvwr=v[5],gcwr=v[6],tow=v[7],L=v[8],W=v[9],H=v[10],dW=v[11],dH=v[12],mpg=v[13],fuel=v[14],tank=v[15],hitch=v[16],rel=v[17],wear=v[18],week=WEEK[n],note=v[19]) for n,v in enumerate(V)],
 trailers=[dict(name=t[0],stage=t[1],price=t[2],empty=t[3],gvwr=t[4],type=t[5],L=t[6],W=t[7],H=t[8],dW=t[9],dH=t[10],deck=t[11],hitch=t[12],share=t[13],keep=t[14],note=t[15]) for t in T],
 gear={e[0]:[e[4],e[5],e[6]] for e in E_},
 cities=[[c['label'],c['lat'],c['lon'],c['size']] for c in CIT],
 edges=sorted({tuple(sorted((a,b)))+(m,) for a in G for b,m in G[a].items()}),
 bends={'|'.join(sorted(k)):(v if sorted(k)==list(k) else v[::-1]) for k,v in BENDS.items()},
 adj=ADJ,office={s:list(office(s)[:3]) for s in ADJ},sr=SR,reg=REG,cust=[list(c) for c in CUST],reason=REASON,cond={k:list(v) for k,v in COND.items()},first=FN,only=ONLY,
 tw=[[t[0],t[1],t[2],t[3]] for t in TW])
json.dump(D,open('data.json','w'))
# fit fixtures so the browser code can be checked against the database code
fx=[]
for i in ITEMS:
    for vn,tn in [("Old cargo van",None),("Old cargo van","5x8 utility trailer"),("Old cargo van","5x8 enclosed trailer"),("Midsize pickup","5x8 refrigerated trailer"),("Half-ton pickup","25-foot deckover trailer")]:
        v=next(x for x in V if x[0]==vn); t=next((x for x in T if x[0]==tn),None)
        fx.append([i['name'],vn,tn,bool(fits(i,v,t)),round(room(v,t),3)])
json.dump(fx,open('fixtures.json','w'))
print(len(D['items']),len(D['edges']),len(fx))
