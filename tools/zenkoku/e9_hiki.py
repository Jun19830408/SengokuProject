import os, sys, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e4_e as e
from PIL import Image
t = time.time(); D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))) + '/'
im = e.描く(1, 0, 0, 3700, 3900); im.save(D + 'hiki1.png'); h = im.resize((1850, 1950), Image.LANCZOS); h.save(D + 'hiki.webp', 'WEBP', quality=80, method=6); im.save(D + 'hiki1.webp', 'WEBP', quality=80, method=6); print('引きの絵', os.path.getsize(D + 'hiki.webp') // 1024, 'KB（半目）', os.path.getsize(D + 'hiki1.webp') // 1024, 'KB（一目）', round(time.time() - t), '秒')
