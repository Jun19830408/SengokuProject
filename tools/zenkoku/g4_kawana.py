# 川の名を、起こし直した川筋の上へ移す（前の所にいちばん近い、段が二つ以上の川筋。角はその前後六目ぶんの向き）
import json, math, os, numpy as np
D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))) + '/'; L=[(r[0],np.array(r[2:],float).reshape(-1,2)) for r in json.load(open(D+'kawa.json'))]; 出=[]
for q in json.load(open(os.path.dirname(os.path.abspath(__file__))+'/kawana_moto.json')):
    所={'豊川':(137.46,34.868),'野洲川':(136.045,35.062),'姉川':(136.285,35.405)}.get(q['名'])                # 見本の所は隣の川に乗っていたので、川の所を名指しする
    if 所: q['x'],q['y']=(所[0]-124.2)/22*3700,(45.8-所[1])/21.8*3900
    良=None
    for 段,P in L:
        if 段<2 and not 所: continue
        d=np.hypot(P[:,0]-q['x'],P[:,1]-q['y']); i=int(d.argmin()); v=d[i]-(0 if 所 else (段-2)*.8)
        if d[i]<25 and len(P)>4 and (良 is None or v<良[0]): 良=(v,float(d[i]),段,P,i)
    if not 良: print('川筋が近くに無い',q); continue
    _,d,段,P,i=良; l=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; a=max(0,int(np.searchsorted(l,l[i]-7))); b=min(len(P)-1,int(np.searchsorted(l,l[i]+7))); v=P[b]-P[a]; 角=math.atan2(v[1],v[0]); 角=角-math.pi if 角>math.pi/2 else 角+math.pi if 角<-math.pi/2 else 角; 角=max(-1.25,min(1.25,角)); 出.append({'名':q['名'],'x':round(float(P[i,0]),1),'y':round(float(P[i,1]),1),'角':round(角,2)}); print(q['名'],'ずれ',round(d,1),'段',段,'角',q['角'],'→',round(角,2),end=' / ')
json.dump(出,open(D+'kawana.json','w'),ensure_ascii=False); print(len(出))
