/* 城ごとの戦場（城攻めの盤）の地形の元を作る。node tools/chizu2/shiro.cjs <出す先の置き場> [城id …]
   data/castles.js の城ひとつずつに、shiro.py で標高・森・水・川筋・道・村を起こし、詰めて <出す先>/s_<城id>.json に書く。
   城の所は shiro_koko.json（経度・緯度・確かさ・よりどころ）。いまの地図の城の印（castles.js）には、実際の所から離れたものが
   あるため、城攻めの地形のためだけに、所を確かめ直した。確かさは 名（その名の城跡を地図の索引で確かめた）・形（名の似た所や
   山の形から決めた）・推（推測。よりどころが薄い）の三つ
   名を渡せばその城だけ、渡さなければ、まだ無いものをすべて作る（途中で止めても、同じ命令で続きから）。
   環境 PY … numpy・scipy・Pillow・rasterio の入った python、HIKAE … 取り寄せたタイルの控えの置き場、DOUJI … 同時に走らせる数（既定 2）、
   KARI … 起こした素の並びを残す置き場（渡せば、すでにあるものは起こし直さず、詰めるだけ） */
const fs = require('fs'), os = require('os'), path = require('path'), { execFile } = require('child_process'), esbuild = require('esbuild');
const 根 = path.join(__dirname, '../..'), 出 = path.resolve(process.argv[2] || ''), 名ら = process.argv.slice(3);
if (!process.argv[2]) { console.error('出す先の置き場を渡してください'); process.exit(1); }
const 仮 = process.env.KARI || fs.mkdtempSync(path.join(os.tmpdir(), 'shiro-')), 控 = process.env.HIKAE || path.join(os.tmpdir(), 'moto-hikae'), PY = process.env.PY || 'python3', 同時 = Math.max(1, +process.env.DOUJI || 2);
fs.mkdirSync(出, { recursive: true }); fs.mkdirSync(仮, { recursive: true });
const 束 = path.join(os.tmpdir(), `shiro-${process.pid}.cjs`);
esbuild.buildSync({ stdin: { contents: `export { CASTLES } from "./src/data/castles.js"; export { ROADS } from "./src/data/roads.js"; export { buildCastleMap, layoutCastleField } from "./src/battle/castleMap.js"; export { 書き手, 読み手, 層を通す } from "./src/battle/jitsu/fugou.js";`, resolveDir: 根 }, bundle: true, platform: 'node', format: 'cjs', outfile: 束, logLevel: 'error', loader: { '.json': 'json' } });
const { CASTLES, ROADS, buildCastleMap, layoutCastleField, 書き手, 読み手, 層を通す } = require(束); fs.rmSync(束);
const 所 = JSON.parse(fs.readFileSync(path.join(__dirname, 'shiro_koko.json'), 'utf8'));
const 城 = {}; for (const c of CASTLES) { const p = 所[c.id]; if (!p) { console.error('shiro_koko.json に無い城：' + c.id); process.exit(1); }
  const m = layoutCastleField(buildCastleMap({ ...c, 出城: null }), { 広く: true, 城id: c.id, 種: 7 }), 本 = m.layers[m.layers.length - 1];
  城[c.id] = { 名: c.name, 国: c.kuni, 経: p.経, 緯: p.緯, ...(p.回 == null ? {} : { 回: p.回 }), 坂: p.据 ? 0 : m.坂, 本: p.据 ? [0, 0] : [Math.round(本.ox || 0), Math.round(本.oy || 0)], 域r: Math.round(m.域.r) }; }
const 城道 = path.join(仮, 'shiromichi.json'); fs.writeFileSync(城道, JSON.stringify({ 城, 道: ROADS }));
function 詰める(id) {
  const 元 = JSON.parse(fs.readFileSync(path.join(仮, id, 'moto.json'), 'utf8')), 値 = 元.層.map((L) => { const B = fs.readFileSync(path.join(仮, id, L.名 + '.bin')); return L.林 ? Uint8Array.from(B) : new Int16Array(new Uint8Array(B).buffer); });
  const 手 = 書き手(), 通 = 層を通す(手, 元, 値), B = 手.閉じる(), 戻 = 層を通す(読み手(B), 元, null); 元.層.forEach((L, i) => { for (let k = 0; k < 値[i].length; k++) if (戻[i][k] !== 通[i][k]) throw new Error(id + ' ' + L.名 + ' が元どおりに解けない ' + k); });
  元.料 = Buffer.from(B).toString('base64'); const 先 = path.join(出, `s_${id}.json`); fs.writeFileSync(先, JSON.stringify(元) + '\n'); return fs.statSync(先).size; }
const 的 = (名ら.length ? 名ら : CASTLES.map((c) => c.id).filter((id) => !fs.existsSync(path.join(出, `s_${id}.json`)))).filter((id) => 城[id] || (console.error(id + ' という城は無い'), process.exit(1)));
const 走る = (引) => new Promise((済) => execFile(PY, ['-B', path.join(__dirname, 'shiro.py'), 城道, 控, 仮, ...引], { maxBuffer: 1 << 24, timeout: 900000 }, (e, o, r) => 済((o || '') + (r || '') + (e ? '\n★ ' + (e.message || '').split('\n')[0] : ''))));
(async () => {
  const 起こす = 的.filter((id) => !(process.env.KARI && fs.existsSync(path.join(仮, id, 'moto.json')))); console.log(`城 ${CASTLES.length} のうち、作るのは ${的.length}（起こすのは ${起こす.length}。同時 ${同時}）`);
  const 組 = []; for (let i = 0; i < 起こす.length; i += 6) 組.push(起こす.slice(i, i + 6)); let 番 = 0; await Promise.all(Array.from({ length: 同時 }, async () => { for (;;) { const q = 組[番++]; if (!q) return; process.stdout.write(await 走る(q)); } }));
  let 計 = 0, 失 = 0; for (const id of 的) { try { 計 += 詰める(id); } catch (e) { 失++; console.log('★ ' + id + ' ' + e.message); } }
  if (!process.env.KARI) fs.rmSync(仮, { recursive: true, force: true }); console.log(`済 ${的.length - 失}/${的.length}　合わせて ${(計 / 1e6).toFixed(2)} MB　失敗 ${失}`); process.exit(失 ? 1 : 0);
})();
