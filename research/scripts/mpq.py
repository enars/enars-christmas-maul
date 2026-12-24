"""Minimal MPQ v1 reader. usage: mpq.py <map.w3x> <outdir>"""
import sys,struct,zlib,bz2,os
M=0xffffffff
T=[0]*0x500
def _init():
    s=0x100001
    for i in range(256):
        k=i
        for _ in range(5):
            s=(s*125+3)%0x2AAAAB; a=(s&0xffff)<<16
            s=(s*125+3)%0x2AAAAB; T[k]=a|(s&0xffff); k+=256
_init()
def h(n,t):
    a,b=0x7FED7FED,0xEEEEEEEE
    for c in n.upper().replace('/','\\').encode('latin1'):
        a=T[t*256+c]^((a+b)&M); b=(c+a+b+(b<<5)+3)&M
    return a
def dec(d,k):
    n=len(d)//4; s=0xEEEEEEEE; o=[]
    for v in struct.unpack('<%dI'%n,d[:n*4]):
        s=(s+T[0x400+(k&255)])&M; v^=(k+s)&M
        k=(((~k<<21)&M)+0x11111111&M)|(k>>11); s=(v+s+(s<<5)+3)&M; o.append(v)
    return struct.pack('<%dI'%n,*o)+d[n*4:]
# PKWARE DCL explode, table layout as in Mark Adler's blast.c
def _huff(rep):
    L=[]
    for r in rep: L+= [r&15]*((r>>4)+1)
    cnt=[0]*16
    for l in L: cnt[l]+=1
    off=[0]*16
    for i in range(1,15): off[i+1]=off[i]+cnt[i]
    sym=[0]*len(L)
    for i,l in enumerate(L):
        if l: sym[off[l]]=i; off[l]+=1
    return cnt,sym
LEN=_huff([2,35,36,53,38,23]); DIST=_huff([2,20,53,230,247,151,248])
LIT=_huff([11,124,8,7,28,7,188,13,76,4,10,8,12,10,12,10,8,23,8,9,7,6,7,8,7,6,55,8,23,24,12,11,7,9,11,12,6,7,22,5,7,24,6,11,9,6,7,22,7,11,38,7,9,8,25,11,8,11,9,12,8,12,5,38,5,38,5,11,7,5,6,21,6,10,53,8,7,24,10,27,44,253,253,253,252,252,252,13,12,45,12,45,12,61,12,45,44,173])
BASE=[3,2,4,5,6,7,8,9,10,12,16,24,40,72,136,264]; EXT=[0]*8+list(range(1,9))
def explode(d):
    lit,dic=d[0],d[1]; bp=[16]; out=bytearray()
    assert lit<2 and 4<=dic<=6
    def bits(n):
        v=0
        for i in range(n):
            p=bp[0]; v|=((d[p>>3]>>(p&7))&1)<<i; bp[0]+=1
        return v
    def sym(hf):
        cnt,sy=hf; code=first=idx=0
        for l in range(1,14):
            code|=bits(1)^1; c=cnt[l]
            if code<first+c: return sy[idx+code-first]
            idx+=c; first=(first+c)<<1; code<<=1
        raise ValueError('bad code')
    while True:
        if bits(1):
            s=sym(LEN); n=BASE[s]+bits(EXT[s])
            if n==519: return bytes(out)
            b=2 if n==2 else dic
            ds=(sym(DIST)<<b)+bits(b)+1
            for _ in range(n): out.append(out[-ds])
        else: out.append(sym(LIT) if lit else bits(8))
def unc(s,size,fl):
    if len(s)>=size: return s[:size]
    if fl&0x100: return explode(s)
    m,s=s[0],s[1:]
    if m&0x10: s=bz2.decompress(s); m&=~0x10
    if m&8: s=explode(s); m&=~8
    if m&2: s=zlib.decompress(s); m&=~2
    if m: raise NotImplementedError('compression 0x%x'%m)
    return s
class MPQ:
    def __init__(self,p):
        d=open(p,'rb').read(); b=0
        while d[b:b+4]!=b'MPQ\x1a':
            b+=512
            if b>=len(d): raise SystemExit('no MPQ header')
        self.d,self.b=d,b
        _,_,_,_,ss,ho,bo,hn,bn=struct.unpack('<4sIIHHIIII',d[b:b+32]); self.ss=512<<ss
        ht=dec(d[b+ho:b+ho+hn*16],h('(hash table)',3)); bt=dec(d[b+bo:b+bo+bn*16],h('(block table)',3))
        self.H=[struct.unpack_from('<IIHHI',ht,i*16) for i in range(len(ht)//16)]
        self.B=[struct.unpack_from('<IIII',bt,i*16) for i in range(len(bt)//16)]
    def find(self,n):
        a,b=h(n,1),h(n,2)
        for e in self.H:
            if e[0]==a and e[1]==b and e[4]<len(self.B): return e[4]
    def read(self,n):
        i=self.find(n)
        if i is None: return None
        off,cs,fs,fl=self.B[i]; p=self.b+off; raw=self.d[p:p+cs]; key=None
        if fl&0x10000:
            key=h(n.replace('/','\\').split('\\')[-1],3)
            if fl&0x20000: key=((key+off)&M)^fs
        if fl&0x1000000:
            return unc(dec(raw,key) if key is not None else raw,fs,fl)
        ns=(fs+self.ss-1)//self.ss
        if fl&0x300:
            t=raw[:(ns+1)*4]
            if key is not None: t=dec(t,(key-1)&M)
            o=struct.unpack('<%dI'%(ns+1),t)
        else: o=[min(k*self.ss,fs) for k in range(ns+1)]
        r=b''
        for k in range(ns):
            s=raw[o[k]:o[k+1]]
            if key is not None: s=dec(s,(key+k)&M)
            z=min(self.ss,fs-k*self.ss)
            r+=unc(s,z,fl) if fl&0x300 else s
        return r
if __name__=='__main__':
    m=MPQ(sys.argv[1]); out=sys.argv[2]
    names=['(listfile)','(attributes)']+['war3map'+e for e in('.w3e','.wpm','.doo','Units.doo','.w3r','.w3c','.w3i','.w3u','.w3t','.w3a','.w3b','.w3d','.w3q','.w3h','.wts','.j','.wtg','.wct','.w3s','.shd','.mmp','Misc.txt','Skin.txt','Extra.txt','Map.blp','.imp')]+['scripts\\war3map.j']
    try: l=m.read('(listfile)')
    except Exception as e: l=None; print('listfile err',e)
    if l: names+=[x for x in l.decode('latin1').split() if x not in names]
    print('hash entries',len(m.H),'used',sum(e[4]<len(m.B) for e in m.H),'blocks',len(m.B),'sector',m.ss)
    for n in names:
        try: r=m.read(n)
        except Exception as e: print('ERR',n,repr(e)); continue
        if r is None: continue
        f=n.replace('\\','_').replace('/','_').replace('(','').replace(')','').lstrip('.')
        open(os.path.join(out,f),'wb').write(r); print(len(r),n)
