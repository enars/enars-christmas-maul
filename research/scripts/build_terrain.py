"""usage: build_terrain.py extracted/dv4 scripts data"""
import sys,json,io,contextlib,zlib,struct
D,SC,OUT=sys.argv[1:4]; sys.path.insert(0,SC); sys.argv=['x',D,SC]
with contextlib.redirect_stdout(io.StringIO()): import analyze as a
G,N,RG,cell,ctr=a.G,a.N,a.RG,a.cell,a.ctr; ox,oy=a.ox,a.oy
NAMES=['Red','Blue','Teal','Purple','Yellow','Orange','Green','Pink','Gray']
# zone rectangles: hand-read from the wall layout around each start location (NOT enforced by the map)
Z={'Red':(-4480,960,-3200,4160),'Blue':(-896,1088,384,4160),'Teal':(3200,960,4480,4160),'Orange':(-4480,-896,-2624,576),'Yellow':(-2240,-896,1728,1088),'Purple':(2112,-896,4480,576),'Green':(-4480,-3968,-1664,-896),'Gray':(-1408,-4992,896,-2624),'Pink':(1152,-3968,4480,-896)}
V13='orange_upper' not in RG
SRC='Wintermaul TD v13.0 Final' if V13 else 'Wintermaul DV 4'
if V13: Z['Gray']=(-1408,-4992,896,-1152)
CLS='#.-'
rows=[''.join(CLS[G[r][c]] for c in range(N)) for r in range(N-1,-1,-1)]
# --- 3 player cut
C=[x[:] for x in G]
def block(x0,y0,x1,y1):
    for r in range(N):
        for c in range(N):
            x,y=ox+c*64+32,oy+r*64+32
            if x0<=x<x1 and y0<=y<y1: C[r][c]=0
seals=[dict(rect=[-2624,-960,6144,6144],why='cut everything right of Orange (removes Blue, Yellow, Teal, Purple)'),dict(rect=[-256,-2176,6144,-960],why='cut the right half of the upper-middle spawn yard'),dict(rect=[896,-6144,6144,-2176],why='cut Pink; seals the Gray chamber on the right')]
if V13: seals=[seals[0],dict(rect=[896,-6144,6144,-960],why='cut Pink; seals the Gray chamber on the right')]
for s in seals: block(*s['rect'])
spawns3=['Left_Spawn','Left_Spawn_2','orange_upper','orange_lower','Bottom_Left_Spawn']
if V13: spawns3=['Left_Spawn','Left_Spawn_2']
def flood(C,starts):
    q=[cell(*ctr(s)) for s in starts]; S=set(q)
    for r,c in q:
        for d,e in((1,0),(-1,0),(0,1),(0,-1)):
            k=(r+d,c+e)
            if 0<=k[0]<N and 0<=k[1]<N and k not in S and C[k[0]][k[1]]: S.add(k); q.append(k)
    return S
S=flood(C,spawns3)
for r in range(N):
    for c in range(N):
        if (r,c) not in S: C[r][c]=0
rs=[r for r,c in S]; cs=[c for r,c in S]; r0,r1,c0,c1=min(rs),max(rs),min(cs),max(cs)
a.G=C; save=G
route3={'Red':['Left_Spawn','Left_Move_1_Order','Left_Move_2','Load'],'Orange':['orange_upper','Bottom_Left_1_Order','Left_Move_1_Order','Left_Move_2','Load'],'Green':['Bottom_Left_Spawn','Bottom_Left_1_Order','Left_Move_1_Order','Left_Move_2','Load']}
if V13: route3={'Red':route3['Red']}
cutroutes={}
for n,w in route3.items():
    tot=0
    for u,v in zip(w,w[1:]):
        L,p=a.path(ctr(u),ctr(v)); assert p,(n,u,v); tot+=L
    cutroutes[n]=dict(waypoints=[dict(region=x,center=list(ctr(x))) for x in w],shortestPathUnitsUnmazed=round(tot))
a.G=save
crows=[''.join(CLS[C[r][c]] for c in range(c0,c1+1)) for r in range(r1,r0-1,-1)]
def bfsroutes():
    o={}
    for n,w in a.routes.items():
        if n=='yellow_left': w=w+['Left_Move_1_Order','Left_Move_2','Load']
        o[n]=dict(waypoints=[dict(region=x,center=list(ctr(x))) for x in w],shortestPathUnitsUnmazed=round(sum(a.path(ctr(u),ctr(v))[0] for u,v in zip(w,w[1:]))))
    return o
SPN=['Left_Spawn','Left_Spawn_2','Middle_Left_Spawn','Middle_Right_Spawn','Right_Spawn','Right_Spawn_2','Bottom_Left_Spawn','Bottom_Right_Spawn','orange_lower','orange_upper','purp_lower','purp_upper','yellow_left','yellow_right']
GRP=dict(Left_Spawn='left',Left_Spawn_2='left',Middle_Left_Spawn='middle_left',Middle_Right_Spawn='middle_right',Right_Spawn='right',Right_Spawn_2='right',Bottom_Left_Spawn='bottom_left',Bottom_Right_Spawn='bottom_right',orange_lower='bottom_left',orange_upper='bottom_left',purp_lower='bottom_right',purp_upper='bottom_right',yellow_left='middle_left',yellow_right='middle_right')
SPN=[s for s in SPN if s in RG]
rt=bfsroutes()
json.dump(dict(source=SRC+': war3map.wpm (32-unit pathing) reduced 2x2 to 64-unit cells; every 2x2 block was uniform',cellSize=64,legend={'#':'blocked','.':'walkable+buildable','-':'walkable, not buildable'},
 grid=dict(width=N,height=N,originWorld=[ox,oy],rowOrder='row 0 = NORTH; cell (row,col) covers x=originX+col*64, y=originY+(height-1-row)*64',rows=rows),
 towerFootprint=dict(texture='4x4SimpleSolid',worldUnits=[128,128],cells64=[2,2]),
 players=[dict(slot=i,color=n,startLocation=list(a.SL[i]),zoneRect_xmin_ymin_xmax_ymax=list(Z[n]),zoneEnforced=False) for i,n in enumerate(NAMES)],
 regions={k:dict(rect=list(v),center=list(ctr(k))) for k,v in RG.items()},spawns=[dict(region=s,center=list(ctr(s)),attackerGroup=GRP[s]) for s in SPN],exit=dict(region='Load',rect=list(RG['Load'])),routes=rt,
 notes=['zone rectangles are read from the wall layout around each start location; the map does not enforce ownership','8 WTst destructible trees (DV 4 only, CreateAllDestructables) add small obstacles that are NOT in this grid','all shortest paths assume no towers'],
 threePlayerCut=dict(players=['Red','Orange','Green'],worldBounds=[ox+c0*64,oy+r0*64,ox+(c1+1)*64,oy+(r1+1)*64],width=c1-c0+1,height=r1-r0+1,originWorld=[ox+c0*64,oy+r0*64],rowOrder='row 0 = NORTH',seals=seals,spawns=spawns3,sharedArea='Gray chamber + exit',routes=cutroutes,rows=crows,design='adaptation, not part of the original map')),open(OUT+'/terrain.json','w'),indent=1)
print('cut',c1-c0+1,'x',r1-r0+1,[ox+c0*64,oy+r0*64,ox+(c1+1)*64,oy+(r1+1)*64],{k:v['shortestPathUnitsUnmazed'] for k,v in cutroutes.items()},'buildable',sum(x.count('.') for x in crows))
print({k:v['shortestPathUnitsUnmazed'] for k,v in rt.items()})
# --- png
K=9; c_0,c_1,r_0,r_1=10,182,6,178; W,H=(c_1-c_0)*K,(r_1-r_0)*K
im=[bytearray(W*3) for _ in range(H)]
def px(x,y,c,al=1):
    if 0<=x<W and 0<=y<H:
        for i in range(3): im[y][x*3+i]=int(im[y][x*3+i]*(1-al)+c[i]*al)
def sx(x): return int((x-ox)/64*K)-c_0*K
def sy(y): return H-(int((y-oy)/64*K)-r_0*K)
col={0:(38,42,58),1:(214,226,236),2:(140,160,182)}
for y in range(H):
    for x in range(W):
        r=r_1-1-y//K; c=c_0+x//K; q=col[G[r][c]]; g=(x%K==0 or y%K==0) and G[r][c]==1
        px(x,y,tuple(v-14 for v in q) if g else q)
def rect(b,c,al=0,t=2):
    x0,x1,y0,y1=sx(b[0]),sx(b[2]),sy(b[3]),sy(b[1])
    for y in range(y0,y1):
        for x in range(x0,x1):
            e=x<x0+t or x>=x1-t or y<y0+t or y>=y1-t
            if e: px(x,y,c)
            elif al: px(x,y,c,al)
FT={'A':'0e11111f111111','B':'1e11111e11111e','C':'0e11101010110e','D':'1e11111111111e','E':'1f10101e10101f','F':'1f10101e101010','G':'0e11101713110f','H':'1111111f111111','I':'0e04040404040e','K':'11121418141211','L':'1010101010101f','M':'111b1515111111','N':'11191513111111','O':'0e11111111110e','P':'1e11111e101010','R':'1e11111e141211','S':'0f10100e01011e','T':'1f040404040404','U':'1111111111110e','V':'11111111110a04','W':'11111115151b11','X':'11110a040a1111','Y':'11110a04040404','0':'0e11131519110e','1':'040c040404040e','2':'0e11010204081f','3':'0e11010601110e','_':'0000000000001f','-':'0000001f000000','+':'0004041f040400'}
def text(x,y,s,c,k=2):
    for dx,dy,cc in((1,1,(0,0,0)),(0,0,c)):
        X=x
        for ch in s.upper():
            f=FT.get(ch)
            if f:
                for r in range(7):
                    b=int(f[2*r:2*r+2],16)
                    for q in range(5):
                        if b>>(4-q)&1:
                            for u in range(k):
                                for v in range(k): px(X+q*k+u+dx,y+r*k+v+dy,cc)
            X+=6*k
PC=dict(Red=(230,30,30),Blue=(30,70,255),Teal=(20,190,170),Purple=(120,20,160),Yellow=(215,190,0),Orange=(250,130,10),Green=(30,170,30),Pink=(240,90,180),Gray=(110,110,115))
def lineTo(p,c):
    for (r,q),(r2,q2) in zip(p,p[1:]):
        x,y,x2,y2=[int(v) for v in((q-c_0+.5)*K,(r_1-r-.5)*K,(q2-c_0+.5)*K,(r_1-r2-.5)*K)]
        for i in range(K+1):
            X=x+(x2-x)*i//K; Y=y+(y2-y)*i//K
            for u in(-1,0,1):
                for v in(-1,0,1): px(X+u,Y+v,c)
for n,(x0,y0,x1,y1) in Z.items(): rect((x0,y0,x1,y1),PC[n],.13,4)
for n,w in a.routes.items():
    for u,v in zip(w,w[1:]): lineTo(a.path(ctr(u),ctr(v))[1],(200,60,20))
for k,v in RG.items():
    if k=='Effect' or k.endswith('_Order'): continue
    c=(255,60,60) if k in SPN else ((0,220,80) if k=='Load' else (0,120,255)); rect(v,c,.3)
    text(sx(v[0])+4,sy(v[3])+4,k.replace('_Spawn','_S').replace('_Move','_M').replace('Middle','Mid'),(255,235,120),1 if (v[2]-v[0])<700 else 2)
for i,n in enumerate(NAMES):
    x,y=a.SL[i]; text(sx(x)-len(n)*9,sy(y)-10,n,PC[n],3)
b=[ox+c0*64,oy+r0*64,ox+(c1+1)*64,oy+(r1+1)*64]; rect(b,(255,0,255),0,3); text(sx(b[0])+6,sy(b[1])-20,'3P CUT BOUNDS',(255,120,255),2)
raw=b''.join(b'\0'+bytes(r) for r in im); ch=lambda t,d: struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
open(OUT+'/map.png','wb').write(b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',W,H,8,2,0,0,0))+ch(b'IDAT',zlib.compress(raw,9))+ch(b'IEND',b''))
