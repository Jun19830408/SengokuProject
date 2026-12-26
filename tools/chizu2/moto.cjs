/* 戦場の地形の元を起こして、小さく詰める。node tools/chizu2/moto.cjs <書き付けの名>
   moto/<名>.kaki.json（どこを切り取るか・川筋・街道・村・陣）を読み、moto.py で標高と林を起こし、fugou.js で詰めて moto/<名>.json に書く。
   試しページを作るときには要らない（詰めたものを置いてある）。環境 PY … numpy・scipy・Pillow・rasterio の入った python、HIKAE … 取り寄せたタイルの控えの置き場 */
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process'), esbuild = require('esbuild');
const 名 = process.argv[2]; if (!名) { console.error('書き付けの名を渡してください'); process.exit(1); }
/* 環境 TOKORO … 書き付けを読む置き場（無ければ moto/）、DESAKI … 詰めたものを書く置き場（無ければ TOKORO と同じ） */
const 所 = process.env.TOKORO || path.join(__dirname, 'moto'), 出先 = process.env.DESAKI || 所, 仮 = fs.mkdtempSync(path.join(os.tmpdir(), 'moto-')), 控 = process.env.HIKAE || path.join(os.tmpdir(), 'moto-hikae');
execFileSync(process.env.PY || 'python3', [path.join(__dirname, 'moto.py'), path.join(所, 名 + '.kaki.json'), 控, 仮], { stdio: 'inherit' });
const 束 = path.join(仮, 'fugou.cjs'); esbuild.buildSync({ entryPoints: [path.join(__dirname, '../../src/battle/jitsu/fugou.js')], bundle: true, platform: 'node', format: 'cjs', outfile: 束, logLevel: 'error' }); const { 書き手, 読み手, 層を通す } = require(束);
const 元 = JSON.parse(fs.readFileSync(path.join(仮, 'moto.json'), 'utf8')), 値 = 元.層.map((L) => { const B = fs.readFileSync(path.join(仮, L.名 + '.bin')); return L.林 ? Uint8Array.from(B) : new Int16Array(new Uint8Array(B).buffer); });
const 手 = 書き手(), 通 = 層を通す(手, 元, 値); const B = 手.閉じる(); const 戻 = 層を通す(読み手(B), 元, null); 元.層.forEach((L, i) => { for (let k = 0; k < 値[i].length; k++) if (戻[i][k] !== 通[i][k]) throw new Error(L.名 + ' が元どおりに解けない ' + k); });
元.料 = Buffer.from(B).toString('base64'); const 先 = path.join(出先, 名 + '.json'); fs.writeFileSync(先, JSON.stringify(元) + '\n'); fs.rmSync(仮, { recursive: true, force: true });
console.log(`${先}　地形と林 ${B.length} バイト　書き付けまで含めて ${fs.statSync(先).size} バイト`);
