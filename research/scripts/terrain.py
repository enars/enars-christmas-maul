"""usage: terrain.py extracted_dir  -> prints summary + ascii; importable."""
import struct,sys,re,collections
def load(D):
    d=open(D+'/war3map.w3e','rb').read(); o=4
    ver,=struct.unpack_from('<i',d,o); o+=4; ts=chr(d[o]); o+=1; o+=4
    n,=struct.unpack_from('<i',d,o); o+=4; gt=[d[o+4*i:o+4*i+4].decode() for i in range(n)]; o+=4*n
    n,=struct.unpack_from('<i',d,o); o+=4; ct=[d[o+4*i:o+4*i+4].decode() for i in range(n)]; o+=4*n
    W,H,ox,oy=struct.unpack_from('<iiff',d,o); o+=16
    pts=[]
    for i in range(W*H):
        h,w,f,v,c=struct.unpack_from('<hHBBB',d,o); o+=7
        pts.append(dict(h=(h-0x2000)/4+((c&15)-2)*128,layer=c&15,tex=gt[f&15] if (f&15)<len(gt) else '?',water=bool(f&0x40),ramp=bool(f&0x10),blight=bool(f&0x20),boundary=bool(f&0x80) or bool(w&0x4000),wl=((w&0x3fff)-0x2000)/4-89.6))
    p=open(D+'/war3map.wpm','rb').read(); _,_,pw,ph=struct.unpack_from('<4siii',p); P=p[16:]
    return dict(ts=ts,gt=gt,ct=ct,W=W,H=H,ox=ox,oy=oy,pts=pts,pw=pw,ph=ph,P=P)
def regions(j):
    return {m[1]:tuple(map(float,m[2].split(','))) for m in re.finditer(r'set gg_rct_(\w+) = Rect\( ([^)]*) \)',j)}
def doo(D):
    d=open(D+'/war3map.doo','rb').read(); v,sv,n=struct.unpack_from('<iii',d,4); o=16; r=[]
    sz=(len(d)-16)//n if n else 0
    for i in range(n):
        id=d[o:o+4].decode('latin1'); var,x,y,z,a,sx,sy,szz=struct.unpack_from('<ifffffff',d,o+4); r.append((id,x,y,z,a,sx)); o+=42 if v==7 else 50
    return v,n,r
if __name__=='__main__':
    T=load(sys.argv[1]); print({k:v for k,v in T.items() if k not in('pts','P')})
    print('flags',collections.Counter(hex(b) for b in T['P']).most_common())
    print('layers',collections.Counter(p['layer'] for p in T['pts']),'tex',collections.Counter(p['tex'] for p in T['pts']),'water',sum(p['water'] for p in T['pts']))
    v,n,r=doo(sys.argv[1]); print('doo',v,n,collections.Counter(x[0] for x in r))
    G=T['pw']//2
    for r in range(T['ph']//2-1,-1,-2):
        s=''
        for c in range(0,G,1):
            q=[T['P'][(2*r+a)*T['pw']+2*c+b] for a in(0,1) for b in(0,1)]
            nw=sum(bool(x&2) for x in q); nb=sum(bool(x&8) for x in q)
            s+='#' if nw>=2 else ('.' if nb==0 else '-')
        print('%6d %s'%(T['oy']+r*64,s))
