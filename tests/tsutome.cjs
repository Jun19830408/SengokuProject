/* 務めの戦（山賊退治・威力偵察）の土地（hitori/tsutome_ba.js、hitori/shumei.js 山賊の盤を組む・偵察の盤を組む）。

   遊ぶ人の申し出：「添付のように一人称視点と俯瞰視点で画質というか絵の差がありすぎて、一人称視点(特に風雲モードで)がチープに
   感じます。俯瞰視点の絵を一人称視点にも反映してもらえないでしょうか？」
   遠近のある眺めは実際の土地の盤でしか描けないので、賽で撒いた野で戦っていた務めの戦も、城につながる街道の土地で戦うことにした。
   次を検める。

     一、窓の所：まん中のそばに川のない所があれば、そこを選ぶ。山賊退治は、威力偵察より林か坂の多い所になる
     二、隊の所：二つの隊は、どちらも歩ける開けた所に立ち、地続きで、間は撒いた野のとき（盤の奥行きの三割八分）の九割より離れる
                  （街道が曲がっていて届かない所だけは、七割五分まで近くてよい）。向かい合って立つ
     三、来る側：遊ぶ側は、来る城に近いほうに立つ。来る城を替えれば、立つ所も入れ替わる
     四、退く先：崩れた隊は、自分の来た側の縁へ退く（敵のいる側へ走らない）。撒いた野でも同じ
     五、土地の元が無ければ、これまでの撒いた野で戦う
     六、街道の選び方：山賊退治は、城から出る陸の街道を務めごとに順に替える。威力偵察は、上司の城から的の城への道のおしまいの一区間
     七、戦わせれば、近づいて当たり、片が付く

   値はすべて仮。見本の元は tests/ba/ */
const path = require('path'), fs = require('fs'), esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..'), out = path.join(ROOT, 'build', 'tsutome.cjs'); fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
esbuild.buildSync({ stdin: { contents: `export * from "./src/battle/castleMap.js"; export * from "./src/battle/field.js"; export * from "./src/battle/jitsu/michiba.js"; export * from "./src/battle/corps.js";
export { createBattle, stepBattle } from "./src/battle/engine.js"; export { initState } from "./src/core/state.js"; export { ROADS as 街道の表 } from "./src/data/roads.js"; export * from "./src/hitori/shumei.js"; export * from "./src/hitori/fuun.js";
export { 手勢の名簿を整える } from "./src/hitori/tezei_meibo.js"; export * from "./src/hitori/tsutome_ba.js";`, resolveDir: ROOT }, bundle: true, platform: 'node', format: 'cjs', outfile: out, loader: { '.js': 'jsx', '.jsx': 'jsx', '.json': 'json' }, logLevel: 'error' });
const A = require(out);

const 咎 = [], 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 4242; const 種を = (v) => { 種 = v | 0; }; Math.random = () => { 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 読む = (名) => JSON.parse(fs.readFileSync(path.join(__dirname, 'ba', 名 + '.json'), 'utf8'));
const 盤ら = ['shobata--nagashima', 'kannonji--sakamoto', 'yatsushiro--izumi', 'sannohe--namioka', 'takebeyama--miyazu', 'futamata--inui'], 兵 = 80;
const 据える = (元, 設) => { A.setBattleMap(null); A.筋書きを解く(); return A.務めの野を組む(元, 兵, { 質: '山道', 種: ['a', 'b'], ...設 }); };
const 悪い地 = new Set(['deep', 'river', 'fukami', 'marsh', 'fukada', 'yamamori', 'kyushamen', 'forest', 'mountain']);

console.log('一・二、窓と隊の所');
const 控 = {}; let 足りた = 0, 数えた = 0;
for (const 名 of 盤ら) { const 元 = 読む(名), 候 = A.窓の候補(元, 兵), 良い = 候.filter((c) => !c.川 && !c.水); const 二 = {};
  for (const 山 of [true, false]) { const 呼 = 山 ? '山賊退治' : '威力偵察', 所 = A.窓の所を選ぶ(元, 兵, 山), 野 = 据える(元, { 山, 来る側: 元.始 }); 二[山] = 所;
    const 間 = A.FIELD.h * A.務めの間合い, 離 = Math.hypot(野.我.x - 野.敵.x, 野.我.y - 野.敵.y), 地 = [野.我, 野.敵].map((p) => A.terrainAt(p.x, p.y)), 向 = Math.atan2(野.敵.y - 野.我.y, 野.敵.x - 野.我.x);
    確(`${名} ${呼}：実際の土地に据わり、川のない窓があれば選ぶ`, 野.実 && 野.所.x0 === 所.x0 && 野.所.y0 === 所.y0 && (!良い.length || (!所.川 && !所.水)), `窓の候補 ${候.length}（川なし ${良い.length}）　林 ${(所.林 * 100).toFixed(0)}％　坂 ${(所.坂 * 100).toFixed(0)}％`);
    確(`${名} ${呼}：二つの隊は開けた所に、離れて向かい合って立つ`, 地.every((t) => !悪い地.has(t)) && 離 >= 間 * 0.75 && Math.abs(Math.atan2(Math.sin(向 - 野.我.f), Math.cos(向 - 野.我.f))) < 0.01
      && [野.我, 野.敵].every((p) => p.x > 40 && p.y > 40 && p.x < A.FIELD.w - 40 && p.y < A.FIELD.h - 40), `${地.join('・')}　間 ${離.toFixed(0)}歩（目当て ${間.toFixed(0)}歩）`);
    控[名 + 山] = 野; 数えた++; if (離 >= 間 * 0.9 - 1) 足りた++; }
  確(`${名}：山賊退治の所は、威力偵察の所より、望む林と坂に近い`, Math.abs(二[true].林 - 0.55) <= Math.abs(二[false].林 - 0.55) + 0.12, `林 ${(二[true].林 * 100).toFixed(0)}％ と ${(二[false].林 * 100).toFixed(0)}％`); }

確('間合いの九割より離れて立つのが、ほとんどである', 足りた >= 数えた * 0.9 - 0.5, `${足りた}／${数えた}`);

console.log('三、来る側');
for (const 名 of 盤ら.slice(0, 4)) { const 元 = 読む(名), a = 控[名 + true], b = 据える(元, { 山: true, 来る側: 元.終 }); const 近 = Math.hypot(a.我.x - b.敵.x, a.我.y - b.敵.y), 遠 = Math.hypot(a.我.x - b.我.x, a.我.y - b.我.y);
  確(`${名}：来る城を替えると、立つ側が入れ替わる`, 近 < 遠, `前の自分の所と、替えたあとの敵の所の隔たり ${近.toFixed(0)}歩、自分の所との隔たり ${遠.toFixed(0)}歩`);
  const 元始 = 元.道 && 元.道[0] && 元.道[0].点[0]; if (元始) { const g = (p) => Math.hypot(a.所.x0 + p.x - 元始[0], a.所.y0 + p.y - 元始[1]); 確(`${名}：遊ぶ側は、来る城（${元.始}）の側に立つ`, g(a.我) < g(a.敵), `城の口から ${g(a.我).toFixed(0)}歩、敵は ${g(a.敵).toFixed(0)}歩`); } }

console.log('四、退く先');
const 面の向 = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
const 始めの世 = (身分 = null) => { 種を(77); const s = A.initState('oda'); A.風雲を始める(s); if (身分) { s.風雲.身分 = 身分; A.手勢の名簿を整える(s.風雲, s.year, s.month); } return s; };
for (const [名, 元] of [['撒いた野', null], ...盤ら.slice(0, 5).map((n) => [n, 読む(n)])]) { const s = 始めの世(); if (元) s.風雲.城 = 元.始; const b = A.山賊の盤を組む(s, A.山賊の務めを決める(s, () => 0.5), null, 元), P = b.corps.find((c) => c.side === 'P'), E = b.corps.find((c) => c.side === 'E');
  const p = A.退き先(b, P), e = A.退き先(b, E), 内 = (c, q) => (q.x - c.x) * (P.x - E.x) + (q.y - c.y) * (P.y - E.y), [ux, uy] = 面の向[b.face];
  確(`${名}：崩れた自分の隊は敵から離れるほうへ、敵の隊はその逆へ退く`, 内(P, p) > 0 && 内(E, e) < 0 && (P.x - E.x) * ux + (P.y - E.y) * uy > 0 && b.myFar === true, `面 ${b.face}`);
  確(`${名}：上の帯に出す所の名`, 元 ? /^近在の(山|林|野)$/.test(b.務めの所) : b.務めの所 === undefined, b.務めの所 || '（これまでどおり、近在の山）'); }

console.log('五、土地の元が無いとき');
{ const 野 = 据える(null, { 山: true }), 野二 = 据える(null, { 山: true });
  確('撒いた野に、これまでと同じ所へ立つ', 野.実 === false && 野.所 === null && 野.面 === 'S' && Math.abs(野.我.x - A.FIELD.w * 0.5) < 1 && Math.abs(野.我.y - A.FIELD.h * 0.7) < 1 && Math.abs(野.敵.y - A.FIELD.h * 0.32) < 1 && 野二.我.x === 野.我.x);
  確('近在の名は、所が無ければ「近在の山」', A.近在の名(null) === '近在の山'); }

console.log('六、街道の選び方');
{ const s = 始めの世(), 城 = s.風雲.城, 陸 = A.街道の表.filter((r) => r[3] !== '海路' && (r[0] === 城 || r[1] === 城)), 出 = []; for (let k = 0; k < 陸.length; k++) { const c = structuredClone(s); c.month = 1 + (k * 3) % 12; c.year += Math.floor(k * 3 / 12); 出.push(A.山賊の街道(c)); }
  確('山賊退治の街道は、城から出る陸の街道を順に一巡りする', 出.every((r) => r && r.来る側 === 城 && r.名.split('--').includes(城)) && new Set(出.map((r) => r.名)).size === 陸.length, 出.map((r) => r.名).join('・'));
  const 的 = A.偵察の的を選ぶ(s), 道 = 的.城 && A.偵察の街道(s, 的);
  確('威力偵察の街道は、的の城で終わる陸の街道で、来る側はその隣の城', !!道 && 道.名.split('--').includes(的.城.id) && 道.名.split('--').includes(道.来る側) && 道.来る側 !== 的.城.id && A.街道の表.some((r) => r[3] !== '海路' && r.includes(的.城.id) && r.includes(道.来る側)), 道 ? `${的.城.id}　${道.名}（来る側 ${道.来る側}）` : '');
  const 離れ = structuredClone(s); 離れ.風雲.城 = 'どこにも無い城'; 確('陸の街道の無い城なら、街道は無し（撒いた野で戦う）', A.山賊の街道(離れ) === null); }

console.log('七、戦わせる');
for (const [名, 元, 身] of [['撒いた野', null, null], ['shobata--nagashima', 読む('shobata--nagashima'), null], ['takebeyama--miyazu', 読む('takebeyama--miyazu'), null], ['sannohe--namioka', 読む('sannohe--namioka'), '五十人長']]) {
  const s = 始めの世(身); if (元) s.風雲.城 = 元.始; const b = A.山賊の盤を組む(s, A.山賊の務めを決める(s, () => 0.5), null, 元), 兵数 = (side) => b.corps.filter((c) => c.side === side).reduce((u, c) => u + c.squads.reduce((v, q) => v + Math.max(0, q.men || 0), 0), 0), p0 = 兵数('P'), e0 = 兵数('E');
  for (const c of b.corps) if (c.side === 'P') c.auto = true; b.phase = 'fight'; while (b.phase === 'fight' && b.t < 400) A.stepBattle(b, 0.25);
  確(`${名}${身 ? '（' + 身 + '）' : ''}：近づいて当たり、片が付く`, b.phase !== 'fight' && b.t > 10 && 兵数('E') < e0, `${b.t.toFixed(0)}秒　${b.result === 'P' ? '勝ち' : '負け'}　自分の隊 ${p0}→${Math.round(兵数('P'))}人　山賊 ${e0}→${Math.round(兵数('E'))}人`); }
{ const s = 始めの世('百人長'), 的 = A.偵察の的を選ぶ(s), 街 = A.偵察の街道(s, 的), 元 = 読む('shobata--nagashima'), b = A.偵察の盤を組む(s, 的, () => 0.5, 街 ? { ...元, 始: 街.来る側, 終: 的.城.id } : 元), P = b.corps.find((c) => c.side === 'P'), E = b.corps.find((c) => c.side === 'E');
  確('威力偵察も、来る側に立って敵の物見と向かい合う', b.myFar === true && !!b.偵察 && (P.x - E.x) * 面の向[b.face][0] + (P.y - E.y) * 面の向[b.face][1] > 0, `面 ${b.face}　間 ${Math.hypot(P.x - E.x, P.y - E.y).toFixed(0)}歩`);
  P.auto = true; b.phase = 'fight'; while (b.phase === 'fight' && b.t < 400) A.stepBattle(b, 0.25); 確('威力偵察も、片が付く', b.phase !== 'fight', `${b.t.toFixed(0)}秒`); }

console.log(咎.length ? `\nエラー: ${咎.length}件\n  ` + 咎.join('\n  ') : '\nエラー: なし'); process.exit(咎.length ? 1 : 0);
