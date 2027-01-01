# 七の六：大きく遠回りをする線と、よその城の郡を長く通る線を引き直す。ほかの道は、今の線のまま残す。e7e_yokeru.py の後に走らせる。
#   OKIBA=<置き場> python3 e7f_tooma.py
#   置き場に要るもの＝e7e_yokeru.py のものと、升ごとの郡（gun2.i32）。出来た線は、置き場の michi.json に上書きする
#   道筋は坂と山を嫌い、もう引いた道に寄り添うので、山あいを直に結ぶ道が平地へ大きく回り、途中のよその家の郡を長く通って見えることがあった。
#   ここでは坂をゆるく見て、端の城のものでない郡を通りにくくする。よその城へ今より近づく線は採らない
import json, math, time
from e7e_yokeru import *
倍, よそ境, 減, 坂, 添 = 1.5, 10, 10, .25, .8      # 遠回りとみる倍・引き直しを試すよその郡の長さ・採る減り（キロ）・坂の重み・寄り添いの割（値は仮）
据え置き = [{'narumi', 'iwamura'}]      # 三河の側を通る今の線のほうが、尾張の城々から離れている
番 = {c['id']: i for i, c in enumerate(json.load(open(f'{D}/gun.json'))['城'])}; 郡ら = json.load(open(f'{D}/gun.json'))['郡']
郡 = np.fromfile(f'{D}/gun2.i32', np.int32).reshape(H, W); 表 = np.full(max(int(郡.max()), 2000 + len(番)) + 2, -1, np.int16)      # 升ごとの城の番（二千から上は、郡の無い蝦夷と琉球の城）
for i, g in enumerate(郡ら): 表[i] = 番[g['城']]
表[2000:2000 + len(番)] = np.arange(len(番)); 主 = 表[郡]; 主.tofile(f'{D}/shiro2k.i16'); del 郡
点 = lambda r: np.array(r[3:], float).reshape(-1, 2); 直 = lambda r: 距(城[r[1]], 城[r[2]])
def よそ(r):      # 端の城のものでない郡を通る長さと、線の長さ（キロ）
    P = 点(r); k = math.cos(math.radians(城[r[1]]['lat'])); 長 = 外 = 0.
    for p, q in zip(P, P[1:]):
        l = math.hypot((q[0] - p[0]) * 22 / 3700 * 111.32 * k, (q[1] - p[1]) * 21.8 / 3900 * 110.95); n = max(1, int(l / .5)); 長 += l
        for t in (np.arange(n) + .5) / n: x, y = p + (q - p) * t; c = 主[min(H - 1, int(y * 2)), min(W - 1, int(x * 2))]; 外 += l / n if c >= 0 and c not in (番[r[1]], 番[r[2]]) else 0
    return 外, 長
def 近さ(r):      # 端でない城への、いちばん近い隔たり（端の城のすぐ隣の城は、端どうしの近さで割り引く）
    a, b = 城[r[1]], 城[r[2]]; P = 点(r); return min(隔(P, c)[0] / min(1, .6 * min(距(c, a), 距(c, b)) / 10) for c in 城.values() if c['id'] not in (r[1], r[2]))
量 = {i: よそ(r) for i, r in enumerate(前) if r[0] != 3}; 遠い = lambda i: 量[i][1] > 倍 * 直(前[i])
直す = [i for i in 量 if (遠い(i) or 量[i][0] >= よそ境) and {前[i][1], 前[i][2]} not in 据え置き]; print('遠回りか、よその郡を長く通る陸の道', len(直す), flush=True); 支度(直す)
with open(f'{D}/miru.txt', 'w') as o:
    for i in 直す: o.write(f'{番[前[i][1]]} {番[前[i][2]]} {坂} {添}\n')
道筋(f'{D}/shiro2k.i16', f'{D}/miru.txt'); 後, 採 = [list(r) for r in 前], 0
for i, 新 in 読む(直す):
    (外, 長), (外2, 長2), 遠 = 量[i], よそ(新), 遠い(i)
    if 触れる(新) or not (外 - 外2 >= 減 or 遠 and 長2 < 長 and 外2 <= 外 + 1) or not 遠 and 近さ(新) < min(10, 近さ(前[i])) - 1: continue
    後[i] = 新; 採 += 1; print(f'{名[新[1]]}―{名[新[2]]} 直{直(新):.0f}km 線{長:.0f}→{長2:.0f} よその郡{外:.0f}→{外2:.0f}')
全 = [よそ(r) for r in 後 if r[0] != 3]; os.remove(f'{D}/shiro2k.i16')
json.dump(後, open(f'{D}/michi.json', 'w'), separators=(',', ':'), ensure_ascii=False); print('引き直した', 採, 'よその郡を十キロ以上通る道', sum(v[0] >= 10 for v in 量.values()), '→', sum(v[0] >= 10 for v in 全), '計', round(sum(v[0] for v in 量.values())), '→', round(sum(v[0] for v in 全)), 'km', round(time.time() - t0), '秒')
