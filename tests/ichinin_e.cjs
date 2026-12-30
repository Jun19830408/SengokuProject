/* 一人称の絵（背中越しを、俯瞰と同じ描き手で描くとき）の、写しの運びと姿の選び（hitori/senaka.js 降りの眺め・姿の鍵）。

   遊ぶ人の申し出：「一人称視点と俯瞰視点で画質というか絵の差がありすぎて、一人称視点(特に風雲モードで)がチープに感じます。俯瞰視点の絵を
   一人称視点にも反映してもらえないでしょうか？」。前の申し出：「ピンチイン、アウトでスムーズに一人称視点までいけるようにしたい」
   次を検める。

     一、盤の眺めから肩の後ろの眺めまで、一つの写しがなめらかに移る。始めは盤の眺めと、終わりは肩の後ろの眺めと、ぴたりと同じ。
         途中で跳ばず、向きは近いほうへ回り、目は地の下へ潜らない
     二、突き合いの姿を、俯瞰の兵の絵の姿に正しく直す。向きは十六のうちいちばん近いものを選び、境目で行ったり来たりしない。
         突きのコマは進むほどに先へ進む。騎馬や歩みの姿には手を付けない

   絵そのもの（色・木・兵）は、画面で撮って確かめる。値は仮 */
const path = require('path'), fs = require('fs'), esbuild = require('esbuild'), { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' }); global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
const ROOT = path.join(__dirname, '..'), out = path.join(ROOT, 'build', 'ichinin_e.cjs'); fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
esbuild.buildSync({ stdin: { contents: `export { 降りの眺め, 姿の鍵, 歩の尺 } from "./src/hitori/senaka.js"; export { 鍵を組む, 受けの姿, 種番, 側番 } from "./src/battle/rittai_fuda.js";`, resolveDir: ROOT },
  bundle: true, platform: 'node', format: 'cjs', outfile: out, loader: { '.js': 'jsx', '.jsx': 'jsx', '.json': 'json' }, logLevel: 'error' });
const A = require(out), 尺 = A.歩の尺, rad = Math.PI / 180;
const 咎 = [], 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
const 角 = (d) => { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }, 近い = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));

/* 盤の眺めの目（battle/jitsu/enkin.js 据える と同じ決め方。地は平ら） */
const 盤の目 = (cam, W, H, r, 俯, z = 0) => { const 画角 = Math.max(42, Math.min(62, 2 * Math.atan(Math.tan(20 * rad) / (W / H)) / rad)), 焦 = H / 2 / Math.tan(画角 * rad / 2), D = 焦 / cam.s, 向 = -90 - 90 * r, ca = Math.cos(向 * rad), sa = Math.sin(向 * rad), c = Math.cos(俯 * rad);
  return { 形: { 目: [cam.x - ca * c * D, z + Math.sin(俯 * rad) * D, cam.y - sa * c * D], 向, 俯, 画角 }, D, 焦, x: cam.x, y: cam.y, z, W, H }; };
/* 写し（m・北が上）で、盤の点 (x, y, 高) が画のどこに写るか */
const 写す = (写, w, h, x, y, 高 = 0) => { const X = x * 尺 - 写.x, Z = -y * 尺 - 写.z, Y = 高 * 尺 - 写.h, fx = Math.cos(写.a), fz = Math.sin(写.a), 奥 = X * fx + Z * fz, 右 = X * fz - Z * fx, c = Math.cos(写.俯), s = Math.sin(写.俯), 前 = 奥 * c - Y * s, 上 = 奥 * s + Y * c; return [w / 2 + 写.焦 * 右 / 前, h / 2 - 写.焦 * 上 / 前, 前]; };
/* 同じ点が、盤の眺めではどこに写るか（battle/jitsu の決め方：向は盤の右からの度、俯は見下ろす度） */
const 盤に写す = (目, x, y, 高 = 0) => { const [ex, ez, ey] = 目.形.目, a = 目.形.向 * rad, p = 目.形.俯 * rad, dx = x - ex, dy = y - ey, dz = 高 - ez, 奥 = dx * Math.cos(a) + dy * Math.sin(a), 右 = -dx * Math.sin(a) + dy * Math.cos(a), 前 = 奥 * Math.cos(p) - dz * Math.sin(p), 上 = 奥 * Math.sin(p) + dz * Math.cos(p); return [目.W / 2 + 目.焦 * 右 / 前, 目.H / 2 - 目.焦 * 上 / 前, 前]; };

console.log('一、盤の眺めから、肩の後ろの眺めまで');
const 場合 = [['南から・横長', { x: 4200, y: 3100, s: 7.2 }, 960, 540, 0, 38, { x: 4230 * 尺, z: -3080 * 尺, a: 0.4, h: 3.3 }], ['東寄り・縦長（スマホ）', { x: 1500, y: 5200, s: 3.1 }, 390, 700, 1.3, 47, { x: 1420 * 尺, z: -5290 * 尺, a: -2.9, h: 3.3 }], ['北から・遠い', { x: 7000, y: 900, s: 0.35 }, 1280, 720, 2, 55, { x: 6400 * 尺, z: -1300 * 尺, a: 3.0, h: 3.3 }]];
for (const [名, cam, W, H, r, 俯, 肩] of 場合) { const 目 = 盤の目(cam, W, H, r, 俯), 眺 = (u) => A.降りの眺め(肩, { u }, W, 目), 始 = 眺(0), 終 = 眺(1);
  let 外れ = 0; for (const [dx, dy, dz] of [[0, 0, 0], [40, 0, 0], [0, 30, 0], [-25, -20, 6]]) { const p = 写す(始, W, H, cam.x + dx, cam.y + dy, dz), q = 盤に写す(目, cam.x + dx, cam.y + dy, dz); 外れ = Math.max(外れ, Math.hypot(p[0] - q[0], p[1] - q[1])); }
  確(`${名}：始めは、盤の眺めと同じ所に写る`, 外れ < 0.01 && 近い(始.焦, 目.焦) && 近い(始.一m, 3.2), `ずれ ${外れ.toFixed(5)}点`);
  確(`${名}：終わりは、肩の後ろの眺めそのもの`, 近い(終.x, 肩.x) && 近い(終.z, 肩.z) && 近い(終.h, 肩.h) && Math.abs(角(終.a - 肩.a)) < 1e-6 && 近い(終.俯, 13 * rad, 1e-3) && 近い(終.焦, W * 0.6) && 近い(終.一m, 1 / 尺));
  let 跳 = 0, 回 = 0, 潜 = 1e9, 戻 = 0, 前 = 始, 巡 = 0; for (let k = 1; k <= 200; k++) { const v = 眺(k / 200); 跳 = Math.max(跳, Math.hypot(v.x - 前.x, v.z - 前.z, v.h - 前.h) / Math.min(v.距, 前.距)); const d = 角(v.a - 前.a); 回 = Math.max(回, Math.abs(d)); 巡 += Math.abs(d); 潜 = Math.min(潜, v.h); if ((始.距 > 終.距 ? v.距 - 前.距 : 前.距 - v.距) > 1e-6) 戻++; 前 = v; }
  確(`${名}：途中で跳ばない（二百に割った一つで動くのは、見る所までの隔たりの二割まで、回るのは三度まで）`, 跳 < 0.2 && 回 < 3 * rad && 戻 === 0, `動き ${(跳 * 100).toFixed(1)}％　回り ${(回 / rad).toFixed(2)}度`);
  確(`${名}：向きは近いほうへ回り、目は地の下へ潜らない`, 巡 <= Math.abs(角(終.a - 始.a)) + 1e-6 && 潜 >= 1.2 - 1e-9, `回った角 ${(巡 / rad).toFixed(0)}度　いちばん低い目 ${潜.toFixed(1)}m`); }

console.log('二、突き合いの姿');
{ const 槍 = (目, 姿) => A.鍵を組む(A.側番.P, A.種番.yari, 1, 2, 目, 姿, 1), 目の = (k) => (k >>> 8) & 15, 姿の = (k) => k & 255, 残り = (k) => k & ~0xFFF;
  const ex = 1000, ey = 1040, x = 1000, y = 1000;                                          // 写しは、兵の南（手前）四十歩から北を見る
  const 向き = (a) => ({ fx: Math.cos(a), fz: Math.sin(a) });
  const 番 = (a, 元 = 0) => 目の(A.姿の鍵(槍(元, 0), 向き(a), x, y, ex, ey)); const 一巡 = []; for (let k = 0; k < 16; k++) 一巡.push(番(k * Math.PI / 8, (k + 8) % 16));
  確('向きは十六とおりに分かれ、一回りで元へ戻る', new Set(一巡).size === 16 && 番(Math.PI * 2, 5) === 一巡[0], 一巡.join('・'));
  /* 写しに背を向けている兵（北を向く）は背中の絵、写しを向いている兵は正面の絵。一巡りの半分だけ離れる */
  確('背を向けた兵と、こちらを向いた兵の絵は、一回りの半分だけ離れる', (番(Math.PI / 2, 3) - 番(-Math.PI / 2, 3) + 16) % 16 === 8, `北 ${番(Math.PI / 2, 3)}　南 ${番(-Math.PI / 2, 3)}`);
  { const 基 = 番(0.9, 12); let 変 = 0, 前 = 基; for (let t = 0; t < 200; t++) { const a = 0.9 + Math.sin(t * 1.7) * 0.02 + (t % 2 ? 0.01 : -0.01), k = 目の(A.姿の鍵(槍(前, 0), 向き(a), x, y, ex, ey)); if (k !== 前) 変++; 前 = k; } 確('わずかに揺れても、向きの絵は行ったり来たりしない', 変 <= 1, `替わった数 ${変}`); }
  { /* 境目の真上でも、一度決めたら動かない */ const 刻 = Math.PI / 8; let 境 = null; for (let a = 0; a < 刻 * 1.01; a += 0.001) if (番(a, 9) !== 番(0, 9)) { 境 = a; break; } let 変 = 0, 前 = 番(境 - 0.01, 9); for (let t = 0; t < 200; t++) { const k = 目の(A.姿の鍵(槍(前, 0), 向き(境 + (t % 2 ? 0.015 : -0.015)), x, y, ex, ey)); if (k !== 前) 変++; 前 = k; } 確('向きの境目で揺れても、絵は行ったり来たりしない', 境 != null && 変 <= 1, `境 ${(境 / rad).toFixed(1)}度　替わった数 ${変}`); }
  const 突 = []; for (let k = 0; k <= 20; k++) 突.push(姿の(A.姿の鍵(槍(3, 5), { ...向き(0), 働: '突', 進: k / 20 }, x, y, ex, ey)));
  確('突きのコマは、進むほどに先へ進み、六つを順に使う', 突.every((v, i) => !i || v >= 突[i - 1]) && 突[0] === 11 && 突[20] === 16 && new Set(突).size === 6, 突.join('・'));
  確('受けは受けの姿に、構えは構えの姿になる', 姿の(A.姿の鍵(槍(3, 0), { ...向き(0), 働: '構', 受: true }, x, y, ex, ey)) === A.受けの姿 && 姿の(A.姿の鍵(槍(3, 0), { ...向き(0), 働: '構' }, x, y, ex, ey)) === 5);
  const 歩 = A.鍵を組む(A.側番.P, A.種番.yari, 1, 2, 3, 40, 1), 馬種 = Object.keys(A.種番).find((n) => A.種番[n] !== A.種番.yari), 馬 = A.鍵を組む(A.側番.E, A.種番[馬種], 1, 2, 3, 5, 1);
  確('ほかの兵科の姿には手を付けない。側・兵科・癖・色も変えない', 姿の(A.姿の鍵(馬, { ...向き(0), 働: '突', 進: 0.5 }, x, y, ex, ey)) === 5 && 残り(A.姿の鍵(馬, { ...向き(1), 働: '突', 進: 0.5 }, x, y, ex, ey)) === 残り(馬) && 残り(A.姿の鍵(歩, 向き(1), x, y, ex, ey)) === 残り(歩) && 姿の(A.姿の鍵(歩, 向き(1), x, y, ex, ey)) === 40, 馬種); }

console.log(咎.length ? `\nエラー: ${咎.length}件\n  ` + 咎.join('\n  ') : '\nエラー: なし'); process.exit(咎.length ? 1 : 0);
