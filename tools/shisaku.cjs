/* 試作版を一枚にする。node tools/shisaku.cjs <出す先> [版]

   遊ぶ側の申し出は「本編には入れずに、sengokuproject.netlify.app に試作版として
   置けないか」であった。本編と同じ住所（オリジン）に置くので、ブラウザの記憶
   （localStorage）も大きな蔵（IndexedDB）も本編と同じ所を指してしまう。試作版が
   新しい形で記録を書けば、本編の記録を壊しかねない。

   そこで、頁の頭に小さな仕掛けを差し込んで、記録の置き場を本編から分ける。
     ・ブラウザの記憶の鍵 sengoku… → shisaku:sengoku…
     ・大きな蔵の名 sengoku → sengoku-shisaku
   ゲームの中身には手を入れない。右上に「試作版」の札を出す。

   郡の導入は大きな変更なので、いまの試作版とも分けて試したい、というのが遊ぶ側の
   申し出であった。版に shisaku2 を渡せば第二試作版を作る。記録の置き場は本編とも
   試作版とも分ける（鍵 shisaku2:sengoku…、蔵 sengoku-shisaku2）。札の色も変える。

   第三試作版（風雲モード・背中越し。枝 claude/hitori）は、遊ぶ側の申し出（「いったん第三試作版としてアップして
   遊びながら修正していく」）により、版に shisaku3 を渡して作る。記録の置き場は本編とも第二試作版とも分ける
   （鍵 shisaku3:sengoku…、蔵 sengoku-shisaku3）。置き場は /shisaku3/index.html。札は緑。

   管弦の録音（dist/bgm/）は、盤から見て bgm/ に置く決まりである（audio/rokuon.js）。
   試作版の盤は一段深い所（/shisaku2/index.html）に置くので、そのままでは /shisaku2/bgm/
   を読みに行って見つからない。録音の根を ../bgm/ と差しておく（audio/oto.js 録音の根）。
   録音の札は本編の dist/bgm/ のものを分け合う。 */
const fs = require('fs');
const path = require('path');
const 元 = path.join(__dirname, '..', 'dist', 'index.html');
const 先 = process.argv[2];
const 版 = process.argv[3] || 'shisaku';
if (!先) { console.error('出す先を渡してください'); process.exit(1); }
const 版の形 = {
  shisaku: { 名: '試作版', 札: '試作版（記録は本編と別）', 色: 'rgba(160,40,30,.88)' },
  shisaku2: { 名: '第二試作版', 札: '第二試作版（記録は本編・試作版と別）', 色: 'rgba(40,70,140,.88)' },
  shisaku3: { 名: '第三試作版', 札: '第三試作版（記録は本編・第二試作版と別）', 色: 'rgba(40,110,60,.88)' },
}[版];
if (!版の形) { console.error(`版は shisaku・shisaku2・shisaku3 のどれかです（${版}）`); process.exit(1); }
const 分ける = `<script>(function(){try{
window.__録音の根="../bgm/";
var P="${版}:",S=Storage.prototype,g=S.getItem,s=S.setItem,r=S.removeItem;
var m=function(x){x=String(x);return x.indexOf("sengoku")===0?P+x:x;};
S.getItem=function(x){return g.call(this,m(x));};
S.setItem=function(x,v){return s.call(this,m(x),v);};
S.removeItem=function(x){return r.call(this,m(x));};
if(window.IDBFactory){var F=IDBFactory.prototype,o=F.open,d=F.deleteDatabase,n=function(x){return x==="sengoku"?"sengoku-${版}":x;};
F.open=function(x,v){return v===undefined?o.call(this,n(x)):o.call(this,n(x),v);};
F.deleteDatabase=function(x){return d.call(this,n(x));};}
}catch(e){}})();</script>`;
/* 札は、左上の隅に版の名だけを小さく置く。もとは帯の右上に「第三試作版（記録は本編・第二試作版と別）」と大きく重ねて
   いたので、帯の右端の釦（記録・題へ・次月へ・合戦の速さ）が札の下に隠れて見えなかった（風雲の帯に置いた「記録」の釦も
   隠れた。遊ぶ人の申し出：「あと、記録するボタンがないです」）。帯の下の右端へずらすと、横長の画面では地図の右の釦の列に
   掛かったので、どの画面でも釦の無い左上の隅（帯の上の余白）にした。押しても下へ通る（pointer-events:none）のはもとのまま。
   札の字は版の名だけにした（もとの「（記録は本編・…と別）」は幅を取り、帯の字に掛かるため） */
/* 政務の地図の帯は、狭い画面では二行に詰まり、上の余白が薄くなる（src/ui/css.js の .bar.seimu.ni）。上の行の頭が札の下に
   入らないよう、札の幅（字八.五×字数＋左右の余白八）と間三を --han-no-fuda で頁に知らせる（帯の側が行の頭を右へ送る） */
const 札の幅 = Math.ceil(版の形.名.length * 8.5 + 8) + 3;
const 札 = `<style>:root{--han-no-fuda:${札の幅}px}</style><div style="position:fixed;top:env(safe-area-inset-top, 0px);left:env(safe-area-inset-left, 0px);z-index:2147483647;background:${版の形.色};color:#fff;font:600 8.5px/11px sans-serif;padding:0 4px;border-bottom-right-radius:3px;pointer-events:none">${版の形.名}</div>`;
let html = fs.readFileSync(元, 'utf8');
if (!/<head[^>]*>/.test(html) || !/<body[^>]*>/.test(html)) { console.error('頁の形が想定と違う'); process.exit(1); }
html = html.replace(/<head[^>]*>/, (m) => m + 分ける).replace(/<body[^>]*>/, (m) => m + 札);
html = html.replace(/<title>([^<]*)<\/title>/, `<title>$1（${版の形.名}）</title>`);
fs.mkdirSync(path.dirname(先), { recursive: true });
fs.writeFileSync(先, html);
console.log(`${先}　${Math.round(html.length / 1024)} KB`);
