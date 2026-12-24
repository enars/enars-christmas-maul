"""usage: python3 -I build_data.py extracted/dv4 map/stock_lni_127a data scripts"""
import sys,json,re,os
D,SD,OUT,SC=sys.argv[1:5]; sys.path.insert(0,SC)
def lni(p):
    U={};cur=None
    for l in open(p,encoding='utf-8',errors='replace'):
        l=l.strip()
        m=re.match(r'^\[(.+)\]$',l)
        if m: cur=U.setdefault(m[1],{}); continue
        if cur is None or '=' not in l: continue
        k,v=l.split('=',1); v=v.strip()
        if v.startswith('"'): v=v.strip('"').replace('\\\\','\\')
        elif not v.startswith('{'):
            try: v=float(v); v=int(v) if v==int(v) else v
            except ValueError: pass
        cur[k]=v
    return U
STK=lni(SD+'/Custom_unit.ini'); ABL=lni(SD+'/Custom_ability.ini'); MISC=lni(SD+'/Custom_misc.ini')
MISC={k:v for s in MISC.values() for k,v in s.items()}
W3=json.load(open(D+'/w3u.json')); MOD={u['id']:u for u in W3}
J=open(D+'/war3map.j',encoding='latin1',newline='').read().replace('\r\n','\n').replace('\r','')
JL=J.split('\n')
def line(pat,start=0):
    for i,l in enumerate(JL):
        if i>=start and re.search(pat,l): return i+1
F=dict(hp='uhpm:hp',hpRegen='uhpr:regenhp',armor='udef:def',armorType='udty:deftype',speed='umvs:spd',moveType='umvt:movetp',bountyBase='ubba:bountyplus',bountyDice='ubdi:bountydice',bountySides='ubsi:bountysides',
 gold='ugol:goldcost',lumber='ulum:lumbercost',buildTime='ubld:bldtm',sellRefund='upoi:points',acquire='uacq:acquire',weaponsEnabled='uaen:weapson',abilities='uabi:abillist',pathTex='upat:pathtex',builds='ubui:builds',trains='utra:trains',requires='ureq:requires',level='ulev:level',food='ufoo:fused',collision='ucol:collision',minRange='uamn:minrange')
for n in('1','2'):
    F.update({f'a{n}_base':f'ua{n}b:dmgplus{n}',f'a{n}_dice':f'ua{n}d:dice{n}',f'a{n}_sides':f'ua{n}s:sides{n}',f'a{n}_cooldown':f'ua{n}c:cool{n}',f'a{n}_range':f'ua{n}r:rangen{n}',f'a{n}_type':f'ua{n}t:atktype{n}',f'a{n}_weapon':f'ua{n}w:weaptp{n}',f'a{n}_projectileSpeed':f'ua{n}z:missilespeed_{n}',f'a{n}_targets':f'ua{n}g:targs{n}',f'a{n}_splashFull':f'ua{n}f:farea{n}',f'a{n}_splashHalf':f'ua{n}h:harea{n}',f'a{n}_splashQuarter':f'ua{n}q:qarea{n}',f'a{n}_splashTargets':f'ua{n}p:splashtargs{n}',f'a{n}_halfFactor':f'x:hfact{n}',f'a{n}_quarterFactor':f'x:qfact{n}'})
def clean(s): return re.sub(r'\|c[0-9a-fA-F]{8}|\|r','',s or '').replace('|n','\n').strip()
missing=set()
def get(uid,keys):
    u=MOD.get(uid,{'base':uid,'mods':{}}); b=STK.get(u['base'],{}); o={};inh=[]
    for k in keys:
        a,s=F[k].split(':')
        if a in u['mods']: o[k]=u['mods'][a]
        elif s in b: o[k]=b[s]; inh.append(k)
        else: o[k]=None; missing.add((s,uid))
    return u,b,o,inh
def name(uid):
    u=MOD.get(uid); 
    return clean(u['mods'].get('unam')) if u and u['mods'].get('unam') else None
AT={'normal':'normal','pierce':'pierce','siege':'siege','chaos':'chaos','magic':'magic','hero':'hero','spells':'spells'}
ARM={'small':'light','medium':'medium','large':'heavy','fort':'fortified','normal':'normal','hero':'hero','divine':'divine','none':'unarmored'}
def split(s): return [x for x in (s or '').replace('"','').split(',') if x and x!='_']
SRC='Wintermaul TD v13.0 Final' if 'u000' not in MOD else 'Wintermaul DV 4'
# ---- waves
SP=re.findall(r'CreateNUnitsAtLoc\( udg_Monster_Amount.*?gg_rct_(\w+)\)',J)
ty=[(m[1],JL.index(l)+1) for l in JL if (m:=re.search(r"set udg_Monster_Type = '(\w+)'",l))]
am=[int(m[1]) for l in JL if (m:=re.search(r'^        set udg_Monster_Amount = (\d+)',l))]
W=[]
for i,((t,ln),n) in enumerate(zip(ty,am),1):
    u,b,o,inh=get(t,['hp','hpRegen','armor','armorType','speed','moveType','bountyBase','bountyDice','bountySides','collision','level','food','abilities'])
    mn=o['bountyBase']+o['bountyDice']; mx=o['bountyBase']+o['bountyDice']*o['bountySides']
    W.append(dict(wave=i,name=name(t),unitId=t,baseUnit=u['base'],countPerSpawn=n,spawnPoints=len(SP),totalCount=n*len(SP),hp=o['hp'],armor=o['armor'],armorType=ARM.get(str(o['armorType']),o['armorType']),speed=o['speed'],moveType=o['moveType'],air=o['moveType']=='fly',boss=n==1,bonusLevel=i>30,bountyMin=mn,bountyMax=mx,abilities=split(o['abilities']),hpRegen=o['hpRegen'],incomeOnClear=12+2*i,inheritedFromStock127a=inh,scriptLine=ln))
json.dump(dict(source=SRC+': war3map.j/war3map.w3u',notes=['countPerSpawn units appear at once at EACH of the spawn points; no per-unit spawn interval exists','incomeOnClear is flat gold per player, paid when the wave is cleared','inheritedFromStock127a lists fields NOT set by the map; values come from TFT 1.27a stock data and may differ from RoC 1.12','speed may be clamped by the engine, see rules.md','stock abilities inherited by creeps (Defend, frost attack, etc.) are inert here: creeps never attack or cast','bounty = base + dice rolls of 1..sides, paid to the killer'],spawnRegions=SP,waves=W),open(OUT+'/waves.json','w'),indent=1,ensure_ascii=False)
# ---- builders
SPEC={'oC60':'Thunder Rod','oC61':'Water Sprayer','hC92':'Black Hole','hC89':'Mind Blaster','oC26':'Faerie Mage','oC67':'Paralyzer','hC94':'Poison Crawler','hC55':'Ion Cannon Center','hC36':'Chain Lightning Caster','hC87':'Gravity Pull'}
EFF={'oC60':'on attack: every creep in an 800x800 square centred on the tower is set to 75% of current HP (not wave 30)','oC61':'0.66s after attack starts: target is paused (no unpause exists in the trigger); 3s later tower is ordered to stop (not wave 30)','hC92':'on attack: every creep in an 800x800 square centred on the tower loses 550 HP','hC89':'on attack: target HP x0.70 (not wave 30)','oC26':'0.5s after attack: casts faerie fire on target','oC67':'on attack: target HP set to 11 (not wave 30)','hC94':'on attack: target HP halved (not wave 30)','hC55':'on attack: target loses 500 extra HP if its HP > 500','hC36':'on attack: casts chain lightning on target, mana refilled to 100%','hC87':'on attack: casts slow on target, mana refilled to 100%'}
usedA=set()
def tower(t):
    u,b,o,inh=get(t,['gold','lumber','buildTime','sellRefund','hp','weaponsEnabled','abilities','pathTex','acquire','minRange','requires'])
    we=o['weaponsEnabled'] if isinstance(o['weaponsEnabled'],int) else 1
    r=dict(id=t,base=u['base'],name=name(t),gold=o['gold'],lumber=o['lumber'],buildTimeSec=o['buildTime'],sellRefund=o['sellRefund'],footprintTexture=o['pathTex'],requires=split(o['requires']),tooltip=clean(u['mods'].get('utub')),attacks=[])
    m=re.search(r'(\d+)x(\d+)Simple',str(o['pathTex'])); r['footprintCells64']=[int(m[1])//2,int(m[2])//2] if m else None
    ih=[k for k in inh]
    for n in(1,2):
        if not we&n: continue
        _,_,a,i=get(t,[k for k in F if k.startswith(f'a{n}_')])
        a={k[3:]:v for k,v in a.items()}; tg=split(a['targets'])
        if a['base'] is None: continue
        if not tg or tg==['none']: r.setdefault('disabledWeaponSlots',[]).append(n); continue
        w=a['weapon']; spl=w in('msplash','artillery','aline','mline')
        x=dict(slot=n,damageMin=a['base']+(a['dice'] or 0),damageMax=a['base']+(a['dice'] or 0)*(a['sides'] or 0),cooldown=a['cooldown'],range=a['range'],attackType=a['type'],weapon=w,projectileSpeed=a['projectileSpeed'],targets=tg,hitsAir='air' in tg,hitsGround='ground' in tg)
        if spl: x['splash']=dict(full=a['splashFull'],half=a['splashHalf'],quarter=a['splashQuarter'],halfFactor=a['halfFactor'],quarterFactor=a['quarterFactor'],targets=split(a['splashTargets']))
        elif w=='mbounce': x['note']='bouncing missile'
        if not x['cooldown']: x['note']='cooldown is 0 in stock slot-2 data and unset by the map: effective rate UNKNOWN'
        r['attacks'].append(x); ih+=[k for k in i if not(k[3:].startswith('splash') or 'Factor' in k) or spl]
    r['abilities']=split(o['abilities']); usedA.update(r['abilities'])
    if t in SPEC:
        ln=line(r'^function Trig_'+SPEC[t].replace(' ','_')+'_Actions'); r['scriptEffect']=dict(text=EFF[t].replace('(not wave 30)','(not wave 30)' if 'u000' in MOD else '(not waves 10/20/30)'),scriptLine=ln)
    r['inheritedFromStock127a']=ih
    return r
LIM={}
for l in JL:
    m=re.search(r"SetPlayerTechMaxAllowed\( Player\((\d+)\), '(\w+)', 0 \)",l)
    if m: LIM.setdefault(m[2],[]).append(int(m[1])+1)
B=[]; direct=[]
for e in split(get('eC00',['builds'])[2]['builds']):
    u,b,o,inh=get(e,['gold','lumber','buildTime','trains','pathTex','abilities'])
    kids=[k for k in split(o['trains']) if k!='nC57']
    k=kids[0] if kids and MOD.get(kids[0],{'mods':{}})['mods'].get('ubui') else None
    if not k: direct.append(dict(tower(e),forbiddenForPlayers=LIM.get(e,[]))); continue
    _,_,ko,_=get(k,['builds','gold','buildTime','speed','moveType'])
    B.append(dict(elementBuilding=dict(id=e,name=name(e),lumber=o['lumber'],gold=o['gold'],buildTimeSec=o['buildTime'],pathTex=o['pathTex'],tooltip=clean(MOD[e]['mods'].get('utub'))),builder=dict(id=k,name=name(k),gold=ko['gold'],trainTimeSec=ko['buildTime'],speed=ko['speed'],moveType=ko['moveType']),towers=sorted([tower(t) for t in split(ko['builds'])],key=lambda t:t['gold'] or 0)))
pre=[dict(tower(t),owner=p) for t,p in(('h000','Red'),('h001','Red'),('h003','Gray')) if t in MOD]
AB={a:{k:v for k,v in ABL.get(a,{}).items() if re.match(r'^(data[a-i]|area|rng|dur|herodur|cool|cost|targs|_code)$',k)} for a in sorted(usedA)}
json.dump(dict(source=SRC+': war3map.w3u',notes=['There is NO upgrade path in the map; players sell and rebuild','damage = base + dice, rolled uniformly for 1 die','sellRefund is the unit point value paid by the Sell trigger','splash radii in WC3 units; quarter/half factors from stock data','inheritedFromStock127a lists fields NOT set by the map (TFT 1.27a stock; may differ from RoC 1.12)'],elements=B,builtDirectlyByElementChooser=direct,preplaced=pre,stockAbilityDefaults127a=AB),open(OUT+'/builders.json','w'),indent=1,ensure_ascii=False)
if __name__=='__main__':
    for w in W: print(w['wave'],w['name'],w['countPerSpawn'],w['totalCount'],'hp',w['hp'],'arm',w['armor'],w['armorType'],'spd',w['speed'],w['moveType'],'bounty',w['bountyMin'],w['bountyMax'],w['abilities'],'INH',[x for x in w['inheritedFromStock127a'] if x not in('level','food','hpRegen')])
    for e in B+[dict(elementBuilding={'name':'DIRECT'},towers=direct),dict(elementBuilding={'name':'PRE'},towers=pre)]:
        print('##',e['elementBuilding'],e.get('builder'))
        for t in e['towers']: print('  ',t['id'],t['name'],f"{t['gold']}g {t['lumber']}L bt{t['buildTimeSec']} sell{t['sellRefund']} fp{t['footprintCells64']}",[(a['damageMin'],a['damageMax'],a['cooldown'],a['range'],a['attackType'],a['weapon'],a['projectileSpeed'],'A'*a['hitsAir']+'G'*a['hitsGround'],a.get('splash',{}).get('full'),a.get('splash',{}).get('half'),a.get('splash',{}).get('quarter')) for a in t['attacks']],t['abilities'],t['requires'],'INH',t['inheritedFromStock127a'])
    print('missing',sorted(missing)[:20]); print({k:v for k,v in MISC.items() if re.search('speed|chance|mingold|defense',k)})
    print('uupt',[(u['id'],u['mods']['uupt']) for u in W3 if u['mods'].get('uupt')], 'limits',LIM)
