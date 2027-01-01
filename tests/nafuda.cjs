/* 地図の名札が、ちゃんと読めること（GDD 13.1）。

   iPhone の画面に、城の名から右へずれた白い帯が並んだ。
   帯が動いたのではない。字のほうが左へ半分ずれていた。

   名の後ろに白い帯を敷くのは、三手を要する仕掛けであった。
     一、ctx.measureText で名の幅を測る
     二、fillRect で x−幅/2 の所へ四角を塗る（左揃えの字を包む形）
     三、fillText で x−幅/2 から字を置く
   三手めが左揃えであることを、一手めと二手めが当てにしている。

   ところが間柄の印（城に添える「属・臣・盟・侵」）が、
   ctx.textAlign = "center"、ctx.textBaseline = "middle" を立てたまま
   戻していなかった。canvas の揃えは描き手に居座るので、それ以降の城名は
   みな中央揃えで置かれる。字は x−幅/2 を中心に置かれ、つまり幅の半分だけ
   左へ寄る。帯だけが右に取り残された。旗の下の印を入れた回から、
   ずっとこうなっていた。

   直し方は二つある。
     ・立てた揃えをその場で戻す（対症）
     ・帯をやめ、字と同じ字形から白い縁を描く（strokeText → fillText）
   縁は字そのものから描かれるので、ずれようがない。どちらも入れた。

   ここでは実際に地図を描かせ、書かれた字を一つ残らず控えて検める。
   絵の見た目は機械には見えないが、「名札の揃えと置き場が、食い違って
   いないか」は見える。

   いまの地図（ui/zenkoku.js 名を置く）は、城の名を、印の上・下・右・左の
   空いた所へ置く。上と下なら中央揃え、右なら左揃え、左なら右揃えである。
   もとは「みな同じ揃えか」を見ていたが、いまは「揃えに見合う所に置かれて
   いるか」を見る。揃えが居座れば、置き場と食い違う。 */
const path = require('path'), fs = require('fs'), zlib = require('zlib');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>',
  { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document;
global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
let rafMap = new Map(), rafId = 0;
global.requestAnimationFrame = (cb) => { rafId++; rafMap.set(rafId, cb); return rafId; };
global.cancelAnimationFrame = (id) => rafMap.delete(id);
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;

/* 描き手の張りぼて。ただし揃え・下端・色は本物と同じように覚えておき、
   save / restore も積み下ろしする。そうしないと「居座り」が再現できない。 */
const 帳 = [];
const 台 = { textAlign: 'left', textBaseline: 'alphabetic', fillStyle: '#000',
  strokeStyle: '#000', lineWidth: 1, font: '' };
const 積 = [];
const ctxStub = new Proxy(台, {
  get: (t, p) => {
    if (p === 'measureText') return (v) => ({ width: String(v).length * 11 });
    if (p === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
    if (p === 'save') return () => { 積.push({ ...t }); };
    if (p === 'restore') return () => { const v = 積.pop(); if (v) Object.assign(t, v); };
    if (p === 'fillText' || p === 'strokeText') {
      return (v, x, y) => 帳.push({ 手: p, 文: String(v), x, y,
        揃: t.textAlign, 下: t.textBaseline, 色: t.fillStyle, 縁: t.strokeStyle, 太: t.lineWidth });
    }
    if (p === 'fillRect') return (x, y, w, h) => 帳.push({ 手: 'fillRect', x, y, w, h, 色: t.fillStyle });
    if (p === 'clearRect') return () => 帳.push({ 手: 'clearRect' });      // 一枚を描き始めた目印
    if (p in t) return t[p];
    return () => ({ addColorStop: () => {} });
  },
  set: (t, p, v) => { t[p] = v; return true; },
});
dom.window.HTMLCanvasElement.prototype.getContext = () => ctxStub;
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() { return 1200; } });
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return 800; } });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () {
  return { left: 0, top: 0, width: 1200, height: 800, right: 1200, bottom: 800 };
};
/* 全国の地図の元と絵の札は、置き場から取り寄せる代わりに、試験に添えた写しを渡す。渡さないと「地図を待つ」眺めのままで、名が一つも書かれない */
const 地図の元 = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'ba', 'zenkoku_moto.json.gz'))));
global.Path2D = dom.window.Path2D = class { moveTo() {} lineTo() {} closePath() {} addPath() {} rect() {} arc() {} };
global.Image = dom.window.Image = class { constructor() { this.width = this.height = 512; } set src(v) { setTimeout(() => this.onload && this.onload(), 1); } decode() { return Promise.resolve(); } };
global.fetch = dom.window.fetch = async (u) => { if (!String(u).includes('moto.json')) throw new Error('試験では取り寄せない'); return { ok: true, json: async () => 地図の元 }; };
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 300));

const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, App, React, CASTLES, px, py, 印は } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};

const root = createRoot(document.getElementById('r'));
const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 15)); }); };
const M = (t, el) => el.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true, clientX: 600, clientY: 400 }));
const click = async (t) => {
  const el = [...document.querySelectorAll('button,.mbtn')].find((b) => b.textContent.trim().includes(t));
  if (!el || el.disabled) return false;
  await act(async () => { M('mousedown', el); });
  await act(async () => { M('mouseup', el); });
  await act(async () => { M('click', el); });
  await flush(); return true;
};
const openFaction = async (nm) => {
  const el = [...document.querySelectorAll('.mn')].find((e) => e.textContent.trim() === nm);
  if (!el) return false;
  const p = el.parentElement;
  for (const t of ['mousedown', 'mouseup', 'click']) await act(async () => { M(t, p); });
  await flush(); return true;
};

(async () => {
  await act(async () => { root.render(React.createElement(App)); });
  await flush();
  await click('キャンペーンモード');
  /* 三好で始める。畿内は城が密で、旗の下の印（属・臣・盟・侵）を付ける相手も
     多い。揃えが居座る不具合は、印を描いたあとの城から現れる。 */
  await openFaction('三好家');
  await click('この勢力で開始');
  for (let i = 0; i < 20; i++) await flush();      // 地図の控えは裏で少しずつ焼く。焼き上がって描き直すのを待つ

  確('地図が落ちずに描ける', errs.length === 0, errs[0] || '');

  const 城名 = new Set(CASTLES.map((c) => c.name));
  /* 最後に描いた一枚だけを見る（大名を選ぶ画面や、所を合わせる前の一枚を混ぜない） */
  const 枚 = []; for (const r of 帳) { if (r.手 === 'clearRect' || !枚.length) 枚.push([]); 枚[枚.length - 1].push(r); }
  const 一枚 = 枚.filter((L) => L.filter((r) => 城名.has(r.文)).length >= 10).pop() || [];
  const 字 = 一枚.filter((r) => r.手 === 'fillText' || r.手 === 'strokeText');
  const 名札 = 字.filter((r) => 城名.has(r.文));
  確('城の名が実際に書かれている', 名札.length >= 10, `${名札.length}件（書かれた字は全部で ${字.length}件）`);

  // ── 一、名札の揃えと置き場が食い違わない
  /* 同じ名の城が二つある（岩屋城は美作と筑前）。名の板は画面より広く描くので、どちらも書かれることがある。書かれた字に近いほうの印と照らす */
  const 印の所 = new Map(); for (const c of CASTLES) { const p = 印は({ id: c.id, x: px(c.lon), y: py(c.lat) }); 印の所.set(c.name, [...(印の所.get(c.name) || []), window.__地図.画面(p.x, p.y)]); }
  const 近い印 = (r) => 印の所.get(r.文).reduce((a, b) => (Math.hypot(a[0] - r.x, a[1] - r.y) <= Math.hypot(b[0] - r.x, b[1] - r.y) ? a : b));
  const 合うか = (r) => { const [x] = 近い印(r); return r.下 === 'alphabetic' && (r.揃 === 'center' ? Math.abs(r.x - x) < 1 : r.揃 === 'left' ? r.x > x + 3 : r.揃 === 'right' ? r.x < x - 3 : false); };
  const 外れ = 名札.filter((r) => !合うか(r)), 揃 = ['center', 'left', 'right'].map((v) => `${v} ${名札.filter((r) => r.揃 === v).length}`);
  確('城の名は、揃えに見合う所に書かれる（上と下は中央揃え・右は左揃え・左は右揃え）', 名札.length > 0 && 外れ.length === 0,
    `${揃.join('　')}${外れ.length ? `　外れ：${外れ.slice(0, 4).map((r) => `${r.文} ${r.揃}/${r.下}`).join('・')}` : ''}`);

  // ── 二、名札は白帯ではなく、字と同じ字形の縁取りで読ませる
  const 縁 = 名札.filter((r) => r.手 === 'strokeText');
  const 塗 = 名札.filter((r) => r.手 === 'fillText');
  確('城の名には白い縁が添えてある', 縁.length > 0, `縁 ${縁.length}件／字 ${塗.length}件`);
  確('縁と字は、同じ所から描かれる（ずれようがない）',
    塗.every((f) => 縁.some((k) => k.文 === f.文 && k.x === f.x && k.y === f.y && k.揃 === f.揃)),
    `${塗.length}件すべてに、同じ座標・同じ揃えの縁がある`);
  /* 名札の帯は、字を包める大きさ（幅二十以上・高さ十二〜二十四）である。
     地図の目（grid）も白い四角を塗るが、あれは一辺一、二の点にすぎない。
     大きさで見分ける。 */
  const 白帯 = 一枚.filter((r, i) => r.手 === 'fillRect'
    && /255,\s*255,\s*255|#fff/i.test(String(r.色 || ''))
    && r.w >= 20 && r.h >= 12 && r.h <= 24
    && 一枚.slice(i + 1, i + 3).some((n) => (n.手 === 'fillText' || n.手 === 'strokeText') && 城名.has(n.文)));
  確('城の名の後ろに白帯を敷いていない', 白帯.length === 0, `${白帯.length}件`);
  if (白帯.length) for (const r of 白帯.slice(0, 6)) {
    const i = 一枚.indexOf(r);
    console.log(`      四角 色${r.色} ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.w)}x${Math.round(r.h)}`
      + ` → 次: ${一枚.slice(i+1, i+3).map((n) => n.手 + (n.文 ? ':' + n.文 : '')).join(' , ')}`);
  }

  // ── 三、間柄の印を書いたあと、揃えが元に戻る
  const 印 = ['属', '臣', '盟', '侵'];
  let 居座り = 0;
  for (let i = 0; i < 字.length - 1; i++) {
    if (!(印.includes(字[i].文) && 字[i].下 === 'middle')) continue;
    const 次 = 字.slice(i + 1).find((r) => !印.includes(r.文));
    if (次 && 次.下 === 'middle') 居座り++;
  }
  確('間柄の印で立てた揃えが、あとの字に居座らない', 居座り === 0, `居座り ${居座り}件`);

  console.log(`\nエラー: ${咎.length ? 咎.join(' / ') : 'なし'}`);
  process.exit(咎.length ? 1 : 0);
})();
