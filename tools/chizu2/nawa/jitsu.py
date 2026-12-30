# 実際の縄張りの帳（cho/*.txt）から、曲輪の並びを土地に据えて、縄（折れ線の曲輪）を作る。
#   python3 jitsu.py <土地の置き場 ji2> <帳> <出す先> [城id,…]
# 帳には、資料の文から読み取った「どの曲輪が、どの曲輪の、どちら側に、どれほど離れて、どれほどの広さであるか」だけを書く。
# 縄張図の線はなぞらない。輪郭は、置いた所の土地の形から起こす。
#   @城id 当|今|一   … 当時の形／今に残る形／一部だけ
#   芯 e s           … 本丸の芯を、盤の芯からの隔たり（m、東と南が正）で決める（書かなければ土地から探す。hon.json にある城は、その所が先）
#   層 名 名 …        … 外から内への層の名（書かなければ今のゲームの名）
#   名 段 基 向 隔 長 幅 [角]  … 曲輪。段は内ほど大きい。基は先に書いた曲輪の名（芯は -）。向は十六方位。隔・長・幅は m（- は隣り合わせ）。角は北から右回りの度（長い辺の向き。書かなければ土地から。末尾の o は丸い形）
#                             向が - か 囲 なら、基の曲輪を囲む。囲S 20 なら、囲む形の芯を南へ 20m 寄せる（寄せた側と反対の縁が、内の曲輪の縁とそろえば、そこは塀が一つになる）
#                             名が * で始まれば、文に無い仮の曲輪（門の前や、奥の曲輪の外の帯）。段の小さい曲輪が文に無い城は、その層を土地の形から起こし、門は今のゲームのものを使う
#   門 名 曲輪 向|曲輪 [幅]   … 門。向なら、その曲輪からその向きの外へ（間に段の小さい曲輪が無ければ、仮の曲輪を足して三の丸の門にする）。曲輪なら、二つの曲輪の間。外の門は初めに書いたものが大手
#   渡 名 内の曲輪 外の曲輪 [幅]  … 続きの書き方（基）では隣り合わない二つの曲輪の間の門。同じ段の別の曲輪から回り込んで着く門に使う（箕輪城の本丸西虎口門：二の丸から蔵屋敷へ回り、木橋を渡って本丸へ入る）
#   堀 段 水|空|切 幅m [向 …]  … 段の外の縁の堀。向を書けば、その向きの辺だけを掘る
#   広 倍 / 平 / 山 / 註 …
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import shapely
from scipy import ndimage as nd
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from shapely.geometry import Polygon, Point, LineString
from shapely.ops import unary_union
import nawa_moto as M
from nawa_moto import 作り手, S, 太らす, 細らす, 開く, 閉じる, 輪郭, 一枚, 清め, 点を整える, 向き, 芯のかたまり
方名 = 'N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(); 方 = {n: (math.sin(math.radians(k * 22.5)), -math.cos(math.radians(k * 22.5))) for k, n in enumerate(方名)}
和 = dict(zip(方名, '北 北 北東 東 東 東 南東 南 南 南 南西 西 西 西 北西 北'.split()))

def 帳を読む(p):
    出, 今 = {}, None
    for 行 in open(p, encoding='utf8'):
        行 = 行.split('#')[0].strip()
        if not 行: continue
        t = 行.split()
        if t[0].startswith('@'): 今 = 出[t[0][1:]] = {'id': t[0][1:], '別': t[1] if len(t) > 1 else '今', '曲輪': [], '門': [], '堀': [], '註': [], '頁': os.path.basename(p)}; continue
        if t[0] == '芯': 今['芯'] = (float(t[1]), float(t[2]))
        elif t[0] == '所': 今['所'] = 今['芯'] = (float(t[1]), float(t[2]))     # 城の所そのものを移す（盤を焼き直す）。焼き直すまでは芯と同じ
        elif t[0] == '回': 今['回'] = int(t[1])                                    # 盤の下にする方角（〇 南、一 西、二 北、三 東）。焼き直しで使う
        elif t[0] == '層': 今['層'] = t[1:]
        elif t[0] == '渡': 今.setdefault('渡', []).append({'名': t[1], '元': t[2], '先': t[3], '幅': float(t[4]) if len(t) > 4 else None})
        elif t[0] == '門': 今['門'].append({'名': t[1], '元': t[2], '先': t[3], '幅': float(t[4]) if len(t) > 4 else None})
        elif t[0] == '堀': 今['堀'].append({'段': int(t[1]), '種': {'水': '水', '空': '空', '切': '切岸'}[t[2]], '幅': float(t[3]), '側': t[4:]})
        elif t[0] == '広': 今['広'] = float(t[1])
        elif t[0] == '平': 今['平'] = True
        elif t[0] == '山': 今['山'] = True
        elif t[0] == '註': 今['註'].append(' '.join(t[1:]))
        else:
            向 = t[3] if len(t) > 3 else '-'; 囲 = 向 == '-' and t[2] not in '-・' or 向.startswith('囲'); 角 = t[7] if len(t) > 7 else ''; 丸 = 角.endswith('o'); 角 = 角.rstrip('o')
            assert 囲 or 向 == '-' or 向 in 方, f'{今["id"]} {t[0]} の向き {向}'
            今['曲輪'].append({'名': t[0], '段': int(t[1]), '基': None if t[2] in '-・' else t[2], '向': '-' if 囲 else 向, '寄': 向[1:] if 向.startswith('囲') else '', '隔': float(t[4]) if len(t) > 4 and t[4] != '-' else None, '長': float(t[5]) if len(t) > 5 else 40.0, '幅': float(t[6]) if len(t) > 6 else 30.0, '角': float(角) if 角 else None, '丸': 丸, '仮': t[0].startswith('*')})
    return 出

# 城ごとの通り道の幅など（haba.json。JF 通り道の幅・JN 門の内の庭の半幅・JO 庭の奥行・JH 曲輪の広さの倍）。同じ名の環境変数があれば、そちらが先（試すとき）
幅の帳 = (lambda p: json.load(open(p, encoding='utf8')) if os.path.exists(p) else {})(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'haba.json'))

class 実の作り手(作り手):
    def 値(s, 名, 常):
        return float(os.environ.get(名) or 幅の帳.get(s.id, {}).get(名, 常))

    帯の底 = 0.55e4
    def __init__(s, 置き場, id, 帳): super().__init__(置き場, id); s.帳 = 帳; s.回 = s.J.get('回', 0) or 0
    def 盤へ(s, v):
        """本当の方角（東, 南）を、盤の向き（右, 下）へ"""
        e, q = v; return ((e, q), (q, -e), (-e, -q), (-q, e))[s.回]
    def 向の(s, 名): return np.array(s.盤へ(方[名]))
    def 和の名(s, v):
        """盤の向きの矢を、本当の方角の名へ"""
        x, y = v; e, q = ((x, y), (-y, x), (-x, -y), (y, -x))[s.回]; k = int(round(math.degrees(math.atan2(e, -q)) / 45)) % 8; return '北 北東 東 南東 南 南西 西 北西'.split()[k]

    def 四角の形(s, c, 長, 幅, 角, 丸=False):
        u = np.array([math.cos(角), math.sin(角)]); n = np.array([-u[1], u[0]]); c = np.array(c)
        if 丸: return Polygon([tuple(c + u * math.cos(q) * 長 / 2 + n * math.sin(q) * 幅 / 2) for q in np.linspace(0, 2 * math.pi, 28, endpoint=False)])
        return Polygon([tuple(c + u * a * 長 / 2 + n * b * 幅 / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    def 形の高さ(s, c, 長, 幅, 角):
        u = np.array([math.cos(角), math.sin(角)]); n = np.array([-u[1], u[0]]); A, B = np.meshgrid(np.linspace(-0.5, 0.5, 5) * 長, np.linspace(-0.5, 0.5, 4) * 幅); P = np.array(c) + A.reshape(-1, 1) * u + B.reshape(-1, 1) * n; z = s.高ら(P, s.H3); 水 = np.mean([bool(s.水[s.番(*p)]) or s.川[s.番(*p)] < 4 for p in P]); return float(z.mean() - 0.45 * z.std()) - 60 * 水
    @staticmethod
    def 差し(長, 幅, 角, v):
        """四角の、向き v への半分の差し渡し"""
        u = (math.cos(角), math.sin(角)); return abs(u[0] * v[0] + u[1] * v[1]) * 長 / 2 + abs(-u[1] * v[0] + u[0] * v[1]) * 幅 / 2

    def 寸(s, k, 平):
        """曲輪の大きさ（歩）。戦える広さまで広げる"""
        長, 幅 = k['長'] * 2 * s.倍, k['幅'] * 2 * s.倍; 底広, 底幅 = (2.5e4, 128) if k['段'] == s.最段 and k['基'] is None else (1.5e4, 104)
        if 平: 底広, 底幅 = 2.2e4, 120
        if 幅 < 底幅: 幅 = 底幅
        if 長 < 底幅: 長 = 底幅
        if 長 * 幅 < 底広: f = math.sqrt(底広 / (長 * 幅)); 長, 幅 = 長 * f, 幅 * f
        return 長, 幅

    def 据える(s):
        帳 = s.帳; 平 = 帳.get('平', False) or (s.平ら and not 帳.get('山')); s.平帳 = 平; s.倍 = 帳.get('広', 1.0) * s.値('JH', 1); s.最段 = max(k['段'] for k in 帳['曲輪']); s.所 = {}; s.置いた = []; s.底段 = min(k['段'] for k in 帳['曲輪'])
        for k in 帳['曲輪']:
            b = s.所.get(k['基']) if k['基'] and k['向'] != '-' else None
            if b and abs(b['段'] - k['段']) > 1:
                今, 刻 = k['基'], 1 if k['段'] > b['段'] else -1
                for 段 in range(b['段'] + 刻, k['段'], 刻): 名 = f'*{k["名"]}の手前{段}'; s.置く({'名': 名, '段': 段, '基': 今, '向': k['向'], '寄': '', '隔': None, '長': 52.0, '幅': 46.0, '角': None, '丸': False, '仮': True}); 今 = 名
                k = {**k, '基': 今, '隔': None if k['隔'] is None else max(0, k['隔'] - 60)}
            s.置く(k)
        s.外を補う(); return s.所

    def 角へ(s, 度): return math.atan2(*s.盤へ((math.sin(math.radians(度)), -math.cos(math.radians(度))))[::-1])
    def 囲む(s, k, 基):
        """内の曲輪を囲む四角。内との隙が狭ければ、隊の立てる広さまで広げる。隙の無い側は、縁をそろえる"""
        角 = s.角へ(k['角']) if k['角'] is not None else 基['角']; u = np.array([math.cos(角), math.sin(角)]); n = np.array([-u[1], u[0]]); 長, 幅 = k['長'] * 2 * s.倍, k['幅'] * 2 * s.倍; q = np.zeros(2)
        if k['寄']: q = s.向の(k['寄']) * (k['隔'] or 0) * 2 * s.倍
        堀 = next((h['幅'] * 2 for h in s.帳['堀'] if h['段'] == 基['段']), 20); 要 = min(60, 堀) + 118
        def 辺(e, 外, 内, 内長):            # e の向きの、囲む縁と内の縁
            a, b = q @ e + 外 / 2, q @ e - 外 / 2; c = (内['所中'] @ e) if '所中' in 内 else 0.0; ia, ib = c + 内長 / 2, c - 内長 / 2; g, h = a - ia, ib - b
            a = ia if g < 10 else max(a, ia + 要); b = ib if h < 10 else min(b, ib - 要); return a, b
        # 内の曲輪の、この向きでの差し渡し
        内長, 内幅 = 2 * s.差し(基['長'], 基['幅'], 基['角'], u), 2 * s.差し(基['長'], 基['幅'], 基['角'], n); a, b = 辺(u, 長, 基, 内長); c, d = 辺(n, 幅, 基, 内幅); 芯 = np.array(基['所']) + u * (a + b) / 2 + n * (c + d) / 2; return 芯, a - b, c - d, 角

    def 置く(s, k):
        平, 所 = s.平帳, s.所; 長, 幅 = s.寸(k, 平); 囲 = k['基'] is not None and k['向'] == '-'
        角ら = [s.角へ(k['角'])] if k['角'] is not None else ([所[k['基']]['角'] if k['基'] else 0.0] if 平 else [i * math.pi / 12 for i in range(12)])
        if k['基'] is None: p = np.array(s.芯, float); 基 = None
        else: 基 = 所[k['基']]; p = np.array(基['所'])
        if 平 and k['基'] is None: q, 角 = p, 角ら[0]
        elif 囲: q, 長, 幅, 角 = s.囲む(k, 基)
        else:
            良 = None
            if k['基'] is None: 候 = [(np.array([a, b]) * 26, 0) for a in (-1, -.5, 0, .5, 1) for b in (-1, -.5, 0, .5, 1)]
            else:
                v0 = s.向の(k['向']); 候 = []
                for t in ([0] if 平 else np.linspace(-38, 38, 17)):
                    r = math.radians(t); v = np.array([v0[0] * math.cos(r) - v0[1] * math.sin(r), v0[0] * math.sin(r) + v0[1] * math.cos(r)]); 候.append((v, abs(t)))
            for v, ず in 候:
                for t in 角ら:
                    if k['基'] is None: c = p + v; 罰 = 0.1 * np.hypot(*v)
                    else:
                        if 平 and 基['段'] > k['段']:
                            要 = min(60, next((h['幅'] * 2 for h in s.帳['堀'] if h['段'] == 基['段']), 20)) + 122; 今 = 2 * s.差し(長, 幅, t, v)
                            if 今 < 要:
                                if abs(math.cos(t) * v[0] + math.sin(t) * v[1]) > 0.7: 長 += 要 - 今
                                else: 幅 += 要 - 今
                        触 = s.差し(基['長'], 基['幅'], 基['角'], v) + s.差し(長, 幅, t, v); 元 = (k['隔'] or 0) * 2 * s.倍
                        for 伸 in ((0,) if 平 else (0, 16, 32)):
                            d = max(触 * (0.98 if not 平 else 1.0), 元) + 伸; c = p + v * d; h = s.形の高さ(c, 長, 幅, t) - 0.30 * ず - 0.10 * 伸
                            # 前に置いた曲輪との重なりを避ける
                            重 = sum(max(0.0, 1 - np.hypot(*(c - np.array(o['所']))) / (0.8 * (s.差し(o['長'], o['幅'], o['角'], v) + s.差し(長, 幅, t, v)))) for o in s.置いた if o['名'] != k['基'] and not (o['基'] and o['向'] == '-'))
                            h -= 60 * 重
                            if 良 is None or h > 良[0]: 良 = (h, c, t)
                        continue
                    h = s.形の高さ(c, 長, 幅, t) - 罰
                    if 良 is None or h > 良[0]: 良 = (h, c, t)
            _, q, 角 = 良
        m = s.塗る(s.四角の形(q, 長, 幅, 角, k['丸']))
        if not 平 and not 囲 and m.any():
            # 土地へ寄せる。縁の落ちた所は削り、同じ高さで続く所は少し広げる
            z = s.H15[m]; 中 = np.median(z); 外 = 太らす(m, 26); m2 = (外 & (np.abs(s.H15 - 中) < max(6, z.std() * 0.8))) | (m & (s.H15 > 中 - max(18, z.std() * 1.6))); m2 = nd.gaussian_filter(m2.astype(float), 1.2) > 0.5; m = 芯のかたまり(m2 | s.塗る(s.四角の形(q, max(長 * 0.84, 108), max(幅 * 0.8, 108), 角)), *s.番(*q))
        m = m & ~(s.水 | (s.川 < 10)); 所[k['名']] = {**k, '所': (float(q[0]), float(q[1])), '角': 角, '長': 長, '幅': 幅, '面': m, '高': float(np.median(s.H15[m])) if m.any() else s.高(*q)}; s.置いた.append(所[k['名']])

    def 外を補う(s):
        """外へ開く門のある曲輪の、その側に、段の小さい曲輪が無ければ、仮の曲輪を足して、いちばん外の層の門にする"""
        番 = 0
        for g in s.帳['門']:
            if g['先'] not in 方: continue
            a = s.所[g['元']]; v = s.向の(g['先']); 縁 = np.array(a['所']) + v * (s.差し(a['長'], a['幅'], a['角'], v) + 70); j, i = s.番(*縁); 内 = [o for o in s.置いた if o['段'] < a['段'] and o['面'][j, i]]; g['外'] = not 内; 底 = max(o['段'] for o in 内) + 1 if 内 else s.底段; 今 = a['名']
            for 段 in range(a['段'] - 1, 底 - 1, -1):
                番 += 1; 名 = f'*{g["名"]}{番}'; s.置く({'名': 名, '段': 段, '基': 今, '向': g['先'], '寄': '', '隔': None, '長': 60.0, '幅': 54.0, '角': None, '丸': False, '仮': True}); 今 = 名
            if g['外']: g['元'] = 今

    def 筋(s, a, b, 幅):
        """二つの曲輪をつなぐ帯。尾根づたい（低い所と急な所を避ける）"""
        return s.塗る(s.筋の形(a, b, 幅))
    def 筋の形(s, a, b, 幅):
        if s.平帳 or math.dist(a, b) < 60: return LineString([a, b]).buffer(幅 / 2, cap_style=2 if s.平帳 else 1)
        x0, x1 = sorted((a[0], b[0])); y0, y1 = sorted((a[1], b[1])); j0, i0 = s.番(x0 - 130, y0 - 130); j1, i1 = s.番(x1 + 130, y1 + 130); H = s.H3[j0:j1 + 1, i0:i1 + 1]; h, w = H.shape; 底 = min(s.高(*a, s.H3), s.高(*b, s.H3)); c = 1 + (s.斜[j0:j1 + 1, i0:i1 + 1] / 0.4) ** 2 + np.maximum(0, 底 - H) / 9; c = np.where(s.水[j0:j1 + 1, i0:i1 + 1], 60, c); id = np.arange(h * w).reshape(h, w); 行, 列, 重 = [], [], []
        for A, B, L in ((id[:, :-1], id[:, 1:], 1), (id[:-1], id[1:], 1), (id[:-1, :-1], id[1:, 1:], 1.414), (id[:-1, 1:], id[1:, :-1], 1.414)): 行.append(A.ravel()); 列.append(B.ravel()); 重.append(((c.ravel()[A] + c.ravel()[B]) / 2 * L).ravel())
        G = csr_matrix((np.concatenate(重), (np.concatenate(行), np.concatenate(列))), shape=(h * w, h * w)); p = lambda q: (lambda J, I: (J - j0) * w + I - i0)(*s.番(*q)); D, 前 = dijkstra(G, directed=False, indices=p(a), return_predecessors=True); k, 路 = p(b), []
        while k != p(a) and k >= 0: 路.append(k); k = 前[k]
        路.append(p(a)); P = [(s.X[0, 0] + (i0 + k % w) * S, s.Y[0, 0] + (j0 + k // w) * S) for k in 路]; return LineString([tuple(b)] + P[1:-1] + [tuple(a)] if len(P) > 2 else [a, b]).simplify(14).buffer(幅 / 2, cap_style=1, join_style=1)

    def 急さ(s, p, v):
        """p から v の向きへ出て行く道の、いちばん急な四十八歩の傾き"""
        z = s.高ら(np.array(p) + np.array(v) * np.arange(30, 300, 8)[:, None], s.H15); return float(np.max(np.abs(z[6:] - z[:-6])) / 48) if len(z) > 6 else 9.0
    def 袋ら(s):
        """同じ段でつながる曲輪のかたまりと、かたまりどうしの隣り合い"""
        札 = {}; 隣 = {}
        def 親(k):
            while 札.get(k, k) != k: k = 札[k]
            return k
        for k in s.置いた: 札.setdefault(k['名'], k['名'])
        for k in s.置いた:
            if k['基'] and s.所[k['基']]['段'] == k['段']: 札[親(k['名'])] = 親(k['基'])
        組 = {}
        for k in s.置いた: 組.setdefault(親(k['名']), []).append(k)
        for k in s.置いた:
            相 = [s.所[k['基']]] if k['基'] and s.所[k['基']]['段'] != k['段'] else []
            if k['基'] and k['向'] == '-': 囲 = s.四角の形(k['所'], k['長'], k['幅'], k['角'], k['丸']); 相 += [o for o in s.置いた if o['段'] != k['段'] and 囲.contains(Point(o['所']))]      # 囲む曲輪は、その内の曲輪のみなと隣り合う
            for o in 相: a, b = 親(k['名']), 親(o['名']); 隣.setdefault(a, set()).add(b); 隣.setdefault(b, set()).add(a)
        return 組, 隣, 親
    def 袋を直す(s, 無い門=()):
        """外の門の無い脇の曲輪は、緩い所があれば門を足し、無ければ、つながる内の曲輪と同じ段へ上げる（塀を一つにして、内から行けるようにする）。無い門：形にしてみたら置けなかった門の外の曲輪"""
        限 = max(2, len(s.元門[0])); 直 = False
        for _ in range(30):
            組, 隣, 親 = s.袋ら(); 外 = [g for g in s.帳['門'] if g['先'] in 方 and g.get('外')]; 底 = s.底段; 段 = {a: v[0]['段'] for a, v in 組.items()}; 届 = {親(g['元']) for g in 外} | ({a for a in 組 if 段[a] == 底} if 底 else set()); 増 = True
            while 増:
                増 = False
                for a in 組:
                    if a in 届 or a in 無い門: continue
                    if any(段[b] == 段[a] - 1 and b in 届 for b in 隣.get(a, ())): 届.add(a); 増 = True
            残 = [a for a in 組 if a not in 届]
            if not 残: break
            a = min(残, key=lambda a: (段[a], -max(math.dist(k['所'], s.置いた[0]['所']) for k in 組[a]))); L = 組[a]; 直 = True
            葉 = [k for k in L if not any(q['基'] == k['名'] for q in s.置いた)]
            if all(k['仮'] for k in L) and len(葉) == len(L) == 1: s.置いた.remove(L[0]); del s.所[L[0]['名']]; continue
            内 = [b for b in 隣.get(a, ()) if 段[b] > 段[a]]
            if 段[a] == 底 and not 底 and len(外) < 限 and a not in 無い門:
                良 = None
                for k in 葉 or L:
                    b = s.所.get(k['基']); v0 = np.array(k['所']) - np.array(b['所'] if b else s.置いた[0]['所']); v0 = v0 / (np.hypot(*v0) or 1)
                    for d in range(16):
                        v = s.向の(方名[d]); c = float(v @ v0)
                        if c < 0.35: continue
                        縁 = np.array(k['所']) + v * s.差し(k['長'], k['幅'], k['角'], v); f = s.急さ(縁, v) + (1 - c) * 0.25
                        if any(o is not k and o['面'][s.番(*(縁 + v * 70))] for o in s.置いた): continue
                        if 良 is None or f < 良[0]: 良 = (f, k, 方名[d])
                if 良 and 良[0] < 0.55: _, k, 向 = 良; s.帳['門'].append({'名': f'{和[向]}の口', '元': k['名'], '先': 向, '幅': None, '外': True, '足': True}); s.札.append(f'{k["名"]}に{和[向]}の口を足した'); continue
            assert 内, f'{L[0]["名"]}に届く道が無い'
            上 = min(段[b] for b in 内); s.札.append(f'{"・".join(k["名"] for k in L if not k["仮"]) or L[0]["名"]}を内の段{上}へ')
            for k in L: k['段'] = 上
        return 直

    def 門の帳(s, 層):
        """曲輪の木から、層をまたぐ継ぎ目ごとに門を置く。帳に名のある門は、その名で"""
        n = len(層); 所 = s.所; 出 = [[] for _ in range(n)]; 明 = s.帳['門']; 使 = set(); 心 = s.置いた[0]['名']; 底 = s.底段
        def 幅の(i, j, g): 元 = s.元門[i]; return g['幅'] * 2 if g and g['幅'] else 元[min(j, len(元) - 1)]['幅']
        外 = [g for g in 明 if g['先'] in 方 and g['外']]; 中 = [g for g in 明 if g['先'] in 方 and not g['外']]
        # 大手の筋：外の大手の曲輪から本丸までの木の道
        def 上り(k): L = [k]; [L.append(所[L[-1]]['基']) for _ in range(40) if 所[L[-1]]['基']]; return L
        def 道(a, b): A, B = 上り(a), 上り(b); 共 = next(k for k in A if k in B); return A[:A.index(共) + 1] + B[:B.index(共)][::-1]
        大 = 外[0]['元'] if 外 else s.置いた[-1]['名']; 筋 = 道(大, 心); 主 = set()
        for a, b in zip(筋[:-1], 筋[1:]):
            for i in range(所[a]['段'] + 1, 所[b]['段'] + 1): 主.add((i, frozenset((a, b))))
        for k in s.置いた:
            if not k['基']: continue
            a, b = (k, 所[k['基']]) if k['段'] >= 所[k['基']]['段'] else (所[k['基']], k)
            for i in range(b['段'] + 1, a['段'] + 1):
                g = next((g for g in 明 if g['先'] in 所 and {g['元'], g['先']} == {a['名'], b['名']}), None); v = np.array(b['所']) - np.array(a['所']); v = v / (np.hypot(*v) or 1)
                if k['向'] == '-' and not g: continue         # 囲む曲輪の門は、帳に向きで書く
                if i <= 底 and 底: continue
                出[i].append({'名': g['名'] if g and i == a['段'] else f'{s.和の名(v)}の虎口', '面': tuple(v), '始': a['所'], '終': b['所'], '元': a['名'], '先': b['名'], 'off': 0, '主': (i, frozenset((a['名'], b['名']))) in 主, 'g': g})
        for g in s.帳.get('渡', []):
            a, b = 所[g['元']], 所[g['先']]; assert a['段'] > b['段'], f'渡 {g["名"]} は、内の曲輪から書く'; v = np.array(b['所']) - np.array(a['所']); v = v / (np.hypot(*v) or 1)
            出[a['段']].append({'名': g['名'], '面': tuple(v), '始': a['所'], '終': b['所'], '元': a['名'], '先': b['名'], 'off': 0, '主': False, 'g': g})
        for j, g in enumerate(外):
            a = 所[g['元']]; v = s.向の(g['先']); 出[底].append({'名': g['名'] if not 底 else s.元門[底][min(j, len(s.元門[底]) - 1)]['名'] if j < len(s.元門[底]) else f'{s.和の名(v)}の虎口', '面': tuple(v), '始': a['所'], '元': a['名'], '終': tuple(np.array(a['所']) + v * 4000), 'off': 0, '主': j == 0, 'g': g})
        for g in 中:
            a = 所[g['元']]; v = s.向の(g['先']); 出[a['段']].append({'名': g['名'], '面': tuple(v), '始': a['所'], '元': a['名'], '終': tuple(np.array(a['所']) + v * 4000), 'off': 0, '主': not any(q['主'] for q in 出[a['段']]), 'g': g})
        # 文に無い外の層は、今のゲームの門。大手と、二つめの門は、帳の向きと名で
        for i in range(底):
            出[i] = [dict(g, 主=not j, g=None) for j, g in enumerate(s.元門[i])]
            for j, g in enumerate(外[:2]):
                if j < len(出[i]): 出[i][j]['面'] = tuple(s.向の(g['先'])); 出[i][j].update({'名': g['名']} if not i else {})
        for i in range(n):
            if 出[i] and not any(q['主'] for q in 出[i]): 出[i][0]['主'] = True
            if not 出[i]: 出[i] = [dict(g, 主=not j, g=None) for j, g in enumerate(s.元門[i])]      # 帳に門の無い層は、今のゲームの門
            出[i].sort(key=lambda q: not q['主']); 既 = {}
            for j, q in enumerate(出[i]):
                g = q.pop('g'); q['幅'] = 幅の(i, j, g) if '始' in q else q['幅']; 既[q['名']] = 既.get(q['名'], 0) + 1
                if 既[q['名']] > 1: q['名'] = q['名'].replace('の虎口', 'の脇虎口')
        return 出

    def 門を選ぶ(s, P, 門, 既, 外か, 帯隔=None, 口=None, 避=(), 向重=1.0, 許=None, 帯札=None):
        if '始' not in 門: return super().門を選ぶ(P, 門, 既, 外か, 帯隔, 口, 避, 向重, 許, 帯札)
        if isinstance(門['面'], str): 門 = dict(門, 面={'N': (0, -1), 'S': (0, 1), 'E': (1, 0), 'W': (-1, 0)}[門['面']])
        w = 門['w']; 面 = np.array(門['面']); E, Q = s.縁の点(P, 8.0); L = E.length; a, b = np.array(門['始']), np.array(門['終']); X = LineString([a, b]).intersection(P.exterior); 点 = [np.array(p.coords[0]) for p in ([X] if X.geom_type == 'Point' else getattr(X, 'geoms', [])) if p.geom_type == 'Point']; 近 = max(点, key=lambda p: np.hypot(*(p - a))) if 点 else np.array(E.interpolate(E.project(Point(b))).coords[0])
        A = np.array([E.interpolate((q - w * 1.05) % L).coords[0] for q in Q]); B = np.array([E.interpolate((q + w * 1.05) % L).coords[0] for q in Q]); C = np.array([E.interpolate(q).coords[0] for q in Q]); u = B - A; l = np.hypot(u[:, 0], u[:, 1]); u = u / np.maximum(l, 1e-6)[:, None]; n = np.c_[u[:, 1], -u[:, 0]]; 候 = []
        for i, q in enumerate(Q):
            if l[i] < w * 1.5: continue
            c, nn = C[i], n[i]; a2 = math.degrees(math.acos(np.clip(nn @ 面, -1, 1))); 離 = np.hypot(*(c - 近))
            if a2 > 100 or 離 > (420 if 外か else 300): continue
            if any(math.dist(c, p) < 124 for p in 既): continue
            if 許 is not None and not 許(c - nn * 42): continue
            費 = 向重 * ((離 / 120) ** 2 * 0.8 + (a2 / 60) ** 2 * 0.8); 先 = np.array([c + nn * d + u[i] * e for d in (50, 95, 140, 190, 250) for e in (-40, 0, 40)]); 高 = s.高ら(先, s.H3).reshape(5, 3); 元 = s.高ら([c - nn * 14], s.H3)[0]
            if 外か:
                水 = sum(bool(s.水[s.番(*p)]) or s.川[s.番(*p)] < 6 for p in 先); 坂 = np.abs(高[:, 1] - 元) / np.array([50, 95, 140, 190, 250]); 費 += 0.9 * 水 + (max(坂) / 0.42) ** 2 * 0.9 + 8 * max(0.0, max(坂) - 0.6)
            else:
                深 = 0
                for d in range(12, 300, 8):
                    if 帯隔[s.番(*(c + nn * d))] <= 0: break
                    深 = d
                if 深 < 84: continue
                費 += max(0, (170 - 深) / 60) ** 2 * 0.8 + (float(np.abs(高[:3] - 元).max()) / 70) ** 2 * 0.25
            候.append((費, q, i))
        候.sort(key=lambda z: z[0]); 控 = None
        for 費, q, i in 候:
            r = s.弦(P, q, w)
            if r and r[4] < 46: return min(費, 8.5), r
            if r and 控 is None and r[4] < 80: 控 = (min(費 + 1, 8.6), r)
        return 控

    def 曲輪の形(s, k):
        if s.平帳 or k['基'] and k['向'] == '-':
            P = s.四角の形(k['所'], k['長'], k['幅'], k['角'], k['丸']); m = s.塗る(P); 水 = m & (s.水 | (s.川 < 10))
            if 水.sum() < 3: return P
            r = 輪郭(芯のかたまり(m & ~太らす(水, 14), *s.番(*k['所'])), s.X, s.Y, 粗=10); return 一枚(r) if r is not None else P
        r = 輪郭(k['面'], s.X, s.Y, 粗=12) if k['面'].any() else None; return 一枚(r) if r is not None and r.area > 6000 else s.四角の形(k['所'], k['長'], k['幅'], k['角'], k['丸'])

    def 直に組む(s, 門, 底):
        """帳にある曲輪と継ぎ目から、層の輪郭と門をじかに作る。継ぎ目ごとに、曲輪の縁に門のまっすぐな辺を立て、その前に隊の立てる庭を足す。返す：形, 門ら, 前庭"""
        n = len(門); 所 = s.所; 曲 = {k['名']: s.曲輪の形(k) for k in s.置いた}; 形 = [None] * n; 門ら = []; 庭 = []; 内 = None; 幅 = s.値('JF', 112); 庭半, 庭奥 = s.値('JN', 74), s.値('JO', 158)
        水形 = None; 水m = s.水 | (s.川 < 8)
        def 矩(c, nn, a, v0, v1): u = np.array([-nn[1], nn[0]]); c = np.array(c); return Polygon([tuple(c + u * x + nn * y) for x, y in ((-a, v0), (a, v0), (a, v1), (-a, v1))])
        for i in range(n - 1, 底 - 1, -1):
            L = [曲[k['名']] for k in s.置いた if k['段'] >= i]
            for k in s.置いた:
                b = 所.get(k['基']) if k['基'] and k['向'] != '-' else None
                if b is not None and b['段'] == k['段'] == i: L.append(s.筋の形(b['所'], k['所'], 幅))
            足す = []
            for g in 庭:          # 内の門の前の庭と、そこから外の曲輪までの道
                nn = np.array(g['n']); 足す.append(矩(g['所'], nn, g['w'] * 0.5 + 庭半, -24, 庭奥))
                if g['先']: q = 所[g['先']]; 前 = tuple(np.array(g['所']) + nn * 96); 足す.append(s.筋の形(前, q['所'], 幅) if q['段'] == i else LineString([前, 前]).buffer(幅 / 2))
            R = unary_union(L + 足す + ([内] if 内 is not None else [])); R = 一枚(R.buffer(22, join_style=2).buffer(-22, join_style=2)); 心 = Point(s.置いた[0]['所'])
            if 内 is not None:
                # 内の塀とのあいだの、隊の通れない細い帯は落とす（塀を一つにする）
                帯 = R.difference(内.buffer(0.5)); 帯 = 帯.buffer(-40, join_style=2).buffer(42, join_style=2).intersection(R); 残 = [q for q in ([帯] if isinstance(帯, Polygon) else getattr(帯, 'geoms', [])) if isinstance(q, Polygon) and q.area > 3500]; R = 一枚(unary_union([内] + 残 + 足す).buffer(3, join_style=2).buffer(-3, join_style=2)); R = 一枚(unary_union([R, 内]))
            else: R = 一枚(R.buffer(-30).buffer(30)) or R
            端ら = []; この = []
            for j, g in enumerate(門[i]):
                if '始' not in g:      # 帳に継ぎ目の無い門（囲む曲輪の内の層など）：その段の曲輪の芯から、門の面の向きへ
                    k = next((k for k in s.置いた if k['段'] == i), s.置いた[0]); g['始'] = np.array(k['所'], float); g['終'] = g['始'] + np.array({'N': (0, -1), 'S': (0, 1), 'E': (1, 0), 'W': (-1, 0)}.get(g['面'], g['面']) if isinstance(g['面'], str) else g['面'], float) * 2400
                w0 = s.門幅(g) * (0.94 if i == n - 1 else 1); a, b = np.array(g['始']), np.array(g['終']); L0 = np.hypot(*(b - a)); u0 = (b - a) / L0; 置けた = None
                外門 = i == 0 and L0 > 2000; 候ら = []; 横0 = np.array([-u0[1], u0[0]]); 咎 = '置けない'
                def 形にする(c2, nn, w):
                    t = np.array([-nn[1], nn[0]]); 半 = w * 1.16; R2 = 一枚(unary_union([R, 矩(c2, nn, 半, -56, 0)]).difference(矩(c2, nn, 半 + 5, 0, 74)))
                    if R2 is None or R2.area < R.area * 0.72: return None, 'で形が割れる'
                    if 内 is not None and 内.difference(R2).area > 4: return None, 'が内の塀に掛かる'
                    return R2, ''
                for 狭 in (1, 0.84, 0.7):
                    w = max(36.0, w0 * 狭)
                    for ずれ, 振 in [(0, r) for r in (0, 14, -14, 28, -28, 42, -42, 58, -58)] + [(z, r) for z in (30, -30, 56, -56, 84, -84) + ((120, -120, 160, -160, 200, -200, 250, -250) if s.平帳 else ()) for r in ((0, 20, -20) if abs(z) < 100 else (0,))]:
                        r = math.radians(振); u = np.array([u0[0] * math.cos(r) - u0[1] * math.sin(r), u0[0] * math.sin(r) + u0[1] * math.cos(r)]); a1 = a + 横0 * ずれ; T = np.arange(0, min(L0, 1600), 4.0); 中 = shapely.contains_xy(R, a1[0] + u[0] * T, a1[1] + u[1] * T)
                        if not 中.any(): continue
                        出 = next((t for t in range(1, len(T)) if not 中[t] and 中[t - 1] and not 中[t:t + 9].any()), None)
                        if 出 is None: continue
                        c = a1 + u * T[出 - 1]; E = 向き(R).exterior; q = E.project(Point(c)); A, B = np.array(E.interpolate((q - w * 1.05) % E.length).coords[0]), np.array(E.interpolate((q + w * 1.05) % E.length).coords[0]); e = B - A; e = e / (np.hypot(*e) or 1); nn = np.array([e[1], -e[0]]); 角 = math.degrees(math.acos(np.clip(nn @ u, -1, 1)))
                        if 角 > 34: x = u[0] * nn[1] - u[1] * nn[0]; r = math.radians(math.copysign(34 if not s.平帳 else 0, x)); nn = np.array([u[0] * math.cos(r) - u[1] * math.sin(r), u[0] * math.sin(r) + u[1] * math.cos(r)])
                        if s.平帳: nn = u0 if 振 == 0 and 角 < 50 else nn
                        t = np.array([-nn[1], nn[0]]); 点 = np.array([E.interpolate((q + d) % E.length).coords[0] for d in np.arange(-w * 1.2, w * 1.2 + 1, 6)]) - c; 内点 = 点[np.abs(点 @ t) <= w * 1.1]; v0 = float(np.percentile(内点 @ nn, 60)) if len(内点) else 0.0; v0 = float(np.clip(v0, -40, 40)); c2 = c + nn * v0
                        if any(math.dist(c2, h['所']) < (w + h['w']) * 0.62 + 34 or 矩(c2, nn, w * 1.16, -30, 150).intersection(矩(h['所'], np.array(h['n']), h['w'] * 1.16, -2, 2)).area > 1 for h in この): continue
                        前水 = np.mean([bool(水m[s.番(*(c2 + nn * d + t * z))]) for d in (40, 80, 120) for z in (-30, 0, 30)])
                        if 前水 > 0.3: continue
                        R2, 訳 = 形にする(c2, nn, w)
                        if R2 is None: 咎 = 訳; continue
                        if 外門: 急 = s.急さ(c2 + nn * 20, nn); 候ら.append((max(0, 急 - 0.34) * 3 + abs(振) / 110 + abs(ずれ) / 260 + (1 - 狭) * 0.6, len(候ら), (c2, nn, w), R2))
                        else: 置けた = (c2, nn, w); break
                    if 置けた or 候ら and min(候ら, key=lambda q: q[:2])[0] < 0.6: break
                if 候ら: _, _, 置けた, R2 = min(候ら, key=lambda q: q[:2])
                if not 置けた: s.札.append(f'◆{s.J["層"][i]["名"]}の{g["名"]}{咎 if 咎 != "置けない" else "を置けない"}'); continue
                c2, nn, w = 置けた; t = np.array([-nn[1], nn[0]]); 半 = w * 1.16
                R = R2; 端 = (tuple(c2 + t * 半), tuple(c2 - t * 半)); 端ら += 端; この.append(dict(段=i, 所=tuple(c2), n=tuple(nn), w=w, 名=g['名'], 面=g['面'], off=0, 端=端, 大手=bool(g['主']), 前=0, 先=g.get('先'), 元=g.get('元')))
            if この and not any(g['大手'] for g in この): この[0]['大手'] = True
            守 = 端ら + ([c for c in 内.exterior.coords if R.exterior.distance(Point(c)) < 0.6] if 内 is not None else [])
            Q = 清め(点を整える(R, 30, 守る=守)); 形[i] = 内 = 一枚(unary_union([Q, 内])) if 内 is not None and 内.difference(Q).area > 1 else Q; 門ら += この; 庭 = この
        return 形, 門ら, [(g['所'], np.array(g['n'])) for g in 庭]

    def 広げた面(s, 面, 広, i, 率):
        if i < s.底段: return s.面ら(s.D, [広[i] * 率])[0]
        r = 26 * math.log(率) / math.log(1.22); m = 太らす(面[i], r) & ~s.禁; return m & ((s.斜 < 0.75) | 面[i]) if not s.平帳 else m

    def 層の面(s, n, 層):
        s.禁 = 太らす(s.水, 16) | (s.川 < 14); 面 = []; 幅筋 = s.値('JF', 112)
        底 = s.底段
        for i in range(底, n):
            m = np.zeros(s.H.shape, bool)
            for k in s.置いた:
                if k['段'] >= i:
                    m |= k['面']
                    if k['基'] and s.所[k['基']]['段'] >= i and k['向'] != '-': m |= s.筋(s.所[k['基']]['所'], k['所'], 幅筋)
            m &= ~s.禁; m = 閉じる(m, 34) & ~s.禁; 面.append(芯のかたまり(m, *s.番(*s.置いた[0]['所'])))
        for i in range(len(面) - 1, 0, -1): 面[i - 1] = 面[i - 1] | 面[i]
        s.平ら = s.平帳; s.D = None; 広 = [float(m.sum()) * S * S / 1e4 for m in 面]
        if 底:
            目, _ = s.目当て(); 率 = max(1.0, 広[0] / 目[底]); s.D = s.道のり(面[0]); 外広 = [max(目[i] * min(率, 1.6), 広[0] * (2.1 ** (底 - i))) for i in range(底)]; 外面 = s.面ら(s.D, 外広); 外面 = [m | 面[0] for m in 外面]; 面 = 外面 + 面; 広 = 外広 + 広; s.札.append(f'外の{底}つの層は土地から')
        s.面 = 面; s.広0 = 広; s.山 = 0.0 if s.平帳 else 1.0; 幅k = 1 - 0.34 * s.山; s.門幅 = lambda g: max(40.0, g['幅'] * 幅k)
        return 面, 広

    def 作る(s):
        帳 = s.帳; 内堀 = max([h['幅'] * 2 for h in 帳['堀'] if h['段'] > 0 and h['種'] != '切岸'] + [0]); s.手当 = {'外隙': 20, '内隙': max(42, 22 + min(60, 内堀)), '細': 9}; 芯 = 帳.get('芯'); 所水 = s.水[s.番(0, 0)] or s.川[s.番(0, 0)] < 60
        if 芯 is None and 帳.get('平') and not 所水: 芯 = (0, 0)
        s.芯を決める(s.本の芯() or ([float(v) * 2 for v in s.盤へ(芯)] if 芯 else None)); 層 = s.J['層']; n = len(層); 段高 = max(k['段'] for k in 帳['曲輪'])
        assert 段高 == n - 1, f'段の数が合わない（帳 {段高 + 1}・今 {n}）'
        s.元門 = [l['門'] for l in 層]; 層 = [dict(l) for l in 層]
        if 帳.get('層'):
            assert len(帳['層']) == n, '層の名の数'
            for l, x in zip(層, 帳['層']): l['名'] = x
        s.J['層'] = 層; s.据える(); s.袋を直す(); 門 = s.門の帳(層)
        for l, g in zip(層, 門):
            if g: l['門'] = g
        面, 広 = s.層の面(n, 層)
        捨, 元札 = set(), list(s.札)
        s.筋切れ, s.訳ら = [], []
        底 = s.底段; 形, 門ら, 庭 = None, None, ()
        for 回 in range(7):
            if 底 >= n - 1 and 底: break
            s.札 = list(元札); 形, 門ら, 庭 = s.直に組む(門, 底); 無 = [g for g in s.通りを見る(形, 門ら, 底) if g['段'] > 底]; 上げ = {}
            組, _, 親 = s.袋ら(); 届く袋 = {親(g['元']) for g in 門ら if g['元'] and g not in 無}
            for g in 無:
                if g['先'] and 親(g['先']) not in 届く袋 and 回 < 6: 上げ[親(g['先'])] = g['段']
            if not 上げ:
                for g in 無: s.札.append(f'◇{層[g["段"]]["名"]}の{g["名"]}は、前へ出られないので省いた')
                門ら = [g for g in 門ら if g not in 無]
                for i in range(底, n):
                    L = [g for g in 門ら if g['段'] == i]
                    if L and not any(g['大手'] for g in L): L[0]['大手'] = True
                break
            for a, 段 in 上げ.items():
                L = [k for k in 組[a]]; 元札.append(f'{"・".join(k["名"] for k in L if not k["仮"]) or L[0]["名"]}を内の段{段}へ（形の上で届かない）')
                for k in L: k['段'] = 段
            s.札 = 元札; s.袋を直す(); 元札 = list(s.札)
            for l, g in zip(層, s.元門): l['門'] = g
            門 = s.門の帳(層)
            for l, g in zip(層, 門):
                if g: l['門'] = g
            面, 広 = s.層の面(n, 層)
        元札 = list(s.札)
        if 底:
            for 回 in range(8):
                s.札 = list(元札); 咎 = s.組む(面, 広, 捨, 底, 形[底], [g for g in 門ら if g['段'] > 底], 庭, 形) if 形 else s.組む(面, 広, 捨); 新 = 咎 - 捨
                if not 新: break
                捨 |= 新
        else:
            for i in range(n - 1, -1, -1): q = 一枚(shapely.set_precision(形[i], 1.0)) or 形[i]; 形[i] = q if i == n - 1 else (一枚(shapely.union(q, 形[i + 1], grid_size=1.0)) or q)
            s.形, s.門ら = 形, 門ら
        for i, 名 in sorted(捨): s.札.append(f'{層[i]["名"]}の{名}は、外から届かないので省いた')
        落 = [k['名'] for k in s.置いた if not k['仮'] and not s.形[k['段']].buffer(4).contains(Point(k['所']))]
        if 落: s.札.append('◆塀の外になった曲輪 ' + '・'.join(落))
        return s

    def 台を割る(s):
        """名のある曲輪は、その形のまま一つの段にする。残りは、もとの手で高さごとに割る"""
        形, n, 出 = s.形, len(s.形), []; 済 = np.zeros(s.H.shape, bool)
        for k in sorted(s.置いた, key=lambda k: -k['段']):
            if k['向'] == '-' and k['基'] or k['仮']: continue
            for i in range(n):
                R = 形[i].difference(形[i + 1].buffer(0.1)) if i < n - 1 else 形[i]; m = k['面'] & s.塗る(R) & ~済
                if m.sum() * S * S < 4000 or (i != k['段'] and m.sum() < k['面'].sum() * 0.5): continue
                q = 芯のかたまり(開く(m, 12), *s.番(*k['所'])); r = 輪郭(q, s.X, s.Y, 粗=9) if q.any() else None
                if r is None: continue
                r = 一枚(r.intersection(R)) if not r.within(R) else r
                if r is None or r.area < 3200: continue
                済 |= 太らす(s.塗る(r), 4); 出.append(dict(段=i, 形=点を整える(r, 24, 40), 高=float(np.percentile(s.H15[q], 58)), 名=k['名']))
        for t in super().台を割る():
            m = 開く(s.塗る(t['形']) & ~済, 14); 札, c = nd.label(m)
            for v in range(1, c + 1):
                a = 札 == v
                if a.sum() * S * S < 5200: continue
                r = 輪郭(a, s.X, s.Y, 粗=9); r = 一枚(r) if r is not None else None
                if r is None or r.area < 3500: continue
                出.append(dict(段=t['段'], 形=点を整える(r, 24, 40), 高=float(np.median(s.H15[a]))))
        return 出

    def 書く(s):
        縄 = super().書く(); 点 = 縄['点']; 帳 = s.帳
        for h in 帳['堀']:
            i = h['段']; 幅 = int(round(np.clip(h['幅'] * 2, 18, 60))); l = 縄['層'][i]; l['堀'] = {'幅': 幅, '種': h['種']}
            if h['側']:
                周 = l['周']; 側 = []
                for a, b in zip(周, 周[1:] + 周[:1]):
                    A, B = np.array(点[a], float), np.array(点[b], float); u = B - A; L = np.hypot(*u) or 1; nn = np.array([u[1], -u[0]]) / L
                    if any(nn @ s.向の(v) > 0.8 for v in h['側']): 側.append([a, b])
                if 側: l['堀']['側'] = 側
        縄['構'] = {'平': '平城'}.get('平' if s.平帳 else '', 縄['構']); 縄['別'] = 帳['別']; s.縄 = 縄; return 縄

if __name__ == '__main__':
    import time, traceback
    from PIL import Image, ImageDraw, ImageFont
    置き場, 帳, 先 = sys.argv[1:4]; T = {}
    for p in (sorted(os.path.join(帳, f) for f in os.listdir(帳) if f.endswith('.txt')) if os.path.isdir(帳) else [帳]): T.update(帳を読む(p))
    L = sys.argv[4].split(',') if len(sys.argv) > 4 and sys.argv[4] != '-' else list(T); 始, 飛 = (int(sys.argv[5]), int(sys.argv[6])) if len(sys.argv) > 6 else (0, 1); os.makedirs(先, exist_ok=True)
    for id in L[始::飛]:
        t = time.time()
        try:
            s = 実の作り手(置き場, id, T[id]); s.作る(); 縄 = s.書く(); 名所 = [{'名': k['名'].lstrip('*'), '段': k['段'], '所': [round(v) for v in k['所']], **({'仮': 1} if k['仮'] else {})} for k in s.置いた]
            json.dump(縄, open(f'{先}/{id}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); json.dump({'名': s.J['名'], '別': T[id]['別'], '曲輪': 名所, '門': [[g['段'], g['名']] for g in s.門ら], '註': T[id]['註']}, open(f'{先}/{id}.mei', 'w', encoding='utf8'), ensure_ascii=False)
            s.絵(f'{先}/{id}.jpg'); im = Image.open(f'{先}/{id}.jpg'); d = ImageDraw.Draw(im); f = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf', 20); W = im.size[0] / (s.H.shape[1] * S); R = s.J['R']
            for k in s.置いた:
                if k['仮']: continue
                x, y = (k['所'][0] + R) * W, (k['所'][1] + R) * W; d.text((x - 10 * len(k['名']), y - 10), k['名'], font=f, fill=(10, 10, 60), stroke_width=2, stroke_fill=(255, 255, 255))
            v = np.array(s.盤へ((0, -1))) * 60; d.line([(70, 110), (70 + v[0], 110 + v[1])], fill=(200, 0, 0), width=5); d.text((70 + v[0] * 1.35 - 10, 110 + v[1] * 1.35 - 10), '北', font=f, fill=(200, 0, 0), stroke_width=2, stroke_fill=(255, 255, 255)); im.save(f'{先}/{id}.jpg', quality=86)
            x0, y0, x1, y1 = s.形[0].bounds; c = ((x0 + x1) / 2, (y0 + y1) / 2); r = max(x1 - x0, y1 - y0) / 2 + 170; q = [(c[0] - r + R) * W, (c[1] - r + R) * W, (c[0] + r + R) * W, (c[1] + r + R) * W]; im2 = Image.new('RGB', (int(q[2] - q[0]), int(q[3] - q[1])), (60, 60, 60)); im2.paste(im, (-int(q[0]), -int(q[1]))); im2 = im2.resize((560, 560), Image.LANCZOS); d = ImageDraw.Draw(im2); d.rectangle([0, 0, 300, 24], fill=(255, 255, 255)); d.text((4, 2), f"{s.J['名']} {T[id]['別']} 比高{s.比高 / 2:.0f}m 幅{r * 2 / 2:.0f}m", font=f, fill=(0, 0, 0)); a = np.array([500, 500]); v = np.array(s.盤へ((0, -1))) * 34; d.line([tuple(a - v), tuple(a + v)], fill=(200, 0, 0), width=4); d.text(tuple(a + v * 1.4 - 10), '北', font=f, fill=(200, 0, 0), stroke_width=2, stroke_fill=(255, 255, 255)); os.makedirs(f'{先}/k', exist_ok=True); im2.save(f'{先}/k/{id}.jpg', quality=86)
            print(id, s.J['名'], 縄['構'], T[id]['別'], f'芯({s.芯[0]:.0f},{s.芯[1]:.0f}) 回{s.回}', (lambda g: f'大手{s.和の名(g["n"])}・盤の' + ('下' if g['n'][1] > 0.7 else '上' if g['n'][1] < -0.7 else '横') if g else '大手無し')(next((g for g in s.門ら if g['段'] == 0 and g['大手']), None)), '置いた', '/'.join(f'{v:.1f}' for v in s.広0), '広', '/'.join(f'{P.area / 1e4:.1f}' for P in s.形), '点', len(縄['点']), '台', len(縄.get('台', [])), '門', '/'.join('・'.join(g['名'] for g in s.門ら if g['段'] == i) for i in range(len(s.形))), f'{time.time() - t:.1f}s', ' '.join(s.札), flush=True)
        except Exception as e: print(id, '★', type(e).__name__, e, flush=True); traceback.print_exc()
