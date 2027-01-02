/* 街道ごとの戦場の地形の元を作る。node tools/chizu2/michi.cjs <出す先の置き場> [城id--城id …]
   陸の街道（data/roads.js の 街道・山道・難所）の一本ずつに、michi.py で戦場の所を選んで書き付けを作り、moto.cjs で標高と林と水を起こして
   詰める。出すものは <出す先>/<城id>--<城id>.json（城の並びは roads.js のとおり）と、一覧 <出す先>/ichiran.json。
   名を渡せばその街道だけ、渡さなければ、まだ無いものをすべて作る（途中で止めても、同じ命令で続きから）。
   名のある古戦場は koko.json に場所を書く（"城id--城id": { 経: 経度, 緯: 緯度, 名: "…", 出典: "…" }）。そのあたりを戦場にする
   （道筋が古戦場のそばを通れば、古戦場にいちばん近い道の上。離れていれば、古戦場を通る道筋に引き直す。michi.py）。
   地図の道が決まった峠を通るのに、坂の安さだけで選んだ道筋がよそへ回るときは、"経由": [[経度, 緯度], …] で通す所を指す（戦場の所は、いつもの決まりで選ぶ）。
   環境 PY … numpy・scipy・Pillow・rasterio の入った python、HIKAE … 取り寄せたタイルの控えの置き場、DOUJI … 同時に走らせる数（既定 2） */
const fs = require('fs'), os = require('os'), path = require('path'), { execFile } = require('child_process'), esbuild = require('esbuild');
const 根 = path.join(__dirname, '../..'), 出 = path.resolve(process.argv[2] || ''), 名ら = process.argv.slice(3);
if (!process.argv[2]) { console.error('出す先の置き場を渡してください'); process.exit(1); }
const 仮 = fs.mkdtempSync(path.join(os.tmpdir(), 'michi-')), 控 = process.env.HIKAE || path.join(os.tmpdir(), 'moto-hikae'), PY = process.env.PY || 'python3', 同時 = Math.max(1, +process.env.DOUJI || 2);
fs.mkdirSync(出, { recursive: true }); fs.mkdirSync(path.join(出, 'kaki'), { recursive: true }); fs.mkdirSync(path.join(出, 'kiroku'), { recursive: true });
esbuild.buildSync({ stdin: { contents: `export { CASTLES } from "./src/data/castles.js"; export { ROADS } from "./src/data/roads.js";`, resolveDir: 根 }, bundle: true, platform: 'node', format: 'cjs', outfile: path.join(仮, 'shiro.cjs'), logLevel: 'error' });
const { CASTLES, ROADS } = require(path.join(仮, 'shiro.cjs')), 城 = Object.fromEntries(CASTLES.map((c) => [c.id, [c.name, c.lon, c.lat, c.kuni]]));
const 城道 = path.join(仮, 'shiro.json'); fs.writeFileSync(城道, JSON.stringify({ 城, 道: ROADS }));
const 此処 = fs.existsSync(path.join(__dirname, 'koko.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'koko.json'), 'utf8')) : {};
const 陸 = ROADS.filter((r) => r[3] !== '海路').map((r) => ({ 名: `${r[0]}--${r[1]}`, a: r[0], b: r[1], 質: r[3] }));
for (const k of Object.keys(此処)) if (!k.startsWith('_') && !陸.some((r) => r.名 === k)) { console.error('koko.json の ' + k + ' に当たる陸の街道が無い'); process.exit(1); }
const 的 = 名ら.length ? 名ら.map((n) => 陸.find((r) => r.名 === n) || (console.error(n + ' という陸の街道は無い'), process.exit(1))) : 陸.filter((r) => !fs.existsSync(path.join(出, r.名 + '.json')));
const 走る = (命, 引, 環) => new Promise((済) => execFile(命, 引, { env: { ...process.env, ...環 }, maxBuffer: 1 << 24, timeout: 600000 }, (e, o, r) => 済({ 失: e ? (e.message || '').split('\n')[0] : null, 文: (o || '') + (r || '') })));
let 番 = 0, 済数 = 0, 失数 = 0; const t0 = Date.now();
async function 手() {
  for (;;) { const r = 的[番++]; if (!r) return; const 指 = 此処[r.名];
    const A = await 走る(PY, [path.join(__dirname, 'michi.py'), 城道, 控, path.join(出, 'kaki'), r.a, r.b, r.名, ...(指 && 指.経 ? [String(指.経), String(指.緯)] : [])], { KEIYU: ((指 && 指.経由) || []).map((p) => p.join(',')).join(' ') });
    let 文 = A.文, 失 = A.失;
    if (!失) { const p = path.join(出, 'kaki', r.名 + '.kaki.json'), K = JSON.parse(fs.readFileSync(p, 'utf8')); K.水 = 1; if (指 && 指.名) K.所 = 指.名; fs.writeFileSync(p, JSON.stringify(K, null, 1));
      const B = await 走る(process.execPath, [path.join(__dirname, 'moto.cjs'), r.名], { TOKORO: path.join(出, 'kaki'), DESAKI: 出, HIKAE: 控, PY }); 文 += B.文; 失 = B.失; }
    fs.writeFileSync(path.join(出, 'kiroku', r.名 + '.txt'), 文 + (失 ? '\n失敗: ' + 失 + '\n' : ''));
    if (失) { 失数++; console.log('★ ' + r.名 + ' ' + 失); } else 済数++;
    if ((済数 + 失数) % 10 === 0 || 番 >= 的.length) console.log(`${済数 + 失数}/${的.length}　失敗 ${失数}　${Math.round((Date.now() - t0) / 1000)}秒`); } }
(async () => {
  console.log(`陸の街道 ${陸.length} 本のうち、作るのは ${的.length} 本（同時 ${同時}）`);
  await Promise.all(Array.from({ length: 同時 }, 手));
  /* 一覧。ゲームの側（data/michiba.js）へ写すもの：名ごとの大きさと、古戦場の名 */
  const 一覧 = {}; let 計 = 0; for (const r of 陸) { const p = path.join(出, r.名 + '.json'); if (!fs.existsSync(p)) continue; const n = fs.statSync(p).size; 計 += n; 一覧[r.名] = { 大: n, ...(此処[r.名] && 此処[r.名].名 ? { 所: 此処[r.名].名 } : {}) }; }
  fs.writeFileSync(path.join(出, 'ichiran.json'), JSON.stringify(一覧)); fs.rmSync(仮, { recursive: true, force: true });
  console.log(`済 ${Object.keys(一覧).length}/${陸.length} 本　合わせて ${(計 / 1e6).toFixed(2)} MB　失敗 ${失数}`); process.exit(失数 ? 1 : 0);
})();
