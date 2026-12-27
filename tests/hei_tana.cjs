/* ============================================================
   眺めの兵の絵の棚（battle/jitsu/hei.js）の試験

   遊ぶ人の申し出（動画つき）：
     「この添付の動画みたいに兵がチラチラと移動していて挙動がおかしいので修正してほしいです」

   遠近のある眺めの兵は、骨組みから姿ごとに焼いた絵を、決まった広さの棚（層の束）に入れて貼る。もとは、棚の空きが
   無くなると一層をまるごと空けていた。いま映っている兵の絵もその層に入っているので、空けるたびに何十人もの絵が一度に
   消え、焼き直すまで、ぼやけた別の姿に替わっていた（見回して棚が一杯になると、それが数コマごとに続いた）。
   いまは、しばらく使っていない絵だけを捨てて、残りを詰め直す。
     一、棚が一杯になるまで見回しても、一コマに要る絵が入る広さなら、映っている兵の絵は欠けない
     二、詰め直しても、絵の中身は元のまま（別の絵と入れ替わらない・重ならない）。槍・竿・矢・煙・火の、いつも使う絵と、影の絵も同じ
         （いつも使う絵を控えに載せ忘れ、〇番の層を整理すると、長柄が黒や白の切れ切れの線に化けていたことがある）
     三、棚にどうしても入りきらないときだけ、似た絵で代える（倒れた兵を立ち姿で代えない）
   を確かめる。
   ============================================================ */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>'); global.window = dom.window; global.document = dom.window.document;
/* 画布の代わり。塗るたびに色の番を一つ進め、画素の読みは「いまの下書きの番」で埋めた板を返す（絵ごとに中身が違う） */
let 番 = 0;
const 筆 = new Proxy({}, { get: (t, p) => {
  if (p === 'measureText') return () => ({ width: 30 });
  if (p === 'clearRect') return () => { 番 = (番 + 1) % 60000; };
  if (p === 'getImageData') return (x, y, w, h) => { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < d.length; i += 4) { d[i] = 番 & 255; d[i + 1] = 番 >> 8; d[i + 2] = 7; d[i + 3] = 255; } return { data: d, width: w, height: h }; };
  if (p === 'createRadialGradient' || p === 'createLinearGradient') return () => ({ addColorStop: () => {} });
  return () => {};
}, set: () => true });
dom.window.HTMLCanvasElement.prototype.getContext = () => 筆;
global.Path2D = class { constructor() { return new Proxy(this, { get: (t, k) => (k in t ? t[k] : () => {}) }); } };
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };

/* 描く装置の代わり。送られた画素を層ごとに控える */
const 寸 = 1024;
const 装置 = () => {
  const 層 = new Map(); let 行 = 0, 飛x = 0, 飛y = 0;
  const gl = new Proxy({ UNPACK_ROW_LENGTH: 1, UNPACK_SKIP_PIXELS: 2, UNPACK_SKIP_ROWS: 3, UNPACK_IMAGE_HEIGHT: 4 }, { get: (t, p) => {
    if (p in t) return t[p];
    if (p === 'pixelStorei') return (k, v) => { if (k === 1) 行 = v; if (k === 2) 飛x = v; if (k === 3) 飛y = v; };
    if (p === 'texSubImage3D') return (_t, _l, x, y, l, w, h, _d, _f, _y, 板) => { let B = 層.get(l); if (!B) 層.set(l, B = new Uint8Array(寸 * 寸 * 4)); for (let i = 0; i < h; i++) { const a = ((飛y + i) * 行 + 飛x) * 4; B.set(板.subarray(a, a + w * 4), ((y + i) * 寸 + x) * 4); } };
    if (typeof p === 'string' && /^[A-Z0-9_]+$/.test(p)) return 100;
    return () => ({});
  } });
  return { G: { gl, 計: { 絵の量: 0 } }, 層 };
};
/* 兵を並べる。i 番の兵の姿は (コマ, 向き) で決める */
const 並べる = (数, 姿を, 目を, 側を = (i) => i & 1) => {
  const f = new Float32Array(数 * 8), k = new Int32Array(数);
  for (let i = 0; i < 数; i++) { const o = i * 8; f[o] = (i % 12) * 7 - 40; f[o + 1] = ((i / 12) | 0) * 7; f[o + 2] = 1; f[o + 3] = 1; f[o + 4] = -1; f[o + 6] = 姿を(i) >= 96 ? 1 : 0; k[i] = H.札の鍵を組む(側を(i), i % 7 === 0 ? 3 : 0, 0, 0, 目を(i), 姿を(i), 0); }
  return { 数, f, k };
};
const 眺 = { 目: [0, 62, 118], 前向: [0, 0, -1], 焦: 1900, 日: [0.4, 0.6, 0.6], 立丈: () => 0, 地丈: () => 0, 焼ms: 1e9 };

console.log('── 一　棚が一杯になるまで見回しても、映っている兵の絵は欠けない');
{
  const { G, 層 } = 装置(), 棚 = H.兵の棚を作る(G, { 寸, 層: 3, 即: true, 限: 400 });
  /* 六十人が、向きを変えながら歩きつづける。足のコマは六枚に一つ、向きは四十枚に一つ、一人ずつずれて進む（実の歩みに近い）。
     一コマに要る絵は棚の半分より少ないが、通して見る絵は棚に入りきらない */
  let 欠け回 = 0, 欠け最大 = 0, 整理回 = 0, 違い = 0, 見た = 0, 中身 = new Map(), 最大一度 = 0, 常違い = 0, 常見た = 0, 常動いた = 0, 影違い = 0, 影見た = 0; const 常中身 = new Map(), 常所 = new Map(), 影中身 = new Map();
  for (let t = 0; t < 600; t++) {
    const 兵 = 並べる(60, (i) => 32 + (((((t + i) / 6) | 0) * 2 + i * 5) % 48), (i) => (((t + i * 3) / 40) | 0) + i);
    棚.組む(兵, 眺, null);
    if (棚.計.欠 > 0) { 欠け回++; 欠け最大 = Math.max(欠け最大, 棚.計.欠); }
    整理回 = 棚.計.整理;
    /* いつも使う絵と影の絵も、焼いたときの番のまま（影は縁を暈すので、真ん中の画素で見る） */
    { const 読む = (s, x, y) => { const B = 層.get(s.l), p = ((s.y + y) * 寸 + s.x + x) * 4; return B[p] + B[p + 1] * 256; };
      for (const [名, s] of Object.entries(棚.常)) { const a = [読む(s, 0, 0), 読む(s, s.幅 - 1, 0), 読む(s, 0, s.高 - 1), 読む(s, s.幅 - 1, s.高 - 1), 読む(s, s.幅 >> 1, s.高 >> 1)].join(), 所 = `${s.l}/${s.x}/${s.y}`; 常見た++; if (!常中身.has(名)) 常中身.set(名, a); else if (常中身.get(名) !== a) 常違い++; if (常所.has(名) && 常所.get(名) !== 所) 常動いた++; 常所.set(名, 所); }
      if (t % 6 === 0) for (const [名, s] of 棚.影札ら) { const a = 読む(s, s.幅 >> 1, s.高 >> 1), 前 = 影中身.get(名); 影見た++; if (前 && 前[0] === s) { if (前[1] !== a) 影違い++; } else 影中身.set(名, [s, a]); } }
    /* 二の確かめ：棚の絵の四隅と真ん中の画素が、焼いたときの番のまま */
    if (t % 6 === 0) { let 今 = 0; for (const [名, s] of 棚.札ら) { if (s.x == null) continue; const B = 層.get(s.l), 番を = (x, y) => { const p = ((s.y + y) * 寸 + s.x + x) * 4; return B[p] + B[p + 1] * 256; }; const a = 番を(0, 0), 揃 = [番を(s.幅 - 1, 0), 番を(0, s.高 - 1), 番を(s.幅 - 1, s.高 - 1), 番を(s.幅 >> 1, s.高 >> 1)].every((v) => v === a); 見た++; 今++; if (!揃 || (中身.has(s) && 中身.get(s) !== a)) 違い++; 中身.set(s, a); } 最大一度 = Math.max(最大一度, 今); }
  }
  確('棚は何度も一杯になり、そのたびに整理した', 整理回 >= 3, `${整理回} 回・一度に入っていた絵は多くて ${最大一度} 枚・焼いた絵は ${棚.計.焼} 枚`);
  確('それでも、映っている兵の絵は一度も欠けない', 欠け回 === 0, `欠けたコマ ${欠け回}／600・一コマの欠けは多くて ${欠け最大} 人`);
  確('詰め直しても、絵の中身は焼いたときのまま', 見た > 1000 && 違い === 0, `違い ${違い}／${見た}`);
  確('槍・竿・矢・煙・火の絵も、焼いたときのまま', 常中身.size >= 16 && new Set(常中身.values()).size === 常中身.size && 常見た > 5000 && 常違い === 0, `違い ${常違い}／${常見た}（${常中身.size} 種・置き場が動いた ${常動いた} 度）`);
  確('影の絵も、焼いたときのまま', 影見た > 500 && 影違い === 0, `違い ${影違い}／${影見た}`);
}

console.log('\n── 二　入りきらないときは、似た絵で代える');
{
  const { G } = 装置(), 棚 = H.兵の棚を作る(G, { 寸, 層: 1, 即: true, 限: 900 });
  /* 一層に入りきらない数の姿。六人に一人は倒れている */
  let 描いた = 1e9, 人 = 0, 欠 = 0;
  for (let t = 0; t < 40; t++) { const 兵 = 並べる(400, (i) => (i % 6 === 0 ? 96 + (i % 5) : 32 + ((t + i) % 48)), (i) => i); 棚.組む(兵, 眺, null); 人 = 兵.数; 欠 = Math.max(欠, 棚.計.欠); if (t > 6) 描いた = Math.min(描いた, 棚.札数); }
  確('（絵が足りないコマがある）', 欠 > 0, `多くて ${欠} 人`);
  確('足りない兵も、代わりの絵で描く', 描いた >= 人 * 0.97, `札 ${描いた}／兵 ${人}`);
}

console.log(咎.length ? `\nエラー: ${咎.length} 件　${咎.join('・')}` : '\nエラー: なし');
process.exit(咎.length ? 1 : 0);
