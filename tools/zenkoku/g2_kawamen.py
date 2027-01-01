# 川の水面の広さ：辿った川の近くで、低い土地（標高六十メートル未満）にある今の水面だけを残す（ダムの湖・池・用水は入れない）→ kawamen4.npy
import json, os, time, numpy as np; from PIL import Image, ImageDraw; from scipy import ndimage as nd
D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))); t = time.time(); W4, H4 = 14800, 15600; 面 = Image.new('L', (W4, H4), 0); g = ImageDraw.Draw(面)
for r in json.load(open(f'{D}/kawa.json')):
    if r[0] >= 2 and r[1]: g.line([(r[i] * 4, r[i + 1] * 4) for i in range(2, len(r), 2)], fill=1, width={2: 5, 3: 9, 4: 15}[r[0]])
近 = np.asarray(面); m = np.load(f'{D}/mwk4.npy'); E = np.load(f'{D}/hyo.npy', mmap_mode='r'); 湖海 = np.load(f'{D}/rui4.npy', mmap_mode='r'); o = np.zeros((H4, W4), np.uint8)
for k in range(0, H4, 1200):
    s = np.s_[k:k + 1200]; o[s] = np.where((近[s] > 0) & (E[s] < 60 * 5) & (湖海[s] == 0) & (m[s] >= 12), np.minimum(m[s], 100) * 2.55, 0)
np.save(f'{D}/kawamen4.npy', o); print('川の水面', round(float(o.sum()) / 255 * .0249), '平方キロ', round(time.time() - t), '秒')
