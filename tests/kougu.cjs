/* 攻城の道具（破城槌・竹束・井楼）と、打たれて壊れていく城門（battle/kougu.js・battle/jitsu/dougu.js・hitori/chi_shiro.js）。

   遊ぶ人の申し出は「城攻めのときに城門を破壊するような表現がほしいですね。特に攻撃側には破城槌や竹束、井楼などの道具を
   持っていますので、これも見た目にも反映させたいです。」であった。見た目だけの物なので、決まり（勝ち負け・門の堅さ・隊の動き）は
   一つも変えない。次を検める。

     一、絵の有り様を進めても進めなくても、戦の成り行きは同じである。乱数も引かない
     二、門は、堅さが減るほど傷み、いちばん打たれる間が先に傷む。打たれた折だけ揺れ、破れれば扉がみな倒れるか開くかする。
         塀も倒れきり、向こうを隠す線は残らない。繕われた門は、閉じた扉に戻る
     三、槌は門の口の内で門に向き、頭が扉に届く。門の堅さが減っているあいだだけ突く
     四、竹束は、前に立つ組の前に、一隊三十までで立つ。隊が崩れれば倒れる
     五、井楼は門の外の道の脇に据わり、隊が内へ入れば次の門の前で組み上がる。射手は組み上がってから三人のぼる
     六、どの城のどの門でも、道具は塀・堀・深い水・建物に掛からない
     七、兵は槌と井楼をよける。道具を絵に出さない眺め（平らな地図）では、よけない
     八、形と並びの数に、数でないものが無い
     九、背中越し：槌と井楼は通り抜けられず、内にいれば外へ出られる。道具と、倒れかけの扉と塀は、向こうの者を隠す
     十、攻城の道具を持たせていなければ道具は出ず、野の合戦では何も出ない */
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const entry = path.join(ROOT, 'build', 'kougu-entry.js');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(entry,
  'export * from "../src/battle/kougu.js";\n'
+ 'export { 道具の型ら, 並び, 扉を並べる, 道具を並べる, 崩れの型, 残る線 } from "../src/battle/jitsu/dougu.js";\n'
+ 'export { 城の門ら } from "../src/battle/jitsu/shiroe.js";\n'
+ 'export { 城の野を組む } from "../src/battle/jitsu/shiroba.js";\n'
+ 'export { 足もとを作る } from "../src/battle/jitsu/ashimoto.js";\n'
+ 'export { 城の手 } from "../src/hitori/chi_shiro.js";\n'
+ 'export { 背中を始める, 与平を進める, 背中を描く } from "../src/hitori/senaka.js";\n'
+ 'export { 高さ図を据える, 高さ図を外す } from "../src/battle/naname.js";\n'
+ 'export { 動時 } from "../src/battle/rittai_fuda.js";\n'
+ 'export { 遠近の兵, 組の見た目 } from "../src/battle/shinga.js";\n'
+ 'export { FIELD, terrainAt, 実の場, setFieldKind } from "../src/battle/field.js";\n'
+ 'export { buildCastleMap, layoutCastleField, setBattleMap, 寄せ手の陣, axisOf, toUV, fromUV, gateOpenU, inLayer, 門の輪, SIEGE_KIT } from "../src/battle/castleMap.js";\n'
+ 'export { makeCorps, placeSquads, corpsMen } from "../src/battle/corps.js";\n'
+ 'export { createBattle, stepBattle } from "../src/battle/engine.js";\n'
+ 'export { 城方の隊を立てる } from "../src/battle/defense.js";\n'
+ 'export { initState } from "../src/core/state.js";\n');
const out = path.join(ROOT, 'build', 'kougu.cjs');
esbuild.buildSync({ entryPoints: [entry], bundle: true, format: 'cjs', outfile: out, loader: { '.jsx': 'jsx' }, logLevel: 'error' });
const A = require(out);

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 1, 引いた = 0;
Math.random = function () { 引いた++; 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 元を読む = (id) => JSON.parse(fs.readFileSync(path.join(__dirname, 'ba', `s_${id}.json`), 'utf8'));
const 見本 = ['kiyosu', 'odani', 'nagashima', 'oka', 'wakasa'], 元ら = Object.fromEntries(見本.map((id) => [id, 元を読む(id)]));
const 将 = (i) => ({ id: `g${i}`, name: `将${i}`, lead: 64, valor: 62, wit: 58, gov: 55, retinue: 400, retTrain: 70, unity: 60 });
const 角差 = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const 数か = (V) => { for (let i = 0; i < V.length; i++) if (!Number.isFinite(V[i])) return false; return V.length > 0; };
const 盤を = (castle) => { A.setFieldKind('街道'); const m = A.layoutCastleField(A.buildCastleMap(castle), { 広く: true, 城id: castle.id, 種: 7, 実: (m2, r, 開) => A.城の野を組む(m2, 元ら[castle.id], r, 開) }); A.setBattleMap(m); return m; };

/* 清洲の城攻め。寄せ手六千、道具を二隊ずつ。描 … 絵の有り様も進める（ついでに見て取ったものを 見 に入れる） */
const 戦わせる = (描, 終い, 道具ら, 見) => {
  種 = 0x777; const s = A.initState('oda'), castle = s.castles.find((x) => x.id === 'kiyosu'), defGens = s.generals.filter((x) => x.at === 'kiyosu' && x.faction === castle.faction && !x.captive);
  const 縮 = 1500 / (castle.local + defGens.reduce((a, x) => a + (x.retinue || 0), 0)); castle.local = Math.round(castle.local * 縮); castle.rost = null; for (const g of defGens) { g.retinue = Math.round((g.retinue || 0) * 縮); g.rost = null; }
  const m = 盤を(castle);
  const atk = Array.from({ length: 6 }, (_, i) => { const p = A.寄せ手の陣(m, i, 6), c = A.makeCorps('P', 将(i), 400, 600, 72, 70, p.x, p.y, p.f, '#2F5D8C'); c.formation = '方陣'; A.placeSquads(c, true); c.auto = true; c.kit = 道具ら ? 道具ら[i % 道具ら.length] : 'なし'; return c; });
  const def = A.城方の隊を立てる(s, castle, m, { defGens, 割り付け: null, side: 'E', color: '#B0483C' }), b = A.createBattle(atk, def, 'P');
  b.mode = 'castle'; b.map = m; b.委ねた = true; b.phase = 'fight'; b.sortie = false; b.日の長さ = b.dusk = 99999; b.寄せの刻 = 0; b.日数 = 1; b.日 = 1; b.日の始め = 0;
  const 引0 = 引いた, 限 = 12000, 出 = { f: new Float32Array(限 * 8), k: new Int32Array(限), 限, 数: 0, 間引く: null }; let 回 = 0;
  while (b.phase === 'fight' && !b.result && b.t < 終い) { A.stepBattle(b, 0.05); if (!描 || ++回 % 4) continue; const 引1 = 引いた; const S = A.攻めの様を進める(b); A.眺めを控える(b, true); A.遠近の兵(b, 回 / 60, [m.cx, m.cy + 900], null, () => true, 出); 描.引 += 引いた - 引1; if (見) 見(b, m, S); }
  return { b, m, 引: 引いた - 引0, 印: JSON.stringify([b.t.toFixed(3), b.phase, b.corps.map((c) => [c.x, c.y, c.morale, A.corpsMen(c), c.squads.map((q) => [q.x, q.y, q.men])]), m.layers.map((l) => l.gates.map((g) => [g.hp, g.broken])), m.fac.map((f) => f.hp)]) };
};

console.log('■ 一〜五・七、清洲の城攻め（寄せ手六千。破城槌・竹束・井楼を二隊ずつ）');
{
  const 終い = 150, 記 = { 引: 0 }, 門記 = new Map(), 槌記 = { 見: 0, 外: 0, 向: 0, 離: 0, 突: 0, 空突: 0, 前突: new Map(), 打: 0, 最突: -9, 最引: 9 }, 束記 = { 見: 0, 最多: 0, 遠: 0, 計: 0, 倒: 0, 立: 0 }, 越 = { 槌: 0, 楼: 0, 束: 0, 束見: 0, 独: 0, 地: { wall: 1, tower: 1, moat: 1, karabori: 1, deep: 1 } }, 楼記 = { 見: 0, 据: 0, 内: 0, 遠: 0, 組: new Map(), 跳: 0, 早: 0, 射: 0, 次: 0 }, 兵記 = { 見: 0, 内: 0 }; let 前t = 0;
  const 素 = 戦わせる(null, 終い, ['破城槌', '竹束', '井楼']);
  const 絵 = 戦わせる(記, 終い, ['破城槌', '竹束', '井楼'], (b, m, S) => {
    for (const 門 of S.門ら) { const g = 門.g; let r = 門記.get(g.key); if (!r) 門記.set(g.key, r = { 傷: 0, 戻り: 0, 揺: 0, 静揺: 0, 主先: true, 破: null, 経: 0 }); const 傷ら = Array.from({ length: 門.口数 }, (_, i) => A.間の傷(門, i)); if (!g.broken) { const 主 = 傷ら[門.主]; if (主 < r.傷 - 1e-9) r.戻り++; r.傷 = 主; if (傷ら.some((v) => v > 主 + 1e-9)) r.主先 = false; const 揺 = Math.max(...傷ら.map((_, i) => Math.abs(A.扉の揺れ(門, i)))); if (門.攻) r.揺 = Math.max(r.揺, 揺); else if (A.動時.刻 - Math.max(...門.打刻) > 1.3) r.静揺 = Math.max(r.静揺, 揺); } else if (r.破 == null) r.破 = b.t; }
    for (const [種, L] of [['槌', S.槌ら], ['楼', S.楼ら], ['束', S.束ら]]) for (const o of L) { if (種 === '束') { 越.束見++; if (o.倒 === 0 && !(o.組 && o.組.men > 0) && b.t > 1) 越.独++; } if (越.地[A.terrainAt(o.x, o.y)]) 越[種]++; }
    for (const o of S.槌ら) { 槌記.見++; const c = b.corps.find((q) => S.隊.get(q) && S.隊.get(q).物.includes(o)), 前 = 槌記.前突.get(o) || 0; 槌記.前突.set(o, o.突); 槌記.最突 = Math.max(槌記.最突, o.突); 槌記.最引 = Math.min(槌記.最引, o.突); if (o.突 < 前 - 1e-6 && o.突 > -3.5 && 前 <= 0) { const 門 = c.gate && S.門ら.find((q) => q.g === c.gate); if (!門 || !門.攻) 槌記.空突++; else { 槌記.打++; const p = A.toUV(門.a, o.x - m.cx, o.y - m.cy); if (Math.abs(p.v - (門.扉v + 0.42 + A.槌の寸.届き)) > 1.0) 槌記.離++; if (角差(o.向, 門.向き) > 0.13) 槌記.向++; if (Math.min(...門.槌u.map((u) => Math.abs(p.u - u))) > 1.0) 槌記.外++; } } }
    for (const c of b.corps) { const R = S.隊.get(c); if (!R || R.種 !== '竹束') continue; 束記.最多 = Math.max(束記.最多, R.束.length); const 崩 = c.dead || c.destroyed || c.routed || c.withdraw; for (const u of R.束) { if (崩) { if (u.倒 > 0.9) 束記.倒++; continue; } if (u.組 && !u.組.engaged) { const d = Math.hypot(u.x - u.組.x, u.y - u.組.y); 束記.見++; 束記.計 += d; if (d > 40) 束記.遠++; } if (u.倒 > 0.05) 束記.立++; } }
    for (const o of S.楼ら) { 楼記.見++; const 前 = 楼記.組.get(o); if (前 == null) { if (楼記.見 > 40 && o.高 < 0.1) 楼記.次++; } else if (o.高 < 前 - 1e-9 || o.高 > 前 + 0.02) 楼記.跳++; 楼記.組.set(o, o.高); if (o.据 && o.的 && Math.hypot(o.x - o.的[0], o.y - o.的[1]) < 2) { 楼記.据++; const 門 = o.据, p = A.toUV(門.a, o.x - m.cx, o.y - m.cy); if (p.v < 門.前v + 7) 楼記.内++; if (Math.hypot(p.u - A.gateOpenU(門.g), p.v - 門.前v) > 150) 楼記.遠++; } }
    { const L = A.楼の射手(S, b); 楼記.射 = Math.max(楼記.射, L.length); for (const v of L) if (v.楼.高 < 1) 楼記.早++; }
    if (b.t - 前t > 3) { 前t = b.t; for (const c of b.corps) for (const q of c.squads) { if (!(q.men > 0)) continue; const T = A.組の見た目(q); if (!T) continue; for (let n = 0; n < 50; n++) if (T.生[n]) { 兵記.見++; if (S.避.some((o) => { const dx = T.sx[n] - o.x, dy = T.sy[n] - o.y, a = dx * o.fx + dy * o.fy, l = -dx * o.fy + dy * o.fx; return a > o.後 + 1.6 && a < o.前 - 1.6 && Math.abs(l) < o.横 - 1.6; })) 兵記.内++; } } }
  });
  確('絵の有り様を進めても、隊・組・門・矢倉の成り行きは一つも違わない', 素.印 === 絵.印, `${Math.round(素.b.t)}秒まで`);
  確('絵の有り様は、戦の乱数を引かない', 記.引 === 0 && 素.引 === 絵.引, `戦の乱数 ${素.引}回`);
  const 門ら = [...門記.values()], 破れた = 門ら.filter((r) => r.破 != null);
  確('打たれた門の傷みは戻らず、いちばん打たれる間が先に傷む', 門ら.some((r) => r.傷 > 0.3) && 門ら.every((r) => r.戻り === 0 && r.主先), `傷んだ門 ${門ら.filter((r) => r.傷 > 0.02).length}・破れた門 ${破れた.length}`);
  確('門は打たれているあいだだけ揺れる', 門ら.some((r) => r.揺 > 0.15) && 門ら.every((r) => r.静揺 === 0));
  確('槌は、門の堅さが減っているあいだだけ突く', 槌記.打 > 5 && 槌記.空突 === 0, `引き始め ${槌記.打}度・的の無い突き ${槌記.空突}度・出入り ${槌記.最引.toFixed(1)}〜${槌記.最突.toFixed(1)}歩`);
  確('突く槌は、門の口の内で門に向き、頭が扉に届く', 槌記.外 === 0 && 槌記.向 === 0 && 槌記.離 === 0);
  /* 前に立つ組が替わると、竹束は新しい組の前へ運ばれる。運ばれているあいだは離れている */
  確('竹束は一隊三十までで、前に立つ組の近くにある', 束記.最多 > 0 && 束記.最多 <= 30 && 束記.計 / 束記.見 < 26 && 束記.遠 / 束記.見 < 0.13, `いちばん多い隊 ${束記.最多}・組の芯からの隔たりの均し ${(束記.計 / 束記.見).toFixed(1)}歩・運ばれているもの ${(束記.遠 / 束記.見 * 100).toFixed(1)}％`);
  確('井楼は門の外の道の脇に据わる', 楼記.据 > 0 && 楼記.内 === 0 && 楼記.遠 === 0);
  確('組み上がる高さは、少しずつ増えるだけで戻らない', 楼記.跳 === 0, `井楼 ${楼記.組.size}基（戦のあいだに組み始めたもの ${楼記.次}基）`);
  確('射手は、組み上がった井楼に三人ずつ', 楼記.射 > 0 && 楼記.射 % 3 === 0 && 楼記.早 === 0, `いちばん多いとき ${楼記.射}人`);
  確('持ち手の無い竹束が、野に立ったまま置き去りにならない', 越.独 === 0 && 越.束見 > 0, `持ち手の無いコマ ${越.独}`);
  確('運ばれる道具は、塀・矢倉・堀・深い水の上を通らない（組の歩いた跡をたどる）', 越.槌 === 0 && 越.楼 === 0 && 越.束 / 越.束見 < 0.001, `掛かったコマ 槌 ${越.槌}・井楼 ${越.楼}・竹束 ${越.束}（${越.束見}のうち）`);
  確('槌と井楼の内に立つ兵は、ほとんどいない', 兵記.見 > 0 && 兵記.内 / 兵記.見 < 0.0015, `${兵記.見}人のうち ${兵記.内}人`);
  A.setBattleMap(null);
}

/* 作り物の盤。隊一つを門の前に置く */
const 作り戦 = (m, g, 種別, 隔たり = 60) => { const l = A.門の輪(m, g), a = A.axisOf(l, g), p = A.fromUV(m, a, g.off, a.half + m.t + 22), 後 = A.fromUV(m, a, A.gateOpenU(g), a.half + m.t + (g.masu || 0) + m.t + 隔たり), 向 = Math.atan2(a.along === 'x' ? -a.sgn : 0, a.along === 'x' ? 0 : -a.sgn);
  const squads = Array.from({ length: 32 }, (_, k) => ({ x: 後.x - Math.cos(向) * ((k >> 2) * 19 - 20) - Math.sin(向) * ((k % 4) - 1.5) * 24, y: 後.y - Math.sin(向) * ((k >> 2) * 19 - 20) + Math.cos(向) * ((k % 4) - 1.5) * 24, men: 50, type: 'yari', facing: 向 }));
  const c = { id: '甲', name: '甲', side: 'P', kit: 種別, gate: g, x: p.x, y: p.y, facing: 向, squads }; g.slot = '甲'; return { map: m, t: 1, phase: 'fight', attacker: 'P', corps: [c] }; };
const 帳 = A.initState('oda'), 城を = (id) => ({ ...帳.castles.find((c) => c.id === id), local: 1200 });

console.log('■ 二・四・五、門が破れてから・隊が崩れてから・隊が内へ入ってから（清洲）');
{
  const m = 盤を(城を('kiyosu')), g = m.layers[0].gates[0], b = 作り戦(m, g, '破城槌'), 描く門 = A.城の門ら(A.実の場.実).find((q) => q.元 === g); let S = A.攻めの様を進める(b); const 門 = S.門ら.find((q) => q.g === g);
  const 進む = (秒, 毎 = () => {}) => { for (let i = 0; i < 秒 * 20; i++) { b.t += 0.05; A.動時.刻 += 0.05; 毎(); S = A.攻めの様を進める(b); } };
  { let 静 = 0, 動 = 0, 後 = 0; 進む(4, () => { 静 = Math.max(静, ...S.槌ら.map((o) => Math.abs(o.突))); }); 進む(4, () => { g.hp -= g.max * 0.001; 動 = Math.max(動, ...S.槌ら.map((o) => Math.abs(o.突))); }); 進む(5); 進む(3, () => { 後 = Math.max(後, ...S.槌ら.map((o) => Math.abs(o.突))); }); 確('門の堅さが減らないあいだは槌を休め、減り始めれば突き、止まればまた休める', 静 === 0 && 動 > 3 && 後 < 1e-6, `出入り ${静.toFixed(1)}→${動.toFixed(1)}→${後.toFixed(1)}歩`); g.hp = g.max; 進む(0.1); }
  進む(3, () => { g.hp -= g.max * 0.004; }); const 傷ら = [0.9, 0.7, 0.5, 0.3, 0.1, 0.02].map((h) => { const 前 = g.hp; g.hp = g.max * h; const v = A.間の傷(門, 門.主); g.hp = 前; return v; });
  確('堅さが減るほど深く傷む', 傷ら.every((v, i) => !i || v > 傷ら[i - 1]) && 傷ら[0] < 0.2 && 傷ら[5] > 0.9 && 傷ら[5] <= 0.985, 傷ら.map((v) => v.toFixed(2)).join('・'));
  const 節ら = A.崩れの型(描く門).節ら, 前屑 = S.屑.length; g.hp = 0; g.broken = true; b.t += 0.05; A.動時.刻 += 0.05; S = A.攻めの様を進める(b); const 線0 = A.残る線(描く門, 門, 節ら).length, 塵0 = S.塵.length;
  確('破れた折に、土煙と木屑が立つ', 塵0 > 10 && S.屑.length > 前屑);
  const 様ら = () => { const L = []; for (let i = 0; i < 門.口数; i++) for (const s of [-1, 1]) L.push(A.扉の行く末(門, i, s, A.動時.刻 - 門.破刻)); return L; }, 始め = 様ら(); let 戻り = 0, 前 = 始め.map((q) => q.倒 + q.開); 進む(1.2, () => { const 今 = 様ら().map((q) => q.倒 + q.開); 今.forEach((v, i) => { if (v < 前[i] - 0.06) 戻り++; }); 前 = 今; }); const 途中 = A.残る線(描く門, 門, 節ら).length; 進む(3); const 終 = 様ら();
  確('破れた折は扉がまだ立っていて、やがてみな倒れるか開くかする', 始め.every((q) => q.倒 < 0.1 && q.開 < 0.1) && 終.every((q) => q.倒 > 0.98 || q.開 > 0.98) && 戻り === 0, `扉 ${終.length}枚・倒れたもの ${終.filter((q) => q.倒 > 0.5).length}・開いたもの ${終.filter((q) => q.開 > 0.5).length}`);
  { let 枚 = 0, 開 = 0, 多 = 0, 門の数 = 0; for (let k = 0; k < 600; k++) for (const 口数 of [3, 4, 5]) { let v = 0; for (let i = 0; i < 口数; i++) for (const s of [-1, 1]) { 枚++; if (A.扉の行く末({ g: { off: -600 + k * 2.03 }, 主: 口数 >> 1 }, i, s, 9).開 > 0.5) { 開++; v++; } } 門の数++; if (v > 口数) 多++; } 確('打ち破られた扉は、倒れるほうが多い（半分より多く開くだけで済む門は稀）', 開 / 枚 > 0.12 && 開 / 枚 < 0.32 && 多 / 門の数 < 0.06, `開く割 ${(開 / 枚 * 100).toFixed(0)}％・半分より多く開く門 ${(多 / 門の数 * 100).toFixed(1)}％`); }
  { const 残 = A.残る線(描く門, 門, 節ら).length, 開 = 終.filter((q) => q.開 > 0.5).length; 確('倒れかけの扉と塀は向こうを隠し、倒れきれば、振れて開いた扉のほかは残らない', 線0 >= 門.口数 * 2 + 4 && 途中 < 線0 && 残 === 開, `線 ${線0}→${途中}→${残}`); }
  g.hp = g.max * 0.5; g.broken = false; b.t += 0.05; S = A.攻めの様を進める(b); 確('繕われた門は、閉じた扉に戻る', 門.破刻 == null); g.hp = g.max;
}
{
  /* 門が破れ、隊が細い列になって口を抜けるあいだ。二台とも先頭の組に寄ろうとして、一つに重なっていた */
  const m = 盤を(城を('kiyosu')), g = m.layers[0].gates[0], b = 作り戦(m, g, '破城槌'), c = b.corps[0], fx = Math.cos(c.facing), fy = Math.sin(c.facing), 口 = { x: m.cx + A.gateOpenU(g), y: c.y }; g.hp = 0; g.broken = true;
  let S = null, 近 = 1e9, 見 = 0; for (let i = 0; i < 400; i++) { c.squads.forEach((q, k) => { const d = 150 - k * 16 - i * 0.4; q.x = 口.x - fx * d; q.y = 口.y - fy * d; }); c.x = c.squads[8].x; c.y = c.squads[8].y; b.t += 0.05; A.動時.刻 += 0.05; S = A.攻めの様を進める(b); if (i > 60) { 見++; const dx = S.槌ら[0].x - S.槌ら[1].x, dy = S.槌ら[0].y - S.槌ら[1].y; 近 = Math.min(近, Math.max(Math.abs(dx * fx + dy * fy) / 21, Math.abs(dy * fx - dx * fy) / 11)); } }
  確('細い列で進む隊でも、二台の槌は一つに重ならない', S.槌ら.length === 2 && 見 > 300 && 近 > 0.95, `いちばん近いとき、槌の長さ（横なら幅）の ${近.toFixed(2)}倍`); g.hp = g.max; g.broken = false;
}
{
  const m = 盤を(城を('kiyosu')), b = 作り戦(m, m.layers[0].gates[0], '竹束'); let S = A.攻めの様を進める(b); const 立 = S.束ら.every((u) => u.倒 === 0), n = S.束ら.length, 跡 = S.束ら.map((u) => [u.x, u.y]); b.corps[0].routed = true; for (let i = 0; i < 40; i++) { b.t += 0.05; for (const q of b.corps[0].squads) q.y += 2; S = A.攻めの様を進める(b); }
  確('隊が崩れれば、竹束はその場に倒れて残る', 立 && n > 6 && S.束ら.length === n && S.束ら.every((u, i) => u.倒 === 1 && u.x === 跡[i][0] && u.y === 跡[i][1]), `${n}枚`);
}
{
  const m = 盤を(城を('kiyosu')), g0 = m.layers[0].gates[0], g1 = m.layers[1].gates[0], b = 作り戦(m, g0, '井楼'); let S = A.攻めの様を進める(b); const 一 = S.楼ら[0], x0 = 一.x, y0 = 一.y, 人0 = A.楼の射手(S, b).length;
  const b2 = 作り戦(m, g1, '井楼'), c = b.corps[0], d = b2.corps[0]; Object.assign(c, { gate: g1, x: d.x, y: d.y, facing: d.facing, squads: d.squads }); const 高ら = [], 人ら = []; for (let i = 0; i < 400; i++) { b.t += 0.05; A.動時.刻 += 0.05; S = A.攻めの様を進める(b); const 二 = S.楼ら.find((o) => o !== 一); 高ら.push(二 ? 二.高 : 0); 人ら.push(A.楼の射手(S, b).filter((v) => v.楼 !== 一).length); }
  const 二 = S.楼ら.find((o) => o !== 一), 深さ = (o) => m.layers.filter((l) => A.inLayer(m, l, o.x, o.y)).length, 満 = 高ら.findIndex((v) => v >= 1);
  確('隊が門の内へ入れば、いまの井楼は外に残り、次の門の前で新しく組み上がる', 人0 === 3 && !!二 && S.楼ら.length === 2 && 一.x === x0 && 一.y === y0 && 深さ(二) > 深さ(一), `組み上がるまで ${(満 * 0.05).toFixed(1)}秒`);
  確('射手は、組み上がるまでのぼらない', 満 > 200 && 高ら.every((v, i) => !i || v >= 高ら[i - 1]) && 人ら.every((n, i) => (高ら[i] < 1 ? n === 0 : n === 3)));
  c.withdraw = true; b.t += 0.05; S = A.攻めの様を進める(b); 確('隊が退けば、射手も降りる', A.楼の射手(S, b).length === 0);
  A.setBattleMap(null);
}

console.log('■ 六・八、置き場所と形');
{
  const 型ら = A.道具の型ら(), 枚 = Object.entries(型ら).map(([k, v]) => `${k}${v.length / 39}`); 確('道具と扉の型に、数でないものが無い', Object.values(型ら).every((v) => 数か(v) && v.length % 39 === 0), `三角 ${枚.join('・')}`);
  確('道具の型は軽い（一つ千枚まで）', Object.values(型ら).every((v) => v.length / 39 <= 1000));
}
const 悪地 = { wall: 1, moat: 1, karabori: 1, deep: 1, tower: 1, river: 1, gate: 1 };
for (const id of 見本) {
  const m = 盤を(城を(id)), 門ら = [...m.layers.flatMap((l) => l.gates), ...((m.出城 && m.出城.gates) || [])], 描く門ら = A.城の門ら(A.実の場.実), 名 = 帳.castles.find((c) => c.id === id).name, 立 = (x, y) => A.足もとを作る(A.実の場).高(x, y); let 槌 = 0, 楼 = 0, 束 = 0, 悪 = [], 数ない = 0, 建 = 0;
  const 手 = A.足もとを作る(A.実の場), 丈 = (x, y) => 手.高(x, y);
  for (const g of 門ら) for (const 種別 of ['破城槌', '井楼', '竹束']) { const 前 = [g.slot, g.broken]; g.broken = false; const b = 作り戦(m, g, 種別), S = A.攻めの様を進める(b), 掛かる = (o, 横, 前寸, 後寸) => { const fx = Math.cos(o.向), fy = Math.sin(o.向); for (const e of [後寸, 0, 前寸]) for (const s of [-横, 0, 横]) { const x = o.x + fx * e - fy * s, y = o.y + fy * e + fx * s, t = A.terrainAt(x, y); if (悪地[t]) return t; for (const f of m.普請 || []) if (Math.abs(x - f.x) < f.w / 2 && Math.abs(y - f.y) < f.h / 2) return '建物'; } return null; };
    if (種別 === '破城槌') for (const o of S.槌ら) { 槌++; const t = 掛かる(o, 5.4, 7, -9.4); if (t) 悪.push(`${g.key}の槌:${t}`); }
    else if (種別 === '井楼') for (const o of S.楼ら) { 楼++; const t = 掛かる(o, 5.6, 5.6, -5.6); if (t) 悪.push(`${g.key}の井楼:${t}`); }
    else for (const u of S.束ら) { 束++; const q = u.組; if (悪地[A.terrainAt(u.x, u.y)] && q && !悪地[A.terrainAt(q.x, q.y)]) 悪.push(`${g.key}の竹束`); }
    const 積ら = {}; for (const k in A.道具の型ら()) 積ら[k] = A.並び(); for (const q of 描く門ら) A.扉を並べる(積ら.扉, q, S.門ら.find((v) => v.g === q.元)); A.道具を並べる(積ら, S, 丈, () => true); for (const k in 積ら) if (積ら[k].数 && !数か(積ら[k].見る())) 数ない++;
    [g.slot, g.broken] = 前; }
  for (const q of 描く門ら) if (q.g.masu > 0 && !q.出) { 建++; if (!数か(A.崩れの型(q))) 数ない++; }
  確(`${名}：どの門でも、道具は塀・堀・深い水・建物に掛からない`, 悪.length === 0 && 槌 >= 門ら.length && 楼 === 門ら.length && 束 > 門ら.length * 5, 悪.length ? 悪.slice(0, 4).join('、') : `門 ${門ら.length}・槌 ${槌}・井楼 ${楼}・竹束 ${束}`);
  確(`${名}：道具・扉・崩れる塀の並びに、数でないものが無い`, 数ない === 0, `枡形の塀 ${建}`); void 立;
}

{
  /* 組が堀端に立てば、いつもの隔たりでは堀に落ちる。井楼も、据え所が塞がれていれば、ほかを探す */
  const m = 盤を(城を('kiyosu')), l = m.layers[0], g = l.gates[0], b = 作り戦(m, g, '竹束'), y = m.cy + l.hh + m.t / 2, 堀x = [], c = b.corps[0]; let 縁 = 0; for (let v = 0; v < 160; v++) if (悪地[A.terrainAt(m.cx - 420, y + v)]) 縁 = y + v; for (let k = 0; k < 6; k++) 堀x.push(m.cx - 420 - k * 24);
  c.squads = 堀x.map((x) => ({ x, y: 縁 + 9, men: 50, type: 'yari', facing: -Math.PI / 2 })); Object.assign(c, { x: 堀x[2], y: 縁 + 20, facing: -Math.PI / 2, gate: null }); const S = A.攻めの様を進める(b), 落 = S.束ら.filter((u) => 悪地[A.terrainAt(u.x, u.y)]).length;
  確('堀端に立つ組の竹束も、堀には落ちない', 縁 > 0 && !!悪地[A.terrainAt(堀x[0], 縁 + 9 - A.束の寸.前)] && S.束ら.length > 6 && 落 === 0, `${S.束ら.length}枚のうち堀の上 ${落}枚`);
}

console.log('■ 七・九、よけることと、背中越し（清洲）');
{
  const m = 盤を(城を('kiyosu')), g = m.layers[0].gates[0], b = 作り戦(m, g, '破城槌'); let S = A.攻めの様を進める(b); const o = S.槌ら[0], r = S.避[0];
  確('道具を絵に出さない眺めでは、よけない', (A.眺めを控える(b, false), A.近い道具(S, o.x, o.y) === null) && (A.眺めを控える(b, true), A.近い道具(S, o.x, o.y) === S.避) && A.近い道具(S, o.x + 400, o.y) === null);
  { let 悪 = 0, 遠 = 0; for (let a = r.後 + 0.3; a < r.前; a += 0.7) for (let l = -r.横 + 0.3; l < r.横; l += 0.7) { const x = r.x + r.fx * a - r.fy * l, y = r.y + r.fy * a + r.fx * l, v = A.道具をよける([r], x, y, 0); if (!v) { 悪++; continue; } const dx = v[0] - r.x, dy = v[1] - r.y, p = dx * r.fx + dy * r.fy, q = -dx * r.fy + dy * r.fx; if (p > r.後 + 1e-6 && p < r.前 - 1e-6 && Math.abs(q) < r.横 - 1e-6) 悪++; 遠 = Math.max(遠, Math.hypot(v[0] - x, v[1] - y)); } 確('内にいる兵の持ち場は、外へ移る（遠くへは飛ばない）', 悪 === 0 && 遠 < 16, `いちばん遠い移り ${遠.toFixed(1)}歩`); }
}
{
  const 尺 = 0.46, 鈍 = () => ({ addColorStop() {} });
  const 作り筆 = () => new Proxy({ canvas: { width: 0, height: 0 }, createLinearGradient: 鈍, createRadialGradient: 鈍, createPattern: () => null, measureText: () => ({ width: 10 }), createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) }, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });      // 何も描かない筆
  const m = 盤を(城を('kiyosu')), 手 = A.足もとを作る(A.実の場), 城 = A.城の手(手); 城.見る(); A.高さ図を据える(new Float32Array(1), 1, 1, 1, 1, null, 手); const g = m.layers[0].gates.find((q) => q.face === 'S');
  const c = A.makeCorps('P', 将(1), 0, 600, 75, 75, m.cx + g.off, m.cy + 1500, -Math.PI / 2, '#2F5D8C'), k = A.makeCorps('P', 将(3), 0, 600, 75, 75, m.cx - 700, m.cy + 1500, -Math.PI / 2, '#2F5D8C'), e = A.makeCorps('E', 将(2), 0, 300, 72, 72, m.cx, m.cy, 0, '#B0483C'); c.kit = '破城槌'; k.kit = '井楼';
  const 主 = A.makeCorps('P', 将(4), 0, 600, 75, 75, m.cx + 1700, m.cy + 1900, -Math.PI / 2, '#2F5D8C');      // 自分は、道具から離れた隊の者（自分の組の列に押されないように）
  for (const q of [c, k, 主, e]) A.placeSquads(q, true); const b = A.createBattle([c, k, 主], [e], 'P'); b.mode = 'castle'; b.map = m; b.phase = 'fight'; b.日数 = 3; b.日 = 1; b.日の始め = 0; b.dusk = b.日の長さ = 99999;
  const 態 = A.背中を始める(b, 主.id), 空 = { 兵: [], 倒れ: [] }; let コマ = 50;
  /* 試験には WebGL が無く、起伏のある地は描かれない（道具も出ない）。描いたつもりにして、当たりを確かめる */
  const 出す = (出るか) => { A.眺めを控える(b, 出るか, 出るか); b.t += 0.001; return A.攻めの様を進める(b); };
  const 立つ = (x, y, fx, fz) => { Object.assign(態.我, { x: x * 尺, z: -y * 尺, fx, fz, 退x: 0, 退z: 0 }); 態.cam = null; 態.組の控え = null; 態.掛かり.clear(); A.背中を描く(作り筆(), b, 態, 960, 540, 1, (コマ += 0.02), true); 態.我.x = x * 尺; 態.我.z = -y * 尺; };
  const 歩む = (x, y, tx, ty, 秒, 出るか = true) => { const L = Math.hypot(tx - x, ty - y) || 1; 立つ(x, y, (tx - x) / L, -(ty - y) / L); 出す(出るか); 態.止 = false; 態.写しの角 = Math.atan2(-(ty - y) / L, (tx - x) / L); 態.入.keys.add('u'); for (let i = 0; i < 秒 * 60; i++) A.与平を進める(b, 態, 1 / 60, 空); 態.入.keys.delete('u'); return [態.我.x / 尺, -態.我.z / 尺]; };      // 立つ は止めて描くので、歩む前に解き、上を押せば的へ向かうように写しの角を与える
  立つ(c.x, c.y + 60, 0, 1); const S = A.攻めの様(b), 槌 = S && S.槌ら[0], 楼 = S && S.楼ら[0]; 確('背中越しでも槌と井楼の有り様は進み、地の起伏を描けない端末では出さない', !!槌 && !!楼 && S.見せる === false); 出す(true);
  const 当たる = (o) => { const r = S.避.find((q) => Math.hypot(q.x - o.x, q.y - o.y) < 9), 横 = [-r.fy, r.fx], [x, y] = [r.x + 横[0] * (r.横 + 5), r.y + 横[1] * (r.横 + 5)], 進み = (q, X, Y, tx, ty) => ((q[0] - X) * (tx - X) + (q[1] - Y) * (ty - Y)) / Math.hypot(tx - X, ty - Y), p = 歩む(x, y, r.x, r.y, 3), q = 歩む(x, y, r.x, r.y, 3, false), e = 歩む(r.x, r.y, x, y, 4); 出す(true);
    return { 内: A.道具の内か(S, p[0], p[1]), 寄: 進み(p, x, y, r.x, r.y), 無: 進み(q, x, y, r.x, r.y), 出: !A.道具の内か(S, e[0], e[1]) && 進み(e, r.x, r.y, x, y) > r.横, 要: r.横 + 5 }; };
  { const 一 = 当たる(槌), 二 = 当たる(楼); 確('槌にも井楼にも、横からまっすぐ歩めば手前で止まる（出していなければ通れる）', [一, 二].every((v) => !v.内 && v.寄 > 3 && v.寄 < 5.5 && v.無 > v.要), `歩み寄れた道 ${一.寄.toFixed(1)}・${二.寄.toFixed(1)}歩（出していなければ ${一.無.toFixed(1)}・${二.無.toFixed(1)}歩）`); 確('内にいれば、外へは出られる', 一.出 && 二.出); }
  { const 線の数 = () => 城.具線.reduce((n, L) => n + L.length / 6, 0), 良い = () => 城.具線.every((L) => !L.length || 数か(L)) && 城.具覆.every((L) => 数か(L)); 城.攻めを据える(S, 槌.x * 尺, -槌.y * 尺); const 覆 = 城.具覆.length, 良 = 良い(); 城.攻めを据える(S, 楼.x * 尺, -楼.y * 尺); const 楼覆 = 城.具覆.length; c.kit = '竹束'; const S2 = 出す(true), u = S2.束ら[0]; 城.攻めを据える(S2, u.x * 尺, -u.y * 尺); const 束線 = 線の数();
    確('道具は、向こうの者を隠す', 覆 >= 9 && 楼覆 >= 9 && 束線 === S2.束ら.filter((q) => Math.abs(q.x - u.x) * 尺 < 130 && Math.abs(q.y - u.y) * 尺 < 130).length && 束線 > 0 && 良 && 良い(), `槌の覆い ${覆}・井楼の覆い ${楼覆}・竹束の線 ${束線}`);
    城.攻めを据える(S2, (u.x + 3000) * 尺, -u.y * 尺); 確('遠い道具の線と覆いは組まない', 線の数() === 0 && 城.具覆.length === 0);
    const 門 = 城.門ら.find((q) => q.元 === g); g.hp = 0; g.broken = true; b.t += 0.05; A.攻めの様を進める(b); 城.攻めを据える(S2, 門.C[0] * 尺, -門.C[1] * 尺); const 破線 = 線の数(); A.動時.刻 += 6; 城.攻めを据える(S2, 門.C[0] * 尺, -門.C[1] * 尺); 確('破れたばかりの門では、倒れきるまでの扉と塀も隠す', 破線 > 10 && 線の数() === 0 && 良い(), `線 ${破線}→${線の数()}`); }
  A.高さ図を外す();
}

console.log('■ 十、道具の無い戦');
{
  let 出た = 0, 揺 = 0; 戦わせる({ 引: 0 }, 105, null, (b, m, S) => { 出た += S.槌ら.length + S.楼ら.length + S.束ら.length; for (const 門 of S.門ら) for (let i = 0; i < 門.口数; i++) 揺 = Math.max(揺, Math.abs(A.扉の揺れ(門, i))); });
  確('道具を持たせていない寄せ手には、道具は出ない。門は小さく揺れる', 出た === 0 && 揺 > 0.05 && 揺 < 0.6, `揺れ ${揺.toFixed(2)}`);
  A.setBattleMap(null); 確('野の合戦では、何も作らない', A.攻めの様を進める({ corps: [], t: 0, phase: 'fight' }) === null && A.攻めの様(null) === null);
}

console.log(`\nエラー: ${咎.length ? 咎.length + '件' : 'なし'}`);
if (咎.length) { for (const x of 咎) console.log('  ・' + x); process.exit(1); }
