/* 街道ごとの実際の戦場（battle/jitsu/michiba.js・jitsu.js 窓に切る／水を据える・ba.js）。

   遊ぶ人の申し出は「理想はキャンペーンや風雲では戦う街道(攻め入る街道)によって戦場を決めてしまいある程度その周辺で
   リアルに戦場となったところを実際の地図から落とし込んで戦場を今回のようにリアルに仕上げていきたいです。」
   「キャンペーンの合戦マップもリアルなやつを実装してくださいね。」であった。全体マップの野戦を、戦う街道の実際の
   土地（九キロ×六キロの元から、合戦の広さの窓を切り出した盤）で戦う。次を検める。

     一、陸の街道には戦場の名があり、海路と道の無い組には無い
     二、窓は元の内に収まり、三百歩の刻みで切られ、広さの比と足の尺が野戦の決め方のとおりである
     三、窓で切った盤は、窓の大きさが違っても同じ土地を写す（まん中の高さが合う）
     四、海と湖は淵になり、水面より底が低く、岸は水面より高い。街道は水に沈まない
     五、攻め口の方角は街道の向きから決まり、寄せ手の来る側を入れ替えると向かい合わせになる。布陣の帯は盤の内で、
         前の列は水の上に掛からない（森や山の斜面に掛かるのは、開けた地の足りない丘でだけ）
     六、取り寄せられない所（頁の外・手もとの写し）では、取り寄せを試みず、これまでの野になる
     七、背中越しの足もとが、湖の水面を返す
     八、実際の戦場で合戦を回すと、両軍が当たり、決着がつき、淵に居座らない
     九、畳めば升目が残らず、賽の野に戻る
     十、海や湖に沿う盤でも、全体マップの野戦の並べ方（ui/MapScreen.jsx の lineup・置ける所へ・重なりを解く を、本体の文から
         そのまま抜き出して使う）で、どの隊も水の上に立たず、街道の通る陸と地続きの所に立ち、隊どうしが重ならない。
         もとは、列の後ろが海に掛かる盤（土佐の海沿い）で受け手の帯が決まらず、隊が海の上に置かれた。離れ小島に本陣が
         置かれたり（肥後の海沿い）、入り海の向こう岸に置かれたり（丹後）もした。森の多い盤では、置けぬ地から寄せた隊が
         ほかの隊と同じ所に重なった
     十一、平野の盤にも、起伏・村・林・畑・小道がある（battle/jitsu/hirano.js）。遊ぶ人の申し出は「何の凹凸もない戦場に
         なってしまっています。オブジェクトも何もありません。合戦モード同様、地形の修正をしてください」であった。盤の広さが
         違っても同じ村が同じ所に立ち、家は水・街道の上に掛からない
     十三、海と湖の上に、林・藪・田畑・一本立ちの木・家が無い（平らな所に草木を足すとき、水面も平らな所に数えていた）。
         海や湖へ注ぐ川の口で、流れが地に埋もれない
     十二、布陣のとき、渡れない水の上に隊を置けない（battle/corps.js 陸に置く）。水際では陸へ寄せる
    十四、道と川が、野の中でぷつりと途切れない。広い川の向こうの村にも道が届く。広い川は、狭い川へ合わさる手前で狭まる。街道が川の上を縫って走らない。小道が、ほかの道のすぐ脇を並んで走らない。
        山の斜面でも、小道が定規で引いたように八百歩を超えて真っすぐ走らない（縦横と斜めの升の目に沿って、山をまっすぐ越えていた）
        遊ぶ人の申し出は「唐突に道が切れたり、…集落と不自然に道が繋がっていたりするので、修正してください」
        「木とか山とか、川、集落など大丈夫でしょうか？？」であった

   見本の元は tests/ba/（近江の湖岸 観音寺〜坂本、相模の海沿い 小田原〜玉縄、土佐の海沿い 香宗我部〜安芸、肥後の海沿い
   八代〜出水、丹後の入り海 建部山〜宮津、尾張の平野 勝幡〜長島・勝幡〜那古野、三河の峠の口 吉田〜井伊谷、周防の川岸 大内〜高嶺、安芸の山 桜尾〜鞍掛）。tools/chizu2/michi.cjs が作ったもの */
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const entry = path.join(ROOT, 'build', 'michiba-entry.js');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(entry,
  'export * from "../src/battle/jitsu/michiba.js";\n'
+ 'export { layoutField, setFieldSeed, setFieldKind, FIELD, terrainAt, fieldScale, 野の広さ, 地形格, 実の場, 筋書きを解く, 野の型, 陣の帯, 格種 } from "../src/battle/field.js";\n'
+ 'export { ROADS as 街道の表 } from "../src/data/roads.js";\n'
+ 'export { 説明書 } from "../src/data/manual.js";\n'
+ 'export { 足もとを作る } from "../src/battle/jitsu/ashimoto.js";\n'
+ 'export { makeCorps, placeSquads, 陸に置く } from "../src/battle/corps.js";\n'
+ 'export { battleAI } from "../src/battle/ai.js";\n'
+ 'export { createBattle, stepBattle } from "../src/battle/engine.js";\n'
+ 'export { setBattleMap } from "../src/battle/castleMap.js";\n');
const out = path.join(ROOT, 'build', 'michiba.cjs');
esbuild.buildSync({ entryPoints: [entry], bundle: true, format: 'cjs', outfile: out, loader: { '.jsx': 'jsx' }, logLevel: 'error' });
const A = require(out);

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};
const 元を読む = (名) => JSON.parse(fs.readFileSync(path.join(__dirname, 'ba', 名 + '.json'), 'utf8'));
const 湖 = 元を読む('kannonji--sakamoto'), 海 = 元を読む('odawara--tamanawa');
const 見本 = [['湖岸', 湖], ['海沿い', 海]];
const 大きさ = [[3000, 3], [9000, 8], [9350, 13], [40000, 14], [200000, 30]];

console.log('■ 一、戦場の名');
{
  const 陸 = A.街道の表.filter((r) => r[3] !== '海路'), 海路 = A.街道の表.filter((r) => r[3] === '海路');
  確('陸の街道は、表の並びのとおりの名を持つ（逆に引いても同じ）', 陸.every((r) => A.街道の場の名(r[0], r[1]) === `${r[0]}--${r[1]}` && A.街道の場の名(r[1], r[0]) === `${r[0]}--${r[1]}`), `陸 ${陸.length} 本`);
  確('名に重なりが無い', new Set(陸.map((r) => `${r[0]}--${r[1]}`)).size === 陸.length);
  確('海路には名が無い', 海路.length > 0 && 海路.every((r) => A.街道の場の名(r[0], r[1]) === null), `海路 ${海路.length} 本`);
  確('道の無い組・同じ城・名の無い城には名が無い', A.街道の場の名('sannohe', 'kagoshima') === null && A.街道の場の名('kiyosu', 'kiyosu') === null && A.街道の場の名(undefined, 'kiyosu') === null);
  確('見本の元は、名と始まりの城が合う', 見本.every(([, 元]) => A.街道の場の名(元.始, 元.終) === 元.名));
}

console.log('■ 二、窓');
{
  const 悪 = [];
  for (const [題, 元] of 見本) for (const [兵, 隊] of 大きさ) {
    const { 窓, 尺の幅 } = A.場の窓(元, 兵, 隊), 広 = A.野の広さ(兵, 隊);
    const 内 = 窓.x0 >= 0 && 窓.y0 >= 0 && 窓.x0 + 窓.w <= 元.FW && 窓.y0 + 窓.h <= 元.FH;
    const 刻み = 窓.x0 % 300 === 0 && 窓.y0 % 300 === 0;
    const 比 = Math.abs(窓.w / 窓.h - 広.w / 広.h) < 0.01 && Math.abs(窓.w / 尺の幅 - 広.w / 広.w0) < 0.01;
    const 頭打ち = 広.w <= 元.FW && 広.h <= 元.FH ? 窓.w === 広.w && 窓.h === 広.h : 窓.w <= 元.FW && 窓.h <= 元.FH && (窓.w >= 元.FW - 6 || 窓.h >= 元.FH - 6);
    const 芯 = Math.abs(窓.x0 + 窓.w / 2 - 元.FW / 2) <= 150 + 1 && Math.abs(窓.y0 + 窓.h / 2 - 元.FH / 2) <= 150 + 1;
    if (!(内 && 刻み && 比 && 頭打ち && 芯)) 悪.push(`${題} ${兵}人${隊}隊 ${JSON.stringify(窓)} 内${内} 刻${刻み} 比${比} 頭${頭打ち} 芯${芯}`);
  }
  確('窓は元の内・三百歩の刻み・野戦と同じ比と尺・広すぎれば元の広さで頭打ち・元のまん中', !悪.length, 悪.slice(0, 2).join('、'));
}

/* 盤を組む（MapScreen startBattle と同じ手順） */
const 組む = (元, 兵, 隊) => { const 場 = A.街道の野を組む(元, 兵, 隊); return { 場, 間: Math.round(175 * A.fieldScale()), 段厚: Math.round(78 * A.fieldScale()) }; };
const 並べぬ = new Set(['deep', 'yamamori', 'kyushamen', 'forest', 'mountain']);

console.log('■ 三〜五、盤と布陣');
{
  const 悪 = { 盤: [], 高さ: [], 水: [], 道: [], 面: [], 帯: [], 列: [] };
  let 組んだ = 0, 最遅 = 0, 最多 = 0;
  for (const [題, 元] of 見本) {
    let 前 = null;
    for (const [兵, 隊] of 大きさ) {
      const t = Date.now(), { 場, 間, 段厚 } = 組む(元, 兵, 隊), ms = Date.now() - t; 最遅 = Math.max(最遅, ms); 組んだ++;
      const { 窓 } = A.場の窓(元, 兵, 隊), W = A.FIELD.w, H = A.FIELD.h, 実 = 場.実, 札 = `${題} ${兵}人${隊}隊`;
      if (!(W === 窓.w && H === 窓.h && 実.FW === W && 実.FH === H && A.実の場 === 場 && A.地形格 === 場.格 && A.野の型.id == null && A.陣の帯.幅 === 0)) 悪.盤.push(札);
      /* 三、元のまん中（どの窓にも入る）の高さが、窓によらず合う。窓の縁の均しの差だけを許す */
      const 芯 = [0, 1, 2, 3, 4].map((k) => { const X = 元.FW / 2 + (k - 2) * 180, Y = 元.FH / 2 + (k - 2) * 120; return 場.丈(X - 窓.x0, Y - 窓.y0); });
      if (前 && 芯.some((v, k) => Math.abs(v - 前[k]) > 2.5)) 悪.高さ.push(`${札} ${芯.map((v) => v.toFixed(1))} と ${前.map((v) => v.toFixed(1))}`);
      前 = 芯;
      /* 四、水 */
      if (実.水) {
        let 淵 = 0, 浅い = 0, 沈む岸 = 0, 岸 = 0, 位なし = 0;
        for (let y = 15; y < H; y += 30) for (let x = 15; x < W; x += 30) {
          const 水か = A.terrainAt(x, y) === 'deep', f = 場.引く(実.水, x, y) / 255;
          if (水か) { 淵++; const w = 実.水位外[Math.round((y + 実.外余) / 実.g) * 実.ow + Math.round((x + 実.外余) / 実.g)]; if (!(w === w)) 位なし++; else if (f > 0.9 && !(場.引く(実.内, x, y) < w - 0.2)) 浅い++; }
          else if (f < 0.02 && [[60, 0], [-60, 0], [0, 60], [0, -60]].some(([dx, dy]) => A.terrainAt(x + dx, y + dy) === 'deep')) { 岸++; }
        }
        if (位なし || 浅い > 淵 * 0.02) 悪.水.push(`${札} 淵${淵} 位なし${位なし} 底が浅い${浅い}`);
        if (!実.水面 || !実.水面.length || 実.水面.some((q) => !(q[1] > q[0] && q[3] > q[2] && Number.isFinite(q[4])))) 悪.水.push(`${札} 水面の板`);
      }
      /* 街道は淵に沈まない（土橋）。街道の点を四十歩おきに見る */
      let 沈 = 0, 点 = 0;
      for (const r of 実.道) for (let n = 0; n + 1 < r.節.length; n++) { const [ax, ay] = r.節[n], [bx, by] = r.節[n + 1], L = Math.hypot(bx - ax, by - ay); for (let d = 0; d <= L; d += 40) { const x = ax + (bx - ax) * d / L, y = ay + (by - ay) * d / L; if (x < 5 || y < 5 || x > W - 5 || y > H - 5) continue; 点++; if (A.terrainAt(x, y) === 'deep') 沈++; } }
      if (!点 || 沈) 悪.道.push(`${札} 点${点} 沈${沈}`);
      /* 五、布陣 */
      const 甲 = A.街道の陣を決める(場, true, 間, 段厚, { 寄: 5, 受: 4 }), 乙 = A.街道の陣を決める(場, false, 間, 段厚, { 寄: 5, 受: 4 });
      const 逆 = { E: 'W', W: 'E', S: 'N', N: 'S' };
      if (!甲 || !乙 || 逆[甲.面] !== 乙.面) { 悪.面.push(`${札} ${甲 && 甲.面}／${乙 && 乙.面}`); continue; }
      for (const [陣, 名] of [[甲, '始から'], [乙, '終から']]) {
        const 横 = 陣.面 === 'E' || 陣.面 === 'W', 全 = 横 ? H : W, 軸長 = 横 ? W : H, 遠側 = 陣.面 === 'E' || 陣.面 === 'S';
        for (const 側 of ['寄', '受']) {
          const 帯 = 陣.帯[側];
          if (!帯 || !(帯.幅 > 0 && 帯.中 - 帯.幅 / 2 >= 30 && 帯.中 + 帯.幅 / 2 <= 全 - 30)) { 悪.帯.push(`${札} ${名} ${側} ${JSON.stringify(帯)}`); continue; }
          /* 前の列（縁から一割四分。海や湖の掛かる盤では、帯が渡す 前 の所まで内）に、五つの隊を帯の内に並べて、立つ地を見る */
          if (帯.前 != null && !(帯.前 > 0.14 && 帯.前 <= 0.34 + 1e-9)) 悪.帯.push(`${札} ${名} ${側} 前 ${帯.前}`);
          const 割 = 帯.前 || 0.14, 前の軸 = 軸長 * ((側 === '寄') === 遠側 ? 1 - 割 : 割); let 悪い地 = 0, 水の上 = 0;
          for (let k = 0; k <= 8; k++) { const u = 帯.中 - 帯.幅 / 2 + 帯.幅 * k / 8, x = 横 ? 前の軸 : u, y = 横 ? u : 前の軸, 地 = A.terrainAt(x, y); if (並べぬ.has(地)) 悪い地++; if (地 === 'deep') 水の上++; }
          最多 = Math.max(最多, 悪い地);
          if (水の上 || 悪い地 > 4) 悪.列.push(`${札} ${名} ${側} 並べぬ地${悪い地}/9・水の上${水の上}`);
        }
      }
    }
  }
  確(`盤は窓の広さで組まれ、升目を持ち、型と帯は解けている（${組んだ} 通り。いちばん遅い組み立て ${最遅}ms）`, !悪.盤.length, 悪.盤.slice(0, 2).join('、'));
  確('窓の大きさが違っても、元のまん中の高さが合う（二歩半まで）', !悪.高さ.length, 悪.高さ.slice(0, 2).join('、'));
  確('海と湖は淵で、水面の高さを持ち、底は水面より低い。水面の板がある', !悪.水.length, 悪.水.slice(0, 2).join('、'));
  確('街道は盤を通り、淵に沈まない', !悪.道.length, 悪.道.slice(0, 2).join('、'));
  確('攻め口の方角は、寄せ手の来る側を入れ替えると向かい合わせになる', !悪.面.length, 悪.面.slice(0, 2).join('、'));
  確('布陣の帯は盤の内にあり、前の列を内へ寄せるのは三割四分まで', !悪.帯.length, 悪.帯.slice(0, 2).join('、'));
  /* 丘の続く所では、開けた地が隊二つぶんに足りず、森や斜面に掛かる（水の上でないだけの帯になる） */
  確(`前の列は水の上に掛からず、森や山の斜面に掛かるのも九つのうち四つまで（いちばん多い所で ${最多}）`, !悪.列.length, 悪.列.slice(0, 3).join('、'));
  確('見本には海と湖がある', !!組む(湖, 9000, 8).場.実.水 && !!組む(海, 9000, 8).場.実.水);
}

console.log('■ 六、取り寄せ');
{
  確('頁の外（試験）では置き場が無く、取り寄せを試みない', A.場の置き場() === null && A.場を取り寄せるべきか('kiyosu--nagoya') === false && A.持つ場('kiyosu--nagoya') === null);
  A.場を据え置く('kiyosu--nagoya', 湖);
  確('据え置いた元は持っている。外せば無い', A.持つ場('kiyosu--nagoya') === 湖 && A.場を取り寄せるべきか('kiyosu--nagoya') === false && (A.場を据え置く('kiyosu--nagoya', null), A.持つ場('kiyosu--nagoya') === null));
  確('名の無い街道は取り寄せない', A.場を取り寄せるべきか(null) === false && A.持つ場(null) === null);
  /* 頁の所から置き場を決める。試験の仮の頁（jsdom）と、手もとの写し（file:）では取り寄せない */
  const 仮 = (protocol, pathname, userAgent = 'Mozilla/5.0') => { global.window = { location: { protocol, origin: 'https://example.invalid', pathname }, navigator: { userAgent } }; const v = A.場の置き場(); delete global.window; return v; };
  const 所ら = [['/shisaku3/', '/shisaku3/ba/'], ['/shisaku3/index.html', '/shisaku3/ba/'], ['/shisaku3', '/shisaku3/ba/'], ['/', '/ba/'], ['/index.html', '/ba/']];
  確('置き場は、頁と同じ置き場の ba/', 所ら.every(([p, 先]) => 仮('https:', p) === 'https://example.invalid' + 先), 所ら.map(([p]) => 仮('https:', p)).join(' '));
  確('手もとの写し（file:）と試験の仮の頁（jsdom）では、置き場が無い', 仮('file:', '/x/index.html') === null && 仮('http:', '/', 'Mozilla/5.0 (linux) AppleWebKit/537.36 (KHTML, like Gecko) jsdom/22.1.0') === null);
}

console.log('■ 出典');
{
  /* 元のデータを使う条件（CC BY 4.0 の表示）。出陣前の画面に出す文と、説明書の文の両方に、出どころの名がある */
  const 名ら = ['U.S. Geological Survey', 'AWS Terrain Tiles', 'ESA WorldCover project 2021', 'Contains modified Copernicus Sentinel data (2021)', 'CC BY 4.0'];
  const 説明書の文 = JSON.stringify(A.説明書);
  確('出陣前の画面に出す出典に、出どころの名がそろう', 名ら.every((n) => A.街道の場の出典.includes(n)), 名ら.filter((n) => !A.街道の場の出典.includes(n)).join('、'));
  確('説明書にも、同じ出どころの名がそろう', 名ら.every((n) => 説明書の文.includes(n)), 名ら.filter((n) => !説明書の文.includes(n)).join('、'));
  const 全体図 = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'MapScreen.jsx'), 'utf8');
  確('実際の戦場の戦では、出陣前の問いに出典を渡す（城攻めは城攻めの文）', /出典=\{battle\.実の戦場 \? \(battle\.mode === "castle" \? 城の場の出典 : 街道の場の出典\) : null\}/.test(全体図)
    && 名ら.every((n) => A.城の場の出典.includes(n)) && /二十三の城は推測/.test(A.城の場の出典) && /資料のある百七十七の城ではそれに寄せ/.test(A.城の場の出典) && !/街道の道筋から選んだ/.test(A.城の場の出典));
}

console.log('■ 七、背中越しの足もと');
{
  const { 場 } = 組む(湖, 9000, 8), 実 = 場.実, 手 = A.足もとを作る(場);
  let 水 = null, 陸 = null;
  for (let y = 25; y < 実.FH && !(水 && 陸); y += 50) for (let x = 25; x < 実.FW; x += 50) {
    const f = 場.引く(実.水, x, y) / 255;
    if (!水 && f > 0.97) 水 = [x, y];
    if (!陸 && f === 0 && A.terrainAt(x, y) === 'plain' && 場.水際(x, y) >= 80) 陸 = [x, y];
  }
  const 位 = 水 ? 手.水(水[0], 水[1]) : null, 底 = 水 ? 手.高(水[0], 水[1]) : null;
  確('湖の上では水面の高さが返り、底より高い', 水 && 位 != null && 位 > 底 + 0.2, 水 ? `水面${位 == null ? 'なし' : 位.toFixed(2)}・底${底.toFixed(2)}` : '湖の点が無い');
  確('陸の上では水面が無い', 陸 && 手.水(陸[0], 陸[1]) === null);
}

console.log('■ 八、実際の戦場で合戦を回す');
{
  let 種 = 0;
  const 元の賽 = Math.random;
  Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const 将 = (i) => ({ id: `g${i}`, name: `将${i}`, lead: 62, valor: 60, wit: 55, gov: 55, retinue: 400, retTrain: 70, unity: 60 });
  const 悪い = [];
  for (const [k, [題, 元]] of 見本.entries()) {
    種 = 0x3000 + k * 991;
    A.setBattleMap(null);
    const { 場, 間, 段厚 } = 組む(元, 9000, 6), 陣 = A.街道の陣を決める(場, true, 間, 段厚, { 寄: 3, 受: 3 });
    const W = A.FIELD.w, H = A.FIELD.h, 横 = 陣.面 === 'E' || 陣.面 === 'W', 遠側 = 陣.面 === 'E' || 陣.面 === 'S', 軸長 = 横 ? W : H;
    const 所 = (側, j) => { const 帯 = 陣.帯[側], 割 = 帯.前 || 0.14, 軸 = 軸長 * ((側 === '寄') === 遠側 ? 1 - 割 : 割), u = 帯.中 + (j - 1) * Math.min(帯.幅 / 3, 間); return 横 ? [軸, u] : [u, 軸]; };
    const 向 = (側) => { const 奥 = (側 === '寄') === 遠側; return 横 ? (奥 ? Math.PI : 0) : (奥 ? -Math.PI / 2 : Math.PI / 2); };
    const P = [0, 1, 2].map((j) => A.makeCorps('P', 将(j), 400, 1100, 75, 75, ...所('寄', j), 向('寄'), '#2F5D8C'));
    const E = [0, 1, 2].map((j) => A.makeCorps('E', 将(10 + j), 400, 1100, 75, 75, ...所('受', j), 向('受'), '#B0483C'));
    for (const c of [...P, ...E]) { c.formation = '横陣'; A.placeSquads(c, true); c.auto = true; }
    const b = A.createBattle(P, E, 'P');
    b.mode = 'field'; b.phase = 'fight'; b.dusk = 2400; b.face = 陣.面; b.myFar = true;
    const 初 = [...P, ...E].reduce((t, c) => t + c.squads.reduce((u, q) => u + q.men, 0), 0);
    let 刻 = 0, 淵 = 0, 組刻 = 0, 壊れ = false;
    for (let s = 0; s < 12000 && !b.result; s++) {
      A.stepBattle(b, 0.25);
      if (s % 3 === 0) A.battleAI(b);
      for (const c of [...P, ...E]) {
        if (c.dead || c.destroyed) continue;
        if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) 壊れ = true;
        if (c.routed || s % 4) continue;
        for (const q of c.squads) { if (q.men <= 0) continue; 組刻++; if (A.terrainAt(q.x, q.y) === 'deep') 淵++; }
      }
      刻 = s;
    }
    const 今 = [...P, ...E].reduce((t, c) => t + c.squads.reduce((u, q) => u + q.men, 0), 0);
    const 損 = 1 - 今 / 初, 淵割 = 淵 / Math.max(1, 組刻);
    const 添 = `${題}（${W}×${H}・面${陣.面}）：${b.result || '決着なし'}・${Math.round(刻 * 0.25)}秒・損${Math.round(損 * 100)}%・淵の組${(淵割 * 100).toFixed(1)}%`;
    console.log('    ' + 添);
    if (壊れ || !b.result || 損 < 0.05 || 淵割 > 0.06) 悪い.push(添);
  }
  Math.random = 元の賽;
  確('どちらの戦場でも両軍が当たり（損が五分以上）、決着がつき、淵に居座らない（崩れていない組の六分まで）', !悪い.length, 悪い.slice(0, 2).join('、'));
}

console.log('■ 九、畳む');
{
  組む(海, 9000, 8);
  const 升 = !!A.地形格 && !!A.実の場;
  A.筋書きを解く();
  確('畳めば、升目も実際の戦場も残らない', 升 && !A.地形格 && !A.実の場);
  A.setFieldSeed('k9', 'x9'); A.setFieldKind('街道');
  A.layoutField(6000, 6);
  const W1 = A.FIELD.w, 広 = A.野の広さ(6000, 6);
  確('そのあとの賽の野は、これまでどおりの広さで組まれる', !A.実の場 && W1 === 広.w && A.FIELD.h === 広.h && Math.abs(A.fieldScale() - 広.w0 / 1080) < 1e-9, `${W1}×${A.FIELD.h}`);
}

console.log('■ 十、海や湖に沿う盤の陣立て');
{
  /* 全体マップの野戦の布陣を、本体の文からそのまま抜き出す（lineup から build の手前まで。置ける所へ・重なりを解く を含む） */
  const 文 = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'MapScreen.jsx'), 'utf8');
  const a = 文.indexOf('    const lineup = (isAtk, i, n) => {'), b = 文.indexOf('    const build = (gens0, local, train, side', a);
  確('全体マップの布陣の文が見つかる', a > 0 && b > a);
  const 作る = a > 0 && b > a ? new Function('FIELD', 'fieldScale', 'terrainAt', '陸へ寄せる', '陸続きか', 'placeSquads', '街道の陣', '街道の場', 'face', '陣の帯',
    文.slice(a, b) + '\n return { lineup, 重なりを解く };') : null;
  const 並べ手 = (陣, 場, 面) => 作る(A.FIELD, A.fieldScale, A.terrainAt, A.陸へ寄せる, A.陸続きか, A.placeSquads, 陣, 場, 面 || (陣 && 陣.面) || 'S', { 幅: 0 });
  const 将 = (i, 直) => ({ id: `g${i}`, name: `将${i}`, lead: 62, valor: 60, wit: 55, gov: 55, retinue: 直, retTrain: 70, unity: 60 });
  const 岸の見本 = [['湖岸', 湖], ['相模の海沿い', 海], ['土佐の海沿い', 元を読む('kosokabe--aki')], ['肥後の海沿い', 元を読む('yatsushiro--izumi')], ['丹後の入り海', 元を読む('takebeyama--miyazu')]];
  const 悪 = { 陣: [], 水: [], 続: [], 組: [], 重: [] }; let 通り = 0, 寄せた帯 = 0, 解く前の重なり = 0, 移した = 0, 小島 = 0;
  for (const [題, 元] of 岸の見本) for (const [兵, 隊, 寄n, 受n] of [[3000, 4, 2, 2], [12000, 10, 6, 4]]) {
    const { 場, 間, 段厚 } = 組む(元, 兵, 隊);
    /* 離れ小島（淵でないのに、街道の通る陸と地続きでない升）があるか */
    for (let y = 15; y < A.FIELD.h; y += 30) for (let x = 15; x < A.FIELD.w; x += 30) if (A.terrainAt(x, y) !== 'deep' && !A.陸続きか(場, x, y)) 小島++;
    for (const 始側 of [true, false]) {
      const 札 = `${題} ${兵}人 ${始側 ? '始から' : '終から'}`, 陣 = A.街道の陣を決める(場, 始側, 間, 段厚, { 寄: 寄n, 受: 受n }); 通り++;
      if (!陣 || !陣.帯.寄 || !陣.帯.受 || !(陣.帯.寄.幅 > 0) || !(陣.帯.受.幅 > 0)) { 悪.陣.push(`${札} ${JSON.stringify(陣 && 陣.帯)}`); continue; }
      if (陣.帯.寄.前 || 陣.帯.受.前) 寄せた帯++;
      const 並 = 並べ手(陣, 場), 一隊 = Math.round(兵 / 隊);
      const 軍 = (側, n) => Array.from({ length: n }, (_, i) => { const p = 並.lineup(側, i, n); return A.makeCorps(側 ? 'P' : 'E', 将(i + (側 ? 0 : 20), Math.round(一隊 * 0.25)), Math.round(一隊 * 0.25), Math.round(一隊 * 0.75), 72, 72, p.x, p.y, p.f, '#888'); });
      const 寄 = 軍(true, 寄n), 受 = 軍(false, 受n), 近い組 = (ls) => { let k = 0; for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) if (Math.hypot(ls[i].x - ls[j].x, ls[i].y - ls[j].y) < 段厚 * 0.9 - 1) k++; return k; };
      解く前の重なり += 近い組(寄) + 近い組(受);
      移した += 並.重なりを解く(寄) + 並.重なりを解く(受);
      const 皆 = [...寄, ...受];
      const 水 = 皆.filter((c) => A.terrainAt(c.x, c.y) === 'deep').length, 離 = 皆.filter((c) => !A.陸続きか(場, c.x, c.y)).length;
      let 組水 = 0; for (const c of 皆) for (const q of c.squads) if (q.men > 0 && A.terrainAt(q.x, q.y) === 'deep') 組水++;
      if (水) 悪.水.push(`${札} ${水}隊`);
      if (離) 悪.続.push(`${札} ${離}隊`);
      if (組水) 悪.組.push(`${札} ${組水}組`);
      if (近い組(寄) + 近い組(受)) 悪.重.push(`${札} ${近い組(寄) + 近い組(受)}組`);
    }
  }
  確(`陣はかならず決まり、両軍の帯がある（${通り} 通り。前の列を内へ寄せた向き ${寄せた帯}）`, !悪.陣.length && 寄せた帯 > 0, 悪.陣.slice(0, 2).join('、'));
  確('どの隊も、水の上に立たない', !悪.水.length, 悪.水.slice(0, 3).join('、'));
  確(`どの隊も、街道の通る陸と地続きの所に立つ（見本には離れ小島がある：${小島} 所）`, !悪.続.length && 小島 > 0, 悪.続.slice(0, 3).join('、'));
  確('どの組も、水の上に立たない', !悪.組.length, 悪.組.slice(0, 3).join('、'));
  確(`隊どうしが重ならない（段の厚みの九分より近い組が無い。解く前は ${解く前の重なり} 組、移した隊 ${移した}）`, !悪.重.length && 解く前の重なり > 0 && 移した > 0, 悪.重.slice(0, 3).join('、'));
  /* 陸へ寄せる：淵の上の点から、淵でなく、地続きの陸が返る。淵でない点はそのまま近くの陸 */
  {
    const { 場 } = 組む(元を読む('kosokabe--aki'), 12000, 10); let 点 = null;
    for (let y = 15; y < A.FIELD.h && !点; y += 30) for (let x = 15; x < A.FIELD.w; x += 30) if (A.terrainAt(x, y) === 'deep' && [[300, 0], [-300, 0], [0, 300], [0, -300]].every(([dx, dy]) => A.terrainAt(x + dx, y + dy) === 'deep')) { 点 = { x, y }; break; }
    const 陸 = 点 && A.陸へ寄せる(場, 点, Math.round(88 * A.fieldScale()));
    確('海の上の点から、いちばん近い地続きの陸が返る', !!陸 && A.terrainAt(陸.x, 陸.y) !== 'deep' && A.陸続きか(場, 陸.x, 陸.y), 点 ? `${点.x},${点.y} → ${陸 && 陸.x},${陸 && 陸.y}` : '海の点が無い');
  }
  /* 賽の野（これまでの戦場）では、重なりを解かない */
  {
    A.筋書きを解く(); A.setFieldSeed('k10', 'x10'); A.setFieldKind('街道'); A.layoutField(6000, 6);
    const 並 = 並べ手(null, null, 'S'), ls = [0, 1, 2].map((i) => A.makeCorps('P', 将(i, 300), 300, 700, 72, 72, 500, 500, -Math.PI / 2, '#888'));
    確('賽の野では、重なった隊をそのままにする（これまでどおり）', 並.重なりを解く(ls) === 0 && ls.every((c) => c.x === 500 && c.y === 500));
  }
}

console.log('■ 十一、平野の起伏と物');
{
  const 平野 = 元を読む('shobata--nagashima'), 悪 = [], 盤ら = [];
  for (const [兵, 隊] of [[3000, 4], [5188, 6], [12000, 10]]) {
    const t = Date.now(), { 場 } = 組む(平野, 兵, 隊), ms = Date.now() - t, 実 = 場.実, W = A.FIELD.w, H = A.FIELD.h, { 窓 } = A.場の窓(平野, 兵, 隊), km2 = W * H * 1.137 * 1.137 / 1e6;
    let 低 = 1e9, 高 = -1e9, 計 = {}, 点 = 0;
    for (let y = 15; y < H; y += 30) for (let x = 15; x < W; x += 30) { const h = 場.丈(x, y); 低 = Math.min(低, h); 高 = Math.max(高, h); const k = A.terrainAt(x, y); 計[k] = (計[k] || 0) + 1; 点++; }
    const 割 = (...名) => 名.reduce((a, n) => a + (計[n] || 0), 0) / 点, 家 = 実.家.length;
    /* 街道の帯（足の速い所）は三十歩だが、絵の道は七歩。家は、絵の道と家の壁が離れていればよい */
    const 道まで = (h) => { let d = 1e9; for (const r of 実.道) for (let n = 0; n + 1 < r.節.length; n++) { const [ax, ay] = r.節[n], [bx, by] = r.節[n + 1], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((h.x - ax) * dx + (h.y - ay) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(h.x - ax - dx * t, h.y - ay - dy * t) - r.幅 / 2); } return d; };
    const 掛かる = 実.家.filter((h) => ['deep', 'river', 'ogawa', 'ford'].includes(A.terrainAt(h.x, h.y)) || 道まで(h) < Math.max(h.hw, h.hh)).length;
    const 添 = `${兵}人：起伏${(高 - 低).toFixed(1)}m・家${家}・林${(割('forest', 'wood') * 100).toFixed(1)}%・田${(割('ta') * 100).toFixed(0)}%・小道${(実.野道 || []).length}・${ms}ms`;
    console.log('    ' + 添);
    /* 三千人の盤は五km² ほどで、村の少ない窓もある。広さに合わせて見る（値は仮） */
    if (!(高 - 低 >= 12 && 高 - 低 <= 60 && 家 >= 5 * km2 && 割('forest', 'wood') >= 0.03 && 割('ta') >= 0.1 && (実.野道 || []).length >= 3 && ms < 15000)) 悪.push(添);
    if (掛かる) 悪.push(`${兵}人：水や街道の上の家 ${掛かる}`);
    盤ら.push({ 窓, W, H, 家: 実.家.map((h) => [h.x + 窓.x0, h.y + 窓.y0]), 丈: (X, Y) => 場.丈(X - 窓.x0, Y - 窓.y0), 点ら: null });
    /* 盤を組み直すと 場 の読み手も替わるので、比べる高さはここで控える */
    盤ら[盤ら.length - 1].高ら = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => { const X = 平野.FW / 2 + (k % 3 - 1) * 700, Y = 平野.FH / 2 + (Math.floor(k / 3) - 1) * 500; return 場.丈(X - 窓.x0, Y - 窓.y0); });
  }
  確('平野の盤にも、起伏と村・林・田・小道があり、家は水や街道に掛からない', !悪.length, 悪.slice(0, 2).join('、'));
  const [小, , 大] = 盤ら, 差 = 小.高ら.map((h, k) => Math.abs(h - 大.高ら[k]));
  確('盤の広さが違っても、同じ所の高さは合う（二歩半まで。九つの所）', 差.every((d) => d < 2.5), 差.map((d) => d.toFixed(1)).join(' '));
  /* 小さい盤の家は、縁から離れていれば、大きい盤でもすぐそばに家がある（村の所は同じ。村の内の家の並びは、少しずれてよい） */
  const 内の家 = 小.家.filter(([X, Y]) => X > 小.窓.x0 + 150 && X < 小.窓.x0 + 小.W - 150 && Y > 小.窓.y0 + 150 && Y < 小.窓.y0 + 小.H - 150), 合 = 内の家.filter(([X, Y]) => 大.家.some(([U, V]) => Math.hypot(U - X, V - Y) < 40)).length;
  確('盤の広さが違っても、同じ村が同じ所に立つ（九割より多くの家が合う）', 内の家.length > 0 && 合 >= 内の家.length * 0.9, `${合}/${内の家.length}`);
}

console.log('■ 十二、水の上に隊を置けない');
{
  組む(海, 9000, 8); const W = A.FIELD.w, H = A.FIELD.h, 淵 = (x, y) => A.terrainAt(x, y) === 'deep', 輪 = (x, y, r) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => 淵(x + Math.cos(k * Math.PI / 4) * r, y + Math.sin(k * Math.PI / 4) * r));
  const 将 = { id: 'k', name: '将', lead: 62, valor: 60, wit: 55, gov: 55, retinue: 500, retTrain: 70, unity: 60 };
  let 沖 = null, 岸 = [];
  for (let y = 300; y < H - 300; y += 60) for (let x = 300; x < W - 300; x += 60) {
    if (淵(x, y)) { if (!沖 && 輪(x, y, 120).every(Boolean)) 沖 = [x, y]; }
    else if (岸.length < 40 && 輪(x, y, 60).some(Boolean)) 岸.push([x, y]);
  }
  let 陸 = null; for (let y = 600; y < H - 600 && !陸; y += 60) for (let x = 600; x < W - 600; x += 60) if (!淵(x, y) && [100, 200, 300, 450].every((r) => !輪(x, y, r).some(Boolean))) { 陸 = [x, y]; break; }
  確('見本の盤に、沖・岸・水から離れた陸がある', !!沖 && 岸.length > 5 && !!陸, `沖${沖} 岸${岸.length} 陸${陸}`);
  const 組水 = (c) => c.squads.filter((q) => q.men > 0 && 淵(q.x, q.y)).length;
  const 作る = (形) => { const c = A.makeCorps('P', 将, 500, 1300, 75, 75, 陸[0], 陸[1], 0, '#888'); c.formation = 形; A.placeSquads(c, true); return c; };
  if (沖 && 陸) {
    const c = 作る('横陣'), 前 = [c.x, c.y, c.squads[0].x, c.squads[0].y];
    確('水の上（沖）を押しても置かれず、もとの所に残る', A.陸に置く(c, ...沖) === '水' && c.x === 前[0] && c.y === 前[1] && c.squads[0].x === 前[2] && c.squads[0].y === 前[3]);
    確('水から離れた陸には、押した所にそのまま置かれる', A.陸に置く(c, 陸[0] + 40, 陸[1] + 20) === null && c.x === 陸[0] + 40 && c.y === 陸[1] + 20 && c.tx === c.x && c.ty === c.y);
    const 果 = {}; let 濡 = 0, 遠 = 0;
    for (const [x, y] of 岸) for (const 形 of ['横陣', '鋒矢', '魚鱗']) { const k = 作る(形), r = A.陸に置く(k, x, y); 果[r || '置いた'] = (果[r || '置いた'] || 0) + 1; if (組水(k)) 濡++; if (r === '寄せた' || r === null) 遠 = Math.max(遠, Math.hypot(k.x - x, k.y - y)); }
    確('岸に置けば、どの組も水に掛からない（はみ出すなら陸へ寄せる。寄せるのは四百歩まで）', 濡 === 0 && (果['寄せた'] || 0) > 0 && 遠 <= 401, `${JSON.stringify(果)} いちばん寄せた ${Math.round(遠)}歩`);
    const d = 作る('横陣'), 元の所 = [d.x, d.y], 岸点 = 岸.find(([x, y]) => { const k = 作る('横陣'); return A.陸に置く(k, x, y) === '寄せた'; });
    確('寄せてよい所（自陣の帯の内など）が無ければ置かず、もとの所に残る', !!岸点 && A.陸に置く(d, ...岸点, () => false) === '狭い' && d.x === 元の所[0] && d.y === 元の所[1] && 組水(d) === 0);
  }
  const 合戦画面 = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'BattleScreen.jsx'), 'utf8');
  確('合戦の画面の布陣（隊を置く・陣形を変える）は、陸に置く を通る', /if \(布陣の内か\(f\.x, f\.y\)\) \{\s*陸へ置く\(c, f\.x, f\.y\);/.test(合戦画面) && /b\.phase === "deploy" && !b\.筋書き\) 陸へ置く\(c, c\.x, c\.y\)/.test(合戦画面));
  A.筋書きを解く();
}

console.log('■ 十三、水の上の草木と、川の口');
{
  for (const [名, 元] of [['琵琶湖の岸', 湖], ['相模の海沿い', 海], ['丹後の入り海', 元を読む('takebeyama--miyazu')], ['土佐の海沿い', 元を読む('kosokabe--aki')]]) {
    const V = 組む(元, 9000, 8).場.実, { s, gw, 水, 森, 柴, 田, 畑, 立木, 家, 村, 内, 川 } = V, 濡 = (x, y) => 水[Math.round(y / s) * gw + Math.round(x / s)] > 127; let 数 = 0; const 計 = { 林: 0, 藪: 0, 田: 0, 畑: 0 };
    for (let o = 0; o < 水.length; o++) if (水[o] > 127) { 数++; if (森[o] > 40) 計.林++; if (柴[o] > 40) 計.藪++; if (田[o] > 40) 計.田++; if (畑[o] > 40) 計.畑++; }
    const 木 = 立木.filter((t) => 濡(t.x, t.y)).length, 屋 = 家.filter((h) => 濡(h.x, h.y)).length + 村.filter((v) => 濡(v.x, v.y)).length;
    確(`${名}：水の上に、林・藪・田畑・木・家が無い`, 数 > 2000 && Object.values(計).every((n) => n <= 数 * 0.002) && 木 <= 2 && 屋 === 0, `水の升${数} ${JSON.stringify(計)} 一本立ち${木} 家と村${屋}`);
    /* 川の芯の点で、地が水の位より高い所（橋の土手と、口の升ひとつ分は除く） */
    let 埋 = 0, 点 = 0; for (const r of 川) if (r.幅 >= 20) r.節.forEach(([x, y], n) => { if (x < s || y < s || x > V.FW - s || y > V.FH - s) return; 点++; if (内[Math.round(y / s) * gw + Math.round(x / s)] > r.位[n]) 埋++; });
    確(`${名}：川の流れが、口まで地に埋もれない`, 埋 <= 点 * 0.01, `芯の点${点} 埋もれ${埋}`);
  }
  A.筋書きを解く();
}

console.log('■ 十四、道と川のつながり');
{
  const 近い = (P, x, y) => { let d = 1e9, 向 = 0; for (let i = 0; i + 1 < P.length; i++) { const [ax, ay] = P[i], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), e = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (e < d) { d = e; 向 = Math.atan2(dy, dx); } } return [d, 向]; };
  const 揃う = (a, b, 差) => Math.abs(Math.sin(a - b)) < 差;
  for (const [名, 元] of [['近江の湖岸', 湖], ['相模の海沿い', 海], ['尾張の平野', 元を読む('shobata--nagashima')], ['尾張の平野（勝幡から那古野）', 元を読む('shobata--nagoya')], ['三河の峠の口（吉田から井伊谷）', 元を読む('yoshida--iinoya')], ['丹後の入り海', 元を読む('takebeyama--miyazu')], ['土佐の海沿い', 元を読む('kosokabe--aki')], ['肥後の海沿い', 元を読む('yatsushiro--izumi')], ['周防の川岸', 元を読む('ouchi--takamine')], ['安芸の山', 元を読む('sakurao--kuragake')], ['山城の川向こう', 元を読む('shoryuji--tamonyama')], ['上野の合流', 元を読む('maebashi--fukaya')]]) {
    const V = 組む(元, 9000, 8).場.実, 川 = V.川, 街道 = V.道, 小道 = V.野道 || [], 皆 = [...街道, ...小道], 内か = (x, y, 余) => x > 余 && y > 余 && x < V.FW - 余 && y < V.FH - 余, 端ら = (r) => [r.節[0], r.節[r.節.length - 1]];
    const 水辺 = (x, y) => [0, 1, 2, 3, 4, 5, 6, 7].filter((k) => { const X = x + Math.cos(k * Math.PI / 4) * 60, Y = y + Math.sin(k * Math.PI / 4) * 60; return 内か(X, Y, 1) && A.terrainAt(X, Y) === 'deep'; }).length >= 2;
    const 川尻 = 川.filter((r) => { const [x, y] = 端ら(r)[1]; return 内か(x, y, 40) && !川.some((o) => o !== r && 近い(o.節, x, y)[0] < o.幅 / 2 + 24) && !水辺(x, y); }).length;
    const 道尻 = 皆.reduce((n, r) => n + 端ら(r).filter(([x, y]) => 内か(x, y, 60) && !皆.some((o) => o !== r && 近い(o.節, x, y)[0] < (o.幅 + r.幅) / 2 + 5) && !V.村.some((v) => Math.hypot(v.x - x, v.y - y) < v.r + 40)).length, 0);
    確(`${名}：川も道も、野の中でぷつりと終わらない`, 川尻 === 0 && 道尻 === 0, `川${川.length}本 尻${川尻}・道${皆.length}本 端${道尻}`);
    /* 続けて走る長さ。乗る … 川の上（見た目の幅の内）で向きがそろう。並ぶ … 別の道と三十〜百五十歩で向きがそろう */
    const 続く = (ら, 当たるか) => ら.reduce((最, r) => { let 続 = 0; for (let i = 0; i + 1 < r.節.length; i++) { const [ax, ay] = r.節[i], [bx, by] = r.節[i + 1], L = Math.hypot(bx - ax, by - ay), 向 = Math.atan2(by - ay, bx - ax), m = Math.max(1, Math.round(L / 8)); for (let k = 0; k < m; k++) { const x = ax + (bx - ax) * (k + 0.5) / m, y = ay + (by - ay) * (k + 0.5) / m; 続 = 内か(x, y, 0) && 当たるか(r, x, y, 向) ? 続 + L / m : 0; 最 = Math.max(最, 続); } } return 最; }, 0);
    const 乗 = 続く(街道, (r, x, y, 向) => 川.some((s) => { const [d, q] = 近い(s.節, x, y); return d < (s.見幅 || s.幅) / 2 + r.幅 / 2 && 揃う(向, q, 0.56); })), 並 = 続く(小道, (r, x, y, 向) => 皆.some((o) => { if (o === r) return false; const [d, q] = 近い(o.節, x, y); return d > 30 && d < 150 && 揃う(向, q, 0.26); }));
    確(`${名}：街道が川の上を縫わず、小道がほかの道と並んで走らない`, 乗 < 60 && 並 <= 300, `川の上 ${Math.round(乗)}歩・並び ${Math.round(並)}歩`);
    /* 盤の内で、弦からの外れが四歩に収まる、いちばん長い走り */
    const 真 = 小道.reduce((最, r) => { const Q = [r.節[0]]; for (let i = 1; i < r.節.length; i++) { const a = Q[Q.length - 1], b = r.節[i], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 25)); for (let k = 1; k <= m; k++) Q.push([a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]); }
      for (let i = 0; i < Q.length - 1; i++) { if (!内か(Q[i][0], Q[i][1], 0)) continue; let j = i + 1; for (let n = i + 2; n < Q.length && 内か(Q[n][0], Q[n][1], 0); n++) { const dx = Q[n][0] - Q[i][0], dy = Q[n][1] - Q[i][1], L = Math.hypot(dx, dy) || 1; if (Q.slice(i + 1, n).some((q) => Math.abs((q[0] - Q[i][0]) * dy - (q[1] - Q[i][1]) * dx) / L > 4)) break; j = n; } 最 = Math.max(最, Math.hypot(Q[j][0] - Q[i][0], Q[j][1] - Q[i][1])); } return 最; }, 0);
    確(`${名}：小道が、定規で引いたように八百歩を超えて真っすぐ走らない`, 真 < 800, `いちばん長い真っすぐ ${Math.round(真)}歩`);
    /* 盤の外（絵だけ。jitsu.js 川を延ばす）。延ばした川は、ほかの川に出会えばそこで合流し、出会わなければ、先へ行くほど細くなって消える */
    const 外川 = V.外線.川, 道のり = (P) => P.reduce((L, p, i) => { L.push(i ? L[i - 1] + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0); return L; }, []), 罰 = []; let 延び = 0, 太終い = 0;
    外川.forEach((r, n) => { const P = r.節, a = 道のり(P); for (const o of 外川.slice(n + 1)) { const Q = o.節, b = 道のり(Q); for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j + 1 < Q.length; j++) {
      const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], ex = Q[j + 1][0] - Q[j][0], ey = Q[j + 1][1] - Q[j][1], m = dx * ey - dy * ex; if (Math.abs(m) < 1e-6) continue;
      const px = Q[j][0] - P[i][0], py = Q[j][1] - P[i][1], t = (px * ey - py * ex) / m, u = (px * dy - py * dx) / m; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const s = a[i] + t * (a[i + 1] - a[i]), v = b[j] + u * (b[j + 1] - b[j]); if (Math.min(s, a[a.length - 1] - s, v, b[b.length - 1] - v) > 120) 罰.push([Math.round(P[i][0] + t * dx), Math.round(P[i][1] + t * dy)]); } }
      for (const R of [P, P.slice().reverse()]) { const 細 = []; for (let i = R.length - 1; i > 0 && R[i].length > 3; i--) 細.unshift(R[i][3]); if (!細.length) continue; 延び++; if (細[細.length - 1] > 0.01 || 細.some((v, i) => i && v > 細[i - 1])) 太終い++; } });
    確(`${名}：盤の外の川は、交わらずに合流するか、先細りに消える`, 罰.length === 0 && 延び > 0 && 太終い === 0, `川${外川.length}本 交わり${JSON.stringify(罰)} 延ばした端${延び} 太いまま終わる端${太終い}`);
    /* 延ばすのは盤の外だけ。盤の内に、盤の川に沿わない線が現れない */
    const 迷い = 外川.reduce((n, r) => n + r.節.filter(([x, y]) => 内か(x, y, 30) && A.terrainAt(x, y) !== 'deep' && !川.some((o) => 近い(o.節, x, y)[0] < 120)).length, 0);
    確(`${名}：盤の外へ延ばした川が、盤の内へ入り込まない`, 迷い === 0, `盤の川に沿わない点 ${迷い}`);
    /* 広い川が狭い川へ合わさるときは、手前で狭める（shirogata.js 合流を細める）。太いまま丸く終わらない */
    const 太口 = 川.filter((r) => { const [x, y] = 端ら(r)[1]; if (r.幅 < 14 || !内か(x, y, 40) || 水辺(x, y)) return false; const 触 = 川.filter((o) => o !== r && 近い(o.節, x, y)[0] < o.幅 / 2 + 30); return 触.length > 0 && !触.some((o) => o.幅 * 1.35 >= r.幅); }).map((r) => `${r.名}（幅${r.幅}）`);
    確(`${名}：広い川が、狭い川へ太いまま突き当たって終わらない`, 太口.length === 0, 太口.join('・') || `川${川.length}本`);
    /* 広い川の向こうの村にも、村から村への道が通る */
    const 道なし = V.村.filter((v) => 内か(v.x, v.y, 0) && !皆.some((r) => 近い(r.節, v.x, v.y)[0] <= Math.max(140, v.r + 60)));
    確(`${名}：どの集落にも道が届く`, 道なし.length === 0, `村${V.村.filter((v) => 内か(v.x, v.y, 0)).length} 道の無い村${道なし.length}`);
  }
  A.筋書きを解く();
}

console.log(`\n════ 街道ごとの実際の戦場：咎 ${咎.length} 件`);
console.log('エラー:', 咎.length ? 咎.join(' | ') : 'なし');
process.exit(咎.length ? 1 : 0);
