"""Parse war3map.w3u + .wts -> dict. usage: w3u.py extracted_dir out.json"""
import struct,json,re,sys,os
def wts(p):
    t=open(p,encoding='utf-8-sig',errors='replace').read().replace('\r','')
    return {int(a):b for a,b in re.findall(r'STRING (\d+)\n(?://[^\n]*\n)*\{\n(.*?)\n\}',t,re.S)}
def clean(s): return re.sub(r'\|c[0-9a-fA-F]{8}|\|r','',s).strip()
def parse(p,S):
    d=open(p,'rb').read(); o=0
    def i():
        nonlocal o; v=struct.unpack_from('<i',d,o)[0]; o+=4; return v
    def cc():
        nonlocal o; v=d[o:o+4]; o+=4; return v.decode('latin1').strip('\0')
    def st():
        nonlocal o; e=d.index(0,o); v=d[o:e].decode('utf-8','replace'); o=e+1; return v
    ver=i(); R=[]
    for tab in('original','custom'):
        for _ in range(i()):
            b,n=cc(),cc(); m={}
            for _ in range(i()):
                f=cc(); t=i()
                if t==0: v=i()
                elif t in(1,2): v=round(struct.unpack_from('<f',d,o)[0],4); o+=4
                elif t==3:
                    v=st(); q=re.match(r'TRIGSTR_(\d+)$',v)
                    if q: v=S.get(int(q[1]),v)
                else: raise ValueError((f,t,o))
                cc(); m[f]=v
            R.append(dict(table=tab,base=b,id=n or b,mods=m))
    return ver,R,len(d)-o
if __name__=='__main__':
    S=wts(os.path.join(sys.argv[1],'war3map.wts')); v,R,left=parse(os.path.join(sys.argv[1],'war3map.w3u'),S)
    json.dump(R,open(sys.argv[2],'w'),indent=1,ensure_ascii=False); print('ver',v,'units',len(R),'leftover',left)
