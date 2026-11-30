/* ============================================================
   率いる手勢の動き（hitori/tezei.js 手勢へ下知・手勢を親に付ける・hitori/senaka.js 与平をうしろに付ける・手勢の突き合い・
   battle/field.js 率いの刻比・battle/engine.js・battle/shinga.js・battle/draw.js）と、背中越しの名札の畳み
   （hitori/SenakaFuda.jsx）の試験

   遊ぶ人の申し出（一）：「10人隊になりましたが、移動がうまくできません。隊を持ったときでも一人のときと同様にスムースに移動
   できるよう修正してください。それから、左上のステータスですが大きすぎて前が見にくいです。閉じれるようにするか、
   小さくするかしてください。体力と気力は常に表示させるが、小さく表示するようにしてください」。
   遊ぶ人の申し出（二）：「まだ隊の挙動が怪しいです。ダッシュもできません。また、部隊が敵と戦うよう指示したら基本的に
   動けなくなってしまいますので、修正してください。掛かれはあくまでも一人のときに槍をついていたのを部隊全体で突くように
   するだけにするのはどうでしょうか？突く(全体)と受ける(全体)でもいいように思うのですが、どうでしょう？また、盤にした
   場合、10人組でも所属する武将とは別個として認識されていますが、動かせず、その場にとどまります。あくまでも武将に所属
   する部隊なので、別個にする必要はないと思います」。

   背中越しの盤は微速で進むので、盤の刻で決めた足の慣性・向き直り・兵の絵の均しが実の秒では十倍あまり鈍り、
   押しても兵が歩み出さず、横へ押しても手勢がほとんど向き直らなかった。背中越しの一コマ（六十分の一秒）を
   回して（背中を描く を筆の代わりで呼ぶ）、
     一、率いているあいだ、手勢に盤の刻と実の秒の比が据わり、率いなくなれば（盤が率いの窓（〇.〇三秒）より進んでも
         据え直されなければ）外れる
     二、前へ押せば、与平はすぐ歩み出し、兵は〇.八秒のうちに歩み出し、二秒ののちには毎秒一.四m より速く歩む。
         上司の隊に押されて横へ流れない。放せば兵は〇.八m のうちに止まり、与平は〇.五秒のうちに止まる
     三、（案A。遊ぶ人の答え：「案Aでいきましょう」。方向キーは与平を動かし、手勢は与平の前に陣を組んで付いてくる。陣は
         写しの前を向き、写しは率いているあいだ勝手に回らない）右へ押せば、与平と手勢は前を向いたまま右へ寄る（向きも
         写しも回らない）。放しても写しは回らない。視点を右へ九十度回して前へ押せば、手勢は一秒のうちに右を向き、兵の絵も
         二秒のうちに右を向く（陣は与平を軸に回り、与平は手勢のうしろに立ったまま）。「視点を戻す」で写しは手勢のうしろへ
         戻る。与平は駆け足より速く回り込まない。倒し具合で歩みの速さが変わる
     四、写しの手前へ押せば、手勢は前を向いたまま下がる（兵の絵も振り向かない）
     五、駆ける（全体）：押しながら動かせば、手勢は駆け足（歩みのおよそ倍）になり、与平の気力を使う。放せば歩みに
         戻り、下がるあいだは駆けない。息が上がれば、気力が一.〇に戻るまでは駆けない
     六、率いていない隊は、これまでの盤の刻の向き直り（盤の一秒に一.四）のまま
     七、五人長から三百人長のどれでも、前へ押せば兵が歩み出す
     八、名札：はじめは畳んで、身分と体力・気力だけ。押せば開いて討ち取り・手勢・統率・持ち場が出て、もう一度押せば畳む。
         開け閉めは端末に覚える。畳んでいても、持ち場の外にいればその一行を出す。名札を押しても方向キーは出ない
     九、敵の兵と槍を合わせる：前へ押せば槍の間合いまで詰まり、そののちも前へ押せばゆっくり押し込む（止め切らない。
         遊ぶ人の申し出：「敵と戦うとプレイヤー自体が身動きできなくなったり」）。敵の隊の中どころまでは入り込まない。
         盤の組どうしの斬り合いには入らない。突く（全体）で手勢の槍の兵がいっせいに突いて敵の兵を倒す（与平の討ち取り
         には数えないが、手勢の討ち取りとして隊長の勲功に入る。六人で一）。受ける（全体）で構えが整えば、敵の突きを受け
         止めて手傷を負わない（遊ぶ人の申し出：「部隊全体で受けの状態なのに、ダメージが入り、メンバーが普通に死にます」）。
         槍を合わせていても、うしろ・横へ押せば動ける
     十、盤の視点（背中越しで率いていないとき）：上司の隊が動けば、手勢はついて動き、歩むあいだも座から大きく遅れない
         （深い川は上司の隊が渡った所を辿って渡る）。止まれば上司の隊の向きへ向き直る（十人長・百人長）
     十一、盤に手勢の旗・名・体力の筋を描かない（上司の隊の印は描く）
     十二、率いているあいだ、方向キーや突く・受けるを使っているあいだと、敵が近いあいだは、上司の隊が動いても付いて
         歩まない。方向キーを放して静まれば（静まりの秒）、放した所の構えのまま上司の隊に付いて歩む（遊ぶ人の申し出：「他の隊
         から出遅れたり」。もとは放せばその場に留まった）。率いるのをやめれば（盤の視点）、持ち場のうちならその所の構えのまま
         上司の隊に付いて歩む。座から遠く離れていれば速く追う
     十三、統率は足取りを変えず、戦いの中の下知の通りで表す（遊ぶ人の申し出：「移動に苦労すると面白みがかけます」
         「もう少し別の部分で統率が低いことをあらわしてください」）。統率二十と八十で、押してから歩み出すまで・向き
         直りの速さ・歩くときの隊列の乱れ・駆け足で遅れる兵が同じこと、突く（全体）で揃って突く兵と突き出しのばらつき
         が違うことを比べる。一から十二は、実効の統率八十で確かめる
     十五、率いるとき、手勢のうしろに控える与平（遊ぶ人の申し出：「自分は隊の後ろに控えているものの、槍を出していて、届きも
         しないので、もう少し自然に部隊の動きを取れるように」）。突く（全体）で手勢の兵は突き、与平は前の届き（三.五m）に
         敵がいるときだけ自らも突く（届かなければ空を突かない）。寄るあいだも、敵が届きのあたり（三.八m）まで来るまでは
         槍を立てて控える（構えない）
     十六、一騎駆け（遊ぶ人の申し出：「時間を1分にしましょう。そのうえで、いつでも戻れるようにしたいです」「ボタンを増やさずに」）：
         一分。同じ釦をもう一度押せばすぐ戻り、手勢が駆け足で与平のもとへ寄って前に陣を組む。方向キーはすぐ効く。時が過ぎても同じ
     十四、川（遊ぶ人の申し出：「5人組で移動していたところ、川でやはり先に進めなくなります。盤の視点でも同じです。部隊を
         率いると出てくるバグだと思います」）。背中越しは盤を微速で一コマずつ刻むので、盤の一刻みが〇.〇〇一秒ほどしか
         ない。一歩が細かいと、上司の隊は橋の袂の脇の細い淵の角で止まり、手勢はそれに付いて立ち尽くした（battle/route.js・
         battle/engine.js。tests/kawa_watari の 四）。また手勢は上司の隊の跡のうしろの点へ戻っては進み、橋の上で行き来した
         （hitori/tezei.js 従う道）。与平が一人なら淵も這うように渡れたが、手勢を率いると淵の手前で止まった
         ・背中越しで方向キーを放して静まると、五人長の手勢と与平は、橋を渡る上司の隊について川を渡る（淵に入らない）
         ・背中越しで方向キーを淵へ押し続けると、手勢は実の一秒のうちに淵へ入り、与平が一人で渡るときと同じく、ふだんの足の
           四分の一ほどの足で渡ってゆく。与平も手勢のうしろについて水に入る
         ・盤の視点（率いていない）で盤の微速（一刻み〇.〇〇二秒）でも、五人長の手勢は上司の隊について橋を渡る
   を確かめる。値はみな仮。
   ============================================================ */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
global.localStorage = dom.window.localStorage;          // 名札の開け閉めを覚える棚（ブラウザでは window の棚がそのまま見える）
let rafMap = new Map(), rafId = 0;
global.requestAnimationFrame = (cb) => { rafId++; rafMap.set(rafId, cb); return rafId; };
global.cancelAnimationFrame = (id) => rafMap.delete(id);
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
const ctxStub = new Proxy({}, { get: (t, p) => {
  if (p === 'measureText') return () => ({ width: 30 });
  if (p === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  return () => ({ addColorStop: () => {} });
} });
dom.window.HTMLCanvasElement.prototype.getContext = () => ctxStub;
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() { return 960; } });
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return 600; } });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 960, height: 600, right: 960, bottom: 600 }; };
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 180));
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, React, BattleScreen } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 0x7E2A;
Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 尺 = H.歩の尺;
const 鈍 = () => ({ addColorStop() {} });
const 筆 = { canvas: { width: 960, height: 540 }, setTransform() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {}, closePath() {}, arc() {}, ellipse() {}, rect() {}, fill() {}, stroke() {}, clip() {},
  fillRect() {}, strokeRect() {}, drawImage() {}, setLineDash() {}, createLinearGradient: 鈍, createRadialGradient: 鈍, measureText: () => ({ width: 10 }), fillText() {} };
const 角 = (d) => { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const 度 = (r) => Math.round(r * 180 / Math.PI);

/* 野の戦を一つ仕立て、上司の隊（g0）から手勢を分けて率いる（風雲の十一の試しと同じ形） */
const 将 = (i, lord) => ({ id: `g${i}`, name: `将${i}`, lead: 65, valor: 65, wit: 58, gov: 55, retinue: 500, retTrain: 70, unity: 62, lord: !!lord });
/* 揃.敵前 … 敵の隊を上司の隊の何歩先に置くか（無ければ遠くに置く）。揃.敵数 … 敵の兵の数。揃.槍 … 両方の隊を槍組だけにする
   （弓・鉄砲が射て兵が減ると、突き合いで倒した・倒された数が濁る）。揃.待つ … どの隊も待たせ、諸将の采配も止める */
/* 揃.統率・揃.手勢の統率 … 与平と手勢の統率（無ければ八十。実効の統率八十で、統率の効きがいちばん速い側。統率で操作の
   しやすさが変わることは 十三 で確かめる） */
function 野を仕立てる(種名, 段, 揃 = {}) {
  /* 野は風雲の十一の試しと同じ（手勢の歩む先が平らな野で、森や丘で足が鈍らない） */
  H.setBattleMap(null); H.setFieldSeed('fuun', 'tezei'); H.layoutField(7000, 6); void 種名;
  const W = H.FIELD.w, Hh = H.FIELD.h;
  const P = [H.makeCorps('P', 将(0, true), 0, 1200, 75, 75, W * 0.5, Hh * 0.7, -Math.PI / 2, '#2F5D8C')];
  const E = [H.makeCorps('E', 将(10, true), 0, 揃.敵数 || 900, 75, 75, W * 0.5, 揃.敵前 ? Hh * 0.7 - 揃.敵前 : Hh * 0.2, Math.PI / 2, '#B0483C')];
  if (揃.槍) for (const c of [...P, ...E]) for (const q of c.squads) q.type = 'yari';
  for (const c of [...P, ...E]) { c.formation = '横陣'; H.placeSquads(c, true); }
  const b = H.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 'fight'; b.dusk = 99999;
  const 手 = H.手勢を組む(b, 'g0', { 手勢: H.手勢の数[段], 名: '与平', 武勇: 45, 統率: 揃.統率 ?? 80, 手勢の統率: 揃.手勢の統率 ?? 80, 兵科: 揃.兵科 });
  /* 待たせるときは、諸将の采配（battle/ai.js。〇.六秒ごと）も止める（敵の隊が接戦の下知で手勢の脇へ回り込まないように） */
  if (揃.待つ) { for (const c of b.corps) { c.auto = false; c.order = '待機'; c.tx = c.x; c.ty = c.y; } b.aiClock = 1e9; }
  for (let k = 0; k < 30; k++) { b.t += 0.02; H.新絵状態を進める(b, 0, null); }
  const 態 = H.背中を始める(b, 手.id, '足軽', null, { 体力: 100, 武勇: 45, 風雲: true, 段, 首の勲功: H.首の勲功 });
  const sp = H.背中の速さ / H.fieldScale();
  let 今 = 1;
  /* 一コマ：盤を微速で進め（合戦の画面と同じ）、背中を描く（写し・与平・手勢への下知） */
  const 回す = (秒, jx = 0, jy = 0, 駆 = false, 毎 = null) => {
    const n = Math.round(秒 * 60);
    for (let i = 0; i < n; i++) {
      態.入.jx = jx; 態.入.jy = jy; 態.入.駆 = 駆;
      H.stepBattle(b, sp / 60); 今 += 1 / 60;
      H.背中を描く(筆, b, 態, 960, 540, 1, 今, false);
      if (毎) 毎(i + 1);
    }
  };
  const 兵の芯 = () => { let x = 0, y = 0, n = 0; for (const q of 手.squads) { const v = H.組の見た目(q); if (!v) continue; for (let k = 0; k < Math.min(50, Math.round(q.men)); k++) if (v.生[k]) { x += v.sx[k]; y += v.sy[k]; n++; } } return { x: x / n, y: y / n }; };
  const 我の所 = () => ({ x: 態.我.x / 尺, y: -態.我.z / 尺 });
  const 隔m = (a, z) => Math.hypot(a.x - z.x, a.y - z.y) * 尺;
  return { b, 手, 態, sp, 回す, 兵の芯, 我の所, 隔m };
}
/* 手を放したまま待つ間（与平が うしろの所 に着くまで）。方向キーを放して 静まりの秒（一.五秒）たてば、手勢は上司の隊に付いて
   歩み出す（hitori/tezei.js。上司の隊が歩んでいれば、座から離されるのを待たずにすぐ付く。遊ぶ人の申し出：「山に部隊がいる時だと、
   カーソルをさわらないことによる追従機能がなくなってしまいます」）。この野の上司の隊は諸将の采配で歩んでいるので、押したときの
   手応え・放したときの止まりは、静まるより前のうちに量る（立ち止まった所から押し、放して静まるまでを見る） */
const 落ち着き = H.静まりの秒 - 0.1;

(async () => {
  console.log('── 一　率いているあいだ、手勢に盤の刻と実の秒の比が据わる');
  {
    const { b, 手, 態, sp, 回す } = 野を仕立てる('ugoki1', '十人長');
    回す(1);
    const 比 = H.率いの刻比(b, 手);
    確('率いているあいだ、手勢に盤の刻と実の秒の比（微速）が据わる', 比 != null && Math.abs(比 - sp) / sp < 0.25, `比 ${比 && 比.toFixed(4)}・微速 ${sp.toFixed(4)}`);
    確('率いている手勢のほかの隊には据わらない', b.corps.filter((c) => c !== 手).every((c) => H.率いの刻比(b, c) == null));
    b.t += 0.3;
    b.t -= 0.3 - 0.02; 確('盤が率いの窓より短く進んだだけなら、なお率いているとみなす', H.率いの刻比(b, 手) != null);
    b.t += 0.3 - 0.02; 確('盤が率いの窓（盤の刻）より進んでも据え直されなければ、もう率いていないとみなす', H.率いの刻比(b, 手) == null);
    回す(0.05);
    確('背中越しに戻れば、また据わる', H.率いの刻比(b, 手) != null && H.率いている(態));
  }

  console.log('\n── 二　前へ押す：与平はすぐ、兵は〇.八秒のうちに歩み出す。放せばすぐ止まる');
  {
    const { 手, 態, 回す, 兵の芯, 我の所, 隔m } = 野を仕立てる('ugoki2', '十人長');
    回す(落ち着き);                                             // 与平が うしろの所 に着くまで（静まるより前。上の 落ち着き）
    const 兵0 = 兵の芯(), 我0 = 我の所(), 隊0 = { x: 手.x, y: 手.y }, 写0 = 態.cam.a;
    let 与平の歩み出し = null, 兵の歩み出し = null, t = 0;
    回す(3, 0, -1, false, (i) => {
      t = i / 60;
      if (与平の歩み出し == null && 隔m(我の所(), 我0) > 0.05) 与平の歩み出し = t;
      if (兵の歩み出し == null && 隔m(兵の芯(), 兵0) > 0.14) 兵の歩み出し = t;
    });
    確('前へ押せば、与平は〇.一秒のうちに歩み出す（一人のときと同じく、写しがすぐ動く）', 与平の歩み出し != null && 与平の歩み出し <= 0.1, `${与平の歩み出し}秒`);
    確('兵は〇.八秒のうちに歩み出す（直す前は三秒押しても一歩も出なかった）', 兵の歩み出し != null && 兵の歩み出し <= 0.8, `${兵の歩み出し && 兵の歩み出し.toFixed(2)}秒`);
    const 兵a = 兵の芯(); 回す(1, 0, -1); const 兵b = 兵の芯();
    const 地 = H.terrainAt(手.x, 手.y);
    確('二秒ののちには、兵は毎秒一.四m より速く歩む（平らな野で）', 隔m(兵a, 兵b) > 1.4 && !['forest', 'wood', 'hill', 'mountain', 'marsh', 'ford', 'deep'].includes(地), `毎秒${隔m(兵a, 兵b).toFixed(2)}m・地 ${地}`);
    /* 写しの前（世界の角 写0。盤では x が cos、y が −sin）へまっすぐ進む */
    const 進x = 手.x - 隊0.x, 進y = 手.y - 隊0.y, 進L = Math.hypot(進x, 進y), 前x = Math.cos(写0), 前y = -Math.sin(写0);
    const 横ずれ = Math.abs(進x * 前y - 進y * 前x);
    確('上司の隊に押されて横へ流れない（写しの前へまっすぐ。四秒で横へ一歩より少ない）', 進L > 10 && 横ずれ < 1, `前へ${進L.toFixed(1)}歩・横へ${横ずれ.toFixed(2)}歩`);
    const 兵c = 兵の芯(), 我c = 我の所();
    let 与平の止まり = null;
    回す(落ち着き, 0, 0, false, (i) => { if (与平の止まり == null && (態.我.v || 0) < 0.1) 与平の止まり = i / 60; });   // 静まるまで
    確('放せば、兵は〇.八m のうちに止まる', 隔m(兵c, 兵の芯()) <= 0.8, `${隔m(兵c, 兵の芯()).toFixed(2)}m`);
    確('放せば、与平は〇.五秒のうちに止まる', 与平の止まり != null && 与平の止まり <= 0.5, `${与平の止まり}秒・${隔m(我c, 我の所()).toFixed(2)}m`);
  }

  console.log('\n── 三　（案A）右へ押せば前を向いたまま横へ。視点を回して前へ押せば陣が回る。写しは勝手に回らない');
  {
    const { 手, 態, 回す, 兵の芯, 我の所, 隔m } = 野を仕立てる('ugoki3', '十人長');
    回す(落ち着き);
    const 写し0 = 態.cam.a, 向き0 = 手.facing, 兵0 = 兵の芯(), 我0 = 我の所();
    const rx = Math.cos(向き0 + Math.PI / 2), ry = Math.sin(向き0 + Math.PI / 2);   // 盤の角で右（手勢の向き＋九十度）
    let 向きの振れ = 0, 写しの振れ = 0, 速い = 0;
    回す(2.5, 1, 0, false, () => {
      向きの振れ = Math.max(向きの振れ, Math.abs(角(手.facing - 向き0))); 写しの振れ = Math.max(写しの振れ, Math.abs(角(態.cam.a - 写し0)));
      速い = Math.max(速い, 態.我.v || 0);
    });
    const 兵右 = ((兵の芯().x - 兵0.x) * rx + (兵の芯().y - 兵0.y) * ry) * 尺, 我右 = ((我の所().x - 我0.x) * rx + (我の所().y - 我0.y) * ry) * 尺;
    確('右へ押せば、与平と手勢は右へ寄る（二.五秒で兵の芯も与平も二m より多く）', 兵右 > 2 && 我右 > 2, `兵 ${兵右.toFixed(2)}m・与平 ${我右.toFixed(2)}m`);
    確('右へ寄るあいだ、手勢は前を向いたまま（三度のうち）', 向きの振れ < 3 * Math.PI / 180, `${度(向きの振れ)}度`);
    確('押しているあいだ、写しの向きは回らない', 写しの振れ < 2 * Math.PI / 180, `${(写しの振れ * 180 / Math.PI).toFixed(1)}度`);
    確('与平は駆け足（毎秒四.八m）より速く回り込まない', 速い <= 4.81, `いちばん速くて毎秒${速い.toFixed(2)}m`);
    回す(落ち着き);
    確('放しても、写しは勝手に回らない（率いているあいだ）', Math.abs(角(態.cam.a - 写し0)) < 2 * Math.PI / 180, `${(Math.abs(角(態.cam.a - 写し0)) * 180 / Math.PI).toFixed(1)}度`);
    /* 視点を右へ九十度回して前へ押せば、陣が右を向く */
    H.視を回す(態, Math.PI / 2, 0); 回す(0.1);
    const 的 = 角(-態.cam.a);
    確('視点を右へ九十度回せば、陣の向き（写しの前）は手勢の右', Math.abs(角(的 - (向き0 + Math.PI / 2))) < 5 * Math.PI / 180, `${度(角(的 - 向き0))}度`);
    let 隊の向き = null, 絵の向き = null;
    回す(2.5, 0, -1, false, (i) => {
      const t = i / 60;
      if (隊の向き == null && Math.abs(角(手.facing - 的)) < 10 * Math.PI / 180) 隊の向き = t;
      const v = H.組の見た目(態.組);
      if (絵の向き == null && v && Math.abs(角(v.向 - 的)) < 15 * Math.PI / 180) 絵の向き = t;
    });
    確('視点を回して前へ押せば、手勢は一秒のうちにその向きを向く（十人長）', 隊の向き != null && 隊の向き <= 1.0, `${隊の向き && 隊の向き.toFixed(2)}秒`);
    確('兵の絵も二秒のうちにその向きを向く', 絵の向き != null && 絵の向き <= 2.0, `${絵の向き && 絵の向き.toFixed(2)}秒`);
    { const fx = Math.cos(手.facing), fy = Math.sin(手.facing), 我 = 我の所(), 芯 = 兵の芯(), 前 = ((芯.x - 我.x) * fx + (芯.y - 我.y) * fy) * 尺;
      確('陣が回ったのちも、手勢は与平の前にいる', 前 > 1, `兵の芯は与平の${前.toFixed(1)}m 前`); }
    /* 視点を戻す：写しを手勢のうしろへ（回した角も、写しの向きも）。放して静まる（静まりの秒）より前に確かめる（静まれば、手勢は
       上司の隊の座へ戻って向きを変えはじめる） */
    回す(0.4); H.視を戻す(態); 回す(0.8);
    確('「視点を戻す」で、写しは手勢の向きのうしろへ戻る', Math.abs(角(態.cam.a + 手.facing)) < 5 * Math.PI / 180 && !H.視を回しているか(態), `写しと手勢の向きの差 ${Math.abs(度(角(態.cam.a + 手.facing)))}度`);
    /* 倒し具合で速さが変わる（一人のときと同じ）。それぞれ半秒押して足が揃ってから二秒量る */
    回す(0.5, 0, -0.42); const 兵h = 兵の芯(); 回す(2, 0, -0.42); const 半 = 隔m(兵h, 兵の芯());
    回す(0.5, 0, -1); const 兵f = 兵の芯(); 回す(2, 0, -1); const 全 = 隔m(兵f, 兵の芯());
    確('方向キーを半ばまで倒せば、いっぱいに倒すより遅く歩む（倒し具合で速さが変わる）', 半 < 全 * 0.75 && 半 > 全 * 0.2, `二秒で 半ば${半.toFixed(2)}m・いっぱい${全.toFixed(2)}m`);
  }

  console.log('\n── 四　写しの手前へ押す：前を向いたまま下がる');
  {
    const { 手, 回す } = 野を仕立てる('ugoki4', '十人長');
    回す(落ち着き);
    const 向き0 = 手.facing, x0 = 手.x, y0 = 手.y, fx = Math.cos(向き0), fy = Math.sin(向き0);
    let 振り向き = 0;
    回す(2.5, 0, 1, false, (i) => {
      if (i < 60) return;                                     // 一秒ののち（兵が歩み出してから）
      for (const q of 手.squads) { const v = H.組の見た目(q); if (!v) continue; for (let k = 0; k < Math.min(50, Math.round(q.men)); k++) if (v.生[k]) 振り向き = Math.max(振り向き, Math.abs(角(v.描[k] - v.向))); }
    });
    const 下がり = -((手.x - x0) * fx + (手.y - y0) * fy);
    確('写しの手前へ押せば、向きを保つ（下がる）', 手.向きを保つ === true, `下がる押しの閾 ${H.下がる押し}`);
    確('前を向いたまま（三度のうち）', Math.abs(角(手.facing - 向き0)) < 3 * Math.PI / 180, `${Math.abs(度(角(手.facing - 向き0)))}度`);
    確('うしろへ一歩より多く下がる', 下がり > 1, `${(下がり * 尺).toFixed(2)}m`);
    確('下がるあいだ、兵の絵も振り向かない（組の向きから三十度のうち）', 振り向き < 30 * Math.PI / 180, `いちばん振れて${度(振り向き)}度`);
    回す(0.5);
    確('放せば、向きを保つのをやめる', 手.向きを保つ === false);
  }

  console.log('\n── 五　駆ける（全体）：手勢と与平が駆け足になり、与平の気力を使う');
  {
    const { 手, 態, 回す, 兵の芯, 隔m } = 野を仕立てる('ugoki5', '十人長');
    回す(落ち着き); 回す(2, 0, -1);                             // 歩み出してから
    const 歩0 = 兵の芯(); 回す(2, 0, -1); const 歩 = 隔m(歩0, 兵の芯());
    const 気0 = 態.我.気; 回す(0.5, 0, -1, true);
    確('駆けるを押しながら動かせば、手勢は駆け足', 手.駆け足 === true && H.下知の名(手) === '駆けよ');
    const 駆0 = 兵の芯(); 回す(2, 0, -1, true); const 駆 = 隔m(駆0, 兵の芯());
    確('駆け足は歩みのおよそ倍（一.六倍より速い）', 駆 > 歩 * 1.6, `二秒で歩み${歩.toFixed(1)}m・駆け足${駆.toFixed(1)}m`);
    確('駆けるあいだ、与平の気力が減る（一人で駆けるときと同じ）', 態.我.気 < 気0 - 2, `気力 ${気0.toFixed(2)}→${態.我.気.toFixed(2)}`);
    回す(0.5, 0, -1, false);
    確('放せば歩みに戻る', 手.駆け足 === false);
    回す(1, 0, 1, true);
    確('下がるあいだは駆けない', 手.駆け足 === false && 手.向きを保つ === true);
    /* 息が上がれば、気力が 駆け直しの気 まで戻るまでは駆けない（駆け足と歩みを細かく繰り返さない） */
    回す(0.5, 0, -1); 態.我.気 = 0.1;
    let 入り切り = 0, 前 = 手.駆け足, 戻った = null;
    回す(4, 0, -1, true, (i) => { if (手.駆け足 !== 前) { 入り切り++; 前 = 手.駆け足; if (手.駆け足 && 戻った == null) 戻った = { t: i / 60, 気: 態.我.気 }; } });
    確(`息が上がれば、気力が${H.駆け直しの気}まで戻ってから駆け直す（駆け足と歩みを細かく繰り返さない）`,
      戻った != null && 戻った.気 >= H.駆け直しの気 - 0.05 && 入り切り <= 2, 戻った ? `${戻った.t.toFixed(1)}秒ののち気力${戻った.気.toFixed(2)}で駆け直した・入り切り${入り切り}度` : `駆け直さなかった・入り切り${入り切り}度`);
  }

  console.log('\n── 六　率いていない隊は、これまでの盤の刻の向き直り（盤の一秒に一.四）のまま');
  {
    const { b, 手 } = 野を仕立てる('ugoki6', '十人長');
    手.率い刻比 = null; 手.auto = false; 手.order = '移動'; 手.tx = 手.x + 300; 手.ty = 手.y; 手.狙い = null;
    const f0 = 手.facing; H.stepBattle(b, 0.05);
    確('率いていない手勢の向き直りは、盤の一秒に一.四まで', Math.abs(角(手.facing - f0)) <= 1.4 * 0.05 + 1e-6, `${(Math.abs(角(手.facing - f0)) / 0.05).toFixed(2)}/盤の秒`);
  }

  console.log('\n── 七　五人長から三百人長のどれでも、前へ押せば兵が歩み出す');
  for (const 段 of ['五人長', '五十人長', '百人長', '三百人長']) {
    const { 回す, 兵の芯, 隔m } = 野を仕立てる('ugoki7' + 段, 段);
    回す(落ち着き);
    const 兵0 = 兵の芯(); let 出 = null;
    回す(3, 0, -1, false, (i) => { if (出 == null && 隔m(兵の芯(), 兵0) > 0.14) 出 = i / 60; });
    確(`${段}：前へ押せば、兵は一秒のうちに歩み出す`, 出 != null && 出 <= 1.0, `${出 && 出.toFixed(2)}秒`);
  }

  console.log('\n── 八　名札：はじめは畳んで、身分と体力・気力だけ。押せば開き、もう一度押せば畳む');
  {
    const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 8)); }); };
    try { localStorage.removeItem('sengoku:名札'); } catch (_) {}
    H.setBattleMap(null); H.setFieldSeed('ugoki8', 'y'); H.layoutField(7000, 6);
    const W = H.FIELD.w, Hh = H.FIELD.h;
    const P = [0, 1].map((k) => H.makeCorps('P', 将(k, k === 0), 0, 900, 75, 75, W * (0.4 + k * 0.2), Hh * 0.7, -Math.PI / 2, '#2F5D8C'));
    const E = [H.makeCorps('E', 将(10, true), 0, 900, 75, 75, W * 0.5, Hh * 0.3, Math.PI / 2, '#B0483C')];
    for (const c of [...P, ...E]) { c.formation = '横陣'; H.placeSquads(c, true); }
    const b = H.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 'deploy'; b.dusk = 1100; b.face = 'S'; b.myFar = false;
    const 一人 = { 身分: '足軽', 隊id: 'g0', 体力: 80, 武勇: 45, 統率: 20, 一度きり: true, 名: '与平', 風雲: true, 首の勲功: H.首の勲功, 雑兵の端: 0, 段: '十人長', 手勢: 10 };
    const root = createRoot(document.getElementById('r'));
    await act(async () => { root.render(React.createElement(BattleScreen, { ctx: { b, pName: '織田家', eName: '今川家', pColor: '#2F5D8C', eColor: '#B0483C', place: '試しの野', mode: 'field', 一人 }, land: true, onEnd: () => {} })); });
    await flush();
    await act(async () => { window.__降り(1); }); await flush();
    const 札 = () => document.querySelector('.snk-me'), 釦 = () => document.querySelector('.snk-kai');
    const 文 = () => (札() || {}).textContent || '';
    確('背中越しの名札が出る', !!札() && !!釦());
    確('はじめは畳んで、身分と体力・気力だけ（討ち取り・手勢・持ち場の行は出さない）',
      札().classList.contains('snk-tatami') && /十人長/.test(文()) && /体力/.test(文()) && /気力/.test(文()) && !/討ち取り|手勢|持ち場/.test(文()), 文());
    確('畳んだ名札の体力の筋は体力の割合', (() => { const i = 札().querySelector('.snk-mg .tr i'); return !!i && i.style.width === '80%'; })());
    確('畳んだ名札の気力は五つの枡', 札().querySelectorAll('.snk-mg .snk-kiryoku i').length === 5);
    確('名札の釦は「開く」を名乗る（畳んでいる）', 釦().getAttribute('aria-expanded') === 'false' && /開く/.test(釦().getAttribute('aria-label') || ''));
    const 態 = window.__背中の態();
    await act(async () => { 釦().dispatchEvent(new dom.window.PointerEvent('pointerdown', { bubbles: true, pointerId: 7, clientX: 60, clientY: 30 })); });
    確('名札に指を置いても、方向キーは出ない（与平も手勢も動かない）', document.querySelector('.snk-joy').style.display === 'none' && !(態.入.jx || 態.入.jy));
    await act(async () => { 釦().dispatchEvent(new dom.window.PointerEvent('pointerup', { bubbles: true, pointerId: 7, clientX: 60, clientY: 30 })); 釦().dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); });
    await flush();
    確('押せば開いて、討ち取り・手勢・持ち場が出る', !札().classList.contains('snk-tatami') && /討ち取り/.test(文()) && /手勢 10人を率いる/.test(文()) && 釦().getAttribute('aria-expanded') === 'true', 文().slice(0, 60));
    /* 統率を数字で出す（遊ぶ人の答え：「数字」）。与平の統率二十・手勢の統率（雇い入れの前なので五十）から、実効の統率三十 */
    確('開いた名札に、統率を数字で出す（実効の統率と、与平・手勢の統率）', /統率 30（与平 20・手勢 50）/.test(文()), (文().match(/統率[^）]*）/) || [''])[0]);
    確('開けたことを端末に覚える', localStorage.getItem('sengoku:名札') === '開');
    /* 持ち場の外にいるとき（hitori/senaka.js 持ち場を見る が書く形）。開いていれば、これまでどおりの知らせ */
    態.持ち場 = { ...(態.持ち場 || {}), 内: false, 間: 9, 咎: 0.3 };
    await act(async () => { 釦().dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); }); await flush();
    確('もう一度押せば畳む', 札().classList.contains('snk-tatami') && 釦().getAttribute('aria-expanded') === 'false' && localStorage.getItem('sengoku:名札') === '閉');
    const 外 = document.querySelector('.snk-mochiba.snk-tatami');
    確('畳んでいても、持ち場の外にいればその一行を出す（外へ何m・覚えの咎）', !!外 && /持ち場の外 9m/.test(外.textContent) && /覚え −0\.3/.test(外.textContent), 外 && 外.textContent);
    await act(async () => { 釦().dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); }); await flush();
    確('開いていれば、持ち場の知らせは名札の中（畳んだ一行は出さない）', !document.querySelector('.snk-mochiba.snk-tatami') && /持ち場を離れている/.test(文()));
    /* 方向キーを押さえたまま札が外れても（盤の視点へ昇りきる・合戦の画面を閉じる）、方向キーの向きが残らない（指を離した知らせが
       届かないまま、地へ戻ったとき左半分に触れるまで、その向きへ歩み続けていた） */
    { const 根 = document.querySelector('.snk');
      await act(async () => { 根.dispatchEvent(new dom.window.PointerEvent('pointerdown', { bubbles: true, pointerId: 9, clientX: 100, clientY: 300 })); });
      await act(async () => { 根.dispatchEvent(new dom.window.PointerEvent('pointermove', { bubbles: true, pointerId: 9, clientX: 140, clientY: 300 })); });
      const 押した = 態.入.jx;
      await act(async () => { root.unmount(); }); await flush();
      確('方向キーを押さえたまま札が外れても、方向キーの向きは残らない', 押した > 0.5 && 態.入.jx === 0 && 態.入.jy === 0, `外れる前 ${押した && 押した.toFixed(2)}・外れたのち ${態.入.jx}`); }
    /* 開けたまま次の合戦へ：覚えた開け閉めで出る */
    const root2 = createRoot(document.getElementById('r'));
    const b2 = H.createBattle([H.makeCorps('P', 将(0, true), 0, 900, 75, 75, W * 0.5, Hh * 0.7, -Math.PI / 2, '#2F5D8C')], [H.makeCorps('E', 将(10, true), 0, 900, 75, 75, W * 0.5, Hh * 0.3, Math.PI / 2, '#B0483C')], 'P');
    for (const c of b2.corps) { c.formation = '横陣'; H.placeSquads(c, true); }
    b2.mode = 'field'; b2.phase = 'deploy'; b2.dusk = 1100; b2.face = 'S'; b2.myFar = false;
    await act(async () => { root2.render(React.createElement(BattleScreen, { ctx: { b: b2, pName: '織田家', eName: '今川家', pColor: '#2F5D8C', eColor: '#B0483C', place: '試しの野', mode: 'field', 一人: { ...一人 } }, land: true, onEnd: () => {} })); });
    await flush(); await act(async () => { window.__降り(1); }); await flush();
    確('次の合戦では、覚えた開け閉め（開いた名札）で出る', !!札() && !札().classList.contains('snk-tatami'));
    await act(async () => { root2.unmount(); }); await flush();
    try { localStorage.removeItem('sengoku:名札'); } catch (_) {}
  }

  console.log('\n── 九　敵の兵と槍を合わせる：突く（全体）・受ける（全体）。槍を合わせていても、うしろや横へは動ける');
  {
    /* 敵（槍組だけ百人）を上司の隊の九十五歩先に置き、どの隊も待たせて、手勢を前へ押して槍の間合いまで詰める。
       同じ種から仕立て直せば同じ所まで同じに進む（受けるときと受けないときを、同じ所から比べる） */
    const 敵前で = () => {
      種 = 0x51A9;
      const 場 = 野を仕立てる('ugoki9', '十人長', { 敵前: 75, 敵数: 100, 槍: true, 待つ: true });
      const { b, 手, 回す } = 場;
      回す(1);
      let 詰刻 = null, 噛んだ = false;
      for (let i = 1; i <= 20 * 60 && 詰刻 == null; i++) {
        回す(1 / 60, 0, -1);
        if (手.squads.some((q) => q.engaged)) 噛んだ = true;
        if (手.詰まり && 手.詰まり.数 >= 3) 詰刻 = i / 60;
      }
      return { ...場, 敵: b.corps.find((c) => c.side === 'E'), 詰刻, 噛んだ: () => 噛んだ || 手.squads.some((q) => q.engaged) };
    };
    const 兵数 = (c) => c.squads.reduce((a, q) => a + Math.max(0, q.men), 0);
    /* 敵の兵が手勢の兵へ突いた数（敵の兵の状の 手突始 が改まれば一つ）と、手勢の兵が受けた手傷（味方の兵の状の 打 が
       改まれば一つ。受け止めれば 受打 が改まる）を、コマごとに数える */
    const 手傷を数える = (態, 手, 敵) => {
      const 見た = new WeakMap(); let 傷 = 0, 受け = 0, 突き = 0;
      const 見る = () => {
        for (const q of 手.squads) {
          const m = 態.味方.get(q); if (!m) continue;
          for (const st of m.values()) {
            const 前 = 見た.get(st);
            if (前) { if (st.打 !== 前.打) 傷++; if (st.受打 !== 前.受打) 受け++; }
            見た.set(st, { 打: st.打, 受打: st.受打 });
          }
        }
        for (const q of 敵.squads) for (const se of (態.敵.get(q) || new Map()).values()) {
          const 前 = 見た.get(se);
          if (前 && se.手突始 !== 前.手突始) 突き++;
          見た.set(se, { 手突始: se.手突始 });
        }
      };
      return { 見る, 数: () => ({ 傷, 受け, 突き }) };
    };
    const 場 = 敵前で();
    const { 手, 態, 回す, 兵の芯, 隔m, 敵 } = 場;
    確('前へ押せば、手勢の兵が敵の兵と槍の間合い（二.二m）まで詰まる（二十秒のうち）', 場.詰刻 != null, `${場.詰刻 && 場.詰刻.toFixed(1)}秒・詰まった兵 ${手.詰まり ? 手.詰まり.数 : 0}人`);
    /* 詰まってからも前へ押し続ける。手勢は止め切らずに押し込みの足（〇.三倍）でゆっくり押し込み（遊ぶ人の申し出：「敵と
       戦うとプレイヤー自体が身動きできなくなったり」）、敵の隊の中どころの十一歩（触れ隙の〇.六倍）のうちへは入らない
       （直す前は、詰まれば一歩も出なかった。さらに前は、敵の隊の角で触れると横へ逸れながら前へ歩み続け、敵の兵の列の中へ
       入り込んだ） */
    const 芯0 = 兵の芯(); 回す(3, 0, -1); const 芯1 = 兵の芯();
    const 押せた = 隔m(芯0, 芯1), 中まで = Math.hypot(手.x - 敵.x, 手.y - 敵.y);
    確('詰まってから三秒前へ押し続ければ、ゆっくり押し込む（兵の芯が〇.三m から二.五m 動く。歩くときの三秒は五m あまり）', 押せた > 0.3 && 押せた < 2.5 && 手.押し込み === H.押し込みの足,
      `${押せた.toFixed(2)}m・押し込みの足 ${手.押し込み}`);
    確('押し込んでも、敵の隊の中どころの十一歩のうちへは入らない', 中まで >= H.触れ隙 * 0.6 - 0.5, `中どころまで ${中まで.toFixed(1)}歩`);
    確('率いているあいだ、手勢の組は盤の組どうしの斬り合いに入らない（足を止められない）', !場.噛んだ());
    /* 突く（全体）を〇.八秒ごとに十秒。与平が自ら討ち取れば知らせが出る（それを数える） */
    /* 手勢の討ち取りの知らせ（種 tezei。hitori/senaka.js 手勢の討ちを知らせる）は、与平の討ち取りに数えない */
    let 自ら = 0, 手勢の知らせ = 0, 与平の名の知らせ = 0; const 元の押し = 態.知らせ.push;
    態.知らせ.push = function (o) {
      if (o && o.種 === 'tezei') 手勢の知らせ++;
      else if (o && /討ち取|首を取った/.test(o.文 || '')) { 自ら++; if (o.文 === '与平の討ち取り') 与平の名の知らせ++; }
      return 元の押し.call(this, o);
    };
    const 敵0 = 兵数(敵), 討0 = 態.手勢の討ち || 0, 勲0 = 態.我.勲, 前の倒し = H.手勢の倒し(態) - 討0;
    H.突く(態); 回す(1 / 60);
    const 組み = 態.総突き && 態.総突き.組み ? 態.総突き.組み.length : 0;
    確('突く（全体）を押せば、前に敵の兵がいる手勢の槍の兵がいっせいに突く', 組み >= 3, `突いた兵 ${組み}人`);
    回す(10, 0, 0, false, (i) => { if (i % 48 === 0) H.突く(態); });
    態.知らせ.push = 元の押し;
    const 討 = (態.手勢の討ち || 0) - 討0, 敵減 = 敵0 - 兵数(敵), 勲 = 態.我.勲 - 勲0;
    確('十秒突けば、手勢は敵の兵を二人より多く倒す（盤の敵の組の人数も減る）', 討 > 2 && 敵減 >= 討 + 勲 - 0.01, `手勢の討ち取り ${討}人・敵の兵 ${敵減.toFixed(0)}人減`);
    確('手勢が倒した兵は与平の討ち取りには数えない（与平の討ち取りは、与平が自ら討ち取った数だけ）', 勲 === 自ら, `与平の討ち取り ${勲}・自ら討ち取った知らせ ${自ら}`);
    確('手勢の兵が討てば「手勢の討ち取り」の知らせが出る。与平が自ら討った雑兵は「与平の討ち取り」と出る（持ち主を分ける）',
      手勢の知らせ > 0 && 与平の名の知らせ === 自ら, `手勢の討ち取りの知らせ ${手勢の知らせ}・与平の討ち取りの知らせ ${与平の名の知らせ}/${自ら}`);
    /* 遊ぶ人の申し出：「自分の隊のメンバーが敵を倒した場合もプレイヤー(隊長)の勲功にすべきです」。手勢の兵が倒した敵は、
       手勢の隊の 討ち数 に数え（battle/engine.js applyDamage）、六人で隊長の勲功一とする（hitori/fuun.js 手勢の討ちの割） */
    /* 手勢の兵が与平に加勢して倒した敵も手勢の討ち取りに入るので（battle/engine.js applyDamage）、突く（全体）で倒した数より
       少なくはならない（与平が敵の近くにいれば、加勢の討ち取りが足される） */
    確('手勢が倒した兵は、手勢の討ち取りとして数える（隊長の勲功に入る。与平が自ら討った兵は数えない）', H.手勢の倒し(態) >= 討 + (前の倒し || 0) && 討 > 0,
      `手勢の討ち取り ${H.手勢の倒し(態)}人（突く（全体）で ${討}人・与平の討ち取り ${勲}）`);
    const 備 = 態.備え || {}, 分 = 態.討ち分け || { 雑兵: 0, 侍: 0 };
    確('この戦の勲功（名札）に、手勢の討ち取りの六人で一が入る', 態.備え && 態.備え.風雲 ? H.合戦の勲功(態) === Math.floor(((備.雑兵の端 || 0) + 分.雑兵) / 3) + 分.侍 + Math.floor(((備.手勢の討ちの端 || 0) + H.手勢の倒し(態)) / H.手勢の討ちの割) : true,
      `勲功 ${H.合戦の勲功(態)}`);
    /* 槍を合わせたまま、うしろへ・横へ押す（遊ぶ人の申し出：「部隊が敵と戦うよう指示したら基本的に動けなくなってしまいます」） */
    const 前x = Math.cos(態.cam.a), 前y = -Math.sin(態.cam.a);   // 写しの前（盤の向き）
    const x0 = 手.x, y0 = 手.y; 回す(3, 0, 1);
    const 下 = -((手.x - x0) * 前x + (手.y - y0) * 前y) * 尺;
    確('槍を合わせていても、うしろへ押せば下がる（三秒で一.五m より多く）', 下 > 1.5, `${下.toFixed(1)}m 下がった`);
    回す(0.5, 0, -1); 回す(3, 0, -1);
    const x1 = 手.x, y1 = 手.y; 回す(3, 1, 0);
    const 横 = ((手.x - x1) * -前y + (手.y - y1) * 前x) * 尺;
    確('槍を合わせていても、横へ押せば横へ動く（三秒で二m より多く）', 横 > 2, `右へ ${横.toFixed(1)}m`);
    /* 受ける（全体）：同じ所から、十秒受けるのと、十秒何もしないのとを比べる */
    const 比べる = (受) => {
      const 場2 = 敵前で(), 数え = 手傷を数える(場2.態, 場2.手, 場2.敵), 討たれ0 = 場2.態.手勢の討たれ || 0, 人0 = 兵数(場2.手);
      if (受) H.受ける(場2.態, true);
      場2.回す(20, 0, 0, false, () => 数え.見る());
      if (受) H.受ける(場2.態, false);
      return { ...数え.数(), 討たれ: (場2.態.手勢の討たれ || 0) - 討たれ0, 減: 人0 - 兵数(場2.手) };
    };
    const 無 = 比べる(false), 受 = 比べる(true);
    const 割 = (o) => (o.突き ? o.傷 / o.突き : 0);
    void 割;
    確('受ける（全体）を押しているあいだ（構えが整ったのち）、手勢の兵は敵の突きを受け止めて手傷を負わず、倒れない', 無.突き >= 10 && 受.突き >= 10 && 無.傷 > 0 && 受.傷 === 0 && 受.討たれ === 0 && 受.受け >= 10,
      `二十秒 受けない：突かれ ${無.突き}・当たり ${無.傷}（倒れた ${無.討たれ}人）／受ける：突かれ ${受.突き}・当たり ${受.傷}（倒れた ${受.討たれ}人・受け止めた ${受.受け}）`);
    確('受けずに二十秒槍を合わせていても、十人の手勢が討ち尽くされない（敵の兵ひとりずつが前の相手に突く）', 無.討たれ < 10, `倒れた ${無.討たれ}人`);
    確('手勢の兵が減るのは、槍を合わせて倒れた兵だけ（盤の斬り合いの損は付かない）', Math.abs(無.減 - 無.討たれ) < 0.01 && Math.abs(受.減 - 受.討たれ) < 0.01,
      `減った ${無.減}・${受.減}人`);
  }

  console.log('\n── 十　盤の視点（背中越しで率いていないとき）：上司の隊が動けば、手勢はついて動く');
  for (const 段 of ['十人長', '百人長']) {
    種 = 0x2C07;
    H.setBattleMap(null); H.setFieldSeed('fuun', 'tezei'); H.layoutField(7000, 6);
    const W = H.FIELD.w, Hh = H.FIELD.h;
    const P = [H.makeCorps('P', 将(0, true), 0, 1200, 75, 75, W * 0.5, Hh * 0.7, -Math.PI / 2, '#2F5D8C')];
    const E = [H.makeCorps('E', 将(10, true), 0, 900, 75, 75, W * 0.5, Hh * 0.15, Math.PI / 2, '#B0483C')];
    for (const c of [...P, ...E]) { c.formation = '横陣'; H.placeSquads(c, true); }
    const b = H.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 'fight'; b.dusk = 99999;
    const 手 = H.手勢を組む(b, 'g0', { 手勢: H.手勢の数[段], 名: '与平', 武勇: 45, 統率: 20 });
    const 親 = b.corps.find((c) => c.id === 'g0');
    for (const c of b.corps) { c.auto = false; c.order = '待機'; c.tx = c.x; c.ty = c.y; }
    const 刻む = (秒, 毎) => { for (let k = 0; k < Math.round(秒 / 0.05); k++) { H.stepBattle(b, 0.05); if (毎) 毎(); } };
    const x0 = 手.x; let 付いた = false, 遅れ = 0, 刻 = 0;
    /* 手勢の座（上司の隊の中の、上司の隊の向きで測った前後・左右のずれ。hitori/tezei.js 手勢を親に付ける）までの隔たり */
    const 座まで = () => { const 向 = 親.陣向き != null ? 親.陣向き : 親.facing, fx = Math.cos(向), fy = Math.sin(向), 座 = 手.親の座 || { 前: 0, 横: 0 };
      const 元x = 親.席x != null ? 親.席x : 親.x, 元y = 親.席y != null ? 親.席y : 親.y;
      return Math.hypot(元x + fx * 座.前 - fy * 座.横 - 手.x, 元y + fy * 座.前 + fx * 座.横 - 手.y); };
    親.order = '移動'; 親.tx = 親.x - 400; 親.ty = 親.y;
    刻む(8, () => { 刻 += 0.05; if (H.下知の名(手) === '上司の隊に付く') 付いた = true; if (刻 > 2) 遅れ = Math.max(遅れ, 座まで()); });
    確(`${段}：上司の隊が西へ動けば、手勢もついて西へ動く（「上司の隊に付く」）`, 付いた && x0 - 手.x > 150, `西へ ${(x0 - 手.x).toFixed(0)}歩・上司の隊は ${(x0 - 親.x).toFixed(0)}歩`);
    /* 遊ぶ人の申し出（「盤にしても自隊だけ遅れており変です」）。先回りと追い付きで、歩むあいだも座から大きく遅れない */
    確(`${段}：上司の隊が歩むあいだ、手勢は座から大きく遅れない（歩み出して二秒ののち、座から十五歩のうち）`, 遅れ < 15, `いちばん遅れて ${遅れ.toFixed(0)}歩`);
    /* 北には深い川がある。上司の隊は橋を渡る。手勢も上司の隊が来た道を辿って渡る */
    let 淵に入った = false;
    親.order = '移動'; 親.tx = 親.x; 親.ty = 親.y - 400;
    刻む(8, () => { if (H.terrainAt(手.x, 手.y) === 'deep') 淵に入った = true; });
    刻む(6);
    const 隔 = Math.hypot(手.x - 親.x, 手.y - 親.y);
    確(`${段}：上司の隊が川を渡れば、手勢も渡ってついて来る（止まって六秒ののち、上司の隊から三十歩のうち）`, 隔 < 30 && !淵に入った && 手.y < 親.y + 30, `上司の隊まで ${隔.toFixed(0)}歩`);
    const 向 = 親.陣向き != null ? 親.陣向き : 親.facing;
    確(`${段}：上司の隊が止まれば、手勢も止まり、上司の隊の向きへ向き直る（二十度のうち）`, H.下知の名(手) === '待て' && Math.abs(角(手.facing - 向)) < 20 * Math.PI / 180, `差 ${Math.abs(度(角(手.facing - 向)))}度`);
  }

  console.log('\n── 十一　盤に手勢の旗・名・体力の筋を描かない（上司の隊の印は描く）');
  {
    const { b, 手 } = 野を仕立てる('ugoki11', '十人長');
    const 字 = [];
    const 録 = new Proxy({ canvas: { width: 960, height: 540 } }, { get: (t, p) => {
      if (p in t) return t[p];
      if (p === 'fillText') return (s) => 字.push(String(s));
      if (p === 'measureText') return (s) => ({ width: String(s).length * 10 });
      if (p === 'createLinearGradient' || p === 'createRadialGradient' || p === 'createPattern') return 鈍;
      if (p === 'getImageData' || p === 'createImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4), width: w, height: h });
      if (p === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      return () => {};
    }, set: (t, p, v) => { t[p] = v; return true; } });
    const 描く = () => { 字.length = 0; H.drawBattle(録, b, null, null, { x: 手.x, y: 手.y, s: 1.2 }, 960, 540, 1, false, null, null, null, null); return 字.slice(); };
    const 描いた = 描く();
    確('盤に手勢の名（与平の手勢）を描かない。上司の隊の名は描く', !描いた.some((s) => /与平/.test(s)) && 描いた.includes('将0'), 描いた.join('・'));
    const 元 = 手.手勢; delete 手.手勢; const 対照 = 描く(); 手.手勢 = 元;
    確('（対照）手勢の印を外せば、名を描く（描き方の試しが効いている）', 対照.includes('与平の手勢'));
  }

  console.log('\n── 十二　率いているあいだ、突く・受けるを使うあいだと敵が近いあいだは留まり、静まれば上司の隊に付いて歩む。率いるのをやめれば付く');
  {
    const { b, 手, 態, 回す } = 野を仕立てる('ugoki12', '十人長', { 待つ: true });
    回す(1);
    const 親 = b.corps.find((c) => c.id === 手.parentId);
    const x0 = 手.x, y0 = 手.y;
    const 親x0 = 親.x;
    親.order = '移動'; 親.tx = 親.x - 300; 親.ty = 親.y;
    回す(8, 0, 0, false, () => { H.突く(態); });
    確('率いているあいだ、突くを押し続けていれば、上司の隊が動いても手勢はその場に留まる',
      親x0 - 親.x > H.付き従いの隔 + 1 && Math.hypot(手.x - x0, 手.y - y0) * 尺 < 1 && H.下知の名(手) === '待て',
      `手勢は ${(Math.hypot(手.x - x0, 手.y - y0) * 尺).toFixed(2)}m 動いた・上司の隊は西へ ${((親x0 - 親.x) * 尺).toFixed(1)}m 動いた`);
    /* 受けるを押していれば、静まらない（留まる） */
    const x2 = 手.x;
    態.入.受 = true; 回す(H.静まりの秒 + 2); 態.入.受 = false;
    確('受けるを押しているあいだも留まる', Math.abs(手.x - x2) * 尺 < 1 && !手.率いの静まり, `手勢は ${(Math.abs(手.x - x2) * 尺).toFixed(2)}m 動いた`);
    /* 放して静まれば（静まりの秒ののち）、座に付いて歩む（方向キーで動かしていないので、座ははじめのまま）。与平は手勢の
       うしろに付いて歩む */
    const x3 = 手.x, 我x3 = 態.我.x; let 付いた静 = false;
    回す(H.静まりの秒 + 6, 0, 0, false, () => { if (手.率いの静まり && H.下知の名(手) === '上司の隊に付く') 付いた静 = true; });
    確('方向キーも突く・受けるも放して静まれば、率いていても上司の隊に付いて歩む（与平も付いて歩む）',
      付いた静 && x3 - 手.x > 20 && 我x3 - 態.我.x > 20 * 尺, `手勢は西へ ${((x3 - 手.x) * 尺).toFixed(1)}m・与平は西へ ${(我x3 - 態.我.x).toFixed(1)}m`);
    /* 押せば、すぐ下知に戻る（付いて歩むのをやめる） */
    回す(0.3, 0, -1);
    確('方向キーを押せば、すぐ下知に戻る', H.下知の名(手) !== '上司の隊に付く' && !手.従い);
    回す(0.5);
    /* 盤の視点へ昇る（背中を描かずに盤だけを進める）。率いの刻比が外れ、手勢は上司の隊の元の座へ戻って付く */
    const x1 = 手.x; let 付いた = false;
    for (let k = 0; k < 200; k++) { H.stepBattle(b, 0.05); if (H.下知の名(手) === '上司の隊に付く') 付いた = true; }
    const d1 = Math.hypot(手.x - 親.x, 手.y - 親.y);
    確('率いるのをやめれば（盤の視点）、手勢は上司の隊に付いて歩む', 付いた && x1 - 手.x > 200 && d1 < 40, `手勢は西へ ${(x1 - 手.x).toFixed(0)}歩・上司の隊まで ${d1.toFixed(0)}歩`);
  }

  {
    /* 遊ぶ人の申し出：「山に部隊がいる時だと、カーソルをさわらないことによる追従機能がなくなってしまいます。他にも同様のバグが
       あるかもしれないので、検証して修正してください」。もとは敵の組の芯が六十歩のうちにいれば静まらず、山に陣取った敵やそばを
       通る敵がいるだけで、槍を合わせてもいないのに付いて歩まなかった。いまは兵と兵とが間近（hitori/senaka.js 敵の間近）かで見る */
    const { b, 手, 回す } = 野を仕立てる('ugoki12b', '十人長', { 待つ: true, 敵前: 45, 槍: true });
    回す(1);
    const 親 = b.corps.find((c) => c.id === 手.parentId);
    const 敵 = b.corps.find((c) => c.side !== 手.side);
    let 近 = 1e9; for (const e of 敵.squads) for (const q of 手.squads) 近 = Math.min(近, Math.hypot(e.x - q.x, e.y - q.y));
    const x0 = 手.x; 親.order = '移動'; 親.tx = 親.x - 300; 親.ty = 親.y;
    回す(H.静まりの秒 + 4);
    確(`敵の組がそばにいても（芯まで${Math.round(近)}歩）、兵が間近（${H.敵の間近}m のうち）でなければ、手を離して静まれば上司の隊に付いて歩む`,
      近 < 60 && 手.率いの静まり && (x0 - 手.x) * 尺 > 3, `手勢は西へ ${((x0 - 手.x) * 尺).toFixed(1)}m`);
  }
  {
    /* 槍を合わせたのち一歩下がって手を離しても、敵の兵が間近にいるあいだは静まらず、敵前から歩み去らない */
    種 = 0x51A9;
    const { b, 手, 回す } = 野を仕立てる('ugoki12c', '十人長', { 敵前: 75, 敵数: 100, 槍: true, 待つ: true });
    回す(1);
    let 詰刻 = null;
    for (let i = 1; i <= 20 * 60 && 詰刻 == null; i++) { 回す(1 / 60, 0, -1); if (手.詰まり && 手.詰まり.数 > 0) 詰刻 = i / 60; }
    回す(0.3, 0, 1);
    const 親 = b.corps.find((c) => c.id === 手.parentId), x0 = 手.x, y0 = 手.y;
    親.order = '移動'; 親.tx = 親.x - 300; 親.ty = 親.y;
    回す(H.静まりの秒 + 3);
    確(`槍を合わせたのち一歩下がって手を離しても、敵の兵が間近（${H.敵の間近}m のうち）にいれば静まらず、上司の隊が動いても敵前に留まる`,
      詰刻 != null && !手.率いの静まり && Math.hypot(手.x - x0, 手.y - y0) * 尺 < 1, `詰まったのは${詰刻 && 詰刻.toFixed(1)}秒・手勢は ${(Math.hypot(手.x - x0, 手.y - y0) * 尺).toFixed(2)}m 動いた`);
  }
  {
    /* 右へ三秒動かして放す。静まれば、放した所の構え（上司の隊の中での右へのずれ）のまま、上司の隊に付いて歩む。上司の隊が
       止まっていれば、放した所に留まる（座へ戻る歩みをしない） */
    const { b, 手, 回す } = 野を仕立てる('ugoki12d', '十人長', { 待つ: true });
    回す(1);
    const 親 = b.corps.find((c) => c.id === 手.parentId);
    const ずれ = () => { const 向 = 親.陣向き != null ? 親.陣向き : 親.facing, fx = Math.cos(向), fy = Math.sin(向);
      const 元x = 親.席x != null ? 親.席x : 親.x, 元y = 親.席y != null ? 親.席y : 親.y, dx = 手.x - 元x, dy = 手.y - 元y; return { 前: dx * fx + dy * fy, 横: -dx * fy + dy * fx }; };
    const ず0 = ずれ();
    回す(3, 1, 0); 回す(0.5);
    const ず1 = ずれ(), x1 = 手.x, y1 = 手.y;
    回す(H.静まりの秒 + 2);
    確('上司の隊が止まっていれば、静まっても放した所に留まる（座へ戻る歩みをしない）', Math.hypot(手.x - x1, 手.y - y1) * 尺 < 1 && Math.hypot(ず1.前 - ず0.前, ず1.横 - ず0.横) > 8,
      `放した所から ${(Math.hypot(手.x - x1, 手.y - y1) * 尺).toFixed(2)}m・はじめの座から ${(Math.hypot(ず1.前 - ず0.前, ず1.横 - ず0.横) * 尺).toFixed(1)}m`);
    親.order = '移動'; 親.tx = 親.x - 300; 親.ty = 親.y;
    回す(8);
    const ず2 = ずれ();
    確('上司の隊が動けば、放した所の構えのまま付いて歩む（上司の隊の中でのずれの変わりが十五歩のうち。十 と同じ）', Math.hypot(ず2.前 - ず1.前, ず2.横 - ず1.横) < 15 && (x1 - 親.x) * 尺 > 8,
      `ずれの変わり ${(Math.hypot(ず2.前 - ず1.前, ず2.横 - ず1.横) * 尺).toFixed(1)}m・上司の隊は西へ ${((x1 - 親.x) * 尺).toFixed(0)}m`);
  }
  {
    /* 右へ三秒動かしたまま盤の視点へ昇る（背中を描かずに盤だけを進める）。持ち場のうちなら、その所の構えのまま付く */
    const { b, 手, 回す } = 野を仕立てる('ugoki12e', '十人長', { 待つ: true });
    回す(1);
    const 親 = b.corps.find((c) => c.id === 手.parentId);
    回す(3, 1, 0);
    const x1 = 手.x, y1 = 手.y;
    let 最大 = 0;
    for (let k = 0; k < 40; k++) { H.stepBattle(b, 0.05); 最大 = Math.max(最大, Math.hypot(手.x - x1, 手.y - y1)); }
    確('率いるのをやめた刻（盤の視点）、持ち場のうちなら、その所を座とする（はじめの座へ戻る歩みを盤で見せない）', 最大 * 尺 < 2,
      `盤の二秒で ${(最大 * 尺).toFixed(2)}m しか動かない`);
    void 親;
  }
  {
    /* 盤の視点：座から遠ければ（遠い追い付きの隔より）速く追う */
    const { b, 手 } = 野を仕立てる('ugoki12c', '十人長', { 待つ: true });
    const 親 = b.corps.find((c) => c.id === 手.parentId);
    for (let k = 0; k < 20; k++) H.stepBattle(b, 0.05);
    const dx = 80; 手.x += dx; for (const q of 手.squads) q.x += dx;
    let 倍 = null; H.stepBattle(b, 0.05); 倍 = 手.追い付き;
    確(`盤の視点で座から遠く離れていれば（${H.遠い追い付きの隔}歩より）、${H.遠い追い付きの倍}倍の足で追う`, 倍 === H.遠い追い付きの倍, `追い付き ${倍}`);
    for (let k = 0; k < 60; k++) H.stepBattle(b, 0.05);
    const 向 = 親.陣向き != null ? 親.陣向き : 親.facing, fx = Math.cos(向), fy = Math.sin(向), 座 = 手.親の座;
    const 元x = 親.席x != null ? 親.席x : 親.x, 元y = 親.席y != null ? 親.席y : 親.y;
    const d = Math.hypot(元x + fx * 座.前 - fy * 座.横 - 手.x, 元y + fy * 座.前 + fx * 座.横 - 手.y);
    確('盤の三秒のうちに座へ戻る（十歩のうち）', d < 10, `座まで ${d.toFixed(0)}歩`);
  }

  console.log('\n── 十二の二　手勢の兵が倒した敵は、隊長の勲功に入る（盤の斬り合いの損も数える。六人で一）');
  {
    const { b, 手 } = 野を仕立てる('ugoki12f', '十人長', { 待つ: true });
    const 敵 = b.corps.find((c) => c.side !== 手.side), 味方 = b.corps.find((c) => c.id === 手.parentId);
    const 前 = 手.討ち数 || 0;
    H.applyDamage(b, 敵, 敵.squads[0], 2.5, 1, 60, 手, 手.squads[0]);
    H.applyDamage(b, 敵, 敵.squads[0], 4, 1, 60, 味方, 味方.squads[0]);
    確('盤の斬り合いで手勢が与えた損は、手勢の討ち取りに数える（上司の隊が与えた損は数えない）', Math.abs((手.討ち数 || 0) - 前 - 2.5) < 1e-6, `手勢の討ち数 ${(手.討ち数 || 0).toFixed(1)}`);
    const f = {};
    const r1 = H.討ち取りの勲功(f, { 雑兵: 3, 侍: 0, 首: [], 手勢の倒し: 13 });
    確('討ち取りの勲功：雑兵三で一、手勢の討ち取り十三で二（端の一は次の戦へ）', r1.勲功 === 3 && r1.手勢の功 === 2 && f.手勢の討ちの端 === 1, `勲功 ${r1.勲功}・端 ${f.手勢の討ちの端}`);
    const r2 = H.討ち取りの勲功(f, { 雑兵: 0, 侍: 0, 首: [], 手勢の倒し: 5 });
    確('端は次の戦へ持ち越す（一と五で六、勲功一）', r2.勲功 === 1 && f.手勢の討ちの端 === 0);
    確('記の内訳に手勢の討ち取りを添える', /手勢の討ち取り13（勲功2）/.test(H.内訳の文(r1)), H.内訳の文(r1));
  }

  console.log('\n── 十二の三　手勢の討ち取りの知らせ（与平の討ち取りと分けて出し、勲功の数えを添える）');
  {
    /* 遊ぶ人の申し出：「自分の部隊のメンバーが敵を討ち取った時もなにか出して欲しいです。勲功には数えられていますよね？主人公の
       討ち取り、勲功なのか、メンバーのものなのかわかるようにアナウンスしてほしいです」。手勢の兵が討つ（与平に加勢した兵と
       同じく、討ち手は手勢の隊・与平の討ち取りには数えない） */
    const { b, 手, 態, 回す } = 野を仕立てる('ugoki12g', '十人長', { 待つ: true });
    const 敵 = b.corps.find((c) => c.side !== 手.side);
    const 討つ = (n) => { for (let k = 0; k < n; k++) H.兵を討つ(b, 敵.squads[0], null, { 隊: 手, 組: 手.squads[0], 武勇: 60, 数えぬ: true }); };
    const 新しい = (番0) => 態.知らせ.filter((o) => o.番 > 番0);
    回す(0.5);
    let 番0 = 態.知らせ番; const 勲0 = 態.我.勲;
    討つ(1); 回す(1 / 60);
    let 知 = 新しい(番0);
    確('手勢の兵が一人討てば「手勢の討ち取り」と出る（縁の色を分ける種 tezei。六人で勲功一の、あと五人）',
      知.length === 1 && 知[0].文 === '手勢の討ち取り' && 知[0].種 === 'tezei' && 知[0].副 === '六人で勲功一・あと5人' && 態.我.勲 === 勲0,
      知.map((o) => `${o.文}／${o.副}／${o.種}`).join(' ・ '));
    番0 = 態.知らせ番;
    討つ(1); 回す(0.2); 討つ(2); 回す(0.2);
    const 間のうち = 新しい(番0).length;
    回す(H.手勢の知らせの間);
    知 = 新しい(番0);
    確(`続けて討てば、${H.手勢の知らせの間}秒のうちの討ち取りを一つの知らせにまとめる（三人）`, 間のうち === 0 && 知.length === 1 && 知[0].文 === '手勢の討ち取り 3人' && 知[0].副 === '六人で勲功一・あと2人',
      `間のうちに ${間のうち}・${知.map((o) => `${o.文}／${o.副}`).join(' ・ ')}`);
    番0 = 態.知らせ番;
    討つ(2); 回す(H.手勢の知らせの間 + 0.1);
    知 = 新しい(番0);
    確('六人に届いた討ち取りには「勲功 +1」と出る', 知.length === 1 && 知[0].文 === '手勢の討ち取り 2人' && 知[0].副 === '勲功 +1' && H.手勢の倒し(態) === 6,
      `${知.map((o) => `${o.文}／${o.副}`).join(' ・ ')}・手勢の討ち取り ${H.手勢の倒し(態)}`);
    /* 盤の視点のあいだ（背中越しを描かない）に討った者は、背中越しへ戻っても知らせない（名札の数と勲功には入る） */
    番0 = 態.知らせ番;
    討つ(1); for (let k = 0; k < 20; k++) H.stepBattle(b, 0.05);
    回す(H.手勢の知らせの間 + 0.5);
    確('盤の視点のあいだに討った者は、背中越しへ戻っても知らせない（手勢の討ち取りの数には入る）', 新しい(番0).length === 0 && H.手勢の倒し(態) === 7,
      `知らせ ${新しい(番0).length}・手勢の討ち取り ${H.手勢の倒し(態)}`);
    /* 前の戦から持ち越した端（風雲の 手勢の討ちの端）も数える */
    態.備え.手勢の討ちの端 = 3; 番0 = 態.知らせ番;
    討つ(1); 回す(1 / 60);
    知 = 新しい(番0);
    確('前の戦から持ち越した端も数える（端三と八人で十一、あと一人）', 知.length === 1 && 知[0].副 === '六人で勲功一・あと1人', 知.map((o) => o.副).join(' ・ '));
    /* 与平が討たれたのちは、手勢が討っても知らせない */
    態.我.倒 = 態.t; 番0 = 態.知らせ番;
    討つ(1); 回す(H.手勢の知らせの間 + 0.5);
    確('与平が討たれたのちは、手勢の討ち取りを知らせない', 新しい(番0).every((o) => o.種 !== 'tezei'));
  }

  console.log('\n── 十三　統率は足取りを変えず、戦いの中の下知の通りで表す（統率二十と八十を比べる）');
  {
    /* 遊ぶ人の申し出：「指示が行き届かない感じはいいのですが…移動中もスピードが出ずに他の隊から出遅れたり、左右にフラフラ
       して動きが悪すぎたりします。統率20だからだとは思いますが、もう少し別の部分で統率が低いことをあらわしてください。
       移動に苦労すると面白みがかけます」 */
    const 効20 = H.統率の効き(20), 効50 = H.統率の効き(50), 効80 = H.統率の効き(80), 近 = (a, z) => Math.abs(a - z) < 1e-9;
    確('統率の効き：足取り（歩み出し〇秒・回り一倍・乱れ一倍・駆けの遅れ〇）はどの統率でも同じ',
      [効20, 効50, 効80, H.統率の効き(5)].every((e) => e.歩み出し === 0 && e.回り === 1 && e.乱れ === 1 && e.駆けの遅れ === 0));
    確('統率の効き：突きの揃い五・七・九割、突きのばらつき〇.四・〇.二・〇.一秒、受けの構え〇.五・〇.二五・〇.一秒（整えば受け止める）',
      近(効20.揃い, 0.5) && 近(効50.揃い, 0.7) && 近(効80.揃い, 0.9) && 近(効20.突きのばらつき, 0.4) && 近(効50.突きのばらつき, 0.2) && 近(効80.突きのばらつき, 0.1)
      && 近(効20.受けの構え, 0.5) && 近(効50.受けの構え, 0.25) && 近(効80.受けの構え, 0.1) && 効20.受け === undefined);
    確('二十より下・八十より上は端の値のまま、あいだは真っすぐにつなぐ', 近(H.統率の効き(5).揃い, 0.5) && 近(H.統率の効き(99).揃い, 0.9) && 近(H.統率の効き(35).揃い, 0.6));
    確('実効の統率は、与平と手勢の低いほうに寄せる（二十と五十なら三十・八十と二十なら四十）', H.実効の統率(20, 50) === 30 && H.実効の統率(80, 20) === 40 && H.実効の統率(50, 50) === 50);
    const 低い = 野を仕立てる('ugoki13a', '十人長', { 統率: 20, 手勢の統率: 20 }), 高い = 野を仕立てる('ugoki13b', '十人長', { 統率: 80, 手勢の統率: 80 });
    確('手勢に実効の統率が据わる', 低い.手.統率 === 20 && 高い.手.統率 === 80 && 高い.手.与平の統率 === 80 && 高い.手.手勢の統率 === 80);
    /* 押してから歩み出す（下知が通る）まで */
    const 歩み出し = (場) => { 場.回す(落ち着き); let 出 = null; 場.回す(2, 0, -1, false, (i) => { if (出 == null && 場.手.order === '移動') 出 = i / 60; }); return 出; };
    const 出20 = 歩み出し(低い), 出80 = 歩み出し(高い);
    確('統率二十でも八十でも、押せばすぐ下知が通る（歩み出す）', 出20 != null && 出80 != null && 出20 <= 0.05 && 出80 <= 0.05, `二十 ${出20 && 出20.toFixed(2)}秒・八十 ${出80 && 出80.toFixed(2)}秒`);
    /* 右を向くまで（一秒押して、何度回ったか） */
    const 回る = (場) => { 場.回す(1.5); const f0 = 場.手.facing; 場.回す(1, 1, 0); return Math.abs(角(場.手.facing - f0)); };
    const 回20 = 回る(低い), 回80 = 回る(高い);
    確('向き直りの速さは統率で変わらない', Math.abs(回20 - 回80) < 0.1, `一秒で 二十 ${度(回20)}度・八十 ${度(回80)}度`);
    /* 列の前後の乱れ（十人長の手勢は一列。兵の、手勢の向きに沿った前後の位置の、いちばん前といちばんうしろの隔たり） */
    const 列の乱れ = (場) => { const f = 場.手.facing, fx = Math.cos(f), fy = Math.sin(f); let 前 = -1e9, 後 = 1e9;
      for (const q of 場.手.squads) { const v = H.組の見た目(q); if (!v) continue; for (let k = 0; k < Math.min(50, Math.round(q.men)); k++) if (v.生[k]) { const a = v.sx[k] * fx + v.sy[k] * fy; 前 = Math.max(前, a); 後 = Math.min(後, a); } }
      return 前 - 後; };
    const 乱れ = (統) => { const 場 = 野を仕立てる('ugoki13d', '十人長', { 統率: 統, 手勢の統率: 統 }); 場.回す(落ち着き); let 和 = 0, n = 0;
      場.回す(4, 0, -1, false, (i) => { if (i < 90) return; 和 += 列の乱れ(場); n++; }); return 和 / Math.max(1, n); };
    const 散20 = 乱れ(20), 散80 = 乱れ(80);
    確('歩くときの兵の列の乱れは統率で変わらない（ふらつかない）', Math.abs(散20 - 散80) < 0.3, `列の前後の乱れの均し 二十 ${(散20 * 尺).toFixed(2)}m・八十 ${(散80 * 尺).toFixed(2)}m`);
    const 遅れ = (統) => { const 場 = 野を仕立てる('ugoki13e', '十人長', { 統率: 統, 手勢の統率: 統 }); 場.回す(落ち着き); 場.回す(1.5, 0, -1);
      let 最 = 0; 場.回す(2.5, 0, -1, true, (i) => { if (i >= 60) 最 = Math.max(最, 列の乱れ(場)); }); return 最; };
    const 遅20 = 遅れ(20), 遅80 = 遅れ(80);
    確('駆け足でも、統率で遅れる兵は出ない', Math.abs(遅20 - 遅80) < 0.5, `駆けるあいだの列の前後の乱れ 二十 ${(遅20 * 尺).toFixed(1)}m・八十 ${(遅80 * 尺).toFixed(1)}m`);
    /* 突く（全体）で揃って突く兵と、突き出しのばらつき（敵の前で） */
    const 突き = (統) => { 種 = 0x31C7; const 場 = 野を仕立てる('ugoki13c', '十人長', { 敵前: 75, 敵数: 100, 槍: true, 待つ: true, 統率: 統, 手勢の統率: 統 });
      場.回す(1); for (let i = 0; i < 20 * 60 && !(場.手.詰まり && 場.手.詰まり.数 >= 3); i++) 場.回す(1 / 60, 0, -1);
      場.回す(0.5); let 和 = 0, n = 0, 幅和 = 0, 幅n = 0;
      for (let k = 0; k < 8; k++) {
        H.突く(場.態); 場.回す(1 / 60);
        const 組み = 場.態.総突き && 場.態.総突き.組み;
        if (組み) { 和 += 組み.length; n++; if (組み.length >= 2) { const 当 = 組み.map((x) => x.当); 幅和 += Math.max(...当) - Math.min(...当); 幅n++; } }
        場.回す(0.7);
      }
      return { 揃: 和 / Math.max(1, n), 幅: 幅和 / Math.max(1, 幅n) }; };
    const 突20 = 突き(20), 突80 = 突き(80);
    確('統率が低いほど、突く（全体）で揃って突く兵が少ない', 突20.揃 < 突80.揃 * 0.75 && 突80.揃 > 0, `一度の突きで突いた兵の均し 二十 ${突20.揃.toFixed(1)}人・八十 ${突80.揃.toFixed(1)}人`);
    確('統率が低いほど、突き出しがばらばらになる', 突20.幅 > 突80.幅 + 0.08, `突き出しの幅の均し 二十 ${突20.幅.toFixed(2)}秒・八十 ${突80.幅.toFixed(2)}秒`);
  }

  console.log('\n── 十四　川：率いる手勢も、上司の隊について橋を渡り、方向キーで押せば淵へ入って渡る（盤の刻みが細かくても）');
  {
    /* 野は 野を仕立てる と同じ（北に川、橋は上司の隊の西）。上司の隊は橋の東の袂の近くに据え、北の川の向こうへの道を引く。
       背中越しは三十コマの端末と同じく、一コマ三十分の一秒で盤を微速で刻む（盤の一刻みは〇.〇〇一四秒ほど） */
    const 川の野 = (上司のx) => {
      種 = 0x7E2A;
      H.setBattleMap(null); H.setFieldSeed('fuun', 'tezei'); H.layoutField(7000, 6);
      const W = H.FIELD.w, Hh = H.FIELD.h;
      const P = [H.makeCorps('P', 将(0, true), 0, 1200, 75, 75, 上司のx == null ? W * 0.5 : 上司のx, Hh * 0.7, -Math.PI / 2, '#2F5D8C')];
      const E = [H.makeCorps('E', 将(10, true), 0, 900, 75, 75, W * 0.5, Hh * 0.15, Math.PI / 2, '#B0483C')];
      for (const c of [...P, ...E]) { c.formation = '横陣'; H.placeSquads(c, true); }
      const b = H.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 'fight'; b.dusk = 99999;
      const 手 = H.手勢を組む(b, 'g0', { 手勢: H.手勢の数['五人長'], 名: '与平', 武勇: 45, 統率: 80, 手勢の統率: 80 });
      const 親 = b.corps.find((c) => c.id === 'g0');
      for (const c of b.corps) { c.auto = false; c.order = '待機'; c.tx = c.x; c.ty = c.y; } b.aiClock = 1e9;
      for (let k = 0; k < 30; k++) { b.t += 0.02; H.新絵状態を進める(b, 0, null); }
      const 態 = H.背中を始める(b, 手.id, '足軽', null, { 体力: 100, 武勇: 45, 風雲: true, 段: '五人長', 首の勲功: H.首の勲功 });
      const sp = H.背中の速さ / H.fieldScale();
      let 今 = 1;
      const 回す = (秒, jx = 0, jy = 0, 毎 = null) => { const n = Math.round(秒 * 30); for (let i = 0; i < n; i++) { 態.入.jx = jx; 態.入.jy = jy; 態.入.駆 = false; H.stepBattle(b, sp / 30); 今 += 1 / 30; H.背中を描く(筆, b, 態, 960, 540, 1, 今, false); if (毎) 毎(i + 1); } };
      const 北へ = () => { const 道 = H.野を行く道(親.x, 親.y, 親.x, 親.y - 600); 親.wp = 道; 親.order = '移動'; 親.tx = 道[0].x; 親.ty = 道[0].y; };
      const 我 = () => ({ x: 態.我.x / 尺, y: -態.我.z / 尺 });
      return { b, 手, 親, 態, 回す, 北へ, 我 };
    };
    const 北岸か = (p) => p.y < H.RIVER.top + 60;           // 川の北の岸（川は東西に流れ、うねりは六十歩より小さい所）
    {
      const 場 = 川の野(2020);
      場.北へ();
      let 手の淵 = false, 我の淵 = false;
      場.回す(220, 0, 0, () => { if (H.terrainAt(場.手.x, 場.手.y) === 'deep') 手の淵 = true; const g = 場.我(); if (H.terrainAt(g.x, g.y) === 'deep') 我の淵 = true; });
      確('背中越しで方向キーを放して静まると、五人長の手勢は上司の隊について橋を渡る（淵に入らない）', 北岸か(場.親) && 北岸か(場.手) && !手の淵,
        `二百二十秒ののち 上司の隊(${場.親.x.toFixed(0)},${場.親.y.toFixed(0)}) 手勢(${場.手.x.toFixed(0)},${場.手.y.toFixed(0)} ${H.terrainAt(場.手.x, 場.手.y)}) 淵に ${手の淵 ? '入った' : '入らない'}`);
      確('与平も手勢について橋を渡る（淵に入らない）', 北岸か(場.我()) && !我の淵, `与平(${場.我().x.toFixed(0)},${場.我().y.toFixed(0)})`);
    }
    {
      const 場 = 川の野(null);
      let 縁刻 = null, 入刻 = null, 刻 = 0; const 跡 = [];
      場.回す(80, 0, -1, () => {
        刻 += 1 / 30; 跡.push({ t: 刻, y: 場.手.y, 地: H.terrainAt(場.手.x, 場.手.y) });
        if (縁刻 == null && (場.手.水際 || 0) > 0) 縁刻 = 刻;
        if (入刻 == null && H.terrainAt(場.手.x, 場.手.y) === 'deep') 入刻 = 刻;
      });
      const 足 = (t0, t1) => { const a = 跡.find((p) => p.t >= t0), z = 跡.find((p) => p.t >= t1); return a && z ? (a.y - z.y) / (t1 - t0) : 0; };
      const 野の足 = 足(10, 30), 淵の足 = 入刻 != null ? 足(入刻 + 5, Math.min(入刻 + 30, 79)) : 0, g = 場.我();
      確('背中越しで方向キーを淵へ押し続けると、手勢は水際に着いてから実の一秒のうちに淵へ入る', 縁刻 != null && 入刻 != null && 入刻 - 縁刻 < 1.0,
        `水際に着いた ${縁刻 == null ? '-' : 縁刻.toFixed(1)}秒・淵に入った ${入刻 == null ? '-' : 入刻.toFixed(1)}秒`);
      確('淵では、与平が一人で渡るときと同じく、ふだんの足の四分の一ほどで渡ってゆく（〇.二より速く、〇.三五より遅い）', 野の足 > 0 && 淵の足 / 野の足 > 0.2 && 淵の足 / 野の足 < 0.35,
        `野で 毎秒${野の足.toFixed(2)}歩・淵で 毎秒${淵の足.toFixed(2)}歩（${(淵の足 / Math.max(1e-9, 野の足)).toFixed(2)}倍）`);
      確('与平も手勢のうしろについて水に入る', H.terrainAt(g.x, g.y) === 'deep', `与平(${g.x.toFixed(0)},${g.y.toFixed(0)} ${H.terrainAt(g.x, g.y)})`);
    }
    {
      /* 盤の視点（率いていない）。盤の微速の一コマ（〇.〇〇二秒）で刻む */
      種 = 0x2C07;
      H.setBattleMap(null); H.setFieldSeed('fuun', 'tezei'); H.layoutField(7000, 6);
      const W = H.FIELD.w, Hh = H.FIELD.h;
      const P = [H.makeCorps('P', 将(0, true), 0, 1200, 75, 75, W * 0.5, Hh * 0.7, -Math.PI / 2, '#2F5D8C')];
      const E = [H.makeCorps('E', 将(10, true), 0, 900, 75, 75, W * 0.5, Hh * 0.15, Math.PI / 2, '#B0483C')];
      for (const c of [...P, ...E]) { c.formation = '横陣'; H.placeSquads(c, true); }
      const b = H.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 'fight'; b.dusk = 99999;
      const 手 = H.手勢を組む(b, 'g0', { 手勢: H.手勢の数['五人長'], 名: '与平', 武勇: 45, 統率: 20 });
      const 親 = b.corps.find((c) => c.id === 'g0');
      for (const c of b.corps) { c.auto = false; c.order = '待機'; c.tx = c.x; c.ty = c.y; } b.aiClock = 1e9;
      const 道 = H.野を行く道(親.x, 親.y, 親.x, 親.y - 600); 親.wp = 道; 親.order = '移動'; 親.tx = 道[0].x; 親.ty = 道[0].y;
      let 淵 = false;
      for (let k = 0; k < Math.round(25 / 0.002); k++) { H.stepBattle(b, 0.002); if (H.terrainAt(手.x, 手.y) === 'deep') 淵 = true; }
      const 隔 = Math.hypot(手.x - 親.x, 手.y - 親.y);
      確('盤の視点で盤の微速（一刻み〇.〇〇二秒）でも、五人長の手勢は上司の隊について橋を渡る（淵に入らない）', 北岸か(親) && 北岸か(手) && 隔 < 40 && !淵,
        `二十五秒ののち 上司の隊(${親.x.toFixed(0)},${親.y.toFixed(0)}) 手勢(${手.x.toFixed(0)},${手.y.toFixed(0)}) 上司の隊まで ${隔.toFixed(0)}歩`);
    }
  }

  console.log('\n── 十五　率いるとき、手勢のうしろの与平は届かない槍を突かず、敵が届きに来るまで槍を立てて控える');
  for (const 段 of ['五人長', '十人長', '五十人長']) {
    種 = 0x51A9;
    const 場 = 野を仕立てる('ugoki15', 段, { 敵前: 75, 敵数: 100, 槍: true, 待つ: true });
    const { b, 手, 態, 回す } = 場;
    const 我 = 態.我, 騎 = !!態.騎;
    const 敵ら = () => H.眺めを集める(b, { x: 手.x, y: 手.y }, 80).兵.filter((p) => p.側 === 'E');
    const 近い敵 = () => 敵ら().reduce((m, e) => Math.min(m, Math.hypot(e.x - 我.x, e.z - 我.z)), 1e9);
    回す(1);
    /* 寄るあいだ：敵が八m のうちでも、構えを解く間（四.二m）より遠ければ、槍を立てて控える（構えない） */
    let 見た = 0, 構えた = 0;
    for (let i = 1; i <= 20 * 60 && !(手.詰まり && 手.詰まり.数 >= 2); i++) {
      回す(1 / 60, 0, -1);
      if (i % 6) continue;
      const d = 近い敵(); if (d > H.構えを解く間 + 0.1 && d < 7.8) { 見た++; if (H.与平の絵(態).働 === '構') 構えた++; }
    }
    if (!騎) 確(`${段}：寄るあいだ、敵が四.二m より遠ければ、与平は槍を立てて控える（構えない）`, 見た > 0 && 構えた === 0, `敵が四.三〜七.八m のコマ ${見た}・構えた ${構えた}`);
    回す(1.5);                                                                   // 放して、槍の間合いで落ち着く
    while (態.t - 我.突始 < 0.6 || 我.気 < 1) 回す(1 / 60);
    const 前に = 我.前に届く, d = 近い敵(), 押した = H.突く(態), 総 = !!態.総突き, 撃 = 我.撃;
    let 伸びた = 0;
    回す(0.45, 0, 0, false, () => { const g = H.与平の絵(態); if (g && g.伸 > 0) 伸びた++; });
    /* 突く（全体）：手勢の兵はいつも突く。与平は、前の届き（三.五m）に敵がいるときだけ自らも突く（空を突かない） */
    確(`${段}：突く（全体）で手勢の兵は突き、与平は前の届きに敵がいるときだけ自らも突く（届かなければ突き出す絵にならない）`,
      押した && 総 && (前に ? !!撃 && 伸びた > 0 : 撃 == null && 伸びた === 0), `いちばん近い敵まで ${d.toFixed(1)}m・前に届く ${前に}・突き出した絵のコマ ${伸びた}`);
    if (騎) 確(`${段}（馬上・手勢の列のうしろ）：前の届きに敵はいない（空を突かない側を確かめた）`, !前に, `いちばん近い敵まで ${d.toFixed(1)}m`);
    /* 敵の兵が前の届きのうちにいれば、これまでどおり自らも突く（与平を敵の前の二.五m に据えて確かめる） */
    const e = 敵ら().filter((p) => !p.本陣).sort((a, z) => Math.hypot(a.x - 我.x, a.z - 我.z) - Math.hypot(z.x - 我.x, z.z - 我.z))[0];
    if (e && !騎) {
      while (態.t - 我.突始 < 0.6) 回す(1 / 60);
      我.x = e.x - 我.fx * 2.5; 我.z = e.z - 我.fz * 2.5; 回す(1 / 60);
      const 前に2 = 我.前に届く, 押した2 = H.突く(態);
      確(`${段}：前の届きのうちに敵の兵がいれば、与平も自ら突く`, 前に2 && 押した2 && !!我.撃 && 我.空突き !== 我.突始, `前に届く ${前に2}`);
    }
  }

  console.log('\n── 十六　一騎駆け：一分。同じ釦をもう一度押せばいつでも戻り、手勢が駆け寄って与平の前に陣を組む');
  {
    /* 遊ぶ人の申し出：「一騎駆ですが、時間を1分にしましょう。そのうえで、いつでも戻れるようにしたいです」「ボタンが増えるのは
       嫌なので、ボタンを増やさずに」。答え：同じ釦をもう一度押す */
    const { 手, 態, 回す, 兵の芯, 我の所, 隔m } = 野を仕立てる('ugoki16', '十人長');
    回す(2);
    確('一騎駆けの秒は一分', H.一騎駆けの秒 === 60);
    確('一騎駆けを始める', H.一騎駆け(態) === true && !H.率いている(態) && H.一騎駆けの残り(態) === 60);
    回す(4, 1, 0);                                                   // 与平だけが右へ駆ける（手勢は上司の隊に付く）
    const 離れ = 隔m(我の所(), 兵の芯());
    確('一騎駆けのあいだ、与平は手勢を離れて自分で動く', 離れ > 5, `手勢の兵の芯から${離れ.toFixed(1)}m`);
    const 残 = H.一騎駆けの残り(態);
    確('同じ釦（一騎駆けを終える）を押せば、時を待たずにすぐ戻る', H.一騎駆けを終える(態) === true && !態.一騎 && H.率いている(態) && 残 > 50, `残り${残}秒で戻した`);
    確('戻れば、手勢は駆け足で与平のもとへ寄る（集まれ）', !!態.集まり && H.下知の名(手) === '集まれ');
    { const 前 = 我の所(); 回す(0.5, 0, -1);
      確('戻ったその場から、方向キーで与平が動く（手勢のうしろへ自ら戻るのを待たない）', 隔m(前, 我の所()) > 0.3, `半秒で${隔m(前, 我の所()).toFixed(2)}m`); }
    let 着 = null; const 我0 = 我の所();
    回す(H.集まりの限り + 1, 0, 0, false, (i) => { if (着 == null && !態.集まり) 着 = i / 60; });
    確(`手勢は与平のもとに陣を組み終える（集まりの限り${H.集まりの限り}秒のうち）`, 着 != null && 着 < 10, `${着 && 着.toFixed(2)}秒`);
    /* 時が過ぎても同じく戻る */
    回す(1); H.一騎駆け(態); 態.一騎.限 = 態.t + 0.5; 回す(1, 1, 0);
    確('一騎駆けの時が過ぎれば、同じく手勢が駆け寄る', !態.一騎 && H.率いている(態) && (!!態.集まり || H.下知の名(手) !== '待て'));
    /* 戻って陣を組めば、与平は手勢のいちばん後ろの兵のうしろに立つ */
    回す(4);
    { const fx = Math.cos(手.facing), fy = Math.sin(手.facing), 我 = 我の所(), 芯 = 兵の芯(), 前 = ((芯.x - 我.x) * fx + (芯.y - 我.y) * fy) * 尺;
      確('戻って陣を組めば、手勢は与平の前にいる', 前 > 1 && 前 < 12, `兵の芯は与平の${前.toFixed(1)}m 前・与平は${隔m(我0, 我).toFixed(1)}m 動いた`); }
  }

  console.log('\n── 十七　兵科（百人長から。上司の隊のその兵科の組から分け、持ち場は陣形のその兵科の置き場。弓・鉄砲は放て、騎馬は駆けよ）');
  {
    /* 遊ぶ人の申し出：「ここからは兵科を選べるようにしたいですが、○人隊と、大名における布陣で騎馬や弓の場所が決まっていて、
       そことの整合が取れないように思いますので、何かいい方法がないか検討して提案してください」。答え：「Aでいきましょうか」 */
    const 兵数 = (c) => c.squads.reduce((a, q) => a + Math.max(0, q.men), 0);
    const 所を量る = (b, 手) => {
      const 親 = b.corps.find((c) => c.id === 'g0'), 向 = 親.陣向き != null ? 親.陣向き : 親.facing, fx = Math.cos(向), fy = Math.sin(向);
      const 前後 = (x, y) => (x - 親.x) * fx + (y - 親.y) * fy, 左右 = (x, y) => -(x - 親.x) * fy + (y - 親.y) * fx;
      const 上 = 親.squads.filter((q) => q.men > 0).map((q) => 前後(q.x, q.y));
      const 円 = H.持ち場の円を量る(親);
      return { 前後: 前後(手.x, 手.y), 左右: 左右(手.x, 手.y), 上司の後: Math.min(...上), 上司の前: Math.max(...上), 円内: Math.hypot(手.x - 円.x, 手.y - 円.y) <= 円.r };
    };
    const 野ら = {};
    for (const 兵科 of ['yari', 'yumi', 'teppo', 'kiba']) {
      種 = 0x2B17;
      const 場 = 野を仕立てる('heika', '百人長', { 兵科, 待つ: true });
      野ら[兵科] = 場;
      const 所 = 所を量る(場.b, 場.手);
      確(`${H.兵科の名[兵科]}：手勢百人はみな${H.兵科の名[兵科]}の組（上司の隊のその兵科の組から分け、足りなければ槍組を替える）`,
        Math.round(兵数(場.手)) === 100 && 場.手.squads.every((q) => q.type === 兵科) && 場.手.兵科 === 兵科, 場.手.squads.map((q) => `${q.type}${Math.round(q.men)}`).join('・'));
      const 置き場 = 兵科 === 'yari' ? 所.前後 > 所.上司の前 : 兵科 === 'kiba' ? 所.左右 > 20 && 所.前後 < 所.上司の前 && 所.前後 > 所.上司の後 - 20 : 所.前後 < 所.上司の後;
      確(`${H.兵科の名[兵科]}：はじめの持ち場は陣形の${兵科 === 'yari' ? '前' : 兵科 === 'kiba' ? '翼' : 'うしろ'}（持ち場の円の内）`, 置き場 && 所.円内,
        `前後${Math.round(所.前後)}・左右${Math.round(所.左右)}歩（上司の組は前後${Math.round(所.上司の後)}〜${Math.round(所.上司の前)}）`);
    }
    確('鉄砲の組が上司の隊に足りなければ（鉄砲三十六人）、槍組を鉄砲に替えて分ける', (() => {
      const 親 = 野ら.teppo.b.corps.find((c) => c.id === 'g0');
      return !親.squads.some((q) => q.type === 'teppo' && q.men > 0) && Math.round(兵数(野ら.teppo.手)) === 100;
    })());
    確('弓・鉄砲の手勢は撃ち控え、騎馬の手勢は騎馬の手勢（hitori/senaka.js 放つ手勢か・騎馬の手勢か）', H.放つ手勢か(野ら.yumi.手) && H.放つ手勢か(野ら.teppo.手) && !H.放つ手勢か(野ら.yari.手)
      && H.騎馬の手勢か(野ら.kiba.手) && !H.騎馬の手勢か(野ら.yumi.手));
    {
      /* 弓の手勢を率いているあいだは、放てを押したときだけ放つ。敵の隊を手勢の百五十歩先（弓の間合い百九十歩のうち）に据える */
      種 = 0x3C51;
      const { b, 手, 態, 回す } = 野を仕立てる('heika2', '百人長', { 兵科: 'yumi', 待つ: true });
      const 敵 = b.corps.find((c) => c.side === 'E');
      回す(0.1);          // 背中越しに率い始める（一コマ描けば、手勢に率いの刻比が据わる）
      敵.x = 手.x; 敵.y = 手.y - 150; 敵.tx = 敵.x; 敵.ty = 敵.y; H.placeSquads(敵, true);
      回す(1.5);
      const 控え = (b.発射数 || {})[手.id] || 0;
      確('率いているあいだ、弓の手勢は間合いに敵がいても放ての下知が無ければ放たない（撃ち控え）', 控え === 0 && H.率いている(態), `放った数 ${控え}`);
      const 気0 = 態.我.気;
      確('突くの釦は放て：押せば手勢へ放ての下知が出て、与平は突かず、気力も使わない', H.突く(態) && 手.放ち要求 === true && !態.総突き && !態.我.撃 && 態.我.気 === 気0);
      回す(0.6);
      const 放ち = (b.発射数 || {})[手.id] || 0;
      確('放てのあと、込め直しの済んだ組がいっせいに放つ（一つの組は一度）', 放ち >= 1 && 放ち <= 手.squads.length, `放った組 ${放ち}・組の数 ${手.squads.length}`);
      回す(0.6);
      確('放ちの窓が過ぎれば、また控える', ((b.発射数 || {})[手.id] || 0) === 放ち);
    }
    {
      /* 騎馬の手勢：駆けよを押しているあいだと放して 駆け突きの間 のうちに突けば、突撃として当たりが増す（hitori/senaka.js 駆け突き） */
      種 = 0x4D62;
      const { 手, 回す } = 野を仕立てる('heika3', '百人長', { 兵科: 'kiba', 待つ: true });
      回す(0.5);
      確('駆けよを押さなければ、駆けていた刻は控えない', 手.駆けていた刻 == null);
      回す(0.5, 0, -1, true);
      確('駆けよを押して動かせば、手勢が駆けていた刻を控える（その刻から駆け突きの間のうちの突きは当たりが駆け突きの倍）', 手.駆けていた刻 != null && H.駆け突きの倍 > 1 && H.駆け突きの間 > 0,
        `倍 ${H.駆け突きの倍}・間 ${H.駆け突きの間}秒`);
    }
    {
      /* 合戦の画面の釦：弓の手勢は「放て」、騎馬の手勢は「駆けよ」 */
      const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 8)); }); };
      for (const [兵科, 見る, 文] of [['yumi', '.snk-tsuku', '放て'], ['kiba', '.snk-kakeru', '駆けよ'], ['yari', '.snk-tsuku', '突く']]) {
        H.setBattleMap(null); H.setFieldSeed('heika4', 'y'); H.layoutField(7000, 6);
        const W = H.FIELD.w, Hh = H.FIELD.h;
        const P = [H.makeCorps('P', 将(0, true), 0, 900, 75, 75, W * 0.5, Hh * 0.7, -Math.PI / 2, '#2F5D8C')];
        const E = [H.makeCorps('E', 将(10, true), 0, 900, 75, 75, W * 0.5, Hh * 0.3, Math.PI / 2, '#B0483C')];
        for (const c of [...P, ...E]) { c.formation = '横陣'; H.placeSquads(c, true); }
        const b = H.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 'deploy'; b.dusk = 1100; b.face = 'S'; b.myFar = false;
        const 一人 = { 身分: '足軽', 隊id: 'g0', 体力: 80, 武勇: 45, 統率: 40, 一度きり: true, 名: '与平', 風雲: true, 首の勲功: H.首の勲功, 雑兵の端: 0, 段: '百人長', 手勢: 100, 手勢の定め: 100, 兵科 };
        const root = createRoot(document.getElementById('r'));
        await act(async () => { root.render(React.createElement(BattleScreen, { ctx: { b, pName: '織田家', eName: '今川家', pColor: '#2F5D8C', eColor: '#B0483C', place: '試しの野', mode: 'field', 一人 }, land: true, onEnd: () => {} })); });
        await flush();
        await act(async () => { window.__降り(1); }); await flush();
        const el = document.querySelector(見る);
        確(`${H.兵科の名[兵科]}の手勢を率いるとき、釦は「${文}」`, !!el && el.textContent.includes(文), el ? el.textContent : '釦が無い');
        await act(async () => { root.unmount(); }); await flush();
      }
    }
  }

  const 拾う = errs.filter((e) => !/act\(|not wrapped|ReactDOMTestUtils/.test(e));
  if (拾う.length) console.log('\n咎めの書き出し:', 拾う.slice(0, 3));
  console.log(咎.length ? `\n★ ${咎.length}件の咎：${咎.join('／')}` : '\n確かめ：みな通った');
  console.log(`エラー: ${拾う.length ? 拾う.length + '件' : 'なし'}`);
  process.exit(咎.length || 拾う.length ? 1 : 0);
})().catch((e) => { console.log('★ 試しが途中で止まった', e && e.stack); process.exit(1); });
