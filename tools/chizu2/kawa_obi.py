# 今の堰の溜まり水（ひとつづきの湖のように見える所）を、川幅の帯に直す。解いた盤の元（kawa_toku.cjs 解く）を書き換えて、別の置き場へ出す
#   python3 kawa_obi.py <解いた盤> <先> <決.json>（決の例は kawa_obi.json。犬山城の木曽川）
#   決 … { 消す印: [[x, y]…]（帯にせず消す水のかたまり）, 川を継ぐ: [[甲, 乙]…], 川の幅・川の河原: { 川の名: 歩 }, 印: [x, y]（帯に直す水のかたまりの中の一点）, 筋: [[x, y, 半幅]…]（上から下へ）, 位: 水面の高さ, 川の端: { 川の名: { 端: "末"|"頭", 点: [x, y, 高さ] } } }　所は、城の芯からの隔たり（歩）
import json,sys,os,numpy as np
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
元先,先,決=sys.argv[1:4]; 決=json.load(open(決,encoding='utf8')); 元=json.load(open(元先+'/moto.json',encoding='utf8')); 層={}
for L in 元['層']: 層[L['名']]=(L,np.fromfile(f"{元先}/{L['名']}.bin",np.uint8 if L.get('林') else np.int16).reshape(L['h'],L['w']).copy())
cx,cy=元['城']['x'],元['城']['y']
# 筋をなめらかにして、細かく刻む
P=np.array(決['筋'],float); t=np.r_[0,np.cumsum(np.hypot(*np.diff(P[:,:2],axis=0).T))]
from scipy.interpolate import PchipInterpolator, CubicSpline
u=np.arange(0,t[-1]+1,10.); Q=np.c_[CubicSpline(t,P[:,0])(u),CubicSpline(t,P[:,1])(u),PchipInterpolator(t,P[:,2])(u)]
rng=np.random.default_rng(11); 揺=nd.gaussian_filter1d(rng.standard_normal((2,len(u))),14,axis=1); 揺/=揺.std(axis=1,keepdims=True)
dx,dy=np.gradient(Q[:,0]),np.gradient(Q[:,1]); n=np.hypot(dx,dy); 法=np.c_[-dy/n,dx/n]; Q[:,:2]+=法*(揺[0]*6)[:,None]; Q[:,2]+=揺[1]*np.minimum(9,Q[:,2]*.08)
def 帯(名):
    L,_=層[名]; s,余=L['s'],L['余']; X=np.arange(L['w'])*s-余-cx; Y=np.arange(L['h'])*s-余-cy; D=np.full((L['h'],L['w']),1e9)
    for x,y,w in Q[::2]:
        i0,i1=np.searchsorted(X,[x-w-3*s,x+w+3*s]); j0,j1=np.searchsorted(Y,[y-w-3*s,y+w+3*s]); G=np.hypot(X[i0:i1][None,:]-x,Y[j0:j1][:,None]-y)-w; D[j0:j1,i0:i1]=np.minimum(D[j0:j1,i0:i1],G)
    return D,X,Y
記=[]
for 名 in ['水','水近','水遠']:
    L,W=層[名]; 水=W>0; 札,m=nd.label(水,np.ones((3,3))); D,X,Y=帯(名); i=int(np.argmin(abs(X-決['印'][0]))); j=int(np.argmin(abs(Y-決['印'][1]))); k=札[j,i]
    if not k: 記.append(f'{名}：印の所に水なし'); continue
    元水=札==k; 新=D<=0
    for px,py in 決.get('消す印',[]):      # 帯にせず、消して川の線に任せる水のかたまり
        近=np.hypot(X[None,:]-px,Y[:,None]-py); 近[札==0]=1e9; q=np.unravel_index(int(np.argmin(近)),近.shape)
        if 近[q]<=300: 元水|=札==札[q]
    W[元水]=0; W[新]=1; 記.append(f'{名}：{int(元水.sum())}→{int(新.sum())}升'); 層[名]=(L,W)
    if 名=='水': 水前,水後,D板=元水,新,D
# 高さ。帯の下は水面より低く、もとの水の所は、まわりの陸と新しい岸のあいだを、なだらかにつなぐ
L,H=層['板']; Z=H.astype(float); 刻=L['刻']; 位=決['位']/刻
assert H.shape==層['水'][1].shape
縁=nd.binary_dilation(水前,iterations=1)&~水前; 陸化=(水前|nd.binary_dilation(水前,iterations=2))&~水後; 固=~(陸化|水後); 
岸=nd.binary_dilation(水後,iterations=1)&~水後
Z[水後]=位; 番=np.full(H.shape,-1); 解=陸化&~岸; ys,xs=np.where(解); 番[ys,xs]=np.arange(len(ys)); Z[岸&陸化]=位+1.6/刻
r,c,v,b=[],[],[],np.zeros(len(ys))
for q,(y,x) in enumerate(zip(ys,xs)):
    和=0
    for a,d in ((1,0),(-1,0),(0,1),(0,-1)):
        yy,xx=y+a,x+d
        if not(0<=yy<H.shape[0] and 0<=xx<H.shape[1]): continue
        和+=1
        if 番[yy,xx]>=0: r.append(q);c.append(番[yy,xx]);v.append(-1.)
        else: b[q]+=Z[yy,xx]
    r.append(q);c.append(q);v.append(和)
Z[ys,xs]=spsolve(coo_matrix((v,(r,c)),shape=(len(ys),)*2).tocsr(),b)
H2=np.round(Z).astype(np.int16); 記.append(f'高さを直した升 {int((H2!=H).sum())}　帯の位 {決["位"]}'); 層['板']=(L,H2)
for 甲,乙 in 決.get('川を継ぐ',[]):      # 水のかたまりで切れていた川の線をつなぐ
    A=next(r for r in 元['川'] if r['名']==甲); B=next(r for r in 元['川'] if r['名']==乙); A['点']+=B['点']; 元['川'].remove(B); 記.append(f'{甲} に {乙} をつないだ')
for r_ in 元['川']:
    for 鍵 in ('幅','河原'):
        if r_['名'] in 決.get('川の'+鍵,{}): r_[鍵]=決['川の'+鍵][r_['名']]
for r_ in 元['川']:
    e=決.get('川の端',{}).get(r_['名'])
    if e:
        for 直 in (e if isinstance(e,list) else [e]):
            点=[p[0]+cx if i==0 else p[1]+cy if i==1 else p[2] for p in [直['点']] for i in range(3)]; 点=[round(点[0]),round(点[1]),round(点[2],1)]
            消=直.get('消す',0); r_['点']=(r_['点'][:len(r_['点'])-消]+[点]) if 直['端']=='末' else ([点]+r_['点'][消:]); 記.append(f"{r_['名']} の{直['端']}を {点} へ")
os.makedirs(先,exist_ok=True)
for L in 元['層']: 層[L['名']][1].tofile(f"{先}/{L['名']}.bin")
json.dump(元,open(f'{先}/moto.json','w',encoding='utf8'),ensure_ascii=False); print(' / '.join(記))
