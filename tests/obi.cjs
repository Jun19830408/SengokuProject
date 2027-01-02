/* ==========================================================================
   全体マップ（キャンペーンの政務の地図）の上の帯（ui/MapScreen.jsx 帯を収める・ui/css.js の .bar.seimu）

   遊ぶ人の申し出：「全体マップですが、上の石高や兵数を見るところが横にスライドしないといけなくて見づらいです。
   画面を広くするためのものなので、帯を広くしたくはないですが、ぱっと見れるようにしてください」。
   もとは、帯の中身（家名・年月・石高・兵数・金銭・拠点…）を一行に並べ、収まらないぶんは横へ繰って見せていた
   （幅三七五の携帯では、石高から右が切れていた）。

   直し：一行に収まらないときだけ、帯の丈はそのままに、中身を二行（上＝家名と年月、下＝石高・兵数・金銭・拠点…）に
   詰める。それでも幅が足りない行は、見出しを一字に縮め（石・兵・金）、なお足りなければ行ごと少し縮める（七割二分まで）。

   jsdom は字の幅を測れないので、ここでは幅を差し替えて「どの幅でどう畳むか」の決め方と、帯の組み立てを確かめる。
   実際の画面での丈と見え方は、ブラウザで測って確かめた（三七五×八一二で丈四一のまま、全項目が見える）。

     一　帯の組み立て（二組・並びの順・縮める字）
     二　一行に収まる幅では、もとの一行のまま
     三　収まらない幅では二行にする。行が幅に収まれば、字は縮めない
     四　行が幅に収まらなければ、見出しを一字にし、なお足りなければ行を縮める（七割二分まで）
     五　幅が変われば測り直す（広げれば一行に戻る）。月が替わって中身が変われば測り直す
     六　絵の決まり（css）：二行のときの帯の余白と行の丈が、もとの帯の丈を越えない
     七　風雲モード（大名になる前）の帯も、同じ仕組みで畳む（狭い画面では、主人公の名と身分が右の端で切れていた）
   ========================================================================== */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
global.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
let rafMap = new Map(), rafId = 0;
global.requestAnimationFrame = (cb) => { rafId++; rafMap.set(rafId, cb); return rafId; };
global.cancelAnimationFrame = (id) => rafMap.delete(id);
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
const ctxStub = new Proxy({}, { get: (t, p) => {
  if (p === 'measureText') return () => ({ width: 30 });
  if (p === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  if (p === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  if (p === 'canvas') return { width: 1000, height: 620 };
  return () => ({ addColorStop: () => {} });
} });
dom.window.HTMLCanvasElement.prototype.getContext = () => ctxStub;
if (!dom.window.structuredClone) dom.window.structuredClone = structuredClone;

/* 幅の差し替え。帯の中身の幅（barin の clientWidth）と、各行の要る幅（scrollWidth）をここで決める。
   行の要る幅は、見出しを一字に縮めたとき（帯に tsume の印が付いたとき）は短い方を返す */
const 幅 = { 帯: 1000, 上: 171, 下: 399, 下の短: 253, 間: 10, 測った: 0 };
const 組 = (el) => (el.classList.contains('bar1') ? '上' : el.classList.contains('bar2') ? '下' : null);
const 行の要 = (el) => { const k = 組(el); if (k === '上') return 幅.上; const bar = el.closest('.bar'); return bar && bar.classList.contains('tsume') ? 幅.下の短 : 幅.下; };
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() {
  if (this.classList.contains('barin')) return 幅.帯;
  if (this.classList.contains('bar')) return 幅.帯 + 150;
  return 1000;
} });
Object.defineProperty(dom.window.HTMLElement.prototype, 'scrollWidth', { get() {
  if (組(this)) return 行の要(this);
  if (this.classList.contains('barin')) {
    幅.測った++;
    const bar = this.closest('.bar'), 行 = [...this.children].filter((x) => 組(x)).map(行の要);
    /* 二行（ni）のときは長い方の行、一行のときは二組を並べた幅 */
    return bar && bar.classList.contains('ni') ? Math.max(...行) : 行.reduce((a, b) => a + b, 0) + 幅.間;
  }
  return 0;
} });
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return 620; } });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 1000, height: 620, right: 1000, bottom: 620 }; };

const errs = [];
console.error = (...a) => errs.push(String(a[0]).slice(0, 300));
const 書く = (t) => process.stdout.write(t + '\n');
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, React, MapScreen, initState, css } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { 書く(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };

(async () => {
  const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 8)); }); };
  let 盤 = initState('oda');
  const setG = (f) => { 盤 = typeof f === 'function' ? f(盤) : f; };
  const root = createRoot(document.getElementById('r'));
  const 描く = async () => { await act(async () => { root.render(React.createElement(MapScreen, { g: 盤, setG, terrain: null, land: false, onSave: () => {}, saves: [], onTitle: () => {} })); }); await flush(); };
  const 帯 = () => document.querySelector('.bar.seimu');
  const 行 = (k) => 帯().querySelector(k === '上' ? '.bar1' : '.bar2');
  const 幅を替える = async (w) => { 幅.帯 = w; await act(async () => { dom.window.dispatchEvent(new dom.window.Event('resize')); }); await flush(); };
  const 様 = () => `印＝${[...帯().classList].join(' ')}／上＝${行('上').style.transform || '縮めず'}／下＝${行('下').style.transform || '縮めず'}`;

  書く('── 一　帯の組み立て');
  await 描く();
  確('政務の地図が描ける（例外で落ちない）', errs.length === 0, errs[0] || '');
  確('帯がある（.bar.seimu）', !!帯());
  const 中 = 帯().querySelector('.barin');
  確('帯の中身は二組（上＝.bar1、下＝.bar2）で、この順', !!中 && [...中.children].filter((x) => 組(x)).map(組).join('') === '上下');
  const 上の字 = 行('上').textContent.replace(/\s+/g, ''), 下の字 = 行('下').textContent.replace(/\s+/g, '');
  const 家 = 盤.factions.oda.name;
  確('上の組に、家名・年月・季節', 上の字.includes(家) && 上の字.includes(`${盤.year}年${盤.month}月`) && /[春夏秋冬]/.test(上の字), 上の字);
  const 所 = ['石高', '兵数', '金銭', '拠点'].map((k) => 下の字.indexOf(k));
  確('下の組に、石高・兵数・金銭・拠点がこの順', 所.every((i) => i >= 0) && 所.every((i, n) => n === 0 || i > 所[n - 1]), 下の字.slice(0, 60));
  確('上の組には石高などを置かない（二行のとき、数字は下の行にまとまる）', !/石高|兵数|金銭|拠点/.test(上の字));
  /* 縮める字（.naga）を抜いた見出し */
  const 抜 = 行('下').cloneNode(true); for (const x of [...抜.querySelectorAll('.naga')]) x.remove();
  const 短 = 抜.textContent.replace(/\s+/g, '');
  確('見出しを一字に縮めると「石…万 兵… 金…（月の出入り） N城」になる', /^石[\d.]+万兵[\d,]+金[\d,]+\([+−][\d,]+\)\d+城/.test(短), 短.slice(0, 40));
  確('月の出入りは、長い形（月＋N）と短い形（+N）の二つを持つ', !!行('下').querySelector('.tsuki .naga') && !!行('下').querySelector('.tsuki .mijika'));
  const 釦 = [...帯().querySelectorAll('button')].map((b) => b.textContent.trim());
  確('「記録」と、月を送る釦は、帯の中身の外（右端に留める。もとのまま）', 釦.some((t) => /^記録/.test(t)) && 釦.includes('10日へ') && !中.querySelector('button'), 釦.join('・'));
  確('キャンペーンの年月には、日まで出る（一日・十日・二十日と進む）', 上の字.includes(`${盤.year}年${盤.month}月1日`), 上の字);

  書く('── 二　一行に収まる幅では、もとの一行のまま');
  確('広い画面（中身の幅千）：二行にしない・縮めない', !帯().classList.contains('ni') && !帯().classList.contains('tsume') && !行('上').style.transform && !行('下').style.transform, 様());
  await 幅を替える(幅.上 + 幅.下 + 幅.間);
  確('ちょうど収まる幅（五百八十）：一行のまま', !帯().classList.contains('ni'), 様());

  書く('── 三　収まらない幅では二行にする');
  await 幅を替える(幅.上 + 幅.下 + 幅.間 - 2);
  確('一行に二だけ足りない幅：二行にする', 帯().classList.contains('ni'), 様());
  確('行は幅に収まるので、見出しも字も縮めない', !帯().classList.contains('tsume') && !行('上').style.transform && !行('下').style.transform, 様());
  await 幅を替える(幅.下);
  確('下の行がちょうど収まる幅（三百九十九）：二行・縮めない', 帯().classList.contains('ni') && !帯().classList.contains('tsume') && !行('下').style.transform, 様());

  書く('── 四　行が収まらなければ、見出しを一字にし、なお足りなければ行を縮める');
  await 幅を替える(300);
  確('幅三百：見出しを一字にする（tsume）。それで収まる（二百五十三）ので、行は縮めない', 帯().classList.contains('ni') && 帯().classList.contains('tsume') && !行('下').style.transform && !行('上').style.transform, 様());
  await 幅を替える(224);
  確('幅二百二十四（携帯の縦）：下の行を〇.八八五に縮める。上の行は収まるので縮めない', 帯().classList.contains('tsume') && 行('下').style.transform === 'scale(0.885)' && !行('上').style.transform, 様());
  await 幅を替える(140);
  確('ひどく狭い幅：縮めるのは七割二分まで（それより小さい字にはしない）', 行('下').style.transform === 'scale(0.720)' && 行('上').style.transform === 'scale(0.819)', 様());

  書く('── 五　測り直し');
  await 幅を替える(1000);
  確('広げれば一行に戻る（印も縮めも外す）', !帯().classList.contains('ni') && !帯().classList.contains('tsume') && !行('下').style.transform && !行('上').style.transform, 様());
  let 前 = 幅.測った; await 描く(); await 描く();
  確('中身も幅も同じなら、描き直しのたびには測り直さない（毎回測ると重い）', 幅.測った === 前, `測った回数 ${幅.測った - 前}`);
  前 = 幅.測った; 盤 = structuredClone(盤); 盤.factions.oda.gold += 1234; await 描く();
  確('中身が変われば（金銭が増えた）、測り直す', 幅.測った > 前 && !帯().classList.contains('ni'), `測った回数 ${幅.測った - 前}`);
  幅.帯 = 224; await 描く();
  確('幅が変われば、合図（resize）が無くても次の描き直しで測り直す', 帯().classList.contains('ni') && 帯().classList.contains('tsume') && 行('下').style.transform === 'scale(0.885)', 様());
  確('通して例外が無い', errs.length === 0, errs[0] || '');
  await act(async () => { root.unmount(); });

  書く('── 六　絵の決まり（css）');
  const 有 = (t) => css.includes(t);
  確('二行のとき、中身を縦に並べ、横へ繰らせない', 有('.bar.seimu.ni .barin{flex-direction:column') && /\.bar\.seimu\.ni \.barin\{[^}]*overflow:hidden/.test(css));
  確('見出しを縮めるとき、長い字を畳み、短い字を出す', 有('.bar.seimu.ni.tsume .naga{display:none}') && 有('.bar.seimu.ni.tsume .mijika{display:inline}') && 有('.bar .mijika{display:none}'));
  /* 帯の丈（下の線一を除く）。もとの一行は、上の余白九（切り欠きのある端末ではその余白）＋釦の丈二十五＋下の余白六＝四十。
     二行は、上の余白三＋上の行十八＋下の行十七＋下の余白二＝四十。釦は行の真ん中に来る（ブラウザで測って、どちらも丈四十一） */
  const 取 = (re) => { const m = css.match(re); return m ? m.slice(1).map(Number) : null; };
  const 釦の丈 = 25;
  const 余 = 取(/\.bar\.seimu\.ni\{padding-top:max\((\d+)px,calc\(env\(safe-area-inset-top\) - (\d+)px\)\);padding-bottom:(\d+)px\}/);
  const 上丈 = 取(/\.bar\.seimu\.ni \.bar1\{[^}]*height:(\d+)px/), 下丈 = 取(/\.bar\.seimu\.ni \.bar2\{[^}]*height:(\d+)px/);
  確('二行の余白と行の丈が読める', !!余 && !!上丈 && !!下丈, `${余}／${上丈}／${下丈}`);
  if (余 && 上丈 && 下丈) {
    const 二行 = 上丈[0] + 下丈[0];
    確('二行の帯の丈が、もとの帯の丈（九＋二十五＋六＝四十）を越えない', 余[0] + 二行 + 余[2] <= 9 + 釦の丈 + 6, `${余[0]}＋${上丈[0]}＋${下丈[0]}＋${余[2]}＝${余[0] + 二行 + 余[2]}`);
    /* 切り欠きのある端末（上の余白が九より大きい）：もとは 余白＋二十五＋六、二行は（余白−引く分）＋二行＋下の余白 */
    確('切り欠きのある端末でも、もとの丈を越えない', -余[1] + 二行 + 余[2] <= 釦の丈 + 6, `余白−${余[1]}＋${二行}＋${余[2]}（もとは余白＋${釦の丈 + 6}）`);
    確('二行の中身は、釦の丈より高い（釦が帯の丈を決めてしまわない）', 二行 >= 釦の丈);
  }
  /* 横長の携帯（丈五百六十まで）：もとは 四＋二十五＋四＝三十三 */
  const 低 = css.slice(css.indexOf('@media(max-height:560px)'));
  const 低余 = (低.match(/\.bar\.seimu\.ni\{padding-top:(\d+)px;padding-bottom:(\d+)px\}/) || []).slice(1).map(Number);
  const 低上 = Number((低.match(/\.bar\.seimu\.ni \.bar1\{[^}]*height:(\d+)px/) || [])[1]), 低下 = Number((低.match(/\.bar\.seimu\.ni \.bar2\{[^}]*height:(\d+)px/) || [])[1]);
  確('横長の携帯の二行も、もとの帯の丈（四＋二十五＋四＝三十三）を越えない', 低余.length === 2 && 低余[0] + 低上 + 低下 + 低余[1] <= 4 + 釦の丈 + 4, `${低余[0]}＋${低上}＋${低下}＋${低余[1]}＝${低余[0] + 低上 + 低下 + 低余[1]}`);

  書く('── 七　風雲モードの帯');
  {
    幅.帯 = 1000; 盤 = initState('oda'); H.風雲を始める(盤); 盤.風雲.知らせ = [];
    const 根 = createRoot(document.getElementById('r'));
    await act(async () => { 根.render(React.createElement(MapScreen, { g: 盤, setG, terrain: null, land: false, onSave: () => {}, saves: [], onTitle: () => {} })); }); await flush();
    確('風雲の帯がある（政務の帯と同じ .bar.seimu。二組）', !!帯() && !!行('上') && !!行('下') && 帯().textContent.includes('風雲'), 帯() ? 帯().textContent.slice(0, 40) : 'なし');
    if (帯()) {
      const 上 = 行('上').textContent, 下 = 行('下').textContent, 主 = 盤.風雲;
      確('上の組に年月、下の組に家・城・主人公の名と身分', 上.includes(`${盤.year}年${盤.month}月`) && 下.includes(盤.factions[盤.player].name) && 下.includes(`${主.名}（${主.身分}）`), `${上}／${下}`);
      確('広い画面では一行のまま', !帯().classList.contains('ni'));
      await 幅を替える(300);
      確('狭い画面では二行にする（丈は css の決まりのまま）', 帯().classList.contains('ni'), 様());
      const 釦2 = [...帯().querySelectorAll('button')].map((b) => b.textContent.trim());
      確('「記録」と「題へ」は、帯の中身の外（右端に留める。もとのまま）', 釦2.some((t) => /^記録/.test(t)) && 釦2.includes('題へ') && !帯().querySelector('.barin button'), 釦2.join('・'));
    }
    確('通して例外が無い（風雲）', errs.length === 0, errs[0] || '');
    await act(async () => { 根.unmount(); });
  }

  書く(`\nエラー: ${咎.length ? 咎.join(' / ') : 'なし'}`);
  process.exit(咎.length ? 1 : 0);
})().catch((e) => { 書く('しくじり ' + (e && e.stack || e)); 書く('\nエラー: しくじり'); process.exit(1); });
