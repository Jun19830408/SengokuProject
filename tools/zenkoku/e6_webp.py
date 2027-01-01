import os, sys, json, glob
from multiprocessing import Pool
from PIL import Image
D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))) + '/'; 元, 先, 質 = sys.argv[1], sys.argv[2], int(sys.argv[3]); os.makedirs(D+先, exist_ok=True)
def f(p):
    q = D + 先 + '/' + os.path.basename(p)[:-4] + '.webp'; Image.open(p).convert('RGB').save(q, 'WEBP', quality=質, method=6); return os.path.getsize(q)
if __name__ == '__main__':
    P = sorted(glob.glob(D + 元 + '/*.png')); 
    with Pool(4) as p: S = p.map(f, P, 2)
    print(元, 質, len(S), '枚', round(sum(S) / 1048576, 2), 'MB', '平均', round(sum(S) / len(S) / 1024), 'KB', '最大', round(max(S) / 1024), 'KB')
