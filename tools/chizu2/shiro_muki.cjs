/* 城攻めの盤の向きの表 src/data/shiro_muki.js を、城ごとの戦場の元（s_<城id>.json か、素の並びの <城id>/moto.json）から書き出す。
   node tools/chizu2/shiro_muki.cjs <元の置き場> */
const fs = require('fs'), path = require('path');
const 置 = path.resolve(process.argv[2] || ''), 組 = { 1: [], 2: [], 3: [] }; let 数 = 0;
for (const f of fs.readdirSync(置).sort()) {
  const m = /^s_(.+)\.json$/.exec(f), p = m ? path.join(置, f) : path.join(置, f, 'moto.json'); if (!m && !fs.existsSync(p)) continue;
  const 城 = JSON.parse(fs.readFileSync(p, 'utf8')).城; 数++; if (城.回) 組[城.回].push(城.id);
}
const 行 = (L) => { const 出 = []; let 今 = ''; for (const id of L.sort()) { if ((今 + ' ' + id).length > 150) { 出.push(今); 今 = ''; } 今 += (今 ? ' ' : '') + id; } if (今) 出.push(今); return 出.map((s) => `    + " ${s}"`).join('\n'); };
fs.writeFileSync(path.join(__dirname, '../../src/data/shiro_muki.js'), `/* 城攻めの盤の向き。盤の下（寄せ手の来る側）が、実際のどの方角にあたるか。
   城ごとの戦場の元（ba/s_<城id>.json）を作るとき、土地の形から、軍勢の寄せやすい側を選んだもの（推測。史実の大手の向きではない）。
   ここに無い城は、下が南。tools/chizu2/shiro_muki.cjs が書き出す（手では直さない） */
const 組 = {
  1: ""
${行(組[1])},      // 下が西
  2: ""
${行(組[2])},      // 下が北
  3: ""
${行(組[3])},      // 下が東
};
const 表 = new Map(Object.entries(組).flatMap(([回, s]) => s.trim().split(" ").filter(Boolean).map((id) => [id, +回])));
export const 城の回 = (id) => 表.get(id) || 0;
/* 盤の辺（S 下・W 左・N 上・E 右）の、実際の方角の名 */
export const 盤の方 = (回, 辺) => "南西北東"[("SWNE".indexOf(辺) + (回 || 0)) % 4];
/* 盤の隅（S か N と、E か W）の、実際の方角の名。南北を先に言う（南東、北西） */
export const 盤の隅 = (回, 縦, 横) => { const a = 盤の方(回, 縦), b = 盤の方(回, 横); return "南北".includes(a) ? a + b : b + a; };
`);
console.log(`城 ${数}　下が南 ${数 - 組[1].length - 組[2].length - 組[3].length}・西 ${組[1].length}・北 ${組[2].length}・東 ${組[3].length}`);
