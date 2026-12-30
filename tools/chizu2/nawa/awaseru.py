"""土地の元（ba/s_<id>.json）に、作った縄張り（縄）を添える。 awaseru.py <元の ba> <縄の置き場> <出す先> [id,…]
   稲葉山・犬山・清洲は、手で書いた縄張り（src/data/nawabari.js）があるので添えない。四角のままの城にも添えない"""
import sys, os, json
def 古い縄を除く(t):
    """公開中の盤を元にするときは、頭にある前の縄張りを除く（除かないと、同じ名の「縄」が二つ並び、読むときに古いほうが勝つ）"""
    頭 = '{"縄":'
    while t.startswith(頭): t = '{' + t[json.JSONDecoder().raw_decode(t, len(頭))[1]:].lstrip(', \n')
    return t
元場, 縄場, 先 = sys.argv[1:4]; 名 = sys.argv[4].split(',') if len(sys.argv) > 4 else sorted(f[:-5] for f in os.listdir(縄場) if f.endswith('.json')); os.makedirs(先, exist_ok=True); 数 = 大 = 0
for id in 名:
    t = 古い縄を除く(open(f'{元場}/s_{id}.json', encoding='utf8').read()); 縄 = json.load(open(f'{縄場}/{id}.json', encoding='utf8'))
    if id not in ('inabayama', 'inuyama', 'kiyosu') and not 縄.get('四角'):
        assert t.startswith('{"'); s = json.dumps(縄, ensure_ascii=False, separators=(',', ':')); t = '{"縄":' + s + ',' + t[1:]; 数 += 1; 大 += len(s.encode())
    assert t.count('"縄":') <= 1; json.loads(t); open(f'{先}/s_{id}.json', 'w', encoding='utf8').write(t)
print('添えた', 数, '城　増えた', round(大 / 1024), 'KB')
