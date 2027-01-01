# 七の四：城の印を描く所（src/data/shirushi.js）を動かしたとき、その城に届く道だけを引き直す。ほかの道は、前の線のまま残す。
#   OKIBA=<置き場> python3 e7d_naosu.py <前の置き場>
#   置き場＝新しい michi_moto.json（moto_dasu.cjs）・標高や川の升目・hiro。前の置き場＝前の michi_moto.json・michi.txt・michi.json。出来た線は、置き場の michi.json
import json, os, shutil, subprocess, sys
D = os.environ['OKIBA']; M = sys.argv[1]; 道具 = os.path.dirname(os.path.abspath(__file__)); 種番 = {'街道': 0, '山道': 1, '難所': 2, '海路': 3}
新, 前 = json.load(open(f'{D}/michi_moto.json')), json.load(open(f'{M}/michi_moto.json')); assert [(r['a'], r['b'], r['種']) for r in 新] == [(r['a'], r['b'], r['種']) for r in 前]
動 = [i for i, (p, q) in enumerate(zip(新, 前)) if max(abs(p[k] - q[k]) for k in ('x0', 'y0', 'x1', 'y1')) > .5]; 動組 = {(新[i]['a'], 新[i]['b']) for i in 動}
順 = sorted(range(len(前)), key=lambda i: (種番[前[i]['種']], 前[i]['x0']))      # 前の michi.txt の並び（e7_michi.py と同じ）
with open(f'{D}/nokosu.txt', 'w') as o:
    for 行 in open(f'{M}/michi.txt'):
        v = 行.split(); i = 順[int(v[0])]
        if i not in 動 and 前[i]['種'] != '海路': o.write(' '.join(v[1:]) + '\n')
shutil.copy(f'{D}/michi_moto.json', f'{D}/michi_moto_zen.json'); json.dump([新[i] for i in 動], open(f'{D}/michi_moto.json', 'w'))
for 段 in ('e7_michi.py', None, 'e7b_umi.py', 'e7c_mi.py'):
    if 段: subprocess.run([sys.executable, f'{道具}/{段}'], check=True, env=os.environ)
    else: shutil.copy(f'{D}/michi.json', f'{D}/michi_mae.json')
os.replace(f'{D}/michi_moto_zen.json', f'{D}/michi_moto.json'); os.remove(f'{D}/nokosu.txt')
直 = {(r[1], r[2]): r for r in json.load(open(f'{D}/michi.json'))}; assert set(直) == 動組
出 = [直.get((r[1], r[2]), r) for r in json.load(open(f'{M}/michi.json'))]; json.dump(出, open(f'{D}/michi.json', 'w'), separators=(',', ':'), ensure_ascii=False); print('道', len(出), '引き直した', len(動))
