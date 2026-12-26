/* 新しい地図の試しページの元を、build/chizu2 の下に組む。node から require して使う（tsukuru.cjs と撮る道具が呼ぶ）

   いまの src を写し、まえの試作（tools/chizu）の部品と差分を当て、そのうえで
     shinga.js … ゲームの設定（ブラウザの記憶）は読まない。見本二・三の山と丘の丈を抑える
     naname.js … 森の描き方の設定を読まない
   だけを変える。src には触れない。直す所が見つからなければ、ここで止まる */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const 根 = path.resolve(__dirname, '..', '..'), 前 = path.join(根, 'tools', 'chizu');
function 組む(場名 = 'chizu2') {
  const 場 = path.join(根, 'build', 場名); fs.rmSync(場, { recursive: true, force: true }); fs.mkdirSync(場, { recursive: true });
  fs.cpSync(path.join(根, 'src'), path.join(場, 'src'), { recursive: true });
  for (const f of fs.readdirSync(path.join(前, 'shin'))) fs.copyFileSync(path.join(前, 'shin', f), path.join(場, 'src', 'battle', f));
  execFileSync('git', ['apply', '--whitespace=nowarn', `--directory=build/${場名}`, path.join(前, 'kae.patch')], { cwd: 根, stdio: 'inherit' });
  const 替 = (f, ら) => { const p = path.join(場, 'src', 'battle', f); let s = fs.readFileSync(p, 'utf8'); for (const [元, 新] of ら) { const n = s.split(元).length - 1; if (n !== 1) throw new Error(`${f}: 直す所が${n}か所: ${元.slice(0, 60)}`); s = s.replace(元, () => 新); } fs.writeFileSync(p, s); };
  替('shinga.js', [['localStorage.getItem("sengoku:旧絵") === "入"', 'false'],      // ゲームの設定は読まない
    /* 山と丘の丈。元の式は高い山ほど半径に比べて高く、南宮山では裾から頂までの平均が三十五度を超えていた。
       高いものほど強く抑え、平均が十六度ほどまでに収める（裾の広がりは変えない）。裾・高みと名のある所は、なだらかな起伏にとどめる */
    ['h: 山高m(o) / 200, 山: false });', 'h: 山高m(o) / 200, 山: false, 裾: /裾|高み/.test(o.名 || "") });'],
    ['const 丈 = o.r * 0.34 * o.h / 半, 指 = o.山 ? 1.25 : 1.5;', 'const 元比 = 0.34 * o.h, 丈 = o.r * (o.裾 ? Math.min(元比, 0.10) : Math.min(元比, 0.275 * Math.sqrt(元比))) / 半, 指 = o.山 ? 1.25 : 1.5;']]);
  替('naname.js', [['typeof localStorage !== "undefined" ? localStorage.getItem("sengoku:森の描き") : null', 'null']]);
  for (const f of fs.readdirSync(__dirname)) if (/\.(js|jsx|json)$/.test(f)) fs.copyFileSync(path.join(__dirname, f), path.join(場, f));
  for (const f of fs.readdirSync(path.join(__dirname, 'moto'))) if (/^[^.]+\.json$/.test(f)) fs.copyFileSync(path.join(__dirname, 'moto', f), path.join(場, f));      // 実際の土地の、詰めた地形の元
  return 場;
}
module.exports = { 組む, 根 };
if (require.main === module) console.log(組む(process.argv[2]));
