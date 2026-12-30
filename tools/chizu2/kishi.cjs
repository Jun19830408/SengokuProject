/* 今の港・埋立地の形と、当時なかった湖や池を、戦場の元（ba/*.json）から除く。
     node tools/chizu2/kishi.cjs <戦場の元の置き場> <出す先> [名 …]
   水の層を解いて（battle/jitsu/fugou.js）、kishi_naosu.py で直し、変わった盤だけを詰め直して <出す先> に書く。元の置き場は書き換えない。
   直す決まりは kishi_kime.json（四角い岸をならす幅、残す自然の形、名指しで海に戻す埋立地、谷や野に戻す湖、川の幅）。昔の岸がどこに
   あったかは多くの所で分からないので、今の岸をなだらかにならすだけである。一度直した盤に重ねて掛けない（もう一段ならされる）。
   環境 PY … numpy・scipy・Pillow の入った python、NARABI … 並べて走らせる数、NAOSU … 直す道具（書かなければ kishi_naosu.py。標高の元の傷を埋めるのは ana_umeru.py）、ROKU … 直した所の書き付けを残す先 */
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process'), esbuild = require('esbuild');
const [元置, 出, ...指名] = process.argv.slice(2); if (!元置 || !出) { console.error('戦場の元の置き場と、出す先を渡してください'); process.exit(1); }
const 仮 = fs.mkdtempSync(path.join(os.tmpdir(), 'kishi-')), 素 = path.join(仮, 'raw'), 後 = path.join(仮, 'ato'), 束 = path.join(仮, 'fugou.cjs'); fs.mkdirSync(素); fs.mkdirSync(後); fs.mkdirSync(出, { recursive: true });
esbuild.buildSync({ entryPoints: [path.join(__dirname, '../../src/battle/jitsu/fugou.js')], bundle: true, platform: 'node', format: 'cjs', outfile: 束, logLevel: 'error' }); const { 読み手, 書き手, 層を通す } = require(束);
const 名ら = 指名.length ? 指名 : fs.readdirSync(元置).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
for (const 名 of 名ら) {
  const 元 = JSON.parse(fs.readFileSync(path.join(元置, 名 + '.json'), 'utf8')); if (!process.env.NAOSU && !元.層.some((L) => L.名 === '水')) continue;
  const V = 層を通す(読み手(Buffer.from(元.料, 'base64')), 元, null), 先 = path.join(素, 名); fs.mkdirSync(先); delete 元.料;
  元.層.forEach((L, i) => fs.writeFileSync(path.join(先, L.名 + '.bin'), Buffer.from(V[i].buffer, V[i].byteOffset, V[i].byteLength))); fs.writeFileSync(path.join(先, 'moto.json'), JSON.stringify(元));
}
execFileSync(process.env.PY || 'python3', [path.join(__dirname, process.env.NAOSU || 'kishi_naosu.py'), path.join(__dirname, 'kishi_kime.json'), 素, 後], { stdio: 'inherit' });
let 数 = 0, 計 = 0;
for (const 名 of fs.readdirSync(後).filter((f) => fs.existsSync(path.join(後, f, 'moto.json')))) {
  const D = path.join(後, 名), 元 = JSON.parse(fs.readFileSync(path.join(D, 'moto.json'), 'utf8')); delete 元.料;
  const 値 = 元.層.map((L) => { const B = fs.readFileSync(path.join(D, L.名 + '.bin')); return L.林 ? Uint8Array.from(B) : new Int16Array(new Uint8Array(B).buffer); });
  元.層.forEach((L, k) => { if (値[k].length !== L.w * L.h) throw new Error(`${名} ${L.名} の数が合わない`); });
  const 手 = 書き手(), 通 = 層を通す(手, 元, 値), B = 手.閉じる(), 戻 = 層を通す(読み手(B), 元, null); 元.層.forEach((L, k) => { for (let q = 0; q < 値[k].length; q++) if (戻[k][q] !== 通[k][q]) throw new Error(`${名} ${L.名} が戻らない`); });
  元.料 = Buffer.from(B).toString('base64'); const 先 = path.join(出, 名 + '.json'); fs.writeFileSync(先, JSON.stringify(元) + '\n'); 計 += fs.statSync(先).size; 数++;
}
if (process.env.ROKU && fs.existsSync(path.join(後, 'kiroku.json'))) fs.copyFileSync(path.join(後, 'kiroku.json'), process.env.ROKU);
fs.rmSync(仮, { recursive: true, force: true }); console.log(`書いた盤 ${数}　${(計 / 1e6).toFixed(2)} MB → ${出}`);
