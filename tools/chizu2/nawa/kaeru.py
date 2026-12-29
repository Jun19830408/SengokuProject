# 検めで引っ掛かる城を、道の幅や曲輪の広さを変えて作り直し、通るものを選ぶ： python3 kaeru.py <土地の置き場> <出す先> id,… [並び]（env BA＝土地の元の置き場。選んだ幅は haba.json へ書き写す）
import sys, os, subprocess, shutil, json, re
from concurrent.futures import ThreadPoolExecutor
ここ = os.path.dirname(os.path.abspath(__file__)); 木 = os.path.abspath(ここ + '/../../..'); V = sys.executable; BA = os.environ.get('BA') or 木 + '/dist/shisaku3/ba'
地, 先, ids = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]), sys.argv[3].split(','); 並 = int(sys.argv[4]) if len(sys.argv) > 4 else 2
変 = [(112, 74, 158, 1.0), (132, 90, 180, 1.0), (132, 90, 180, 1.12), (112, 90, 190, 1.12), (150, 100, 190, 1.18), (112, 74, 158, 1.22), (124, 80, 170, 0.92), (150, 84, 170, 1.0), (140, 110, 210, 1.3)]
os.makedirs(先, exist_ok=True); os.makedirs(先 + '/k', exist_ok=True)
env0 = dict(os.environ)
def 一城(id):
    記 = []
    for n, (f, nh, o, h) in enumerate(変):
        d = f'{先}/試/{n}'; os.makedirs(d, exist_ok=True)
        for e in ('.json', '.mei', '.jpg'):
            if os.path.exists(f'{d}/{id}{e}'): os.remove(f'{d}/{id}{e}')
        r = subprocess.run(['nice', '-n', '10', V, 'jitsu.py', 地, 'kiroku.txt', d, id], cwd=ここ, capture_output=True, text=True, env=dict(env0, JF=str(f), JN=str(nh), JO=str(o), JH=str(h)))
        if not os.path.exists(f'{d}/{id}.json'): 記.append((9, n, '作れない ' + r.stdout[-160:].strip())); continue
        印 = '◆' in r.stdout or '★' in r.stdout
        q = subprocess.run(['nice', '-n', '10', 'node', 'ken.cjs', 木, BA, d, '0', '1', id], cwd=ここ, capture_output=True, text=True, env=env0)
        行 = next((l for l in q.stdout.splitlines() if l[:1] in '○×－'), '× ? 検めが動かない ' + q.stderr[-160:])
        良 = 行.startswith('○'); 急 = max([float(v) for v in re.findall(r'の前が急 ([\d.]+)', 行)] + [0]); 他 = len([c for c in re.split('；', re.sub(r'^.*?門 [\d/]+ ?', '', 行)) if c.strip() and 'の前が急' not in c]); 記.append((0.0 if 良 and not 印 else 1.0 if 良 else 2.0 + 急 if not 他 and not 印 else 4.0 + 他 * 0.1 + (0.5 if 印 else 0), n, 行[:300] + ('  〔' + r.stdout.strip().split(' 芯(')[-1][-170:] + '〕' if 印 else '')))
        if 良 and not 印: break
    b = min(記)
    if b[0] < 9:
        for e in ('.json', '.mei', '.jpg'): shutil.copy(f'{先}/試/{b[1]}/{id}{e}', f'{先}/{id}{e}')
        if os.path.exists(f'{先}/試/{b[1]}/k/{id}.jpg'): shutil.copy(f'{先}/試/{b[1]}/k/{id}.jpg', f'{先}/k/{id}.jpg')
    print(('良' if b[0] == 0 else '印' if b[0] == 1 else '急' if b[0] < 3.5 else '×'), id, '変', b[1], b[2], flush=True)
with ThreadPoolExecutor(並) as P: list(P.map(一城, ids))
print('終', flush=True)
