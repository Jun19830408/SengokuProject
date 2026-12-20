/* ============================================================
   立体の兵（GDD 8.11。battle/rittai.js・battle/rittai_fuda.js・battle/shinga.js 新絵の兵描き）と、
   極微速（ui/BattleScreen.jsx）の試験

   遊ぶ人の申し出：
     「もう少しこの添付の距離での兵の見た目のクオリティを上げたいです。もう少しリアルになりませんか？
       あと、動きももう少しリアルにしたいです」
     「第三試作版の全てのモード(キャンペーン、風雲、合戦)に実装してください」
     「Aは2にしましょう」（広い盤の行軍の足運び――寄って眺めるための、微速よりさらに遅い速さを足す。微速はそのまま）
     「BCはそれでいきましょう」（歩兵の指物は一部の兵だけ・焼いた絵を並べる方式）
     「50人組に一人の割合にしたいですね」（被り物）
     「この拡大のときの兵もよりリアルに修正したいのですが、いけますか？」（寄り三.五ほどの画面写真を添えて。
       はじめ立体の兵は寄り四.四からで、それより引けば元の型紙の絵であった）

   兵を一人ずつ描く眺め（寄り一.六から）では、一人ずつの兵を、骨組みで組んだ立体の兵の絵（姿ごとに焼いて貼る）で描く。
   どのモードの盤も 新絵の兵描き を通るので、キャンペーン・風雲・合戦に同じく掛かる（背中越しの視点は別の絵で、変えない）。
     一、札の鍵（側・兵の種・被り物・色・向き・姿・絵の大きさの段）は、組み合わせごとに別の数になる
     二、足の姿は画面の上の速さで決まる：倍一の盤の微速は歩み、関ヶ原の広さの微速は駆け、同じ盤の極微速は歩み。
         足は歩いた道のりで回り（地を滑らない）、止まれば立ち、歩みと駆けの境で行き来しない
     三、被り物は組でそろえ、五十人の組に一人だけ、ほかの兵と違う被り物の者が混じる（組頭にはならない）
     四、背の指物は歩兵の四人に一人。騎馬の組と組頭は差さない
     五、極微速の釦は、眺めの倍（野の広さの倍×足の手加減）が一.五以上の盤にだけ、停止と微速のあいだに出る。
         押せば盤の刻は微速の「倍ぶんの一」で進む。狭い盤・背中越しには出ない
     六、兵を一人ずつ描く寄り（一.六）から立体の兵を貼る。絵の大きさは寄りで三段（四.四から段〇・二.七から段一・
         それより引けば段二）。引いた眺めの段の体の絵には影を焼き込む。寄りが段の境をまたいだ最初のコマも、駒の絵から
         寄った最初のコマも、立体の兵を貼る（元の型紙の絵へ戻らない）。駒の絵に三十秒いるか、合戦の画面を閉じれば、
         焼いた絵の棚を畳む
   を確かめる。
   ============================================================ */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
let rafMap = new Map(), rafId = 0;
global.requestAnimationFrame = (cb) => { rafId++; rafMap.set(rafId, cb); return rafId; };
global.cancelAnimationFrame = (id) => rafMap.delete(id);
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
/* 画布の代わり。筆は受け流すだけ（絵は出ない）。立体の兵の棚は、筆の倍率（getTransform）と画布の広さ（canvas）を読むので、
   それだけは数を返す。焼いた絵の外枠を量る getImageData は、何も塗られていない板を返す（詰められないので、絵は下書きの枠のまま
   棚に置かれる）。画素の読み を替えれば、板を返さない画布・読み出しが咎める画布にもなる（六） */
let 画素の読み = '空';
/* 筆の倍率（画面の画素の倍×盤の寄り）。実の画布では盤の寄りと一緒に変わる。六では寄りに合わせて替える（下の 寄る） */
let 筆の倍 = 9;
const ctxStub = new Proxy({}, { get: (t, p) => {
  if (p === 'measureText') return () => ({ width: 30 });
  if (p === 'getImageData' && 画素の読み === '無') return () => ({});
  if (p === 'getImageData' && 画素の読み === '咎') return () => { throw new Error('画素は読めない'); };
  if (p === 'createImageData' || p === 'getImageData') return (...a) => { const w = a[a.length - 2] | 0, h = a[a.length - 1] | 0; return { data: new Uint8ClampedArray(Math.max(4, w * h * 4)), width: w, height: h }; };
  if (p === 'getTransform') return () => ({ a: 筆の倍, b: 0, c: 0, d: 筆の倍, e: 0, f: 0 });
  if (p === 'canvas') return { width: 1920, height: 1200 };
  if (p === 'globalAlpha') return 1;
  return () => ({ addColorStop: () => {} });
}, set: () => true });
dom.window.HTMLCanvasElement.prototype.getContext = () => ctxStub;
/* 影の道（Path2D）。jsdom には無いので、受け流すだけの作り物を置く（影の絵と、影を焼き込む絵の道筋を通す） */
global.Path2D = class { constructor() { return new Proxy(this, { get: (t, k) => (k in t ? t[k] : () => {}) }); } };
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() { return 960; } });
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return 600; } });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 960, height: 600, right: 960, bottom: 600 }; };
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 180));
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, React, BattleScreen } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 0x51A7;
Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---- 一　札の鍵 ---- */
console.log('── 一　札の鍵は、組み合わせごとに別の数になる');
{
  const 見た = new Set(); let 数 = 0, 段〇同じ = true;
  for (let 段 = 0; 段 < 3; 段++) for (let 側 = 0; 側 < 3; 側++) for (let 種2 = 0; 種2 < 10; 種2++) for (let 癖 = 0; 癖 < 4; 癖++) for (let 色 = 0; 色 < 4; 色++)
    for (let 目 = 0; 目 < 16; 目++) for (const 姿 of [0, 5, 8, 32, 55, 56, 79, 96, 133, 255]) {
      const 鍵 = H.札の鍵を組む(側, 種2, 癖, 色, 目, 姿, 段); 見た.add(鍵); 数++;
      if (!段 && 鍵 !== H.札の鍵を組む(側, 種2, 癖, 色, 目, 姿)) 段〇同じ = false; }
  確('側・兵の種・被り物・色・向き・姿・段の組み合わせが、みな別の鍵になる', 見た.size === 数, `${数} 通り → ${見た.size} の鍵`);
  確('段を言わなければ段〇の鍵（今までの寄った眺めの鍵と同じ数）', 段〇同じ);
}

/* ---- 二　足の姿 ----
   徒の足は、倍一の盤で盤の一秒に三十四歩（battle/shinga.js 徒の足）。広い盤では野の倍と足の手加減が掛かる。
   立体の兵の一m は盤の三.二歩（battle/rittai_fuda.js 一m）。画面の上の速さ＝足×盤の速さ÷三.二（m／実の秒） */
console.log('\n── 二　足の姿は、画面の上の速さで決まる（歩み・駆け）');
const 徒の速 = 34, 一m = H.立体の一m, 関ヶ原の倍 = 7.552 * 0.5;       // 関ヶ原：野の倍七.五五×足の手加減〇.五（battle/kassen.js）
/* 盤の速さ・足（盤の歩／盤の秒）を与えて、実の六十分の一秒刻みで歩かせ、姿の番の列と、足の一巡りごとに進んだ道のり（m）を返す */
const 歩かせる = (盤の速さ, 足の速, 秒 = 6, 足を変える = null) => {
  Object.assign(H.動時, { 刻: 0, 前: null, 比: 盤の速さ, 倍: 0, 動dt: 0, 溜: 0 });
  const st = H.動き席(); let 距 = 0, 今 = 500; const 姿ら = [], 巡り = []; let 前姿 = -1, 巡り始め = null;
  for (let i = 0; i < 秒 * 60; i++) {
    今 += 1 / 60; const dt = 盤の速さ / 60, 速 = 足を変える ? 足を変える(i / 60) : 足の速;
    H.動きの時を進める(dt, 今, true); H.枚の始め(2, 7.2, true);
    距 += 速 * dt;
    const 姿 = H.足を進める(st, 0, 距, 速, false, false, 0);
    if (姿 >= 32 && 前姿 >= 32 && (姿 - 32) % H.歩コマ < (前姿 - 32) % H.歩コマ) { if (巡り始め != null) 巡り.push((距 - 巡り始め) / 一m); 巡り始め = 距; }
    前姿 = 姿; 姿ら.push(姿);
  }
  return { 姿ら, 巡り };
};
const 歩みか = (姿) => 姿 >= 32 && 姿 < 32 + H.歩コマ, 駆けか = (姿) => 姿 >= 32 + H.歩コマ && 姿 < 32 + H.歩コマ * 2;
{
  const 狭 = 歩かせる(0.12, 徒の速);
  確('倍一の盤の微速では、歩く姿（毎秒一.三m ほど）', 狭.姿ら.every(歩みか), `画面の上で毎秒 ${(徒の速 * 0.12 / 一m).toFixed(2)}m`);
  const 幅 = 狭.巡り.reduce((a, x) => a + x, 0) / Math.max(1, 狭.巡り.length);
  確('歩みは、歩いた道のりで回る（一巡り＝歩幅一.一五m。足が地を滑らない）', 狭.巡り.length >= 4 && Math.abs(幅 - 1.15) < 0.06, `一巡りで ${幅.toFixed(3)}m（${狭.巡り.length} 巡り）`);
  const 歩コマ見 = new Set(狭.姿ら).size;
  確('歩みの一巡りは二十四コマ', 歩コマ見 === H.歩コマ, `${歩コマ見} コマ`);

  const 広微 = 歩かせる(0.12, 徒の速 * 関ヶ原の倍);
  確('関ヶ原の広さの盤の微速では、駆ける姿（毎秒四.八m ほど）', 広微.姿ら.every(駆けか), `画面の上で毎秒 ${(徒の速 * 関ヶ原の倍 * 0.12 / 一m).toFixed(2)}m`);
  const 極 = 0.12 / 関ヶ原の倍, 広極 = 歩かせる(極, 徒の速 * 関ヶ原の倍);
  確('同じ盤の極微速（微速÷倍）では、歩く姿', 広極.姿ら.every(歩みか), `盤の速さ ${極.toFixed(4)}・画面の上で毎秒 ${(徒の速 * 関ヶ原の倍 * 極 / 一m).toFixed(2)}m`);
  const 幅2 = 広極.巡り.reduce((a, x) => a + x, 0) / Math.max(1, 広極.巡り.length);
  確('極微速の歩みは、倍一の盤の微速の歩みと同じ足運び', 広極.巡り.length === 狭.巡り.length && Math.abs(幅2 - 幅) < 0.02, `一巡りで ${幅2.toFixed(3)}m（${広極.巡り.length} 巡り）`);

  const 境 = 歩かせる(0.12, 徒の速 * 1.5);
  確('眺めの倍が一.五の盤（極微速の釦が出る境）の微速は、まだ歩く姿', 境.姿ら.every(歩みか), `画面の上で毎秒 ${(徒の速 * 1.5 * 0.12 / 一m).toFixed(2)}m`);

  const 止 = 歩かせる(0.12, 徒の速, 4, (t) => (t < 2 ? 徒の速 : 0));
  確('足を止めれば、立ち姿へ戻る', 歩みか(止.姿ら[100]) && 止.姿ら.slice(-60).every((x) => x === -1));

  /* 境をまたいで行き来する足（毎秒二.〇m → 三.〇m → 二.〇m。刻ごとに±〇.一m の揺れ）。歩み→駆け→歩みの二度だけ替わる */
  const 揺 = 歩かせる(0.12, 0, 8, (t) => { const v = 2.0 + (t < 4 ? t / 4 : (8 - t) / 4) + (Math.round(t * 60) % 2 ? 0.1 : -0.1); return v * 一m / 0.12; });
  let 替 = 0; for (let i = 1; i < 揺.姿ら.length; i++) if (駆けか(揺.姿ら[i]) !== 駆けか(揺.姿ら[i - 1])) 替++;
  確('歩みと駆けの境で行き来しない（行きに一度、帰りに一度だけ替わる）', 替 === 2, `${替} 度`);
}

/* ---- 三　被り物 ---- */
console.log('\n── 三　被り物は組でそろえ、五十人の組に一人だけ違う者が混じる');
{
  /* 見た目の別（陣笠の〇と一は同じ陣笠） */
  const 見目 = (癖) => (癖 === 1 ? 0 : 癖);
  /* 組の種は 〇〜千の小数（battle/corps.js）。兵の種は種の整数の部だけを見るので、整数の千通りですべて */
  let 一人 = 0, 組頭の外れ = 0, 揃い = { 0: 0, 2: 0, 3: 0 }, 欠け有 = 0, 欠け多 = 0, 指 = 0, 人 = 0, 頭の兜 = 0, 頭の指 = 0, 馬の指 = 0, 変わらぬ = 0;
  for (let k = 0; k < 1000; k++) {
    const q = { seed: k, type: 'yari', men: 50 }, c = {};
    const 頭 = H.組頭の番(q, c, 50);
    const 数 = {}; for (let n = 0; n < 50; n++) { if (n === 頭) continue; const v = 見目(H.兵の見た目(q, c, 50, n).被り物); 数[v] = (数[v] || 0) + 1; }
    const 並 = Object.entries(数).sort((a, z) => z[1] - a[1]);
    if (並.length === 2 && 並[0][1] === 48 && 並[1][1] === 1) 一人++;
    揃い[並[0][0]]++;
    const 見 = H.兵の見た目(q, c, 50, 頭);
    if (見.組頭 && 見.被り物 === 3) 頭の兜++; if (見.指物) 頭の指++;
    if (!(頭 >= 0 && 頭 < 50)) 組頭の外れ++;
    /* 欠けた組（三十人）。違う被り物の者は、いても一人 */
    { const 頭2 = H.組頭の番(q, c, 30); const 数2 = {};
      for (let n = 0; n < 30; n++) { if (n === 頭2) continue; const v = 見目(H.兵の見た目(q, c, 30, n).被り物); 数2[v] = (数2[v] || 0) + 1; }
      const 並2 = Object.values(数2).sort((a, z) => z - a);
      if (並2.length === 2 && 並2[1] === 1) 欠け有++; else if (並2.length > 1) 欠け多++; }
    for (let n = 0; n < 50; n++) { if (n === 頭) continue; 人++; if (H.兵の見た目(q, c, 50, n).指物) 指++; }
    const 馬 = { seed: k, type: 'kiba', men: 50 };
    for (let n = 0; n < 50; n++) if (H.兵の見た目(馬, c, 50, n).指物) 馬の指++;
    if (JSON.stringify(H.兵の見た目(q, c, 50, 7)) === JSON.stringify(H.兵の見た目({ ...q, seed: k + 0.4321 }, c, 50, 7))) 変わらぬ++;
  }
  確('どの組も、組頭のほかの四十九人のうち四十八人が同じ被り物で、一人だけ違う', 一人 === 1000, `千組のうち ${一人} 組`);
  確('組の被り物は、陣笠が多く、鉢巻の組・兜の組もある（今までの割のまま）', 揃い[0] > 600 && 揃い[2] > 50 && 揃い[3] > 10, `陣笠 ${揃い[0]}・鉢巻 ${揃い[2]}・兜 ${揃い[3]}`);
  確('組頭（馬上）は兜で、指物を差さず、違う被り物の者には選ばれない', 頭の兜 === 1000 && 頭の指 === 0 && 組頭の外れ === 0);
  確('欠けた組（三十人）では、違う被り物の者は、いても一人（五十人に一人の割のまま少なくなる）', 欠け多 === 0 && 欠け有 > 450 && 欠け有 < 700, `千組のうち ${欠け有} 組にいる`);
  確('同じ組・同じ持ち場なら、いつ見ても同じ（組の種の小数の部は見ない）', 変わらぬ === 1000);

  console.log('\n── 四　背の指物は、歩兵の四人に一人');
  確('歩兵（組頭のほか）のおよそ四人に一人が指物を差す', 指 / 人 > 0.22 && 指 / 人 < 0.28, `${人} 人のうち ${指} 人（${(指 / 人 * 100).toFixed(1)}％）`);
  確('騎馬の組は差さない', 馬の指 === 0);
}

/* ---- 五・六　合戦の画面 ---- */
const 仕立てる = (種名, 兵, 隊, 一隊 = 900) => {
  H.setBattleMap(null); H.setFieldSeed(種名, 'y'); H.layoutField(兵, 隊);
  const W = H.FIELD.w, Hh = H.FIELD.h;
  const 将 = (i) => ({ id: `g${i}`, name: `将${i}`, lead: 65, valor: 65, wit: 58, gov: 55, retinue: 500, retTrain: 70, unity: 62 });
  const P = [0, 1].map((k) => H.makeCorps('P', 将(k), 0, 一隊, 75, 75, W * (0.4 + k * 0.2), Hh * 0.7, -Math.PI / 2, '#2F5D8C'));
  const E = [0, 1].map((k) => H.makeCorps('E', 将(10 + k), 0, 一隊, 75, 75, W * (0.4 + k * 0.2), Hh * 0.3, Math.PI / 2, '#B0483C'));
  for (const c of [...P, ...E]) { c.formation = '横陣'; H.placeSquads(c, true); }
  const b = H.createBattle(P, E, 'P');
  b.mode = 'field'; b.phase = 'deploy'; b.dusk = 99999; b.face = 'S'; b.myFar = false;
  return b;
};

(async () => {
  const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 8)); }); };
  const 押 = async (el) => { await act(async () => { el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); }); await flush(); };
  const 釦 = (t) => [...document.querySelectorAll('.mbtn,button')].find((x) => (x.textContent || '').trim() === t);
  /* 合戦の画面を立てる。ふだんの合戦は布陣の段から始まるので、合戦開始を押して合戦の段へ進める（速さの釦は合戦の段に出る） */
  const 描く = async (ctx, 始める = true) => {
    const root = createRoot(document.getElementById('r'));
    await act(async () => { root.render(React.createElement(BattleScreen, { ctx, land: true, onEnd: () => {} })); });
    await flush();
    if (始める) await 押(釦('合戦開始'));
    return root;
  };
  const 帯 = () => document.querySelector('.hayasa');
  const 速さの釦 = () => [...document.querySelectorAll('.hayasa button')];
  const 名ら = () => 速さの釦().map((x) => x.textContent.trim());
  const 選ばれた = () => (速さの釦().find((x) => x.classList.contains('on')) || {}).textContent || '';
  let 刻 = 30000;
  const 回す = async (ts) => { await act(async () => { const cbs = [...rafMap.values()]; rafMap.clear(); for (const cb of cbs) cb(ts); }); };
  const 進み = async (b) => { await 回す((刻 += 1000)); const t0 = b.t; for (let i = 0; i < 4; i++) await 回す((刻 += 50)); return b.t - t0; };
  const 場 = (b, 他 = {}) => ({ b, pName: '織田家', eName: '今川家', pColor: '#2F5D8C', eColor: '#B0483C', place: '試しの野', mode: 'field', ...他 });

  console.log('\n── 五　極微速の釦');
  const b1 = 仕立てる('rittai1', 7000, 6);
  const 倍1 = H.fieldScale();
  let root = await 描く(場(b1));
  確('広い盤（眺めの倍が一.五以上）では、停止と微速のあいだに極微速が出る', 倍1 >= 1.5 && 名ら().join('・') === '停止・極微速・微速・低速・通常・早送り', `野の倍 ${倍1.toFixed(2)}／釦「${名ら().join('・')}」`);
  確('釦が六つの盤では、狭い画面で釦の間を詰める印（tsume）が付く', !!帯() && 帯().classList.contains('tsume'));
  await 押(速さの釦().find((x) => x.textContent === '微速'));
  const 微 = await 進み(b1);
  await 押(速さの釦().find((x) => x.textContent === '極微速'));
  const 極 = await 進み(b1);
  確('極微速を押せば選ばれ、盤の刻は微速の「倍ぶんの一」で進む', 選ばれた() === '極微速' && 極 > 0 && Math.abs(微 / 極 - 倍1) < 倍1 * 0.02, `微速 ${微.toFixed(5)} 秒／極微速 ${極.toFixed(5)} 秒（比 ${(微 / 極).toFixed(3)}）`);
  await 押(速さの釦().find((x) => x.textContent === '微速'));
  確('微速はそのまま（〇.一二）', 選ばれた() === '微速' && Math.abs((await 進み(b1)) - 0.12 * 0.2) < 1e-6);
  await act(async () => { root.unmount(); }); await flush();

  /* 足の手加減（合戦モード・天下分け目は〇.五。battle/kassen.js・battle/wakemeikusa.js）は、倍に掛ける */
  const b2 = 仕立てる('rittai2', 7000, 6); b2.足の手加減 = 0.5;
  const 倍2 = H.fieldScale() * 0.5;
  root = await 描く(場(b2));
  確('足の手加減〇.五の盤で、倍が一.五に届かなければ出ない', 倍2 < 1.5 && 名ら().join('・') === '停止・微速・低速・通常・早送り' && !帯().classList.contains('tsume'), `眺めの倍 ${倍2.toFixed(2)}`);
  await act(async () => { root.unmount(); }); await flush();

  const b3 = 仕立てる('rittai3', 40000, 20, 2400); b3.足の手加減 = 0.5;
  const 倍3 = H.fieldScale() * 0.5;
  root = await 描く(場(b3));
  await 押(速さの釦().find((x) => x.textContent === '微速'));
  const 微3 = await 進み(b3);
  const 極の釦 = 速さの釦().find((x) => x.textContent === '極微速');
  if (極の釦) await 押(極の釦);
  const 極3 = await 進み(b3);
  確('足の手加減〇.五の大きな盤では出て、野の倍×〇.五で割った速さになる', 倍3 >= 1.5 && !!極の釦 && Math.abs(微3 / 極3 - 倍3) < 倍3 * 0.02, `眺めの倍 ${倍3.toFixed(2)}／比 ${(微3 / 極3).toFixed(3)}`);
  await act(async () => { root.unmount(); }); await flush();

  const b4 = 仕立てる('rittai4', 1200, 2, 300);
  root = await 描く(場(b4));
  確('狭い盤（眺めの倍が一.五より小さい）には出ない（釦は今までどおり五つ）', H.fieldScale() < 1.5 && 名ら().join('・') === '停止・微速・低速・通常・早送り' && !帯().classList.contains('tsume'), `野の倍 ${H.fieldScale().toFixed(2)}`);
  await act(async () => { root.unmount(); }); await flush();

  /* 背中越し（一人働き。風雲の合戦は背中越しで始まる）では出さず、盤の視点へ昇れば、広い盤なら出る */
  const b5 = 仕立てる('rittai5', 7000, 6);
  root = await 描く(場(b5, { 一人: { 身分: '足軽', 隊id: 'g0', 体力: 80, 武勇: 45, 統率: 20, 一度きり: true, 名: '与平', 風雲: true, 首の勲功: H.首の勲功, 雑兵の端: 0, 段: '十人長' } }), false);
  確('背中越しのあいだは出ない（停止と微速だけが押せる）', (window.__降り && window.__降り()) === 1 && !名ら().includes('極微速') && 名ら().includes('微速'), `釦「${名ら().join('・')}」`);
  await act(async () => { window.__降り(0); }); await flush();
  確('盤の視点へ昇れば、広い盤では出る（風雲の合戦でも同じ）', 名ら().includes('極微速'), `釦「${名ら().join('・')}」`);
  await act(async () => { root.unmount(); }); await flush();

  console.log('\n── 六　寄りの境（絵の大きさの段）と、焼いた絵の棚');
  確('立体の兵を貼り始める寄りは、兵を一人ずつ描き始める寄り（一.六）と同じ', H.立体の寄り === 1.6 && H.立体の寄り === H.個人閾, `立体の寄り ${H.立体の寄り}・個人閾 ${H.個人閾}`);
  確('絵の大きさの段は、寄り四.四から段〇、二.七から段一、それより引けば段二',
    H.段の境.join('・') === '4.4・2.7' && [7.2, 4.4, 4.39, 2.7, 2.69, 1.6].map(H.段を選ぶ).join('') === '001122', `境 ${H.段の境.join('・')}`);
  { const 段線 = H.段の線, 丸 = (v) => Math.round(v * 1000) / 1000, 柄 = (段, 寄り) => 丸(H.線の下限(段, 寄り).柄), 端 = H.線の下限(1, 4.3999);
    確('貼る側が引く線の下限：段一は寄り四までは段一の値で、そこから四.四へ向けて段〇の値へなめらかに寄る（境をまたいでも槍が急に太らない）。段〇と段二は寄りで変わらない',
      柄(1, 3) === 段線[1].柄 && 柄(1, 4) === 段線[1].柄 && 柄(1, 4.2) > 段線[1].柄 && 柄(1, 4.2) < 段線[0].柄
      && ['柄', '穂', '竿', '印竿', '口金'].every((k) => Math.abs(端[k] - 段線[0][k]) < 0.001)
      && H.線の下限(0, 4.4) === 段線[0] && H.線の下限(0, 7.2) === 段線[0] && H.線の下限(2, 2) === 段線[2] && H.線の下限(2, 2.69) === 段線[2],
      `柄の下限（画素）　寄り三 ${柄(1, 3)}・四 ${柄(1, 4)}・四.二 ${柄(1, 4.2)}・四.三九九九 ${柄(1, 4.3999)}／段〇 ${段線[0].柄}`); }
  const b6 = 仕立てる('rittai6', 7000, 6);
  root = await 描く(場(b6));
  const q0 = b6.corps[0].squads[0];
  /* 画面の画素の倍は二（筆の倍率＝二×寄り）。寄りを替えても画素の倍は変わらないので、焼いた絵の棚は持ち越される */
  const 寄る = async (倍, 横 = 0, コマ = 14) => { 筆の倍 = 2 * 倍; await act(async () => { window.__カメラ(q0.x + 横, q0.y, 倍); }); await flush(); for (let i = 0; i < コマ; i++) await 回す((刻 += 50)); };
  /* 時計。止めれば、絵を焼く時の限り（ミリ秒）に掛からず、一コマで要るだけ焼ける（試しの器の速さに左右されずに、焼く順と代わりの筋道を確かめる） */
  const 元の時計 = performance.now.bind(performance); let 時計ずれ = 0, 時計止め = null;
  performance.now = () => (時計止め != null ? 時計止め : 元の時計() + 時計ずれ);
  const 計 = H.立体の兵の計;
  const 様 = () => `段 ${計.段}・貼った数 ${計.貼}・元の型紙の絵 ${計.型紙} 人・焼いた絵 ${H.立体の計.札} 枚`;
  await 寄る(4.3);
  確('寄り四.三（遊ぶ人の画面写真の寄り）でも、立体の兵を貼る（段一。元の型紙の絵は出ない）', 計.立体 === true && 計.貼 > 0 && 計.段 === 1 && 計.型紙 === 0, 様());
  await 寄る(2.0);
  確('寄り二.〇でも、立体の兵を貼る（段二）', 計.立体 === true && 計.貼 > 0 && 計.段 === 2 && 計.型紙 === 0, 様());
  await 寄る(1.7);
  確('兵を一人ずつ描き始めたばかりの寄り（一.七）でも、立体の兵を貼る（段二）', 計.立体 === true && 計.貼 > 0 && 計.段 === 2 && 計.型紙 === 0, 様());
  const 段別 = H.棚の具合().段別;
  確('引いた眺めの絵は、段ごとに別の大きさで焼いて棚に置く', 段別[1] > 0 && 段別[2] > 0, `段〇 ${段別[0]}・段一 ${段別[1]}・段二 ${段別[2]} 枚`);
  確('引いた眺めの段の体の絵には、影を焼き込んである（一人一枚で貼る）', H.棚の具合().影入り > 0, `影入りの絵 ${H.棚の具合().影入り} 枚`);
  await 寄る(4.5);
  確('寄り四.五では、段〇の絵（今までの寄った眺めの絵）を貼る', 計.立体 === true && 計.貼 > 0 && 計.段 === 0 && 計.型紙 === 0, 様());
  window.__旧兵絵 = true;
  await 寄る(4.3);
  確('撮り比べの覗き窓（__旧兵絵）を立てれば、元の型紙の絵で描く', 計.立体 === false && 計.貼 === 0 && 計.型紙 > 0, `元の型紙の絵 ${計.型紙} 人`);
  delete window.__旧兵絵;
  /* 寄りが段の境をまたいだ最初のコマ。その段の絵はまだ一枚も焼けていないが、前の段の同じ姿の絵を代わりに貼る */
  H.立体の札を捨てる(); await 寄る(4.5);
  const 境の前 = H.棚の具合();
  await 寄る(4.3, 0, 1);
  確('寄りが段の境をまたいだ最初のコマも、元の型紙の絵は出ない（前の段の絵を代わりに貼る）',
    境の前.段別[1] === 0 && 境の前.影入り === 0 && 計.段 === 1 && 計.貼 > 0 && 計.型紙 === 0, `またぐ前の棚：段〇 ${境の前.段別[0]}・段一 ${境の前.段別[1]} 枚／${様()}`);
  await 寄る(4.5, 0, 1);
  確('段の境を戻った最初のコマも同じ', 計.段 === 0 && 計.貼 > 0 && 計.型紙 === 0, 様());
  /* 駒の絵（兵を一人ずつ描かない寄り）から寄った最初のコマ。棚は空で代わりの絵も無いので、描く前に急いで焼く */
  H.立体の札を捨てる(); await 寄る(1.2, 0, 2);
  const 駒コマ = 計.コマ;
  await 寄る(1.2, 0, 3);
  確('駒の絵（寄り一.六より引いた眺め）では、兵を一人ずつ描かない', 計.コマ === 駒コマ && H.棚の具合().札 === 0);
  時計止め = performance.now(); await 寄る(2.0, 0, 1); 時計止め = null;
  確('駒の絵から寄った最初のコマから、立体の兵を貼る（代わりの絵も無いぶんは、描く前に急いで焼く）',
    計.立体 === true && 計.段 === 2 && 計.貼 > 0 && 計.型紙 === 0 && H.立体の計.急 > 0, `貼った数 ${計.貼}・急いで焼いた絵 ${H.立体の計.急} 枚・元の型紙の絵 ${計.型紙} 人`);
  /* いきなり深く寄ったとき（段〇）。体と頭が別の絵なので、同じコマで両方を焼く（体だけ焼けても、頭が無ければ貼れない） */
  H.立体の札を捨てる(); await 寄る(1.2, 0, 2);
  時計止め = performance.now(); await 寄る(7.2, 0, 1); 時計止め = null;
  確('駒の絵からいきなり深く寄った最初のコマ（段〇。体と頭が別の絵）でも、立体の兵を貼る',
    計.立体 === true && 計.段 === 0 && 計.貼 > 0 && 計.型紙 === 0 && H.立体の計.急 > 0, `貼った数 ${計.貼}・急いで焼いた絵 ${H.立体の計.急} 枚・元の型紙の絵 ${計.型紙} 人`);
  /* 駒の絵に引いたままなら、三十秒で棚を畳む（引いてすぐには畳まない：また寄れば、焼いた絵をそのまま使える） */
  const 引く前 = H.棚の具合().頁;
  await 寄る(1.2, 0, 3);
  const 引いた後 = H.棚の具合().頁;
  時計ずれ += 31000;                                             // 時計を三十一秒進める（戻さない）
  await 寄る(1.2, 0, 3);
  確('駒の絵へ引いてもすぐには棚を畳まず、三十秒そのままなら畳む（場所を返す）', 引く前 >= 1 && 引いた後 === 引く前 && H.棚の具合().頁 === 0, `引く前 ${引く前} 頁 → 引いてすぐ ${引いた後} 頁 → 三十一秒後 ${H.棚の具合().頁} 頁`);
  await 寄る(7.2);
  確('いちばん寄っても（寄り七.二）立体の兵を貼る', 計.立体 === true && 計.貼 > 0 && 計.段 === 0, `貼った数 ${計.貼}`);
  const 全 = 計.貼;
  await 寄る(7.2, 60);
  確('画面に掛からない兵は貼らない（写しを横へ六十歩ずらすと、貼る数が減る）', 計.立体 === true && 計.貼 > 0 && 計.貼 < 全, `${全} → ${計.貼}`);
  /* 画素を読めない画布（読み出しを塞ぐ閲覧の道具・ほかの試しの作り物の画布）でも、止まらずに絵を焼いて貼る。
     はじめは画素の板をそのまま読んでいて、板の無い画布では合戦の描きごと倒れた（tests/hayasa.cjs が倒れて分かった） */
  for (const [名, 種] of [['画素の板を返さない', '無'], ['読み出しが咎める', '咎']]) {
    for (const 倍 of [7.2, 3.0]) {
      画素の読み = 種; H.立体の札を捨てる();
      let 倒 = null; try { await 寄る(倍); } catch (e) { 倒 = e; }
      確(`画素を読めない画布（${名}）でも、止まらずに立体の兵を貼る（寄り ${倍}）`, !倒 && 計.立体 === true && 計.貼 > 0 && 計.型紙 === 0 && H.棚の具合().札 > 0,
        倒 ? 倒.message : `貼った数 ${計.貼}・焼いた絵 ${H.棚の具合().札} 枚`);
    }
  }
  画素の読み = '空';
  const 前頁 = H.棚の具合().頁;
  await act(async () => { root.unmount(); }); await flush();
  確('合戦の画面を閉じれば、焼いた絵の棚を畳む（場所を返す）', 前頁 >= 1 && H.棚の具合().頁 === 0 && H.棚の具合().札 === 0, `閉じる前 ${前頁} 頁 → ${H.棚の具合().頁} 頁`);

  console.log('');
  const 本の咎 = errs.filter((e) => !/not wrapped in act|Warning/.test(e));
  console.log(咎.length ? `★ ${咎.length}件の咎：${咎.join('／')}` : '確かめ：みな通った');
  console.log('エラー:', 本の咎.slice(0, 2).join(' | ') || 'なし');
  process.exit(咎.length || 本の咎.length ? 1 : 0);
})().catch((e) => {
  console.log('例外:', e.message, '\n', (e.stack || '').split('\n').slice(0, 5).join('\n'));
  console.log('エラー: 例外で終わった');
  process.exit(1);
});
