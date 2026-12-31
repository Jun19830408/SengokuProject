/* 城攻めの盤を、城ごとの実際の土地に据える（battle/jitsu/shiroba.js・shirogata.js・shiroe.js・hitori/chi_shiro.js）。

   遊ぶ人の申し出は「城攻めのマップは今までと変わりがありません。こちらも合戦モード同様、リアルに作り変えていきたいです。」
   であった。盤の外の土地・見た目・背中越しは作り替えるが、城の内の決まり（門・塀・堀・攻め口・守り）は変えない。次を検める。

     一、土地の元の名があり、見本の元は名が合い、同じ元からは同じ盤が起きる
     二、縄張り（曲輪・門・枡形・矢倉・堀）と、城の内の地の名は、これまでの盤と同じである
     三、寄せ手・後詰・前構えの席と付城は、盤の内の乾いた所に立ち、城山の内に入らず、重ならない
     四、外の門のどれにも、深い水を渡らずに寄せられる
     五、川は堀のすぐ外を通らず、流れの末は本流・海・盤の縁のどれかに着く。道の端は、城・村・ほかの道・盤の縁のどれかに着き、
         小道はほかの道のすぐ脇を並んで走らない。広い川の向こうの村にも道が届く。盤の外（絵だけ）でも、道は途中で切れず、遠い集落まで届き、広い川は野の中ほどで断ち切れない。城の両側で切られた道の片割れも、大手か門へつながる（若桜。片割れの端が、自分自身につながったと数えられ、川岸で切れていた）
     六、曲輪は内ほど高く、坂の足は城山の内で一である。水堀の水は岸より低い
     七、日暮れの刻と後詰の来る刻は、真っすぐの道のりより短くならず、遠回りの分だけ延びる
     八、立つもの（石垣・塀・門・矢倉・御殿）の絵の頂に、数でないものが無い。門が破れれば積み直す
         海と湖では、水底の色に塗る地は水面より下にあり、岸は切り立たない（堀の外の土手が湖の中まで盛られ、久留米城の後ろの水面に暗い四角が見えていた）
     九、背中越し：御殿と立っている矢倉は通り抜けられず、崩れた矢倉は通れる。写しは門の梁より上へ出ない。塀の向こうの者は隠れる。
         写しと自分のあいだに塀が入れば、写しを寄せる
     十、合戦を回すと、寄せ手が門に取り付き、堀や淵に入らない
     十一、道を行く隊は、小川の縁で行きつ戻りつして止まらない（遊ぶ人の申し出：「川でやはり先に進めなくなります」）。小田城の南の小川で、
         隊の目印だけがほかの隊に押されて向こうの縁の浅い所へ出たとき、行き先が細い淵の先にちらちらと見えるたびに岸へ戻る向きと進む向きが
         入れ替わり、「詰まった」の数えも戻るので、いつまでも渡れなかった（直す前は、三十六所から歩かせて二十四所で止まった）

   見本の元は tests/ba/s_*.json（平城の清洲、山城の小谷、川と海に挟まれた長島、川が城を巻く岡、街道が城の両側で切れる若桜。十一だけは小田）。tools/chizu2/shiro.cjs が作ったもの */
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const entry = path.join(ROOT, 'build', 'shiro_chi-entry.js');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(entry,
  'export { 城の場の名, 城の野を組む } from "../src/battle/jitsu/shiroba.js";\n'
+ 'export { 城の隔たり, 矩の隔たり } from "../src/battle/jitsu/shirogata.js";\n'
+ 'export { 城の静かなものを組む, 城の動くものを組む } from "../src/battle/jitsu/shiroe.js";\n'
+ 'export { 足もとを作る } from "../src/battle/jitsu/ashimoto.js";\n'
+ 'export { 岸を整える } from "../src/battle/jitsu/chikei_jitsu.js";\n'
+ 'export { 城の手, 天井, 壁を量る, 壁の仰, 腕の割 } from "../src/hitori/chi_shiro.js";\n'
+ 'export { 背中を始める, 与平を進める, 背中を描く, 障りの内 } from "../src/hitori/senaka.js";\n'
+ 'export { 高さ図を据える, 高さ図を外す } from "../src/battle/naname.js";\n'
+ 'export { FIELD, fieldScale, terrainAt, passable, 坂の足, 実の場, setFieldKind, setFieldSeed, layoutField } from "../src/battle/field.js";\n'
+ 'export { buildCastleMap, layoutCastleField, setBattleMap, 盤を写す, 縄張りを替えて, 寄せ手の陣, 後詰の口, 前構えの所, 付城を据える, routeToCastleGate, 門の輪, gatePos, 寄せる道のり, 足で量る } from "../src/battle/castleMap.js";\n'
+ 'export { makeCorps, placeSquads, corpsMen } from "../src/battle/corps.js";\n'
+ 'export { createBattle, stepBattle, 後詰の道の刻 } from "../src/battle/engine.js";\n'
+ 'export { 城方の隊を立てる } from "../src/battle/defense.js";\n'
+ 'export { initState } from "../src/core/state.js";\n'
+ 'export { 縄張りを引く } from "../src/data/nawabari.js";\n');
const out = path.join(ROOT, 'build', 'shiro_chi.cjs');
esbuild.buildSync({ entryPoints: [entry], bundle: true, format: 'cjs', outfile: out, loader: { '.jsx': 'jsx' }, logLevel: 'error' });
const A = require(out);

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 0x5e9c;
Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 尺 = 0.46;                                       // 背中越しの一歩（m）
const 鈍 = () => ({ addColorStop() {} });
const 作り筆 = () => new Proxy({ canvas: { width: 0, height: 0 }, createLinearGradient: 鈍, createRadialGradient: 鈍, createPattern: () => null, measureText: () => ({ width: 10 }),
  createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) },
  { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });      // 何も描かない筆
const 元を読む = (id) => JSON.parse(fs.readFileSync(path.join(__dirname, 'ba', `s_${id}.json`), 'utf8'));
const 見本 = ['kiyosu', 'odani', 'nagashima', 'oka', 'wakasa'], 元ら = Object.fromEntries(見本.map((id) => [id, 元を読む(id)]));
const 帳 = A.initState('oda'), 城を = (id) => ({ ...帳.castles.find((c) => c.id === id), local: 1200 });
const 据える = (id, 新 = true) => {
  A.setFieldKind('街道');
  const m = A.layoutCastleField(A.buildCastleMap(城を(id)), { 広く: true, 城id: id, 種: 7, 実: 新 ? (m2, r, 開) => A.城の野を組む(m2, 元ら[id], r, 開) : null });
  A.setBattleMap(m); return m;
};
const 水か = (n) => n === 'deep' || n === 'moat' || n === 'river';
const 名の印 = () => { const g = A.実の場.格; let h = 7; for (let i = 0; i < g.d.length; i += 7) h = (Math.imul(h, 31) + g.d[i]) | 0; return h; };

console.log('■ 一、土地の元');
{
  確('城の id から元の名が決まる。id が無ければ無い', A.城の場の名('kiyosu') === 's_kiyosu' && A.城の場の名(undefined) === null);
  確('見本の元は、名と広さが合う', 見本.every((id) => 元ら[id].名 === `s_${id}` && 元ら[id].FW === 9000 && 元ら[id].FH === 7800));
  据える('nagashima'); const a = 名の印(); 据える('nagashima'); 確('同じ元からは、同じ盤が起きる', a === 名の印());
}

for (const id of 見本) {
  const 旧 = 据える(id, false), 旧の名 = [], 点 = []; const 殻0 = 旧.layers[0];
  for (let v = -殻0.hh + 12; v < 殻0.hh - 12; v += 37) for (let u = -殻0.hw + 12; u < 殻0.hw - 12; u += 37) { 点.push([u, v]); 旧の名.push(A.terrainAt(旧.cx + u, 旧.cy + v)); }
  const 形を = (m) => JSON.stringify(m.layers.map((l) => [l.name, l.hw, l.hh, l.ox || 0, l.oy || 0, l.gates.map((g) => [g.key, g.face, g.off, g.w, g.masu, g.open, g.max])]).concat([m.t, m.fac.map((f) => [f.kind, Math.round((f.x - m.cx) * 10), Math.round((f.y - m.cy) * 10), f.r, f.max])]));
  const 旧の形 = 形を(旧), 旧R = 旧.域.r, 旧の直 = A.FIELD.h - 旧.cy;
  const 旧の隊 = Array.from({ length: 6 }, (_, i) => A.寄せ手の陣(旧, i, 6)), 旧の刻 = A.寄せる道のり(旧, 旧の隊, 旧の直);
  const m = 据える(id), 場 = A.実の場, 実 = 場.実, 名 = 帳.castles.find((c) => c.id === id).name;
  console.log(`■ 二〜八、${名}（盤 ${A.FIELD.w}×${A.FIELD.h} 歩）`);
  確('実際の土地の盤になる（城山の広さは、これまでと同じ）', !!m.実の地 && !!場 && m.域.r === 旧R);
  確('曲輪・門・枡形・矢倉の並びと堅さは、これまでと同じ', 形を(m) === 旧の形);
  { const 違 = 点.filter(([u, v], k) => A.terrainAt(m.cx + u, m.cy + v) !== 旧の名[k]).length; 確('城の内の地の名は、これまでと同じ', 違 === 0, `${点.length}所のうち違うもの ${違}`); }

  /* 三　席 */
  const R = m.域.r, 良い = (L) => L.every((p) => p.x > 40 && p.y > 40 && p.x < A.FIELD.w - 40 && p.y < A.FIELD.h - 40 && !水か(A.terrainAt(p.x, p.y)) && Math.hypot(p.x - m.cx, p.y - m.cy) > R);
  const 間 = (L) => { let d = 1e9; L.forEach((p, i) => { for (let j = 0; j < i; j++) d = Math.min(d, Math.hypot(p.x - L[j].x, p.y - L[j].y)); }); return Math.round(d); };
  const 寄 = Array.from({ length: 12 }, (_, i) => A.寄せ手の陣(m, i, 12)), 前 = Array.from({ length: 6 }, (_, i) => A.前構えの所(m, i, 6));
  確('寄せ手の十二隊は、城の外の乾いた所に、重ならずに並ぶ', 良い(寄) && 間(寄) >= 150, `いちばん近い二隊 ${間(寄)}歩`);
  確('前構えの六隊は、水の上に立たず、重ならない', 前.every((p) => !水か(A.terrainAt(p.x, p.y))) && 間(前) >= 120, `${間(前)}歩`);
  { let 悪 = 0, 近 = 1e9; for (let k = 0; k < 8; k++) { const L = Array.from({ length: 4 }, (_, i) => A.後詰の口(m, k * Math.PI / 4, i, 4, [])); if (!良い(L)) 悪++; 近 = Math.min(近, 間(L)); } 確('後詰は、八つの方角のどれから来ても、盤の内の乾いた所に、重ならずに現れる', 悪 === 0 && 近 >= 120, `いちばん近い二隊 ${近}歩`); }

  /* 四　道 */
  { let 水 = 0, 届 = 0, 数 = 0; for (const g of m.layers[0].gates) for (const p of 寄.slice(0, 6)) { 数++; const 道 = A.routeToCastleGate(m, g, p.x, p.y), 末 = 道[道.length - 1], gp = A.gatePos(m, A.門の輪(m, g), g); if (Math.hypot(末.x - gp.x, 末.y - gp.y) < 90) 届++; let x = p.x, y = p.y, w = 0; for (const q of 道) { const L = Math.hypot(q.x - x, q.y - y), n = Math.max(1, Math.ceil(L / 12)); for (let k = 0; k < n; k++) if (A.terrainAt(x + (q.x - x) * (k + 0.5) / n, y + (q.y - y) * (k + 0.5) / n) === 'deep') w += L / n; x = q.x; y = q.y; } 水 = Math.max(水, w); }
    確('外の門のどれにも、深い水を渡らずに寄せられる', 届 === 数 && 水 <= 30, `${届}／${数}・深い水 ${Math.round(水)}歩`); }

  /* 五　川 */
  { const 隔 = (x, y) => A.城の隔たり(実.城.形, x - m.cx, y - m.cy), 堀際 = [], 宙 = [];
    const 濡れ = (x, y) => { for (let r = 0; r <= 60; r += 15) for (let k = 0; k < 12; k++) if (A.terrainAt(x + Math.cos(k * 0.5236) * r, y + Math.sin(k * 0.5236) * r) === 'deep') return true; return false; };
    for (const r of 実.川) { const L = r.節; for (let i = 0; i + 1 < L.length; i++) for (let k = 0; k < 4; k++) { const x = L[i][0] + (L[i + 1][0] - L[i][0]) * k / 4, y = L[i][1] + (L[i + 1][1] - L[i][1]) * k / 4; if (隔(x, y) - r.幅 / 2 < 55) 堀際.push(r.名); }
      const [x, y] = L[L.length - 1]; if (x < 60 || y < 60 || x > 実.FW - 60 || y > 実.FH - 60) continue;
      const 川へ = Math.min(...実.川.filter((o) => o !== r).flatMap((o) => o.節.slice(1).map((q, i) => { const p = o.節[i], dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - p[0] - dx * t, y - p[1] - dy * t) - o.幅 / 2; }))); if (川へ > 40 && !濡れ(x, y)) 宙.push(r.名); }
    確('川は、堀の外の際から五十五歩より外を通る', 堀際.length === 0, `川 ${実.川.length}本 ${[...new Set(堀際)].join('・')}`);
    確('流れの末は、本流か海か盤の縁に着く', 宙.length === 0, 宙.join('・'));
    const 近い = (P, x, y) => { let d = 1e9, 向 = 0, 所 = null; for (let i = 0; i + 1 < P.length; i++) { const [ax, ay] = P[i], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), e = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (e < d) { d = e; 向 = Math.atan2(dy, dx); 所 = [ax + dx * t, ay + dy * t]; } } return [d, 向, 所]; };
    const 側 = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), 交わる = (a, b, p, q) => 側(a, b, p) * 側(a, b, q) < 0 && 側(p, q, a) * 側(p, q, b) < 0, 川を挟む = (a, b) => 実.川.some((s) => s.節.some((p, i) => i > 0 && 交わる(a, b, s.節[i - 1], p)));
    const 小道 = 実.野道 || [], 皆 = [...実.道, ...小道], 端 = [], 並ぶ = [];
    for (const r of 皆) for (const [x, y] of [r.節[0], r.節[r.節.length - 1]]) { if (x < 60 || y < 60 || x > 実.FW - 60 || y > 実.FH - 60 || 隔(x, y) < 60) continue;
      if (皆.some((o) => o !== r && 近い(o.節, x, y)[0] < (o.幅 + r.幅) / 2 + 5) || 実.村.some((v) => Math.hypot(v.x - x, v.y - y) < v.r + 40)) continue; 端.push(`${r.名}(${Math.round(x)},${Math.round(y)})`); }
    for (const r of 小道) { let 続 = 0, 最 = 0; for (let i = 0; i + 1 < r.節.length; i++) { const [ax, ay] = r.節[i], [bx, by] = r.節[i + 1], x = (ax + bx) / 2, y = (ay + by) / 2, 向 = Math.atan2(by - ay, bx - ax); 続 = 皆.some((o) => { if (o === r) return false; const [d, q, 所] = 近い(o.節, x, y); return d > 30 && d < 150 && Math.abs(Math.sin(q - 向)) < 0.26 && !川を挟む([x, y], 所); }) ? 続 + Math.hypot(bx - ax, by - ay) : 0; 最 = Math.max(最, 続); } if (最 > 300) 並ぶ.push(r.名); }
    確('道の端は、城か村かほかの道か盤の縁に着く', 端.length === 0, `道 ${皆.length}本 ${端.join('・')}`);
    確('小道は、川も挟まずに、ほかの道のすぐ脇を並んで走らない', 並ぶ.length === 0, 並ぶ.join('・'));
    const 盤の村 = 実.村.filter((v) => v.x > 0 && v.y > 0 && v.x < 実.FW && v.y < 実.FH), 道なし = 盤の村.filter((v) => !皆.some((r) => 近い(r.節, v.x, v.y)[0] <= Math.max(140, v.r + 60)));
    確('どの集落にも道が届く（長島の、広い川に囲まれた中州の村ひとつは舟で行く）', 道なし.length <= (id === 'nagashima' ? 1 : 0), `村 ${盤の村.length}・道の無い村 ${道なし.length}`);
    /* 盤の外（絵だけ。jitsu.js 外線・hirano.js 小道を引く）。外の遠い村からの小道が、升の縁で直角に曲がったり、ぷつりと切れたりしていた。端は、ほかの線・集落・水際・元のひろがりの端に着くか、先細り（点の四つめ）に消える */
    const 線 = 実.外線, [x0, y0, 広, 深] = 線.角, 外へ = (x, y) => Math.max(-x, x - 実.FW, -y, y - 実.FH), 奥か = (x, y) => Math.min(x - x0, y - y0, x0 + 広 - x, y0 + 深 - y) > 線.端 * 0.45;
    const 外水 = (x, y) => { const i = Math.round((x + 実.外余) / 実.g), j = Math.round((y + 実.外余) / 実.g); return !!実.水外 && i >= 0 && j >= 0 && i < 実.ow && j < 実.oh && 実.水外[j * 実.ow + i] > 100; }, 水際 = (x, y) => [0, 1, 2, 3, 4, 5, 6, 7].some((k) => 外水(x + Math.cos(k * 0.7854) * 90, y + Math.sin(k * 0.7854) * 90));
    const 外の村 = 元ら[id].村.map((v) => ({ x: v.x - 実.野.x0, y: v.y - 実.野.y0, r: v.r || 95 })).filter((v) => 外へ(v.x, v.y) > 0), 里か = (x, y) => 外の村.some((v) => Math.hypot(v.x - x, v.y - y) < v.r + 60) || 実.外家.some((k) => Math.hypot(k.x - x, k.y - y) < 150);
    const 切れ = (ら, 細い, 触れる, 里) => ら.flatMap((r, i) => (r.幅 <= 細い ? [] : [r.節[0], r.節[r.節.length - 1]].filter(([x, y, , 細 = 1]) => 外へ(x, y) > 90 && 細 > 0.2 && 奥か(x, y) && !水際(x, y) && !(里 && 里か(x, y)) && !ら.some((o, k) => k !== i && 近い(o.節, x, y)[0] < 触れる(o, r)))).map(([x, y]) => [Math.round(x), Math.round(y)]));
    const 道切 = 切れ(線.道, 0, (o, r) => (o.幅 + r.幅) / 2 + 3, true), 川切 = 切れ(線.川, 12, (o) => o.幅 / 2 + 30, false), 外なし = 外の村.filter((v) => !外水(v.x, v.y) && !線.道.some((r) => 近い(r.節, v.x, v.y)[0] <= Math.max(160, v.r + 60)));
    確('盤の外でも、道は途中で切れず、どの集落にも道が届き、広い川は断ち切れない', !道切.length && !川切.length && !外なし.length, `外の集落 ${外の村.length}・切れる道 ${JSON.stringify(道切)}・切れる川 ${JSON.stringify(川切)}・道の無い集落 ${外なし.length}`); }

  /* 六　高さ */
  { const 手 = A.足もとを作る(場), 外の際 = 実.城.形.外, 盛 = (x, y) => 手.高(x, y) - 実.城.台丈(x, y), 素 = 盛(m.cx + 外の際[0] + 11, m.cy + 200);      // 盛 … 土地の高さからの高まり（岡城のように、城の内の土地そのものに谷があっても量れる）
    const 段 = m.layers.map((l) => { let s = 0, n = 0; const X = m.cx + (l.ox || 0), Y = m.cy + (l.oy || 0); for (let k = -4; k <= 4; k++) for (const [x, y] of [[X + l.hw - 24, Y + k * l.hh / 6], [X - l.hw + 24, Y + k * l.hh / 6]]) { s += 盛(x, y) - 素; n++; } return s / n; });
    確('曲輪は、内へ入るほど高く盛ってある', 段.every((h, i) => h > (i ? 段[i - 1] : 0) + 1), 段.map((h) => (h * 尺).toFixed(1) + 'm').join('→'));
    const 坂 = [0, 1, 2, 3, 4, 5].map((k) => A.坂の足(m.cx + Math.cos(k) * R * 0.5, m.cy + Math.sin(k) * R * 0.5, Math.cos(k), Math.sin(k), 40)); 確('城山の内では、坂の足は一（これまでの決まり）', 坂.every((v) => v === 1));
    if (実.城.水堀) { const 形 = 実.城.形, x = m.cx + (形.外[0] + 形.内[0]) / 2, y = m.cy + 120, w = 手.水(x, y), 岸 = 手.高(m.cx + 形.外[0] + 10, y); 確('水堀には水があり、水は岸より低い', w != null && w < 岸 && 手.高(x, y) < w, w == null ? '水なし' : `水面は岸より ${((岸 - w) * 尺).toFixed(1)}m 低い`); }
    else 確('空堀には水が無い', 手.水(m.cx + (実.城.形.外[0] + 実.城.形.内[0]) / 2, m.cy + 120) == null); }

  /* 七　刻 */
  { const 直 = A.FIELD.h - m.cy, 隊 = 寄.slice(0, 6), 新 = A.寄せる道のり(m, 隊, 直), 量 = Math.max(...隊.map((p) => A.足で量る(p.x, p.y, A.routeToCastleGate(m, m.layers[0].gates[0], p.x, p.y))));
    確('日暮れまでの刻は、真っすぐの道のりより短くならず、足で量った道のりも下回らない', 新 >= 直 && 新 >= 量 - 1, `真っすぐ ${Math.round(直)}歩・足で量って ${Math.round(量)}歩`);
    確('これまでの盤では、真っすぐの道のりのまま', 旧の刻 === 旧の直);
    const 後 = [0, 1, 2, 3].map((k) => [A.後詰の道の刻(m, k * Math.PI / 2), A.後詰の道の刻(m, k * Math.PI / 2)]); 確('後詰の来る刻は数であり、引き直しても替わらない', 後.every(([a, b]) => a > 0 && Number.isFinite(a) && a === b), 後.map(([a]) => Math.round(a) + '秒').join('・')); }

  /* 八　頂 */
  { const 静 = A.城の静かなものを組む(実), 動 = A.城の動くものを組む(実, (x, y) => 場.引く(実.内, x, y)), r0 = 動.見る(), 数か = (V) => { for (let i = 0; i < V.length; i++) if (!Number.isFinite(V[i])) return false; return V.length > 0; };
    const 前の版 = r0.版, 良 = 数か(静) && 数か(r0.頂), n0 = r0.頂.length; const g = m.layers[0].gates[0]; g.broken = true; g.hp = 0; const r1 = 動.見る();
    確('絵の頂に、数でないものが無い', 良 && 数か(r1.頂), `動かないもの ${静.length / 30 | 0}枚・動くもの ${n0 / 30 | 0}枚`);
    確('門が破れれば、門を積み直す', r1.版 !== 前の版); g.broken = false; g.hp = g.max; 動.見る(); }
  /* 海と湖の岸。二十歩盛った土手が、海や湖の中まで続いていることにしても確かめる */
  if (実.水 && 実.水.some((v) => v > 215)) { const { 水, gw, gh } = 実, 控 = Uint8Array.from(水), 位 = (o) => 実.水位外[Math.max(0, Math.min(実.oh - 1, Math.round((Math.floor(o / gw) * 実.s + 実.外余) / 実.g))) * 実.ow + Math.max(0, Math.min(実.ow - 1, Math.round(((o % gw) * 実.s + 実.外余) / 実.g)))];
    const 見る = (内) => { const { 高, 水: 印 } = A.岸を整える({ ...実, 内 }); let 底 = 0, 浮 = 0, 陸 = 0, 段 = 0; for (let o = 0; o < gw * gh; o++) { if (印[o] > 200) { 底++; if (高[o] > 位(o) - 0.05) 浮++; } if (水[o] <= 127) { if (高[o] !== 内[o]) 陸++; continue; } if (o % gw < gw - 1 && 水[o + 1] > 127) 段 = Math.max(段, Math.abs(高[o] - 高[o + 1])); if (o + gw < gw * gh && 水[o + gw] > 127) 段 = Math.max(段, Math.abs(高[o] - 高[o + gw])); } return { 底, 浮, 陸, 段 }; };
    const 今 = 見る(実.内), 盛 = 見る(Float32Array.from(実.内, (v, o) => (水[o] > 127 ? v + 20 : v)));
    確('海と湖では、土手が水の中まで盛られていても、水底の色に塗る地は水面より下にある。陸の高さと水の印は変えない', 今.底 > 0 && 盛.底 > 0 && !今.浮 && !盛.浮 && !今.陸 && !盛.陸 && 水.every((v, o) => v === 控[o]), `水底 ${今.底}升・水面より上 ${今.浮}（二十歩盛ると ${盛.底}升・${盛.浮}）・高さの変わった陸 ${今.陸}・${盛.陸}`);
    確('盛られた岸は、のこぎりの歯のように切り立たない（隣り合う水の升の高さの差が十四歩まで）', 盛.段 <= 14, `いちばん大きい差 ${盛.段.toFixed(1)}歩`); }
}

console.log('■ 九、背中越し（清洲城）');
{
  const m = 据える('kiyosu'), 場 = A.実の場, 手 = A.足もとを作る(場), 城 = A.城の手(手); 城.見る(); A.高さ図を据える(new Float32Array(1), 1, 1, 1, 1, null, 手);
  const 将 = (i) => ({ id: `g${i}`, name: `将${i}`, lead: 64, valor: 62, wit: 58, gov: 55, retinue: 400, retTrain: 70, unity: 60 });
  const c = A.makeCorps('P', 将(1), 0, 600, 75, 75, m.cx, m.cy + 1600, -Math.PI / 2, '#2F5D8C'), e = A.makeCorps('E', 将(2), 0, 300, 72, 72, m.cx, m.cy, 0, '#B0483C');
  for (const k of [c, e]) A.placeSquads(k, true);
  const b = A.createBattle([c], [e], 'P'); b.mode = 'castle'; b.map = m; b.phase = 'fight'; b.日数 = 3; b.日 = 1; b.日の始め = 0; b.dusk = b.日の長さ = 99999;
  const 態 = A.背中を始める(b, c.id), 空 = { 兵: [], 倒れ: [] }; let コマ = 50;
  const 立つ = (x, y, fx, fz) => { Object.assign(態.我, { x: x * 尺, z: -y * 尺, fx, fz, 退x: 0, 退z: 0 }); 態.cam = null; 態.組の控え = null; 態.掛かり.clear(); A.背中を描く(作り筆(), b, 態, 960, 540, 1, (コマ += 0.02), true); 態.我.x = x * 尺; 態.我.z = -y * 尺; };      // 当たりの控えは、画を描くときに自分の所へ動く
  const 歩む = (x, y, tx, ty, 秒) => { const L = Math.hypot(tx - x, ty - y); 立つ(x, y, (tx - x) / L, -(ty - y) / L); 態.止 = false; 態.写しの角 = Math.atan2(-(ty - y) / L, (tx - x) / L); 態.入.keys.add('u');      // 立つ は止めて描くので、歩む前に解き、上を押せば的へ向かうように写しの角を与える
    for (let i = 0; i < 秒 * 60; i++) A.与平を進める(b, 態, 1 / 60, 空); 態.入.keys.delete('u'); return [態.我.x / 尺, -態.我.z / 尺]; };
  const 内か = (o, [x, y]) => Math.abs(x - o.x) < o.hw && Math.abs(y - o.y) < o.hh;
  const 御殿 = 城.建.filter((o) => !o.元 && o.hw * o.hh > 150), 矢倉 = 城.建.filter((o) => o.元 && o.元.hp > 0);
  確('城の内に、通り抜けられない建物と矢倉がある', 御殿.length > 0 && 矢倉.length > 0, `建物 ${城.建.length}`);
  { /* 四方から。歩み始めが、隣の建物の内や塀・堀のそばになる向きは省く */ const 結 = []; for (const o of 御殿) for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const x0 = o.x + dx * (o.hw + 8), y0 = o.y + dy * (o.hh + 8); if (城.建.some((q) => Math.abs(x0 - q.x) < q.hw + 3 && Math.abs(y0 - q.y) < q.hh + 3) || [0, 4, 8].some((k) => !/kuruwa|maru/.test(A.terrainAt(x0 - dx * k, y0 - dy * k)))) continue; const p = 歩む(x0, y0, o.x, o.y, 2.5); 結.push({ 内: 内か(o, p), 歩: (x0 - p[0]) * dx + (y0 - p[1]) * dy }); }
    確('建物へまっすぐ歩めば、歩み寄って、壁の手前で止まる', 結.length >= 12 && 結.every((r) => !r.内 && r.歩 > 3 && r.歩 < 8.3), `${結.length}通り・歩み寄れた道 ${Math.min(...結.map((r) => r.歩)).toFixed(1)}〜${Math.max(...結.map((r) => r.歩)).toFixed(1)}歩`); }
  { const o = 矢倉[0], 前 = 内か(o, 歩む(o.x, o.y + o.hh + 7, o.x, o.y, 3)), hp = o.元.hp; o.元.hp = 0; const 後 = A.障りの内(o.x * 尺, -o.y * 尺, 0.3), 入った = 内か(o, 歩む(o.x, o.y + o.hh + 7, o.x, o.y, 3)); o.元.hp = hp; 確('立っている矢倉は通り抜けられず、崩れた矢倉は通れる', !前 && !後 && 入った); }
  { const g = m.layers[0].gates.find((q) => q.face === 'S'), gx = m.cx + g.off, gy = m.cy + m.layers[0].hh + m.t / 2, 地 = 手.高(gx, gy) * 尺, 限 = A.天井(城, gx * 尺, -gy * 尺), 外 = A.天井(城, gx * 尺, -(gy + 60) * 尺);
    確('門の下では、写しは人の頭より上・梁より下。門から離れれば限りは無い', 限 > 地 + 1.9 && 限 < 地 + 9 && 外 === Infinity, `地から ${(限 - 地).toFixed(1)}m`); }
  { /* 東の塀の外、門から離れた所に立って西（城の内）を見る */ const l = m.layers[0], y = m.cy - l.hh * 0.55, 塀x = m.cx + l.hw, X = 塀x + 60, h = 手.高(X, y) * 尺 + 1.7, C = { x: X * 尺, z: -y * 尺, h, fx: -1, fz: 0, rx: 0, rz: -1 }; A.壁を量る(城, C);
    const 奥 = (塀 => (X - 塀) * 尺), 内x = 塀x - 40, 内の頭 = (手.高(内x, y) * 尺 + 1.7 - h) / 奥(内x), 前x = 塀x + 35;
    確('塀の向こうの者は隠れ、手前の者は隠れない', A.壁の仰(0, 奥(内x)) > 内の頭 && A.壁の仰(0, 奥(前x)) < -1e8, `塀の仰ぎ ${A.壁の仰(0, 奥(内x)).toFixed(2)}・頭 ${内の頭.toFixed(2)}`);
    const 芯 = [(塀x - 6) * 尺, 手.高(塀x - 6, y) * 尺 + 1.4, -y * 尺], 目 = [(塀x + 9) * 尺, 芯[1] + 1.2, -y * 尺], 開 = [(塀x - 40) * 尺, 芯[1] + 1.2, -y * 尺], 面 = (x, z) => 手.高(x / 尺, -z / 尺) * 尺;
    確('写しとのあいだに塀が入れば写しを寄せ、入らなければ寄せない', A.腕の割(城, 芯, 目, 面) < 0.8 && A.腕の割(城, 芯, 開, 面) > 0.95, `${A.腕の割(城, 芯, 目, 面).toFixed(2)}／${A.腕の割(城, 芯, 開, 面).toFixed(2)}`); }
  A.高さ図を外す();
}

console.log('■ 十、合戦');
for (const id of ['kiyosu', 'odani']) {
  種 = 0x777; const s = A.initState('oda'), castle = s.castles.find((x) => x.id === id), defGens = s.generals.filter((x) => x.at === id && x.faction === castle.faction && !x.captive);
  const 縮 = 1500 / (castle.local + defGens.reduce((a, x) => a + (x.retinue || 0), 0)); castle.local = Math.round(castle.local * 縮); castle.rost = null; for (const g of defGens) { g.retinue = Math.round((g.retinue || 0) * 縮); g.rost = null; }
  A.setFieldKind('街道'); const m = A.layoutCastleField(A.buildCastleMap(castle), { 広く: true, 城id: id, 種: 7, 実: (m2, r, 開) => A.城の野を組む(m2, 元ら[id], r, 開) }); A.setBattleMap(m);
  const atk = Array.from({ length: 6 }, (_, i) => { const p = A.寄せ手の陣(m, i, 6), c = A.makeCorps('P', { id: `g${i}`, name: `将${i}`, lead: 64, valor: 62, wit: 58, gov: 55, retinue: 400, retTrain: 70, unity: 60 }, 400, 600, 72, 70, p.x, p.y, p.f, '#2F5D8C'); c.formation = '方陣'; A.placeSquads(c, true); c.auto = true; return c; });
  const def = A.城方の隊を立てる(s, castle, m, { defGens, 割り付け: null, side: 'E', color: '#B0483C' }), 元盤 = A.createBattle(atk, def, 'P'); let b = 元盤;
  b.mode = 'castle'; b.map = m; b.委ねた = true; b.phase = 'fight'; b.sortie = false; b.日の長さ = b.dusk = 99999; b.寄せの刻 = 0; b.日数 = 1; b.日 = 1; b.日の始め = 0;
  /* 清洲は、出陣前の見込み（ui/Shutsujin.jsx）と同じく、盤を写して、写しのほうで戦わせる。小谷は元の盤のまま */
  const 盤の印 = () => JSON.stringify([元盤.t, 元盤.phase, 元盤.corps.map((c) => [c.x, c.y, c.morale, A.corpsMen(c)]), m.layers.map((l) => l.gates.map((g) => [g.hp, g.broken])), m.fac.map((f) => f.hp)]), 前の印 = 盤の印(), 写す = id === 'kiyosu'; if (写す) b = A.盤を写す(元盤);
  let 見 = 0, 淵 = 0, 迷 = 0, 着 = null, 刻 = 0; const 外 = b.map.layers[0].gates;
  A.縄張りを替えて(b.map, () => { while (b.phase === 'fight' && !b.result && b.t < 130) { A.stepBattle(b, 0.05); if (b.t - 刻 < 2) continue; 刻 = b.t; if (着 == null && 外.some((g) => g.hp < g.max * 0.98)) 着 = b.t; for (const c of b.corps) for (const q of c.squads) if (q.men > 0) { 見++; if (!Number.isFinite(q.x + q.y)) 迷++; else if (水か(A.terrainAt(q.x, q.y))) 淵++; } } });
  確(`${castle.name}：寄せ手は百三十秒のうちに外の門へ取り付き、兵は堀にも淵にも入らない`, 着 != null && 迷 === 0 && 淵 / 見 < 0.005, `取り付くまで ${着 == null ? '―' : Math.round(着)}秒・水の中 ${(淵 / 見 * 100).toFixed(2)}％`);
  if (写す) 確(`${castle.name}：写した盤で戦わせても、元の盤の門・矢倉・隊は動かない（土地は同じものを指す）`, b !== 元盤 && b.map !== m && b.map.実の地 === m.実の地 && 盤の印() === 前の印);
}
{ const 文 = fs.readFileSync(path.join(ROOT, 'src/ui/Shutsujin.jsx'), 'utf8'); 確('出陣前の見込みは、盤を写し、写しの縄張りで進める', /const b2 = 盤を写す\(b\);/.test(文) && /縄張りを替えて\(b2\.map, /.test(文) && !/structuredClone\(/.test(文)); }
console.log('■ 十一、小川の縁');
{
  種 = 1; const 元 = 元を読む('oda'), castle = 城を('oda'); castle.rost = null; A.setFieldKind('街道');
  const m = A.layoutCastleField(A.buildCastleMap(castle, A.縄張りを引く('oda', 元)), { 広く: true, 城id: 'oda', 実: (m2, r, 開) => A.城の野を組む(m2, 元, r, 開) }); A.setBattleMap(m); for (const f of m.fac) f.hp = 0;
  const 将 = (i) => ({ id: `g${i}`, name: `将${i}`, lead: 64, valor: 62, wit: 58, gov: 55, retinue: 400, retTrain: 70, unity: 60 });
  const d = A.makeCorps('E', 将(2), 50, 50, 70, 70, m.cx, m.cy, 0, '#B0483C'), 捨 = A.makeCorps('P', 将(1), 300, 300, 72, 70, 5900, 5510, 0, '#2F5D8C'); A.placeSquads(d, true); A.placeSquads(捨, true);
  const b = A.createBattle([捨], [d], 'P'); b.mode = 'castle'; b.map = m; b.phase = 'fight'; b.sortie = false; b.日の長さ = b.dusk = 1e9; b.日数 = 1; b.日 = 1; b.日の始め = 0; b.委ねた = false;
  const 止 = []; let 数 = 0, 縁 = 0;
  for (const y of [5490.02, 5492.6]) for (const x of [5881, 5884, 5886]) {
    数++; if (A.terrainAt(x, y) === 'ogawa') 縁++;
    /* 兵はまだ手前の岸にいて、隊の目印だけが向こうの縁の浅い所にある */
    const c = A.makeCorps('P', 将(1), 400, 226, 72, 70, 5930, 5520, 0, '#2F5D8C'); c.auto = false; c.formation = '方陣'; c.fatigue = 90; b.corps[0] = c; A.placeSquads(c, true); c.x = x; c.y = y;
    c.wp = [{ x: 5928, y: 5448, r: 40, 渡る: false }, { x: 5928, y: 5400, r: 40 }, { x: 5880, y: 5352, r: 40 }, { x: 5880, y: 5304, r: 40 }]; c.gate = null; c.tx = 5928; c.ty = 5448; c.order = '前進';
    const 始 = b.t; let 抜 = false; while (b.t - 始 < 30 && !抜) { A.stepBattle(b, 0.1); b.result = null; b.phase = 'fight'; c.morale = d.morale = 100; 抜 = !c.wp || c.wp.length < 4; }
    if (!抜) 止.push(`${x},${Math.round(y)}`);
  }
  確('小田城の小川の縁に出た隊は、三十秒のうちに次の所へ着く（行きつ戻りつして止まらない）', 縁 === 数 && 止.length === 0, `${数}所のうち止まった所 ${止.length}${止.length ? '（' + 止.join('・') + '）' : ''}・浅い縁 ${縁}`);
}
A.setBattleMap(null); A.layoutField(3000, 3); 確('野戦に戻れば、城の土地は残らない', !A.実の場);

console.log(`\nエラー: ${咎.length ? 咎.length + '件' : 'なし'}`);
if (咎.length) { for (const x of 咎) console.log('  ・' + x); process.exit(1); }
