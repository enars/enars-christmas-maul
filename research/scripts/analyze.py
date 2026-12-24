import sys,heapq,collections
sys.path.insert(0,sys.argv[2]); import terrain as t
D=sys.argv[1]; T=t.load(D); j=open(D+'/war3map.j',encoding='latin1').read(); RG=t.regions(j)
N=192; ox,oy=T['ox'],T['oy']; P=T['P']; mixed=0; G=[[0]*N for _ in range(N)]
for r in range(N):
    for c in range(N):
        q=[P[(2*r+a)*384+2*c+b] for a in(0,1) for b in(0,1)]
        w=[x&2 for x in q]; b=[x&8 for x in q]
        if len(set(w))>1 or len(set(b))>1: mixed+=1
        G[r][c]=0 if any(w) else (2 if any(b) else 1)
print('mixed cells',mixed)
def cell(x,y): return int((y-oy)//64),int((x-ox)//64)
def wc(r,c): return ox+c*64+32,oy+r*64+32
seen={}; comps=[]
for r in range(N):
    for c in range(N):
        if G[r][c]==1 and (r,c) not in seen:
            q=[(r,c)]; seen[r,c]=len(comps)
            for a,b in q:
                for d,e in((1,0),(-1,0),(0,1),(0,-1)):
                    k=(a+d,b+e)
                    if G[k[0]][k[1]]==1 and k not in seen: seen[k]=len(comps); q.append(k)
            comps.append(q)
SL=[(-3840,2816),(-256,2816),(3840,2816),(3840,-320),(-256,-320),(-3840,-320),(-3840,-3328),(3840,-3328),(-256,-3328)]
for i,q in enumerate(comps):
    if len(q)<12: continue
    rs=[a for a,b in q]; cs=[b for a,b in q]; own=[k for k,s in enumerate(SL) if cell(*s) in q]
    print('comp',i,'cells',len(q),'x',ox+min(cs)*64,ox+max(cs)*64+64,'y',oy+min(rs)*64,oy+max(rs)*64+64,'starts',own)
def path(a,b):
    a,b=cell(*a),cell(*b); dist={a:0}; pr={}; h=[(0,a)]
    while h:
        d,u=heapq.heappop(h)
        if u==b: break
        if d>dist[u]: continue
        for dr in(-1,0,1):
            for dc in(-1,0,1):
                if not(dr or dc): continue
                v=(u[0]+dr,u[1]+dc)
                if not(0<=v[0]<N and 0<=v[1]<N) or not G[v[0]][v[1]] : continue
                if dr and dc and not(G[u[0]+dr][u[1]] and G[u[0]][u[1]+dc]): continue
                nd=d+(1.41421356 if dr and dc else 1)
                if nd<dist.get(v,1e9): dist[v]=nd; pr[v]=u; heapq.heappush(h,(nd,v))
    if b not in dist: return None,None
    p=[b]
    while p[-1]!=a: p.append(pr[p[-1]])
    return dist[b]*64,p[::-1]
ctr=lambda n:((RG[n][0]+RG[n][2])/2,(RG[n][1]+RG[n][3])/2)
routes={'left':['Left_Spawn','Left_Move_1_Order','Left_Move_2','Load'],'middle_left':['Middle_Left_Spawn','Middle_Move_Order','Left_Move_0_Order','Left_Move_1_Order','Left_Move_2','Load'],
'middle_right':['Middle_Right_Spawn','Middle_Move_Order','Right_Move_0_Order','Right_Move_1_Order','Right_Move_2','Load'],'right':['Right_Spawn','Right_Move_1_Order','Right_Move_2','Load'],
'orange':['orange_upper','Bottom_Left_1_Order','Left_Move_1_Order','Left_Move_2','Load'],'bottom_left':['Bottom_Left_Spawn','Bottom_Left_1_Order','Left_Move_1_Order','Left_Move_2','Load'],'purple':['purp_upper','Bottom_Right_1_Order','Right_Move_1_Order','Right_Move_2','Load'],'bottom_right':['Bottom_Right_Spawn','Bottom_Right_1_Order','Right_Move_1_Order','Right_Move_2','Load'],'yellow_left':['yellow_left','Middle_Move_Order','Left_Move_0_Order']}
for _n in list(routes):
    routes[_n]=[('Right_move_2' if k=='Right_Move_2' and k not in RG else k) for k in routes[_n]]
    if any(k not in RG for k in routes[_n]): del routes[_n]
if __name__=='__main__':
    for n,w in routes.items():
        print(n)
        for a,b in zip(w,w[1:]):
            L,p=path(ctr(a),ctr(b))
            if not p: print('  NO PATH',a,b); continue
            s=[wc(*p[0])]
            for i in range(1,len(p)-1):
                if (p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])!=(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]): s.append(wc(*p[i]))
            s.append(wc(*p[-1])); print('  ',a,'->',b,'len',round(L),s[:14])
