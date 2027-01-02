/* 全国の地図（ui/zenkoku.js と、公開の置き場の zenkoku/moto.json）。

   遊ぶ人の申し出：「全国マップですが、もう少し見やすくしたいです。街道や国、郡の境、勢力の境などが混在していて見にくいんですよね。
   あと、マップが荒いので、もう少ししっかりとリアルよりのマップに移行できませんかね？」

     一　地図の元：境の線は、郡ごとに閉じた輪になる。どの郡にも輪がある
     二　城：二百七十一の城が、どれも陸の上にある（海にも、湖の上にも無い）。決まりの所でも、印を描く所（data/shirushi.js）でも
     三　道：街道の帳（data/roads.js）の道がすべてあり、両端が城に届く。軍の居所は、進みの割のとおりに道の線の上を動く
     四　届かないとき：もとの下絵に替わり、取り直して届けば新しい地図に替わる。絵を読む仕組みの無い所では、何も取り寄せない
     五　描く：縮尺を変えても落ちない。縮尺が動いているあいだは焼き直さず、裏で焼き上げて差し替える。広い画面でも、札を取り直し続けない
     六　名：出した城の名どうしは、どの縮尺でも重ならない。自家の城の名は必ず出る
     七　町の印：城のそばの町も、印は城と重ならず、城の名に隠れない。寄るほど実際の所に近づく（前は、どの縮尺でも約九キロ離れていて、湊が沖に浮いた）

   地図の元は tests/ba/zenkoku_moto.json.gz（公開の置き場へ載せた moto.json の写し）を使う。 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
const 元の待ち = global.setTimeout; global.setTimeout = (f, ms, ...a) => 元の待ち(f, ms > 20000 ? 30 : ms, ...a);      // 三十秒おきの取り直しを、試験では待たない
const 数 = { 写す: 0, 引く: 0 }, 筆 = () => new Proxy({}, { set: () => true, get: (t, p) => (p === 'measureText' ? (x) => ({ width: String(x).length * 13 }) : p === 'drawImage' ? () => { 数.写す++; } : p === 'stroke' ? () => { 数.引く++; } : p === 'canvas' ? { width: 1, height: 1 } : () => undefined) });
dom.window.HTMLCanvasElement.prototype.getContext = function () { return this.__筆 || (this.__筆 = 筆()); };
global.Path2D = dom.window.Path2D = class { moveTo() {} lineTo() {} closePath() {} addPath() {} rect() {} arc() {} };
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { 地図を取り寄せる, 地図の報せ, 地図は整ったか, 地図は読めぬか, 地図を描く, 名を置く, 町の所ら, 印は, 城の丸, 道の上, 行く手, 引く区間, 地図の焼き: 焼き, CASTLES, TOWNS, ROADS, GUN, px, py, nodeById, initState } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
const 待つ = (ms) => new Promise((r) => 元の待ち(r, ms));
const 元 = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'ba', 'zenkoku_moto.json.gz')))), 城 = CASTLES.map((c) => ({ id: c.id, 名: c.name, x: px(c.lon), y: py(c.lat) }));

/* 所の郡。左へ伸ばした線が、いちばん近くで横切る境の、右側の郡（陸でなければ負）。境の線は「左の郡、右の郡、点…」で、下（南）へ進む線なら、西が左、東が右 */
const 所の郡 = (x, y) => {
  let 近 = -1e9, 番 = -1; for (const r of 元.境) for (let i = 2; i + 3 < r.length; i += 2) { const ay = r[i + 1], by = r[i + 3]; if ((ay > y) === (by > y)) continue; const qx = r[i] + (r[i + 2] - r[i]) * (y - ay) / (by - ay); if (qx <= x && qx > 近) { 近 = qx; 番 = by > ay ? r[1] : r[0]; } }
  return 番;
};
const 輪の内 = (r, x, y) => { let 内 = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) 内 = !内; return 内; };

(async () => {
  console.log('── 一　地図の元');
  const 端 = new Map(), 鍵 = (x, y) => `${Math.round(x * 10)},${Math.round(y * 10)}`, 悪番 = []; for (const r of 元.境) { const n = r.length, a = 鍵(r[2], r[3]), b = 鍵(r[n - 2], r[n - 1]); for (const k of [r[0], r[1]]) { if (k < 0) continue; if (!(k < GUN.length || 元.無郡[k])) 悪番.push(k); if (!端.has(k)) 端.set(k, new Map()); const m = 端.get(k); if (a !== b) { m.set(a, (m.get(a) || 0) + 1); m.set(b, (m.get(b) || 0) + 1); } } }
  確('境の線の左右の番は、どれも郡か、郡の無い土地の城', 悪番.length === 0, 悪番.slice(0, 5).join(' '));
  const 開 = [...端].filter(([, m]) => [...m.values()].some((v) => v % 2)).map(([k]) => (GUN[k] ? GUN[k].名 : 元.無郡[k])); 確('どの郡の境も、閉じた輪になる', 開.length === 0, 開.slice(0, 6).join('・'));
  const 無 = GUN.filter((q, i) => !端.has(i)).map((q) => `${q.国}${q.名}`); 確(`郡の帳の${GUN.length}郡すべてに輪がある`, 無.length === 0, 無.slice(0, 6).join('・'));

  console.log('── 二　城の所');
  const 海の城 = 城.filter((c) => 所の郡(c.x, c.y) < 0), 湖の城 = 城.filter((c) => 元.湖.some((r) => 輪の内(r, c.x, c.y)));
  確(`${城.length}の城が、どれも陸の上にある`, 海の城.length === 0, 海の城.map((c) => c.名).join('・')); 確('湖の上に立つ城は無い', 湖の城.length === 0, 湖の城.map((c) => c.名).join('・'));
  const 印所 = 城.map((c) => ({ 名: c.名, ...印は(c) })), 海の印 = 印所.filter((c) => 所の郡(c.x, c.y) < 0), 湖の印 = 印所.filter((c) => 元.湖.some((r) => 輪の内(r, c.x, c.y)));
  確('印を描く所（二十八の城は、決まりの所から移してある）でも、どれも陸の上で、湖の上に無い', 海の印.length === 0 && 湖の印.length === 0, [...海の印, ...湖の印].map((c) => c.名).join('・'));
  確('海の所は陸と出ない（調べ方の確かめ：日本海・太平洋・琵琶湖のまん中）', [[135, 37.5], [141, 32.5], [136.09, 35.29]].every(([a, b]) => 所の郡(px(a), py(b)) < 0));

  console.log('── 三　道');
  const 有 = new Map(元.道.flatMap((r) => [[r[1] + '>' + r[2], r], [r[2] + '>' + r[1], r]])); const 欠 = ROADS.filter((r) => !有.has((r.a ?? r[0]) + '>' + (r.b ?? r[1]))); 確(`街道の帳の道（${ROADS.length}本）がすべて地図にある`, 欠.length === 0, 欠.slice(0, 5).map((r) => JSON.stringify(r)).join(' '));
  let 遠 = 0, 飛 = 0, 遠名 = ''; for (const r of 元.道) { const n = r.length, a = 印は(nodeById(r[1])), b = 印は(nodeById(r[2])); const d = Math.max(Math.hypot(r[3] - a.x, r[4] - a.y), Math.hypot(r[n - 2] - b.x, r[n - 1] - b.y)); if (d > 遠) { 遠 = d; 遠名 = r[1] + '>' + r[2]; } for (let i = 3; i + 3 < n; i += 2) 飛 = Math.max(飛, r[0] === 3 ? 0 : Math.hypot(r[i + 2] - r[i], r[i + 3] - r[i + 1])); }
  {      // 同じ筋を通る道は一本だけ引く。破線どうしが重なって引かれると、互いのすき間を埋めて実線に見える
    const 道ら = 元.道.map((r) => ({ 種: r[0], ps: r.slice(3), 名: r[1] + '―' + r[2] })), 出 = 引く区間(道ら), 鍵 = (p, i) => [p[i] + '/' + p[i + 1], p[i + 2] + '/' + p[i + 3]].sort().join(','), 全 = new Set(), 引いた = new Map(), 升 = new Map(), 重 = new Map(); let 重複 = 0, 破 = 0;
    for (const r of 道ら) for (let i = 0; i + 3 < r.ps.length; i += 2) 全.add(鍵(r.ps, i));
    for (const 種 of [0, 1, 2, 3]) 道ら.forEach((r, n) => { if (r.種 !== 種) return; for (const [a, b] of 出[n]) for (let i = a; i < b; i++) {
      const k = 鍵(r.ps, i * 2); if (引いた.has(k)) 重複++; 引いた.set(k, r.名); const [ax, ay, bx, by] = r.ps.slice(i * 2, i * 2 + 4), L = Math.hypot(bx - ax, by - ay), 数 = Math.max(1, Math.ceil(L / .25)), ux = (bx - ax) / (L || 1), uy = (by - ay) / (L || 1);
      if (種) for (let q = 0; q < 数; q++) { const x = ax + (bx - ax) * (q + .5) / 数, y = ay + (by - ay) * (q + .5) / 数; 破 += L / 数; for (const s of 升.get(Math.floor(x / 4) + ',' + Math.floor(y / 4)) || []) { if (s[4] === r.名) continue; const t = Math.max(0, Math.min(s[7], (x - s[0]) * s[5] + (y - s[1]) * s[6])); if (Math.hypot(s[0] + s[5] * t - x, s[1] + s[6] * t - y) < .05 && Math.abs(ux * s[6] - uy * s[5]) < .2) { const m = r.名 + ' と ' + s[4]; 重.set(m, (重.get(m) || 0) + L / 数); break; } } }
      if (種) { const s = [ax, ay, bx, by, r.名, ux, uy, L]; for (let gx = Math.floor((Math.min(ax, bx) - .1) / 4); gx <= Math.floor((Math.max(ax, bx) + .1) / 4); gx++) for (let gy = Math.floor((Math.min(ay, by) - .1) / 4); gy <= Math.floor((Math.max(ay, by) + .1) / 4); gy++) { const k2 = gx + ',' + gy; if (!升.has(k2)) 升.set(k2, []); 升.get(k2).push(s); } }
    } });
    const 長 = [...重].sort((a, b) => b[1] - a[1]), 計 = 長.reduce((a, q) => a + q[1], 0) * .54; 確('道の線分は、どれも一度だけ引かれる（欠けも、重ねて引く所も無い）', !重複 && 引いた.size === 全.size, `線分 ${全.size}・重ねて引いた ${重複}・欠け ${全.size - 引いた.size}`);
    確('破線の道どうしが重なって、実線に見える所が無い（一組で三キロまで・合わせて破線の道の百分の一まで）', 計 < 破 * .54 * .01 && (!長.length || 長[0][1] * .54 < 3), `合わせて ${計.toFixed(0)}km／破線の道 ${(破 * .54).toFixed(0)}km　いちばん長い組 ${長.length ? 長[0][0] + ' ' + (長[0][1] * .54).toFixed(1) + 'km' : '無し'}`);
  }
  確('道の両端は、城の印に届く（ずれ二歩の内）', 遠 <= 2, `いちばん遠い端 ${遠.toFixed(2)}（${遠名}）`);

  console.log('── 四　届かないとき・届いたとき');
  let 報 = 0, 絵の数 = 0; 地図の報せ(() => { 報++; }); delete global.Image; delete dom.window.Image; let 取 = 0; global.fetch = async () => { 取++; throw new Error('つながらない'); };
  地図を取り寄せる(); await 待つ(20); 確('絵を読む仕組みの無い所では、取り寄せない', 取 === 0 && !地図は読めぬか() && !地図は整ったか());
  global.Image = dom.window.Image = class { constructor() { this.width = this.height = 512; 絵の数++; } set src(v) { 元の待ち(() => this.onload && this.onload(), 1); } decode() { return Promise.resolve(); } };
  地図を取り寄せる(); 元の待ち(() => { global.fetch = async () => ({ ok: true, json: async () => 元 }); }, 15); await 待つ(12); 確('届かなければ「読めない」とし、画面へ知らせる（もとの下絵に替わる）', 地図は読めぬか() && 報 > 0 && 取 >= 1);
  await 待つ(260); 確('取り直して届けば、新しい地図に替わる', 地図は整ったか() && !地図は読めぬか());

  console.log('── 五　描く');
  const s = initState('oda'), ctx = 筆(); const 描 = (x, y, 寄, W = 390, Hh = 800) => 地図を描く(ctx, { x, y, s: 寄 }, W, Hh, 2, s), 居 = s.castles.find((c) => c.faction === 'oda');
  描(居.x, 居.y, 2.4); const 回 = 焼き.回; 確('初めの一枚は、その場で焼く', 回 === 1 && !!焼き.い && 焼き.い.s === 2.4);
  for (let i = 1; i <= 10; i++) { 描(居.x + i, 居.y, 2.4 * 0.95 ** i); } 確('縮尺が動いているあいだは焼き直さず、前の控えを貼る', 焼き.回 === 回 && 焼き.い.s === 2.4); await 待つ(600); 確('止まると、裏で焼き上げて差し替える', 焼き.回 === 回 + 1 && Math.abs(焼き.い.s - 2.4 * 0.95 ** 10) < 1e-9 && !焼き.下, `焼いた数 ${焼き.回}`);
  let 誤 = ''; try { for (const 寄 of [0.28, 0.5, 0.8, 1.2, 2, 3.2, 4.5, 7, 12]) { 描(居.x, 居.y, 寄); await 待つ(120); } } catch (e) { 誤 = e.message; } await 待つ(500); 確('全国の眺めから十二倍まで、落ちずに描ける', !誤 && 焼き.い.s === 12, 誤);
  for (let i = 0; i < 4; i++) { 描(2100, 1900, 1.3, 2560, 1440); await 待つ(450); } const 先 = 絵の数; for (let i = 0; i < 4; i++) { 描(2100 + i * 60, 1900, 1.3, 2560, 1440); await 待つ(350); 描(2100, 1900, 1.3, 2560, 1440); await 待つ(350); } 確('広い画面でも、使っている札を捨てて取り直し続けることはない', 絵の数 - 先 < 25, `${先}枚のあと、さらに${絵の数 - 先}枚`);
  地図の報せ(null); 確('画面を離れると、控えを捨てる（別の盤の家の色を残さない）', 焼き.い === null && 焼き.下 === null);
  const r = ROADS.map((q) => 元.道.find((z) => z[1] === (q.a ?? q[0]) && z[2] === (q.b ?? q[1]))).find((z) => z && z[0] === 0 && z.length > 20), A = 印は(nodeById(r[1])), B = 印は(nodeById(r[2])), 始 = 道の上(r[1], r[2], 0), 中 = 道の上(r[1], r[2], .5), 終 = 道の上(r[1], r[2], 1), 逆 = 道の上(r[2], r[1], .5); const 離 = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  確('軍の居所は、道の端から端までを進みの割で動く（逆向きも同じ線）', 離(始, A) < 2 && 離(終, B) < 2 && 離(中, 逆) < .5, `${r[1]}→${r[2]}`); const 手 = 行く手([r[1], r[2]], .5, nodeById), 末 = 手[手.length - 1]; 確('行く手の線は、行き先の城で終わる', Math.hypot(末[0] - B.x, 末[1] - B.y) < 2);

  console.log('── 六　名の置き場');
  for (const [寄, W, Hh] of [[0.55, 1280, 720], [0.9, 390, 800], [1.5, 1280, 720], [2.4, 390, 800], [5, 390, 800]]) {
    const X = (c) => (c.x - 居.x) * 寄 + W / 2, Y = (c) => (c.y - 居.y) * 寄 + Hh / 2, 自 = (c) => c.faction === 'oda', 城ら = s.castles.map((c) => ({ c, x: X(c), y: Y(c), 大: 7, 兵: '1,234' }));
    const 名 = 名を置く(ctx, { 城ら, 町ら: [], 重み: (c) => (自(c) ? 1e7 : 0) + c.koku, 必: 自, 城字: '600 14px sans-serif', 城高: 13, 町字: '11px sans-serif', 兵字: '11px sans-serif', 兵出す: 寄 > 1.05, 町出す: false, 枠外: (x, y) => x > -40 && y > -40 && x < W + 40 && y < Hh + 40, 国を: null });
    const 札 = [...名.城].map(([id, n]) => ({ id, r: n[3] })), 重 = []; for (let i = 0; i < 札.length; i++) for (let j = i + 1; j < 札.length; j++) { const a = 札[i].r, b = 札[j].r; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3] && !(自(s.castles.find((c) => c.id === 札[i].id)) && 自(s.castles.find((c) => c.id === 札[j].id)))) 重.push(札[i].id + '×' + 札[j].id); }
    const 見える自 = s.castles.filter((c) => 自(c) && X(c) > 0 && Y(c) > 0 && X(c) < W && Y(c) < Hh); 確(`縮尺${寄}（${W}×${Hh}）：出した${札.length}の城の名は重ならず、自家の城の名は必ず出る`, 札.length > 3 && 重.length === 0 && 見える自.every((c) => 名.城.has(c.id)), 重.slice(0, 4).join(' '));
  }
  {
    const 寄 = 2.4, W = 1280, Hh = 720, X = (c) => (c.x - 居.x) * 寄 + W / 2, Y = (c) => (c.y - 居.y) * 寄 + Hh / 2, 見 = s.castles.filter((c) => X(c) > 60 && Y(c) > 40 && X(c) < W - 90 && Y(c) < Hh - 40);
    const 当 = (r, q) => r[0] < q[2] && q[0] < r[2] && r[1] < q[3] && q[1] < r[3], 幅 = (t, 高) => [...String(t)].reduce((a, ch) => a + (/[ -~]/.test(ch) ? .56 : 1), 0) * 高;
    const 城ら = s.castles.map((c) => ({ c, x: X(c), y: Y(c), 大: 城の丸(c, 寄), 兵: '1,234', 札: c.koku % 3 < 1 })), 渡 = (外) => ({ 城ら, 町ら: [], 重み: (c) => c.koku, 必: () => false, 城字: '600 15px sans-serif', 城高: 15, 町字: '11px sans-serif', 兵字: '11px sans-serif', 兵出す: true, 町出す: true, 軍は必ず: true, 枠外: (x, y) => x > -40 && y > -40 && x < W + 40 && y < Hh + 40, 国を: null, ...外 });
    const 軍ら = 見.filter((_, i) => i % 3 === 0).map((c, i) => ({ 番: 'a' + i, x: X(c), y: Y(c), 大: 城の丸(c, 寄), 城: c.id, 自: i % 9 === 0, 字: '軍 3,641' })); for (let i = 0; i < 12; i++) 軍ら.push({ 番: 'm' + i, x: 90 + i * 95, y: 80 + (i * 53) % 560, 大: 11, 城: null, 自: false, 字: '2,480' });
    const 前 = 名を置く(ctx, 渡({})), 名 = 名を置く(ctx, 渡({ 軍ら })), 印 = 城ら.filter((q) => 見.includes(q.c)).map((q) => [q.c.id, [q.x - q.大, q.y - q.大, q.x + q.大, q.y + q.大]]);
    const 札ら = [...名.軍].map(([k, n]) => [k, n[3]]), 城名 = [...名.城].map(([k, n]) => [k, n[3]]), 重 = 札ら.filter(([k, r]) => 城名.some(([, q]) => 当(r, q)) || 印.some(([, q]) => 当(r, q)) || 札ら.some(([m, q]) => m !== k && 当(r, q)));
    確(`軍の兵数（${軍ら.length}か所）は、どれも出る。城の名・城の印・ほかの軍の兵数と重なるのは一割まで`, 名.軍.size === 軍ら.length && 重.length <= 軍ら.length * .1, `重なる ${重.length}`);
    確('軍の兵数を置いても、城の名の数はほとんど減らない（減るのは、道の上の軍の印のそばだけ）', 名.城.size >= 前.城.size - 6, `${前.城.size}→${名.城.size}`);
    const 兵 = [...名.兵].map(([k, [x, y, 揃]]) => { const w = 幅('1,234', 11); return [k, 揃 === 'left' ? [x, y - 9, x + w, y + 1] : [x - w, y - 9, x, y + 1]]; }); 確('城の兵数は、軍の兵数・城の名・間柄の印と重ならない', 兵.every(([k, r]) => !札ら.some(([, q]) => 当(r, q)) && !城名.some(([, q]) => 当(r, q)) && !城ら.some((q) => q.札 && 当(r, [q.x + q.大 + .2, q.y + q.大 - 1, q.x + q.大 + 9.6, q.y + q.大 + 8.2]))), `兵数 ${兵.length}`);
    const 自 = { ...渡({ 軍ら: 軍ら.slice(0, 1).map((a) => ({ ...a, 自: true })), 必: (c) => c.id === 見[0].id }) }, 名自 = 名を置く(ctx, 自); 確('自家の城の名と、その城を出た軍の兵数は、両方とも出て、互いに重ならない', 名自.城.has(見[0].id) && 名自.軍.size === 1 && !当(名自.城.get(見[0].id)[3], [...名自.軍.values()][0][3]));
    const 引 = 名を置く(ctx, 渡({ 軍ら: 見.map((c, i) => ({ 番: 'h' + i, x: X(c), y: Y(c), 大: 城の丸(c, 寄), 城: c.id, 自: i % 9 === 0, 字: '軍 3,641' })), 軍は必ず: false })), 引札 = [...引.軍].map(([k, n]) => [k, n[3]]); 確('中くらいの縮尺では、よその軍の兵数は空きのある所だけに出す。自家の軍の兵数は必ず出す', 見.every((_, i) => i % 9 || 引.軍.has('h' + i)) && 引札.every(([k, r]) => +k.slice(1) % 9 === 0 || !引札.some(([m, q]) => m !== k && 当(r, q))), `出た ${引.軍.size}／${見.length}`);
    let 国数 = [0, 0]; [true, false].forEach((城出す, i) => { const 遠 = .3, X2 = (c) => (c.x - 1850) * 遠 + 195, Y2 = (c) => (c.y - 1950) * 遠 + 400; 名を置く(ctx, 渡({ 城出す, 兵出す: false, 町出す: false, 城字: '600 12px sans-serif', 城高: 12, 重み: (c) => c.koku + (c.id === 'nagoya' ? 1e7 : 0) + (c.koku > 30000 ? 1e6 : 0), 城ら: s.castles.map((c) => ({ c, x: X2(c), y: Y2(c), 大: 城の丸(c, 遠), 兵: '' })), 国を: (空くか, 取る) => { for (const c of s.castles.filter((_, k) => k % 4 === 0)) { const r = [X2(c) - 14, Y2(c) - 22, X2(c) + 14, Y2(c) - 9]; if (空くか(r)) { 国数[i] += 1; 取る(r); } } } })); }); 確('城の名を書かない眺め（全体図）では、城の名の場所を取らない。国の名が出る', 国数[1] > 国数[0], `${国数[0]}→${国数[1]}`);
  }

  console.log('── 七　町の印');
  const 実 = TOWNS.map((t) => ({ t, x: px(t.lon), y: py(t.lat) })), 里 = 22 / 3700 * 111.3 * Math.cos(35.5 * Math.PI / 180) * .5 + 21.8 / 3900 * 111 * .5, 前の = new Map();
  for (const 寄 of [2, 2.6, 3.4, 4.5, 6]) {
    const 所 = 町の所ら(s.castles, TOWNS, 寄), 城重 = [], 町重 = []; let 最 = 0; const L = 実.map((q) => ({ ...q, ...所.get(q.t.id), x0: q.x, y0: q.y }));
    L.forEach((a, i) => { for (const c of s.castles) if (Math.hypot(a.x - 印は(c).x, a.y - 印は(c).y) * 寄 < 城の丸(c, 寄) + 7) 城重.push(a.t.name + '×' + c.name); for (let j = 0; j < i; j++) if (Math.hypot(a.x - L[j].x, a.y - L[j].y) * 寄 < 12) 町重.push(a.t.name + '×' + L[j].t.name); 最 = Math.max(最, Math.hypot(a.x - a.x0, a.y - a.y0) * 里); });
    確(`縮尺${寄}：町の印は、城とも町どうしとも重ならない`, 城重.length === 0 && 町重.length === 0, [...城重, ...町重].slice(0, 4).join(' ')); 前の.set(寄, 最);
    const W = 1280, Hh = 720, X = (q) => (q.x - 2050) * 寄 + W / 2, Y = (q) => (q.y - 1950) * 寄 + Hh / 2, 内 = (x, y) => x > 0 && y > 0 && x < W && y < Hh; const 名 = 名を置く(ctx, { 城ら: s.castles.map((c) => ({ c, x: X(印は(c)), y: Y(印は(c)), 大: 城の丸(c, 寄), 兵: '1,234' })), 町ら: L.map((q) => ({ id: q.t.id, 名: q.t.name, x: X(q), y: Y(q), r: 4.6 })), 重み: (c) => c.koku, 必: () => false, 城字: '600 15px sans-serif', 城高: 15, 町字: '11.5px sans-serif', 兵字: '11px sans-serif', 兵出す: true, 町出す: true, 枠外: 内, 国を: null });
    const 隠 = L.filter((q) => 内(X(q), Y(q)) && [...名.城.values()].some(([, , , r]) => r[0] < X(q) + 5 && r[2] > X(q) - 5 && r[1] < Y(q) + 5 && r[3] > Y(q) - 5)); 確(`縮尺${寄}：町の印は、城の名に隠れない`, 隠.length === 0, 隠.map((q) => q.t.name).slice(0, 4).join('・'));
  }
  確('寄るほど、実際の所に近づく（縮尺六では、いちばん離れた町でも二キロ半の内）', 前の.get(6) < 2.5 && 前の.get(6) < 前の.get(2), [...前の].map(([a, b]) => `${a}倍 ${b.toFixed(1)}キロ`).join('　'));
  const 海の町 = 実.filter((q) => !['港', '水軍衆'].includes(q.t.kind) && 所の郡(q.x, q.y) < 0 && !元.湖.some((r) => 輪の内(r, q.x, q.y))).filter((q) => { for (let k = 0; k < 16; k++) if (所の郡(q.x + Math.cos(k * Math.PI / 8) * 1.8, q.y + Math.sin(k * Math.PI / 8) * 1.8) >= 0) return false; return true; }); 確('湊と水軍衆のほかの町は、岸から一キロより沖に無い', 海の町.length === 0, 海の町.map((q) => q.t.name).join('・'));
  console.log('\nエラー: ' + (咎.length ? 咎.join(' / ') : 'なし')); process.exit(咎.length ? 1 : 0);
})().catch((e) => { console.log('しくじり', e.stack || e.message); console.log('\nエラー: しくじり'); process.exit(1); });
