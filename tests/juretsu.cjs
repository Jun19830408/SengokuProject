/* 狭い街道の縦の列と、深田（battle/juretsu.js、battle/jitsu/toji.js 深田を量る、battle/jitsu/ba.js、hitori/tezei.js 手勢を親に付ける）。

   遊ぶ人がご了承くださった案は「街道（田の中の一本道では横に並べない。速く崩れずに進める）」「深田・湿地（列が割れ、向き直りが遅い）」であった。
   次を検める。

     一、両脇のふさがった街道を見分ける。開けた街道・城攻めの盤・筋書きの戦（関ヶ原と長篠）では、狭い所を挙げない
     二、深田は、田のうち、近い川や湖の水の高さに近い所だけである。足は平地の半分に届かない
     三、道順に沿って歩む隊は、狭い所で縦の列になる。組は道の上を歩み、飛ばず（騎馬の駆け足より速く動かず）、隊列が前より崩れず、
         抜ければ元の並びに戻る
     四、手ずから指した隊は、指した所までの筋が狭い街道と重なるときだけ縦の列で進み、指した所に着く。筋が街道から離れていれば、
         列にならずにまっすぐ進む
     五、敵が近くに見えれば列を解く
     六、二つの隊が続いても、どちらも着く。後ろの隊が待つのは二十秒まで
     七、遊ぶ人の手勢は、上役の隊の列に入り、抜ければ持ち場に戻る

   値はすべて仮。見本の元は tests/ba/ */
const path = require('path'), fs = require('fs'), esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..'), out = path.join(ROOT, 'build', 'juretsu.cjs'); fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
esbuild.buildSync({ stdin: { contents: `export * from "./src/battle/castleMap.js"; export * from "./src/battle/field.js"; export * from "./src/battle/jitsu/michiba.js"; export { 城の野を組む } from "./src/battle/jitsu/shiroba.js"; export * from "./src/battle/corps.js"; export { createBattle, stepBattle } from "./src/battle/engine.js";
export { 野の道 } from "./src/battle/route.js"; export * from "./src/battle/juretsu.js"; export { 手勢を組む } from "./src/hitori/tezei.js"; export { initState } from "./src/core/state.js"; export { 縄張りを引く } from "./src/data/nawabari.js"; export { 場を起こす } from "./src/battle/jitsu/ba.js";
export * as 関 from "./src/data/sekigahara.js"; export * as 長 from "./src/data/nagashino.js";`, resolveDir: ROOT }, bundle: true, platform: 'node', format: 'cjs', outfile: out, loader: { '.jsx': 'jsx', '.json': 'json' }, logLevel: 'error' });
const A = require(out);

const 咎 = [], 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 4242; Math.random = () => { 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 読む = (名) => JSON.parse(fs.readFileSync(path.join(__dirname, 'ba', 名 + '.json'), 'utf8')), 盤 = (名, 設 = {}) => { A.setBattleMap(null); A.筋書きを解く(); return A.街道の野を組む(読む(名), 9000, 8, 設); };
const 続きら = (表) => { const 走 = []; if (表) 表.点.forEach((P, 道) => { for (let k = 0; k < P.length; k++) if (P[k].狭) { let e = k; while (e < P.length && P[e].狭) e++; 走.push({ 道, a: k, z: e - 1, 長: (e - k) * 20 }); k = e; } }); return 走.sort((p, q) => q.長 - p.長); };
const 将 = (i, L) => ({ id: `g${i}`, name: `将${i}`, lead: L, valor: 60, wit: 55, gov: 55, retinue: 400, retTrain: 70, unity: 60 });
const 塞ぐ = new Set(['forest', 'yamamori', 'kyushamen', 'fukada', 'marsh']), 締まり = (c) => c.squads.reduce((u, q) => u + q.cohesion, 0) / c.squads.length;

console.log('一、狭い街道の見分け');
{ const 森 = 続きら(A.狭い街道(盤('yatsushiro--izumi'))), 田 = 続きら(A.狭い街道(盤('kosokabe--aki'))), 開 = 続きら(A.狭い街道(盤('shobata--nagashima')));
  確('森の中の街道（八代と出水のあいだ）に、百二十歩より長い狭い所がある', 森.length && 森[0].長 >= 200, 森.map((r) => r.長).join('・') + '歩');
  確('深田の中の街道（高岡と安芸のあいだ）に、百二十歩より長い狭い所がある', 田.length && 田[0].長 >= 200, 田.map((r) => r.長).join('・') + '歩');
  確('開けた街道（勝幡と長島のあいだ）には、狭い所がない', 開.length === 0);
  A.筋書きを解く(); const s = A.initState('oda'), 城 = s.castles.find((c) => c.id === 'inabayama'), 元 = 読む('s_inabayama'), m = A.layoutCastleField(A.buildCastleMap(城, A.縄張りを引く('inabayama', 元)), { 広く: true, 城id: 'inabayama', 実: (m, r, 開) => A.城の野を組む(m, 元, r, 開) });
  確('城攻めの盤では、狭い所を挙げず、深田も置かない', !A.狭い街道(m.実の地.場) && !m.実の地.場.格.d.some((v) => A.格種[v] === 'fukada')); A.筋書きを解く(); A.setBattleMap(null);
  for (const [名, D] of [['関ヶ原', A.関], ['長篠', A.長]]) { const d = Object.values(D).find((v) => v && v.元 && v.実の設); 確(`${名}の戦いでは、狭い所を挙げない`, d && !A.狭い街道(A.場を起こす(d.元, d.実の設))); } }

console.log('二、深田');
{ const 場 = 盤('kosokabe--aki'), 実 = 場.実, { gw, gh, s, 内, 川位, 水, 深田 } = 実, { ce, w, h, d } = 場.格; let 深 = 0, 田 = 0, 外 = 0, 高 = 0; const 水ら = []; for (let j = 0; j < gh; j += 2) for (let i = 0; i < gw; i += 2) { const o = j * gw + i, v = 川位 ? 川位[o] : NaN; if (v === v) 水ら.push([i * s, j * s, v]); else if (水 && 水[o] > 127) 水ら.push([i * s, j * s, 内[o] + 1]); }
  for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) { const t = A.格種[d[j * w + i]]; if (t === 'ta') 田++; if (t !== 'fukada') continue; 深++; const x = (i + 0.5) * ce, y = (j + 0.5) * ce; let 隔 = 1e9, 位 = 0; for (const [a, b, v] of 水ら) { const q = (a - x) * (a - x) + (b - y) * (b - y); if (q < 隔) { 隔 = q; 位 = v; } } if (Math.sqrt(隔) > 740) 外++; if (内[Math.round(y / s) * gw + Math.round(x / s)] - 位 > 1.8) 高++; }
  確('深田が置かれ、ふつうの田より少ない', !!深田 && 深 > 100 && 深 < 田, `深田 ${(深 / (深 + 田) * 100).toFixed(0)}％`);
  確('深田は、どれも川か湖の七百歩ほどの内にある', 外 === 0, `外れ ${外}／${深}`); 確('深田は、近い水の高さとほとんど変わらない低い所にある', 高 / 深 < 0.05, `高い所 ${(高 / 深 * 100).toFixed(1)}％`);
  確('深田の足は、平地の半分に届かず、ふつうの田より遅い', A.野の足('fukada') < 0.5 && A.野の足('fukada') < A.野の足('ta'), `深田 ${A.野の足('fukada')}　田 ${A.野の足('ta')}`);
  const 素 = 盤('kosokabe--aki', { 深田: false }); 確('設けで深田を外せば、ふつうの田のままになる', !素.格.d.some((v) => A.格種[v] === 'fukada')); A.筋書きを解く(); }

/* 手ずから指す所。沿い … 始めから指した所までのまっすぐの筋から、街道が二十八歩より離れない、いちばん遠い街道の上の点。外し … 狭い街道の口から、街道と三十度ひらいた向きの三百歩先 */
function 指す所(P, k0, e, 何) {
  const s = P[k0]; if (何.外し) { const a = Math.atan2(P[k0 + e * 16].y - s.y, P[k0 + e * 16].x - s.x) + (何.外し > 0 ? 0.52 : -0.52); return { x: s.x + Math.cos(a) * 420, y: s.y + Math.sin(a) * 420 }; }
  let 良 = null; for (let n = 8; P[k0 + e * n]; n++) { const g = P[k0 + e * n], L = Math.hypot(g.x - s.x, g.y - s.y); let 離 = 0; for (let j = 1; j < n; j++) { const p = P[k0 + e * j]; 離 = Math.max(離, Math.abs((p.x - s.x) * (g.y - s.y) - (p.y - s.y) * (g.x - s.x)) / L); } if (離 < 28 && P[k0 + e * n].狭) 良 = g; } return 良; }
/* 狭い所の手前から向こうまで、一隊か二隊を歩かせる。何 … { 列: 縦の列を使うか, 手ずから, 沿い・外し: 手ずから指す所, 敵: 出口の先に敵を置く, 二隊, 手勢 } */
function 歩かせる(名, 番, 逆, 何) {
  const 場 = 盤(名), 走 = 続きら(A.狭い街道(場))[番], P = A.狭い街道(場).点[走.道]; if (!何.列) { 場.設.街道の列 = false; 場.狭い街道 = undefined; }
  const a = 逆 ? 走.z : 走.a, z = 逆 ? 走.a : 走.z, e = 逆 ? -1 : 1, 点 = (k) => P[Math.max(0, Math.min(P.length - 1, k))], 始 = 点(a - e * (何.沿い ? 2 : 14)), 終 = 何.沿い || 何.外し ? 指す所(P, a - e * (何.沿い ? 2 : 14), e, 何) : 点(z + e * 16), W = A.FIELD.w, H = A.FIELD.h; 種 = 4242;
  const 道 = A.野の道(始.x, 始.y, 終.x, 終.y, {}), 向 = Math.atan2(道[0].y - 始.y, 道[0].x - 始.x), 隊 = (i, x, y, 兵) => { const c = A.makeCorps('P', 将(i, 60), 400, 兵 - 400, 70, 70, x, y, 向, '#2F5D8C'); c.formation = '横陣'; A.placeSquads(c, true); for (const q of c.squads) q.cohesion = 75; return c; };
  const c = 隊(1, 始.x, 始.y, 1500), ら = [c]; if (何.二隊) ら.push(隊(3, 始.x - Math.cos(向) * 130, 始.y - Math.sin(向) * 130, 1000));
  const E = A.makeCorps('E', 将(2, 60), 100, 何.敵 ? 1100 : 200, 70, 70, 何.敵 ? 点(z + e * 何.敵).x : 終.x < W / 2 ? W - 60 : 60, 何.敵 ? 点(z + e * 何.敵).y : 終.y < H / 2 ? H - 60 : 60, 向 + Math.PI, '#B0483C'); A.placeSquads(E, true); E.auto = false; E.order = '守備'; E.tx = E.x; E.ty = E.y;
  const b = A.createBattle(ら, [E], 'P'); b.teki0 = 1; b.mode = 'field'; b.phase = 'fight'; b.dusk = 1e9; b.weather = '晴'; b.face = 'E'; b.aiClock = 1e9;
  for (const k of ら) { if (何.手ずから) { A.issueOrder(b, k, { order: '移動', tx: 何.指し直す ? 始.x + (終.x - 始.x) * 0.6 : 終.x, ty: 何.指し直す ? 始.y + (終.y - 始.y) * 0.6 : 終.y }); k.auto = false; } else { k.auto = true; k.order = '移動'; k.wp = A.野の道(k.x, k.y, 終.x, 終.y, {}); k.tx = k.wp[0].x; k.ty = k.wp[0].y; } }
  const 手 = 何.手勢 ? A.手勢を組む(b, c.id, { 名: '自分', 統率: 30, 武勇: 45, 手勢: 何.手勢, 数: 何.手勢 }) : null, r = { 長: 走.長, 着: null, 揃: null, 二着: null, 飛び: 0, 列秒: 0, 列総: 0, 道外: 0, 塞: 0, 総: 0, 解けた隔: null, 列数: 0, 列今: null, 待: 0, 手隔: 0, 手列: 0 }, 前 = new Map();
  for (const k of b.corps) k.squads.forEach((q) => 前.set(q, [q.x, q.y])); let 列だった = false;
  for (let t = 0.1; t < (何.限 || 90); t += 0.1) { b.aiClock = 1e9; A.stepBattle(b, 0.1);
    for (const k of [...ら, ...(手 ? [手] : [])]) for (const q of k.squads) { const [x, y] = 前.get(q) || [q.x, q.y]; if (Math.hypot(q.x - x, q.y - y) > 62) r.飛び++;      // 騎馬の組が持ち場へ駆けつける足で、五十八歩ほど
      前.set(q, [q.x, q.y]); if (q.men <= 0) continue; const L = A.terrainAt(q.x, q.y); r.総++; if (塞ぐ.has(L)) r.塞++; if (k.縦列 && q.列態 === 1) { r.列総++; if (L !== 'road' && L !== 'bridge') r.道外++; } }
    if (c.縦列 && c.縦列 !== r.列今) { r.列今 = c.縦列; r.列数++; } if (何.指し直す && !r.直 && r.列秒 > 0.8) { r.直 = true; A.issueOrder(b, c, { order: '移動', tx: 終.x, ty: 終.y }); }
    if (A.縦列中(c)) { r.列秒 += 0.1; 列だった = true; } else if (列だった && 何.敵 && r.解けた隔 == null) r.解けた隔 = Math.hypot(E.x - c.x, E.y - c.y); if (ら[1] && ら[1].列待ち) r.待 += 0.1; if (手) { r.手隔 = Math.max(r.手隔, Math.hypot(手.x - c.x, 手.y - c.y)); if (手.縦列) r.手列 += 0.1; }
    if (r.着 == null && Math.hypot(c.x - 終.x, c.y - 終.y) < 30) r.着 = t; if (ら[1] && r.二着 == null && Math.hypot(ら[1].x - 終.x, ら[1].y - 終.y) < 170) r.二着 = t;
    if (r.着 != null && r.揃 == null && c.squads.filter((q) => Math.hypot(q.x - c.x - q.slotX, q.y - c.y - q.slotY) < 45).length >= c.squads.length * 0.9) r.揃 = t; if (r.揃 != null && (!ら[1] || r.二着 != null) && !何.敵 && ((!c.縦列 && !(手 && 手.縦列)) || t > r.揃 + 15)) break; if (何.敵 && c.squads.some((q) => q.engaged)) { r.噛 = t; break; } }
  r.締 = 締まり(c); r.的 = Math.hypot(終.x - 始.x, 終.y - 始.y); r.末 = { 隔: Math.hypot(c.x - 終.x, c.y - 終.y), 的のまま: Math.hypot(c.tx - 終.x, c.ty - 終.y) < 1 && !(c.wp && c.wp.length), 手ずから: !c.auto, 縦列: !!c.縦列, 手縦列: !!(手 && 手.縦列), 手隔: 手 ? Math.hypot(手.x - c.x, 手.y - c.y) : 0 }; A.筋書きを解く(); return r; }
const 書 = (r) => `狭い所${r.長}歩　着${r.着 && r.着.toFixed(1)}秒　揃う${r.揃 && r.揃.toFixed(1)}秒　隊列${Math.round(r.締)}　森や深田にいた割${(r.塞 / r.総).toFixed(2)}`;

console.log('三、縦の列で進む');
for (const [名, 番, 訳] of [['yatsushiro--izumi', 0, '森の道'], ['yatsushiro--izumi', 1, '森の道の二つめ'], ['kosokabe--aki', 0, '深田の道']]) { const 前 = 歩かせる(名, 番, false, { 列: false }), 今 = 歩かせる(名, 番, false, { 列: true }); console.log(`    ${訳}　列なし：${書(前)}\n    ${訳}　縦の列：${書(今)}　列でいた${今.列秒.toFixed(1)}秒　道を外れた割${(今.道外 / Math.max(1, 今.列総)).toFixed(3)}`);
  確(`${訳}：縦の列になって着き、並びに戻る`, 今.列秒 > 1.5 && 今.着 != null && 今.揃 != null && !今.末.縦列); 確(`${訳}：列の組は道の上を歩む（外れは一割まで）`, 今.道外 / Math.max(1, 今.列総) <= 0.1); 確(`${訳}：組が飛ばない`, 今.飛び === 0, `${今.飛び}`);
  確(`${訳}：森や深田に踏み込む割が、列なしより小さい`, 今.塞 / 今.総 < 前.塞 / 前.総); 確(`${訳}：隊列が列なしより崩れない`, 今.締 >= 前.締 - 2, `${Math.round(前.締)}→${Math.round(今.締)}`); 確(`${訳}：着くのが列なしの倍よりは遅れない`, 今.着 <= 前.着 * 2 + 4); }

console.log('四、手ずから指した隊');
{ const 沿 = 歩かせる('yatsushiro--izumi', 0, false, { 列: true, 手ずから: true, 沿い: true }), 前 = 歩かせる('yatsushiro--izumi', 0, false, { 列: false, 手ずから: true, 沿い: true });
  console.log(`    街道に沿って指す　列なし：${書(前)}\n    街道に沿って指す　縦の列：${書(沿)}　指した所まで${Math.round(沿.的)}歩`);
  確('指した所までの筋が狭い街道と重なれば、縦の列で進む', 沿.列秒 > 1, `列でいた${沿.列秒.toFixed(1)}秒`); 確('指した所に着き、行き先は指したまま変わらない', 沿.着 != null && 沿.末.隔 < 30 && 沿.末.的のまま && 沿.末.手ずから && !沿.末.縦列, `指した所から${Math.round(沿.末.隔)}歩`);
  確('街道の上を行く分、隊列が崩れにくい', 沿.締 > 前.締, `${Math.round(前.締)}→${Math.round(沿.締)}`);
  const 直 = 歩かせる('yatsushiro--izumi', 0, false, { 列: true, 手ずから: true, 沿い: true, 指し直す: true }); console.log('  途中で先を指し直す　' + 書(直)); 確('列で進む途中に同じ道の先を指し直しても、列を組み直さずに着く', 直.直 && 直.列数 === 1 && 直.着 != null && 直.末.隔 < 30 && 直.末.的のまま, `列を組んだ数${直.列数}　初めから指したとき${沿.着 && 沿.着.toFixed(1)}秒`);
  const 外 = [1, -1].map((v) => 歩かせる('yatsushiro--izumi', 0, false, { 列: true, 手ずから: true, 外し: v, 限: 60 })); 確('指した所が街道から離れていれば、列にならずに進む', 外.every((r) => r.列秒 === 0), 外.map((r) => `着${r.着 && r.着.toFixed(1)}秒`).join('・')); }

console.log('五、敵が見えたとき');
{ const r = 歩かせる('kosokabe--aki', 0, false, { 列: true, 敵: 14, 限: 60 }); 確('縦の列で進み、敵と当たる前に列を解く', r.列秒 > 0 && r.解けた隔 != null && r.噛 != null, `列でいた${r.列秒.toFixed(1)}秒　敵まで${r.解けた隔 && Math.round(r.解けた隔)}歩で解く　${r.噛 && r.噛.toFixed(1)}秒で当たる`); 確('列を解くのは、敵まで四百五十歩の内になってから', r.解けた隔 != null && r.解けた隔 <= 450 && r.解けた隔 > 100); }

console.log('六、続く二隊');
{ const r = 歩かせる('yatsushiro--izumi', 0, false, { 列: true, 二隊: true, 限: 120 }); 確('二隊とも着く', r.着 != null && r.二着 != null, `前の隊${r.着 && r.着.toFixed(1)}秒　後ろの隊${r.二着 && r.二着.toFixed(1)}秒`); 確('後ろの隊が待つのは、二十秒まで', r.待 <= 20.5, `${r.待.toFixed(1)}秒`); 確('組が飛ばない', r.飛び === 0, `${r.飛び}`); }

console.log('七、遊ぶ人の手勢');
for (const n of [50, 400]) { const r = 歩かせる('yatsushiro--izumi', 0, false, { 列: true, 手勢: n }); 確(`手勢${n}人は、上役の列に入って進み、着く`, r.手列 > 1 && r.着 != null && r.飛び === 0, `列にいた${r.手列.toFixed(1)}秒　上役からの隔たり${Math.round(r.手隔)}歩まで`); 確(`手勢${n}人は、抜ければ列を離れて持ち場に戻る`, !r.末.手縦列 && r.末.手隔 < 90, `${Math.round(r.末.手隔)}歩`); }

console.log(咎.length ? `\nエラー: ${咎.length}件\n  ` + 咎.join('\n  ') : '\nエラー: なし'); process.exit(咎.length ? 1 : 0);
