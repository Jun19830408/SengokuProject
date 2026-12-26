/* 新しい地図の試しページを一枚にする。node tools/chizu2/tsukuru.cjs <出す先> [印]

   見本二（いまの地形のまま描き方だけを新しくした盤）・見本三（地形の置き方も変えた盤）・関ヶ原（実際の標高から起こし、草木を合戦の頃に寄せた盤）を、指で動かして眺め、速さを測るためのもの。
   ゲームとは別のページ（dist/chizu2/index.html → /chizu2/）で、ゲーム本体（src）には入れていない。組み立ては kumi.cjs を見よ。
     gl.js 描く道具　chikei.js 盤を量る　buhin.js 盤を量る部品　sozai.js 草・土・木の素材　fude.js 筆（GLSL）　egaku.js 描き手　hei.js 兵の棚　bamen.js 場面　iri.js 画面
     実際の土地 … moto/ 詰めた地形の元（moto.cjs・moto.py で作る）　fugou.js 詰める・解く　jitsu.js 地形を起こす　chikei_jitsu.js 盤を量る　fude_jitsu.js 筆　toji.js 合戦の頃の草木
   ブラウザの記憶は読みも書きもしない */
const fs = require('fs'), path = require('path'), esbuild = require('esbuild'), { 組む } = require('./kumi.cjs');
const 先 = process.argv[2], 印 = process.argv[3] || ''; if (!先) { console.error('出す先を渡してください'); process.exit(1); }
const 場 = 組む(), 束 = esbuild.buildSync({ entryPoints: [path.join(場, 'iri.js')], bundle: true, format: 'iife', write: false, minify: !process.env.SUGAO, loader: { '.jsx': 'jsx' }, define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'error' }).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const z = (n) => String(n).padStart(2, '0'), d = new Date(Date.now() + 9 * 3600 * 1000), 刻 = `${d.getUTCFullYear()}-${z(d.getUTCMonth() + 1)}-${z(d.getUTCDate())} ${z(d.getUTCHours())}:${z(d.getUTCMinutes())} JST${印 ? `　${印.slice(0, 7)}` : ''}`;
const html = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">
<title>新しい地図の試し（センゴク盤）</title>
<meta name="format-detection" content="telephone=no">
<meta name="theme-color" content="#F4F1E8">
<link rel="icon" href="data:,">
<style>
html,body{height:100%;margin:0;background:#F4F1E8;color:#2B2822;overscroll-behavior:none;font-family:"Hiragino Mincho ProN","Yu Mincho","MS Mincho",serif;-webkit-user-select:none;user-select:none}
#ie{height:100%;display:flex;flex-direction:column}
#ue,#shita{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:6px 10px;font-size:13px;line-height:1.4}
#ue{padding-top:calc(6px + env(safe-area-inset-top))}#shita{padding-bottom:calc(6px + env(safe-area-inset-bottom))}
#setsu{flex:1 1 200px;color:#5B564A}#mai{margin-left:auto;min-width:6.5em;text-align:right;font-variant-numeric:tabular-nums}
@media (orientation:portrait){#setsu{order:3;flex:1 0 100%;font-size:12px}}
#ma{position:relative;flex:1 1 0;min-height:0;background:#A9BCCB}
#e{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
button{font:inherit;font-size:13px;min-height:34px;padding:4px 12px;border:1px solid #B9B19C;border-radius:4px;background:#FBF9F3;color:#2B2822}
button.on{background:#3B372E;color:#FBF9F3;border-color:#3B372E}
#tsuge{position:absolute;left:10px;top:10px;max-width:calc(100% - 20px);box-sizing:border-box;padding:6px 12px;background:rgba(251,249,243,.92);border-radius:4px;font-size:13px;display:none}
#fuda{margin-left:auto;font-size:11px;color:#7A7465}#shutten{flex:1 0 100%;font-size:10px;line-height:1.35;color:#7A7465}#shutten:empty{display:none}
#kekka{display:none;position:absolute;left:10px;right:10px;bottom:10px;padding:10px;background:#FBF9F3;border:1px solid #B9B19C;border-radius:4px}
#bun{width:100%;height:9.5em;box-sizing:border-box;font:12px/1.5 "Hiragino Mincho ProN","Yu Mincho","MS Mincho",serif;border:1px solid #D8D1BE;background:#fff;color:#2B2822;-webkit-user-select:text;user-select:text}
#kekka div{display:flex;gap:6px;margin-top:6px}
</style>
</head>
<body>
<div id="ie">
<div id="ue"><button id="ba-見本二">見本二</button><button id="ba-見本三">見本三</button><button id="ba-関ヶ原">関ヶ原</button><span id="setsu"></span><span id="mai"></span></div>
<div id="ma"><canvas id="e"></canvas><div id="tsuge"></div><div id="kekka"><textarea id="bun" readonly></textarea><div><button id="utsusu">写す</button><button id="tojiru">閉じる</button></div></div></div>
<div id="shita"><button id="tomeru">止める</button><button id="moto">はじめの眺め</button><button id="hakaru">速さを測る</button><button id="shitsu">軽い描き方にする</button><span id="fuda"></span><div id="shutten"></div></div>
</div>
<script>window.__BUILD__=${JSON.stringify(刻)};</script>
<script>${束}</script>
</body>
</html>
`;
fs.mkdirSync(path.dirname(先), { recursive: true }); fs.writeFileSync(先, html); console.log(`${先}　${Math.round(Buffer.byteLength(html) / 1024)} KB　${刻}`);
