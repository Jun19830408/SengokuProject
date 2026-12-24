/* 地図の試作のページを一枚にする。node tools/chizu/tsukuru.cjs <出す先> [印]

   合戦の地図の新しい描き方を、ゲームとは別のページ（dist/chizu/index.html → /chizu/）で見比べ、速さを測るためのもの。
   ゲーム本体（src）には入れていない。ここにあるのは試作の元で、

     shin/      … 新しく足した部品（組み立てのとき src/battle へ置く）
     kae.patch  … ゲームの部品へ当てる差分（window.__試し地 などが立っているときだけ働く描き分け）
     iri.jsx    … ページの入口（盤を選ぶ・いまの地図と試作の地図を切り替える・速さを測る）

   組み立ては build/chizu の下で行う。いまの src を写し、shin を置き、差分を当ててから束ねるので、src には触れない。
   src が先へ進んで差分が当たらなくなったら、ここで止まる（そのときは差分を作り直す）。

   ゲームと同じ住所に置くので、ブラウザの記憶の鍵（sengoku…）は chizu:sengoku… へ、蔵の名は sengoku-chizu へ分ける。
   ゲームの記録は読まず、書かない */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), esbuild = require('esbuild');
const 先 = process.argv[2], 印 = process.argv[3] || ''; if (!先) { console.error('出す先を渡してください'); process.exit(1); }
const 根 = path.resolve(__dirname, '..', '..'), 場 = path.join(根, 'build', 'chizu');
fs.rmSync(場, { recursive: true, force: true }); fs.mkdirSync(path.join(場, 'tools', 'chizu'), { recursive: true });
fs.cpSync(path.join(根, 'src'), path.join(場, 'src'), { recursive: true });
for (const f of fs.readdirSync(path.join(__dirname, 'shin'))) fs.copyFileSync(path.join(__dirname, 'shin', f), path.join(場, 'src', 'battle', f));
fs.copyFileSync(path.join(__dirname, 'iri.jsx'), path.join(場, 'tools', 'chizu', 'iri.jsx'));
execFileSync('git', ['apply', '--whitespace=nowarn', '--directory=build/chizu', path.join(__dirname, 'kae.patch')], { cwd: 根, stdio: 'inherit' });
const 束 = esbuild.buildSync({ entryPoints: [path.join(場, 'tools', 'chizu', 'iri.jsx')], bundle: true, format: 'iife', write: false, minify: true, loader: { '.jsx': 'jsx' }, define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'error' }).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const z = (n) => String(n).padStart(2, '0'), d = new Date(Date.now() + 9 * 3600 * 1000);
const 刻 = `${d.getUTCFullYear()}-${z(d.getUTCMonth() + 1)}-${z(d.getUTCDate())} ${z(d.getUTCHours())}:${z(d.getUTCMinutes())} JST${印 ? `　${印.slice(0, 7)}` : ''}`;
const html = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">
<title>地図の試作（センゴク盤）</title>
<meta name="format-detection" content="telephone=no">
<meta name="theme-color" content="#F4F1E8">
<link rel="icon" href="data:,">
<script>(function(){try{window.__録音の根="../bgm/";
var P="chizu:",S=Storage.prototype,g=S.getItem,s=S.setItem,r=S.removeItem,m=function(x){x=String(x);return x.indexOf("sengoku")===0?P+x:x;};
S.getItem=function(x){return g.call(this,m(x));};S.setItem=function(x,v){return s.call(this,m(x),v);};S.removeItem=function(x){return r.call(this,m(x));};
if(window.IDBFactory){var F=IDBFactory.prototype,o=F.open,d=F.deleteDatabase,n=function(x){return x==="sengoku"?"sengoku-chizu":x;};
F.open=function(x,v){return v===undefined?o.call(this,n(x)):o.call(this,n(x),v);};F.deleteDatabase=function(x){return d.call(this,n(x));};}}catch(e){}})();</script>
<style>html,body{height:100%;margin:0;padding:0;background:#F4F1E8;overscroll-behavior:none}#root{height:100%}</style>
</head>
<body>
<div id="root"></div>
<script>window.__BUILD__=${JSON.stringify(刻)};</script>
<script>${束}</script>
</body>
</html>
`;
fs.mkdirSync(path.dirname(先), { recursive: true }); fs.writeFileSync(先, html); console.log(`${先}　${Math.round(Buffer.byteLength(html) / 1024)} KB　${刻}`);
