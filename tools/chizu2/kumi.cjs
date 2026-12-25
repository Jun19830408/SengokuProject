/* 新しい地図の試しページの元を、build/chizu2 の下に組む。node から require して使う（tsukuru.cjs と撮る道具が呼ぶ）

   いまの src を写し、まえの試作（tools/chizu）の部品と差分を当て、そのうえで
     rittai.js      … 兵を焼く眺めの高さ（仰角）と日の向きを、あとから据えられるようにする。長柄と竿の両端を立体の所で控える
     rittai_fuda.js … 札の鍵から姿を起こす口を出す
     shinga.js      … 遠近のある眺めで描く兵を集める口（tasu_shinga.js）を足す。ゲームの設定（ブラウザの記憶）は読まない
                      槍合わせを始める・やめる刹那に組の列が一コマで跳ぶのを、歩いて移るように均す
   だけを変える。src には触れない。直す所が見つからなければ、ここで止まる */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const 根 = path.resolve(__dirname, '..', '..'), 前 = path.join(根, 'tools', 'chizu');
function 組む(場名 = 'chizu2') {
  const 場 = path.join(根, 'build', 場名); fs.rmSync(場, { recursive: true, force: true }); fs.mkdirSync(場, { recursive: true });
  fs.cpSync(path.join(根, 'src'), path.join(場, 'src'), { recursive: true });
  for (const f of fs.readdirSync(path.join(前, 'shin'))) fs.copyFileSync(path.join(前, 'shin', f), path.join(場, 'src', 'battle', f));
  execFileSync('git', ['apply', '--whitespace=nowarn', `--directory=build/${場名}`, path.join(前, 'kae.patch')], { cwd: 根, stdio: 'inherit' });
  const 替 = (f, ら) => { const p = path.join(場, 'src', 'battle', f); let s = fs.readFileSync(p, 'utf8'); for (const [元, 新] of ら) { const n = s.split(元).length - 1; if (n !== 1) throw new Error(`${f}: 直す所が${n}か所: ${元.slice(0, 60)}`); s = s.replace(元, () => 新); } fs.writeFileSync(p, s); };
  替('rittai.js', [
    ['const EL = 35 * Math.PI / 180;\nconst CE = Math.cos(EL), SE = Math.sin(EL);\nexport const GZ = SE, GY = CE;\nconst V = [0, SE, CE]; ', 'let EL = 35 * Math.PI / 180;\nlet CE = Math.cos(EL), SE = Math.sin(EL);\nexport let GZ = SE, GY = CE;\nlet V = [0, SE, CE]; '],
    ['export const SUN = norm([-0.5, 0.82, -0.28]);', 'export let SUN = norm([-0.5, 0.82, -0.28]);'],
    ['const HALF = norm(add(SUN, V));', 'let HALF = norm(add(SUN, V));'],
    ['export const 影X = -SUN[0] / SUN[1], 影Z = -SUN[2] / SUN[1];', 'export let 影X = -SUN[0] / SUN[1], 影Z = -SUN[2] / SUN[1];\n/* 焼く眺めを据える。仰 … 見上げの角（度）、日 … 日の向き [右, 上, 手前] */\nexport function 焼く眺めを据える(仰, 日) { EL = 仰 * Math.PI / 180; CE = Math.cos(EL); SE = Math.sin(EL); GZ = SE; GY = CE; V = [0, SE, CE]; SUN = norm(日); HALF = norm(add(SUN, V)); 影X = -SUN[0] / Math.max(0.12, SUN[1]); 影Z = -SUN[2] / Math.max(0.12, SUN[1]); }'],
    ['if (o.焼) C.槍 = { a: A, b: B, 地a: C.地(Av), 地b: C.地(Bv), z };', 'if (o.焼) C.槍 = { a: A, b: B, 地a: C.地(Av), 地b: C.地(Bv), z, 世a: Av, 世b: Bv };\n  if (o.柄無し) return;'],
    ['C.指 = { 肩: C.S0(肩w), 上: C.S0(上w),', 'C.指 = { 世肩: 肩w, 世上: 上w, 肩: C.S0(肩w), 上: C.S0(上w),'],
    ['C.肢(a, b, 0.02, 0.016, 馬印の寸.竿色,', 'if (!o.柄無し) C.肢(a, b, 0.02, 0.016, 馬印の寸.竿色,'],
    ['C.竿 = { a: C.S0(aw), b: C.S0(bw),', 'C.竿 = { 世a: aw, 世b: bw, a: C.S0(aw), b: C.S0(bw),'],
  ]);
  替('rittai_fuda.js', [['\nfunction 鍵の仕様(鍵) {', '\nexport function 鍵の仕様(鍵) {']]);
  替('shinga.js', [['localStorage.getItem("sengoku:旧絵") === "入"', 'false'],      // ゲームの設定は読まない
    /* 山と丘の丈。元の式は高い山ほど半径に比べて高く、南宮山では裾から頂までの平均が三十五度を超えていた。
       高いものほど強く抑え、平均が十六度ほどまでに収める（裾の広がりは変えない）。裾・高みと名のある所は、なだらかな起伏にとどめる */
    ['h: 山高m(o) / 200, 山: false });', 'h: 山高m(o) / 200, 山: false, 裾: /裾|高み/.test(o.名 || "") });'],
    ['const 丈 = o.r * 0.34 * o.h / 半, 指 = o.山 ? 1.25 : 1.5;', 'const 元比 = 0.34 * o.h, 丈 = o.r * (o.裾 ? Math.min(元比, 0.10) : Math.min(元比, 0.275 * Math.sqrt(元比))) / 半, 指 = o.山 ? 1.25 : 1.5;'],
    /* 槍合わせを始める・やめる刹那に、組の列が一コマで二〜七歩ずれていた（深さの式を、その刻から切り替えていたため）。
       噛み合いの度（〇〜一）と槍合わせの線を寄せるだけにして、歩いて移らせる */
    ['      s.伸 += (伸び的 - s.伸) * Math.min(1, 均dt * 2.4);\n', '      s.伸 += (伸び的 - s.伸) * Math.min(1, 均dt * 2.4);\n      s.噛度 = s.初 && s.噛度 != null ? s.噛度 + ((噛み中 ? 1 : 0) - s.噛度) * Math.min(1, 均dt * 2.4) : 噛み中 ? 1 : 0;\n'],
    ['const 押 = 噛み中 ? 0.6 - Math.sin(b.t * 0.9 + (q.seed || 0)) * 0.5 : 0;', 'const 押 = s.噛度 > 0.002 ? s.噛度 * (0.6 - Math.sin(b.t * 0.9 + (q.seed || 0)) * 0.5) : 0;'],
    ['      s.噛 = 噛み中;                                     // 描く側（突きの拍）も同じ印で見る\n', '      { const 的限 = Math.min(限, 18); s.限 = s.初 && s.限 != null ? s.限 + (的限 - s.限) * Math.min(1, 均dt * 2.4) : 的限; 限 = s.限 > 17.5 ? Infinity : s.限; }\n      s.噛 = 噛み中;                                     // 描く側（突きの拍）も同じ印で見る\n'],
    ['        const 深 = 噛み中\n          ? (-前 + o[2] * 刻み + (o[1] - (-8 + o[2] * (q.type === "kiba" ? 3.6 : 2.6))))\n          : o[1];\n', '        const 深 = o[1] + s.噛度 * (-前 + o[2] * 刻み - (-8 + o[2] * (q.type === "kiba" ? 3.6 : 2.6)));\n']]);
  替('naname.js', [['typeof localStorage !== "undefined" ? localStorage.getItem("sengoku:森の描き") : null', 'null']]);
  fs.appendFileSync(path.join(場, 'src', 'battle', 'shinga.js'), fs.readFileSync(path.join(__dirname, 'tasu_shinga.js'), 'utf8'));
  for (const f of fs.readdirSync(__dirname)) if (/\.(js|jsx|json)$/.test(f) && f !== 'tasu_shinga.js') fs.copyFileSync(path.join(__dirname, f), path.join(場, f));
  return 場;
}
module.exports = { 組む, 根 };
if (require.main === module) console.log(組む(process.argv[2]));
