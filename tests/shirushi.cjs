/* 城の印を描く所（data/shirushi.js・ui/zenkoku.js 印は）。

   遊ぶ人の申し出：「城の印と本編の守兵の数、どちらも直してください」。二十八の城は、決まりの所（data/castles.js の緯度・経度。道のり・行軍の月数・合戦の土地は
   これで数える）が、実際の城跡から五キロより離れていた。そこで、新しい全国の地図に描く所だけを城跡の所へ移し、決まりの所は動かさない。

     一　帳：二十八の城だけ。決まりの所から五キロより離れ、十八キロまで。決まりの所そのもの（道のりの元・盤の城の所）は、城の帳のまま
     二　地図：その城を本拠にする家で始めると、城跡の所が真ん中に来る。城の名も城跡の所のそばに書かれ、もとの所には書かれない
     三　押す：城跡の所を押すとその城が開き、もとの所を押しても開かない。「本拠」の釦も城跡の所へ飛ぶ
     四　軍：その城に居る軍・その城から出る軍の兵数は、城跡の所から道に沿って動く。道の上の軍を押すと、その軍の帳が開く
     五　大名を選ぶ画面：城跡の所を押すと、その城の家が選ばれる（もとの所のままなら、隣の家が選ばれる所で確かめる）
     六　取り寄せられないとき：もとの粗い下絵では、これまでの所に描き、これまでの所で当たる（別に立てて確かめる） */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), 古 = process.argv[2] === '古';
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
const 元の待ち = global.setTimeout; let コマ番 = 0; const コマら = new Map();
global.requestAnimationFrame = dom.window.requestAnimationFrame = (f) => { const n = ++コマ番; コマら.set(n, 元の待ち(() => { コマら.delete(n); f(performance.now()); }, 16)); return n; };
global.cancelAnimationFrame = dom.window.cancelAnimationFrame = (n) => { clearTimeout(コマら.get(n)); コマら.delete(n); };
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
/* 描き手の張りぼて。書いた字と所を控える */
const 字帳 = [];
dom.window.HTMLCanvasElement.prototype.getContext = function () {
  if (this.__筆) return this.__筆; const cv = this, 台 = { textAlign: 'left', textBaseline: 'alphabetic', font: '' };
  return (this.__筆 = new Proxy(台, { set: (t, p, v) => { t[p] = v; return true; }, get: (t, p) => {
    if (p === 'measureText') return (v) => ({ width: String(v).length * 11 }); if (p === 'canvas') return cv; if (p === 'fillText') return (v, x, y) => 字帳.push({ 文: String(v), x, y });
    if (p === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }); if (p in t) return t[p]; return () => ({ addColorStop: () => {} });
  } }));
};
const W = 390, Hh = 844; Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() { return W; } }); Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return Hh; } });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { const w = this.tagName === 'CANVAS' && this.width ? this.width : W, h = this.tagName === 'CANVAS' && this.height ? this.height : Hh, 半 = this.closest && this.closest('.mapwrap') ? 1 : 0; return 半 || this.tagName !== 'CANVAS' ? { left: 0, top: 0, width: W, height: Hh, right: W, bottom: Hh } : { left: 0, top: 0, width: w, height: h, right: w, bottom: h }; };
const 元 = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'ba', 'zenkoku_moto.json.gz'))));
global.Path2D = dom.window.Path2D = class { moveTo() {} lineTo() {} closePath() {} addPath() {} rect() {} arc() {} };
global.Image = dom.window.Image = class { constructor() { this.width = this.height = 512; } set src(v) { 元の待ち(() => this.onload && this.onload(), 1); } decode() { return Promise.resolve(); } };
global.fetch = dom.window.fetch = async (u) => { if (古 || !String(u).includes('moto.json')) throw new Error('試験では取り寄せない'); return { ok: true, json: async () => 元 }; };
const 落 = []; console.error = (...a) => 落.push(String(a[0]).slice(0, 300));
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { React, createRoot, act, initState, MapScreen, DaimyoSelect, 印は, 印の所, CASTLES, FACTIONS, px, py, nodeById, 地図は整ったか, 地図は読めぬか } = H;

const MAPW = 3700, MAPH = 3900, GENERALS = initState('oda').generals;
const 咎 = []; const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
const 待つ = (ms) => act(async () => { await new Promise((r) => 元の待ち(r, ms)); });
const 帳 = new Map(CASTLES.map((c) => [c.id, c])), 元所 = (id) => ({ x: px(帳.get(id).lon), y: py(帳.get(id).lat) }), 新所 = (id) => 印は({ id, ...元所(id) }), 離 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const 里 = (a, b) => { const r = Math.PI / 180, h = Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };      // 二つの所の隔たり（キロ）
/* 本拠が二十八城のどれかである家（その家で始めて確かめる）。もとの所から遠い順 */
const 本拠の家 = Object.keys(印の所).map((id) => ({ id, 家: 帳.get(id).faction })).filter(({ id, 家 }) => GENERALS.some((q) => q.lord && q.faction === 家 && q.at === id)).sort((a, b) => 離(新所(b.id), 元所(b.id)) - 離(新所(a.id), 元所(a.id)));

const 立てる = async (家, 手 = (g) => g) => {
  const g = 手(initState(家)); g.started = true; let 盤 = g; document.body.innerHTML = '<div id="r"></div>'; const root = createRoot(document.getElementById('r')), 出す = () => root.render(React.createElement(MapScreen, { g: 盤, setG: (f) => { 盤 = typeof f === 'function' ? f(盤) : f; }, terrain: {}, land: false, onSave: () => {}, saves: [], onTitle: () => {} }));
  字帳.length = 0; await act(async () => { 出す(); }); for (let i = 0; i < 8; i++) await 待つ(50); const cv = document.querySelector('.mapwrap canvas');
  const 押す = async (q) => { const [x, y] = window.__地図.画面(q.x, q.y); await act(async () => { for (const t of ['mousedown', 'mouseup']) cv.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y })); }); await 待つ(30); return document.body.textContent.replace(/\s+/g, ' '); };
  const 閉じる = async () => { const b = [...document.querySelectorAll('button,.btn,.mbtn')].find((x) => /戻る|閉じる/.test(x.textContent)); if (b) { await act(async () => { for (const t of ['mousedown', 'mouseup', 'click']) b.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true })); }); await 待つ(30); } };
  const 釦 = async (re) => { const b = [...document.querySelectorAll('.mbtn,button')].find((x) => re.test(x.textContent)); await act(async () => { for (const t of ['mousedown', 'mouseup', 'click']) b.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true })); }); await 待つ(120); };
  const 名の所 = (名) => 字帳.filter((r) => r.文 === 名).map((r) => { const v = window.__地図.見; return { x: (r.x - W / 2) / v.s + v.x, y: (r.y - Hh / 2) / v.s + v.y }; });
  return { 盤: () => 盤, 押す, 閉じる, 釦, 名の所, 去る: () => act(async () => { root.render(null); }) };
};
const 開いた = (文, 名) => 文.includes(名) && /城主/.test(文);

(async () => {
  if (古) {      // もとの粗い下絵（新しい地図を取り寄せられなかったとき）
    const { id, 家 } = 本拠の家[0], 城 = 帳.get(id), m = await 立てる(家); 確('新しい地図が無いときは、もとの下絵になる', 地図は読めぬか() && !地図は整ったか());
    字帳.length = 0; await m.釦(/本拠/); const w = window.__地図.見; 確('「本拠」の釦は、これまでの所へ飛ぶ', 離(w, 元所(id)) < 1, 城.name); const L = m.名の所(城.name); 確('城の名は、これまでの所のそばに書かれる', L.length > 0 && L.every((q) => 離(q, 元所(id)) * w.s < 40), `${L.length}度`);
    確('これまでの所を押すと、その城が開く', 開いた(await m.押す(元所(id)), 城.name)); await m.去る(); console.log('\nエラー: ' + (咎.length ? 咎.join(' / ') : 'なし')); process.exit(咎.length ? 1 : 0);
  }
  console.log('── 一　帳');
  {
    const ids = Object.keys(印の所), 隔 = ids.map((id) => [id, 里([帳.get(id) ? 帳.get(id).lon : 0, 帳.get(id) ? 帳.get(id).lat : 0], 印の所[id])]).sort((a, b) => a[1] - b[1]);
    確('二十八の城だけで、どれも城の帳にある', ids.length === 28 && ids.every((id) => 帳.has(id)), `${ids.length}城`); 確('決まりの所から五キロより離れた城だけで、遠くても十八キロまで', 隔[0][1] > 5 && 隔[隔.length - 1][1] < 18, `${隔[0][1].toFixed(1)}〜${隔[隔.length - 1][1].toFixed(1)}キロ`);
    const s = initState('oda'), 動 = CASTLES.filter((c) => { const n = nodeById(c.id), k = s.castles.find((q) => q.id === c.id); return n.x !== px(c.lon) || n.y !== py(c.lat) || k.x !== px(c.lon) || k.y !== py(c.lat); }); 確('道のりの元と、盤の城の所は、城の帳の緯度・経度のまま（動かしていない）', 動.length === 0, 動.map((c) => c.name).join('・'));
    const 外 = CASTLES.filter((c) => !印の所[c.id] && 離(新所(c.id), 元所(c.id)) > 0); 確('ほかの二百四十三城の印は、これまでの所のまま', 外.length === 0 && CASTLES.length - ids.length === 243); let 近 = [1e9, '']; for (const a of ids) for (const c of CASTLES) if (c.id !== a) { const d = 離(新所(a), 新所(c.id)); if (d < 近[0]) 近 = [d, `${帳.get(a).name}と${c.name}`]; } 確('移した印は、ほかの城の印から三キロより離れている', 近[0] * .58 > 3, `いちばん近い ${近[1]} ${(近[0] * .58).toFixed(1)}キロ`);
  }

  console.log('── 二　地図　三　押す'); 確('本拠を移した家がある', 本拠の家.length >= 8, 本拠の家.map(({ id }) => 帳.get(id).name).join('・'));
  for (const { id, 家 } of 本拠の家.slice(0, 4)) {
    const 城 = 帳.get(id), m = await 立てる(家), v = window.__地図.見, 新 = 新所(id), 前 = 元所(id); 確(`${城.name}：新しい地図で、城跡の所を真ん中にして始まる`, 地図は整ったか() && 離(v, 新) < 1, `${FACTIONS[家].name}　ずれ ${離(v, 新).toFixed(2)}`);
    const L = m.名の所(城.name); 確(`${城.name}：城の名は城跡の所のそばに書かれ、もとの所には書かれない`, L.length > 0 && L.every((q) => 離(q, 新) * v.s < 75 && 離(q, 新) < 離(q, 前)), `${L.length}度　遠くて ${Math.max(...L.map((q) => 離(q, 新) * v.s)).toFixed(0)}画素`);
    const 隣 = 盤の隣(前, id, v.s); if (!隣) 確(`${城.name}：もとの所を押しても、その城は開かない`, !開いた(await m.押す(前), 城.name)); await m.閉じる(); 確(`${城.name}：城跡の所を押すと、その城が開く`, 開いた(await m.押す(新), 城.name)); await m.閉じる();
    await m.釦(/全体図/); await m.釦(/本拠/); 確(`${城.name}：「本拠」の釦で、城跡の所へ飛ぶ`, 離(window.__地図.見, 新) < 1); await m.去る();
  }

  console.log('── 四　軍');
  {
    const { id, 家 } = 本拠の家.find(({ id }) => 元.道.some((r) => r[0] !== 3 && r[1] === id)), 道 = 元.道.find((r) => r[0] !== 3 && r[1] === id), 先 = 道[2], 将 = GENERALS.find((q) => q.faction === 家), 軍 = (番, prog, men) => ({ id: 番, faction: 家, from: id, target: 先, path: [id, 先], prog, men, food: 100, generals: [将.id], lead: 将.id, months: 1, 在陣: false });
    const m = await 立てる(家, (g) => ({ ...g, armies: [軍('a1', 0, 1234), 軍('a2', .5, 2345)] })), v = window.__地図.見, 新 = 新所(id), P = []; for (let i = 3; i < 道.length; i += 2) P.push({ x: 道[i], y: 道[i + 1] });
    確('道の端は、城跡の所に付いている', 離(P[0], 新) < 2, `${帳.get(id).name}→${帳.get(先).name}　ずれ ${離(P[0], 新).toFixed(2)}`); const 出 = 字帳.filter((r) => r.文 === '軍 1,234').map((r) => ({ x: (r.x - W / 2) / v.s + v.x, y: (r.y - Hh / 2) / v.s + v.y })); 確('城を出たばかりの軍の兵数は、城跡の印のそばに出る', 出.length > 0 && 出.every((q) => 離(q, 新) * v.s < 75), `${出.length}度`);
    const 中 = H.道の上(id, 先, .5), 文 = await m.押す(中); 確('道の半ばの軍を、線の上で押すと、その軍の帳が開く', 文.includes('2,345') && !開いた(文, '城主'), ''); await m.去る();
  }

  console.log('── 五　大名を選ぶ画面');
  {
    document.body.innerHTML = '<div id="r"></div>'; const root = createRoot(document.getElementById('r')); await act(async () => { root.render(React.createElement(DaimyoSelect, { land: false, onBack: () => {}, onPick: () => {} })); }); for (let i = 0; i < 6; i++) await 待つ(50);
    const cv = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0], k = cv.width / MAPW, 近い = (q, 所) => CASTLES.reduce((a, c) => { const d = 離(所(c.id), q); return d < a[1] ? [c, d] : a; }, [null, 1e9])[0];
    const L = Object.keys(印の所).filter((id) => 近い(新所(id), 元所).faction !== 帳.get(id).faction && 近い(新所(id), 新所).id === id); 確('もとの所のままなら隣の家が選ばれてしまう城がある', L.length >= 2, L.map((id) => `${帳.get(id).name}（前は${FACTIONS[近い(新所(id), 元所).faction].name}）`).join('・')); let 悪 = [];
    for (const id of L) { const q = 新所(id), x = (q.x - MAPW / 2) * k + cv.width / 2, y = (q.y - MAPH / 2) * k + cv.height / 2; await act(async () => { for (const t of ['mousedown', 'mouseup']) cv.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y })); }); await 待つ(30); const 名 = FACTIONS[帳.get(id).faction].name, 開 = [...document.querySelectorAll('*')].some((e) => e.children.length < 40 && /拠点/.test(e.textContent) && e.textContent.includes(名)); if (!開) 悪.push(`${帳.get(id).name}→${名}`); }
    確('城跡の所を押すと、その城の家が選ばれる', 悪.length === 0, 悪.join('・')); await act(async () => { root.render(null); });
  }

  console.log('── 六　取り寄せられないとき');
  { const r = require('child_process').spawnSync(process.execPath, [__filename, '古'], { encoding: 'utf8', env: process.env }); console.log(r.stdout.split('\n').filter((l) => /^ {2}[○★]/.test(l)).join('\n')); 確('もとの下絵では、これまでの所のまま', r.status === 0 && /エラー: なし/.test(r.stdout), r.status === 0 ? '' : (r.stdout + r.stderr).slice(-400)); }
  確('描いているあいだに落ちていない', 落.length === 0, 落[0] || '');
  console.log('\nエラー: ' + (咎.length ? 咎.join(' / ') : 'なし')); process.exit(咎.length ? 1 : 0);
})().catch((e) => { console.log('しくじり', e.stack || e.message); console.log('\nエラー: しくじり'); process.exit(1); });
/* もとの所のすぐそば（押して当たる広さ）に、ほかの城か町があるか */
function 盤の隣(前, id, s) { return CASTLES.some((c) => c.id !== id && 離(新所(c.id), 前) < 30 / s) || H.TOWNS.some((t) => Math.hypot(px(t.lon) - 前.x, py(t.lat) - 前.y) < 30 / s); }
