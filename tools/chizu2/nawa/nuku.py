# 作った縄張りから、兵の通れない門を抜き、代わりの大手を決める（nuku.json）： 抜く(id, 縄) → 縄
import json, os
帳 = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nuku.json'), encoding='utf8'))
def 抜く(id, d):
    q = 帳.get(id)
    if not q: return d
    名 = lambda g: f"{g['段']}:{g['名']}"; 抜 = q.get('抜', [])
    無 = [n for n in 抜 if n not in [名(g) for g in d['門']]]
    if 無: print('抜く門が無い', id, 無); return d
    残 = [i for i, g in enumerate(d['門']) if 名(g) not in 抜]; 替 = {i: k for k, i in enumerate(残)}
    for i in 残:
        g = d['門'][i]
        if g.get('通'): g['通'] = [替[j] for j in g['通'] if j in 替]; assert g['通'], (id, 名(g), '通う門が無くなる')
    d['門'] = [d['門'][i] for i in 残]
    if q.get('大手'):
        for g in d['門']:
            if 名(g) == q['大手']: g['名'] = '大手門'; g['大手'] = True
    return d
if __name__ == '__main__':
    import sys
    for a in sys.argv[2:]:
        id = os.path.basename(a)[:-5]; json.dump(抜く(id, json.load(open(a, encoding='utf8'))), open(f'{sys.argv[1]}/{id}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
