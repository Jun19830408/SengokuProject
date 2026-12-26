/* 名のある古戦場を通る街道の戦では、見出しに戦場の名を出す（ui/MapScreen.jsx setBattle の 古戦場・ui/Shutsujin.jsx・ui/BattleScreen.jsx）。

   街道の戦場（battle/jitsu/michiba.js）のうち、三方ヶ原・川中島・関ヶ原など名のある古戦場のそばを通る街道は、その古戦場の
   土地を盤にしている。ところが見出しには攻め先の城の名しか出ず、どこで戦っているのかが分からなかった。遊ぶ人に
   「見出しに戦場の名を出すか」を尋ね、答えは「出す」であった。

     一　出陣前の画面：見出しは戦場の名。その下に、どの城とどの城を結ぶ街道かを小さく添える。名の無い街道はこれまでどおり
     二　合戦の画面の上の帯：「三方ヶ原の野戦」。括弧の添え書き（川中島（八幡原））は省く。名の無い街道はこれまでどおり
     三　全体の地図の野戦が、戦場の元にある名（所）を渡す */
const path = require('path'), fs = require('fs');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
let rafMap = new Map(), rafId = 0;
global.requestAnimationFrame = (cb) => { rafId++; rafMap.set(rafId, cb); return rafId; };
global.cancelAnimationFrame = (id) => rafMap.delete(id);
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
const ctxStub = new Proxy({}, { get: (t, p) => {
  if (p === 'measureText') return () => ({ width: 30 });
  if (p === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  return () => ({ addColorStop: () => {} });
} });
dom.window.HTMLCanvasElement.prototype.getContext = () => ctxStub;
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() { return 430; } });
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return 830; } });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 430, height: 830, right: 430, bottom: 830 }; };
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 180));
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, React, BattleScreen, 出陣前の問い } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 0x2468;
Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

(async () => {
  const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 8)); }); };
  const 盤 = () => {
    H.setBattleMap(null); H.setFieldSeed('midashi', 'y'); H.layoutField(4000, 4);
    const W = H.FIELD.w, Hh = H.FIELD.h, 将 = (i) => ({ id: `g${i}`, name: `将${i}`, lead: 65, valor: 65, wit: 58, gov: 55, retinue: 400, retTrain: 70, unity: 62 });
    const P = [0, 1].map((k) => H.makeCorps('P', 将(k), 0, 800, 75, 75, W * (0.35 + k * 0.3), Hh * 0.84, -Math.PI / 2, '#2F5D8C'));
    const E = [0, 1].map((k) => H.makeCorps('E', 将(10 + k), 0, 800, 75, 75, W * (0.35 + k * 0.3), Hh * 0.16, Math.PI / 2, '#B0483C'));
    for (const c of [...P, ...E]) { c.formation = '横陣'; H.placeSquads(c, true); }
    const b = H.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 'deploy'; b.dusk = 1100; b.face = 'S'; b.myFar = false; return b;
  };
  const 素 = () => ({ b: 盤(), pName: '織田家', eName: '武田家', pColor: '#2F5D8C', eColor: '#B0483C', place: '浜松城', mode: 'clash', 攻め手: true });
  const 描く = async (部, 渡) => { const root = createRoot(document.getElementById('r')); await act(async () => { root.render(React.createElement(部, 渡)); }); await flush(); const 文 = document.body.textContent.replace(/\s+/g, ' '), 頭 = [...document.querySelectorAll('.mn')].map((x) => x.textContent); await act(async () => { root.unmount(); }); return { 文, 頭 }; };

  console.log('── 一　出陣前の画面');
  const 問 = (添) => 描く(出陣前の問い, { ctx: { ...素(), ...添 }, onSelf: () => {}, onDelegate: () => {}, 出典: null });
  const 甲 = await 問({ 古戦場: '三方ヶ原', 街道の両端: ['浜松城', '長篠城'] });
  確('見出しは戦場の名', 甲.頭[0] === '三方ヶ原', 甲.頭[0]);
  確('どの城とどの城を結ぶ街道かを添える', 甲.文.includes('浜松城と長篠城を結ぶ街道'), 甲.文.slice(0, 60));
  const 乙 = await 問({});
  確('名の無い街道では、これまでどおり城の名', 乙.頭[0] === '浜松城' && !乙.文.includes('結ぶ街道'), 乙.頭[0]);

  console.log('── 二　合戦の画面の上の帯');
  const 戦 = (添) => 描く(BattleScreen, { ctx: { ...素(), ...添 }, land: false, onEnd: () => {} });
  const 丙 = await 戦({ 古戦場: '川中島（八幡原）', 街道の両端: ['海津城', '春日山城'] });
  確('「川中島の野戦」と出る（括弧の添え書きは省く）', 丙.文.includes('川中島の野戦') && !丙.文.includes('八幡原'), (丙.文.match(/.{0,12}の野戦.{0,6}/) || ['なし'])[0]);
  const 丁 = await 戦({});
  確('名の無い街道では、これまでどおり「浜松城の野戦」', 丁.文.includes('浜松城の野戦'), (丁.文.match(/.{0,12}の野戦.{0,6}/) || ['なし'])[0]);

  console.log('── 三　全体の地図の野戦が、戦場の名を渡す');
  const 図 = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui', 'MapScreen.jsx'), 'utf8');
  確('戦場の元に名（所）があるときだけ、名と街道の両端を渡す', /場の元 && 場の元\.所 \? \{ 古戦場: 場の元\.所, 街道の両端: \[場の元\.始, 場の元\.終\]\.map/.test(図));
  確('通して例外が無い', errs.length === 0, errs[0] || '');
  console.log(`\nエラー: ${咎.length ? 咎.join(' / ') : 'なし'}`);
  process.exit(咎.length ? 1 : 0);
})().catch((e) => { console.log('しくじり ' + (e && e.stack || e)); console.log('\nエラー: しくじり'); process.exit(1); });
