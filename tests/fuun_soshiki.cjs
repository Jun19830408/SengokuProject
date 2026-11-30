/* ============================================================
   風雲モード：十三歳の仕官・身分の並び（五人長から）・大名家の組織の木
   （hitori/fuun.js 仕官の物語・風雲の段、hitori/tezei.js 手勢の数、hitori/kakuu.js 架空の上役、hitori/soshiki.js 組織の木、
     hitori/Soshiki.jsx、hitori/FuunYashiki.jsx、core/state.js 風雲の段の名を繕う）

   遊ぶ人の申し出：「やっぱり13歳スタートにしましょう。少年が大志を抱いて貧しい農村から亡き父(足軽)の形見である槍を一本
   携えて大名の5人長に仕官するというストーリーでいいかなと思っています」「その大名家の組織ツリーを作りたいです。風雲のみで
   いいので。大名が一番上で、身分ごとに名前があり、プレイヤーがどの位置にいるかがわかるものです。上司の名前も武将でないものも
   架空で載せたいです」「組の最小単位は5人のほうがいいと感じています。…1→5→10→50→100→300→物頭(500人まで)→侍大将→家老→
   宿老→大名。騎馬は50人長から」。問いへの答え：仕官は「足軽で五人長の下に付く」、物頭は「今のまま上司の隊を預かる」、
   組織の木は「旗頭、国主、城主までは全員並べてそれ以下は自分の筋に当たる武将や上司を記載していく」。
     一、十三で始まり、始めの記と屋敷の札に仕官の物語が出る
     二、身分の並び：足軽→五人長→十人長→五十人長→百人長→三百人長→物頭（三十人長は無い）。目安は段の並びのまま
     三、古い記録の身分（十人長・三十人長）は段の並びのまま読み替える（記録の見出しも）
     四、組織の木：大名の下に旗頭・国主・城主をみな並べ、自分の城の城主の下に自分の筋（上司の武将・架空の上役・自分・同じ組）
         （のちの申し出：「大名の城にプレイヤーが所属している場合はその大名の下が城主ではなく、プレイヤーの上司たちとプレイヤーに
         してください」「もし、その身分に相応する者がいなければ飛ばしてください。プレイヤーが旗頭や国主、城主なら、…プレイヤー
         と上司の関係がわかるように」。並びは 大名／宿老／家老(上司)／物頭／三百人長／百人長／五十人長(あなた)／旗頭／国主／城主
         ／宿老／家老…で、身分ごとに字下げ）：大名・旗頭・国主・城主の下にまずその城の家臣（後見・宿老・家老）、自分の住む城
         なら家臣に代えて自分の筋（上司より上の身分の者を一人ずつ・上司・上役・自分）、そのあと寄騎を旗頭・国主・城主の順に。
         節ごとに字下げの段（身分の並びで決め、木にいない身分は飛ばして詰める）
     五、屋敷の画面：仕官の札（一度だけ）と「家中の組織」
     六、身の上（遊ぶ人の申し出：「自身のパラメーターと自隊の情報を一括して見れるもの」「一人のときから見れるように」）：
         自分の能力と自隊（足軽は五人長の組、五人長から三百人長は手勢、物頭・侍大将は預かる隊、家老から上は自分の隊と城）
     七、地図の左（全体図の下）に「組織」「身の上」の釦（遊ぶ人の申し出：「左の全体図の下あたりで見れるようにしたいです」）。
         足軽のときから押せて、窓が開く
   値はみな仮。
   ============================================================ */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
/* 地図の絵（App を描く七の節）に要る canvas の代わり。風雲の試験（tests/fuun.cjs）と同じ */
let rafMap = new Map(), rafId = 0;
global.requestAnimationFrame = (cb) => { rafId++; rafMap.set(rafId, cb); return rafId; };
global.cancelAnimationFrame = (id) => rafMap.delete(id);
const ctxStub = new Proxy({}, { get: (t, p) => {
  if (p === 'measureText') return () => ({ width: 30 });
  if (p === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  if (p === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  return () => ({ addColorStop: () => {} });
} });
dom.window.HTMLCanvasElement.prototype.getContext = () => ctxStub;
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() { return 960; } });
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return 600; } });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 960, height: 600, right: 960, bottom: 600 }; };
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 200));
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, React, initState } = H;
const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
/* 物頭の能力の要件（hitori/fuun.js 取り立ての要件：合戦での統率・武勇・知略か政務が八十）をそろえて取り立て、能力と手勢は元に戻す
   （この試しで見たいのは物頭からの事なので） */
const 要件をそろえて取り立てる = (s) => {
  const f = s.風雲, 元 = { 統率: f.統率, 武勇: f.武勇, 知略: f.知略, 政務: f.政務, 手勢: f.手勢 };
  Object.assign(f, { 統率: 90, 武勇: 90, 知略: 90, 手勢: null });
  H.取り立てを見る(s);
  Object.assign(f, 元);
  return s;
};
let 種 = 0x13A5;
Math.random = () => { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 始める = (家 = 'oda', 名 = '与平') => { const s = initState(家); H.風雲を始める(s, 名); return s; };
const 筋の文 = (木) => H.自分の筋(木).map((n) => `${n.身分}${n.名}`).join(' → ');
const 節を探す = (n, 合う) => { if (合う(n)) return n; for (const k of n.子) { const x = 節を探す(k, 合う); if (x) return x; } return null; };
const 節を数える = (n, 合う) => (合う(n) ? 1 : 0) + n.子.reduce((a, k) => a + 節を数える(k, 合う), 0);
const 家老の風雲 = () => {
  const s = 始める(); const f = s.風雲;
  f.身分 = '三百人長'; f.勲功 = 270; 要件をそろえて取り立てる(s); H.名乗りを定める(s, '木下', '藤吉郎');
  f.始め = { ...f.始め, 年: f.始め.年 - 2 };                                 // 十五に満たぬ者は侍大将まで（core/rank.js）
  const 境 = H.身分の境(s, H.主人公の仮の武将(s));
  f.知行 = 境.侍大将; H.禄高の身分を見る(s); f.知行 = 境.家老; H.禄高の身分を見る(s);
  f.知らせ = [];
  return s;
};

(async () => {
  console.log('── 一　十三で始まり、仕官の物語が出る');
  {
    const s = 始める(), f = s.風雲, 役 = H.架空の上役(s);
    確('十三で始まり、始めの齢を記録に控える', H.主人公の齢(s) === 13 && f.始めの齢 === 13 && H.主人公の始めの齢 === 13);
    確('足軽として始まる（五人長の組に入る）', f.身分 === '足軽' && f.勲功 === 0);
    const 文 = (f.記[0] || {}).文 || '';
    確('始めの記は仕官の物語（貧しい農村・十三の少年・足軽であった亡き父・形見の槍一本・大志）',
      /尾張の貧しい農村に、与平という十三の少年がいた。/.test(文) && /足軽であった父は、もうこの世にいない。/.test(文) && /父の形見の槍一本を携え、大志を抱いて村を出た。/.test(文), 文);
    確('織田家に仕官し、五人長（架空の上役）が率いる組の足軽となる。上司の武将の手に属する',
      文.includes(`織田家に仕官し、五人長の${役.五人長}が率いる組の足軽となる。`) && /那古野城に住み、織田信長の手に属する。/.test(文));
    確('仕官の物語は三つの文（屋敷の札に出す）', H.仕官の物語(s).length === 3 && H.仕官の物語(s).join('') === 文);
    確('屋敷の札はまだ見ていない（序を見た が偽）', f.序を見た === false);
    const 今川 = 始める('imagawa');
    確('国の名は住む城の国（今川家なら遠江）', /^遠江の貧しい農村に/.test(今川.風雲.記[0].文), 今川.風雲.記[0].文.slice(0, 16));
  }

  console.log('\n── 二　身分の並び（足軽→五人長→十人長→五十人長→百人長→三百人長→物頭→侍大将→家老→宿老）');
  {
    const 段 = H.風雲の段;
    確('身分の名の並び', 段.map((x) => x.名).join('・') === '足軽・五人長・十人長・五十人長・百人長・三百人長・物頭・侍大将・家老・宿老');
    確('勲功の目安は段の並びのまま（二十・五十・九十・百四十・二百・二百七十）', 段.filter((x) => x.要 != null).map((x) => x.要).join(',') === '0,20,50,90,140,200,270');
    確('住まいも段の並びのまま（長屋→小さな家→庭のある家→屋敷→門のある屋敷→館）', 段.slice(0, 7).map((x) => x.住まい).join('・') === '長屋・小さな家・庭のある家・屋敷・門のある屋敷・門のある屋敷・館');
    確('手勢の数は 五・十・五十・百・三百（三十人長は無い）', JSON.stringify(H.手勢の数) === JSON.stringify({ 五人長: 5, 十人長: 10, 五十人長: 50, 百人長: 100, 三百人長: 300 }));
    const s = 始める(), f = s.風雲;
    f.勲功 = 19; H.取り立てを見る(s);
    確('勲功十九では足軽のまま', f.身分 === '足軽');
    f.勲功 = 20; H.取り立てを見る(s);
    確('勲功二十で五人長に取り立てられ、手勢（足軽五人）の名簿ができる', f.身分 === '五人長' && f.手勢 && f.手勢.名簿.length === 5 && H.風雲の一人(s).手勢 === 5);
    f.勲功 = 50; H.取り立てを見る(s);
    確('勲功五十で十人長。手勢は五人隊二つ（前の五人は一つの五人隊にまとめて引き継ぐ）', f.身分 === '十人長' && f.手勢.名簿.length === 2 && f.手勢.名簿[0].継ぎ && f.手勢.名簿.every((m) => m.定 === 5) && H.風雲の一人(s).手勢 === 10);
    f.勲功 = 90; H.取り立てを見る(s);
    確('勲功九十で五十人長（十人隊五つ）', f.身分 === '五十人長' && f.手勢.名簿.length === 5 && f.手勢.名簿.every((m) => m.定 === 10));
    確('合戦の盤では、五人長から三百人長は足軽と同じく自分を動かし、手勢を率いる（物頭から預かる隊）', H.盤の身分('五人長') === '足軽' && H.盤の身分('三百人長') === '足軽' && H.盤の身分('物頭') === '物頭');
  }

  console.log('\n── 三　古い記録の身分は段の並びのまま読み替える');
  {
    const 古 = (身分, 版) => ({ state: { player: 'oda', year: 1550, month: 1, castles: [], factions: {}, 風雲: { 身分, ...(版 ? { 段の版: 版 } : {}) } } });
    確('記録の見出し：古い記録の十人長は五人長、三十人長は十人長と出す', H.記録の見出し(古('十人長'), {}).風雲 === '五人長' && H.記録の見出し(古('三十人長'), {}).風雲 === '十人長');
    確('記録の見出し：今の記録（段の版あり）はそのまま。ほかの身分も替えない', H.記録の見出し(古('十人長', H.風雲の段の版), {}).風雲 === '十人長' && H.記録の見出し(古('五十人長'), {}).風雲 === '五十人長' && H.記録の見出し(古('物頭'), {}).風雲 === '物頭');
    const s = 始める(); s.風雲.身分 = '三十人長'; delete s.風雲.段の版; H.migrateSave(s);
    確('読み込みの繕いで、三十人長は十人長になり、段の版が置かれる', s.風雲.身分 === '十人長' && s.風雲.段の版 === H.風雲の段の版);
  }

  console.log('\n── 四　組織の木（大名の下にまず城の家臣か自分の筋、そのあと旗頭・国主・城主。身分ごとに字下げ）');
  {
    const 段の並び = H.組織の段の並び, 家臣の位 = ['後見', '宿老', '家老'], 上の位 = ['後見', '宿老', '家老', '侍大将'];
    const 役か = (n) => n.役.length > 0;
    const 鍵 = (n, 根) => (n === 根 ? '大名' : n.役.length ? ['旗頭', '国主', '城主'].find((r) => n.役.includes(r)) : n.身分);
    const 節みな = (n, 出 = []) => { 出.push(n); n.子.forEach((k) => 節みな(k, 出)); return 出; };
    const 居る城 = (s, g) => { const 家 = new Set(s.castles.filter((c) => c.faction === g.faction).map((c) => c.id)); return 家.has(g.本領) ? g.本領 : 家.has(g.at) ? g.at : null; };
    /* 住む城の役の無い武将（当主・役の者・主人公を除く）から、上司より上の身分の者を身分ごとに一人ずつ（禄高のいちばん高い者） */
    const 筋の家臣の見込み = (s, 城id, 上) => {
      const 役の者 = new Set(s.generals.filter((g) => g.役 === '旗頭' || g.役 === '国主').map((g) => g.id));
      for (const c of s.castles) { const 主 = H.castellanOf(s, c); if (主) 役の者.add(主.id); }
      const 者ら = s.generals.filter((g) => g.faction === s.player && !g.captive && !g.lord && !g.風雲の主 && !役の者.has(g.id) && g !== 上 && 居る城(s, g) === 城id);
      const 上の段 = 段の並び.indexOf(H.rankName(上, s));
      return 上の位.filter((位) => 段の並び.indexOf(位) < 上の段).map((位) => 者ら.filter((g) => H.rankName(g, s) === 位).sort((a, z) => H.stipendOf(s, z) - H.stipendOf(s, a))[0]).filter(Boolean);
    };
    const s = 始める(), f = s.風雲, 木 = H.組織の木(s), 役 = H.架空の上役(s);
    const 当主 = s.generals.find((x) => x.faction === 'oda' && x.lord && !x.captive);
    確('いちばん上は大名（当主）', 木.身分 === '大名' && 木.名 === 当主.name && 木.筋, `${木.身分}${木.名}（${木.添}）`);
    const 城ら = s.castles.filter((c) => c.faction === 'oda');
    const 漏れ = 城ら.filter((c) => { const 主 = H.castellanOf(s, c); if (!主) return false;
      return 主.lord ? !木.城.includes(c.name) : !節を探す(木, (n) => n.名 === 主.name && n.身分.includes('城主') && (n.添 || '').includes(c.name)); });
    確('家の城の城主はみな木に出る（当主の城は大名に添える）', 漏れ.length === 0, 城ら.map((c) => `${c.name}:${(H.castellanOf(s, c) || {}).name}`).join('・'));
    const 筋 = H.自分の筋(木), 上 = s.generals.find((x) => x.id === f.上司);
    確('那古野城は当主の城（主人公は大名の城に住む）', H.castellanOf(s, s.castles.find((c) => c.id === f.城)) === 当主);
    const 見込み = 筋の家臣の見込み(s, f.城, 上), 上の番 = 筋.findIndex((n) => n.上司);
    確('自分の筋：大名 → 那古野城の上司より上の身分の者（身分ごとに一人・禄高の高い者） → 上司の武将（織田信長） → 三百人長 → 百人長 → 五十人長 → 十人長 → 五人長 → 自分（足軽）',
      見込み.length >= 1 && 上の番 === 見込み.length + 1 && 筋.slice(1, 上の番).map((n) => n.名).join('・') === 見込み.map((g) => g.name).join('・')
      && 筋.slice(1, 上の番).every((n) => n.武将 && !役か(n)) && 筋[上の番].名 === '織田信長' && 筋[上の番].武将 && 筋[上の番].身分 === '物頭'
      && 筋.slice(上の番 + 1).map((n) => n.身分).join('・') === '三百人長・百人長・五十人長・十人長・五人長・足軽'
      && 筋.slice(上の番 + 1, -1).every((n, i) => !n.武将 && n.名 === 役[['三百人長', '百人長', '五十人長', '十人長', '五人長'][i]]) && 筋[筋.length - 1].自分 && 筋[筋.length - 1].名 === f.名, 筋の文(木));
    確('大名の城に住めば、大名のすぐ下（城主より前）に自分の筋が出て、大名の下に城の家臣は別に出ない', 木.子[0] === 筋[1] && !役か(木.子[0]) && 木.子.filter((n) => !役か(n)).length === 1
      && 木.子.slice(1).every(役か), 木.子.map((n) => `${n.身分}${n.名}`).join('・'));
    確('上司の武将が物頭なら、架空の物頭は出さない', !筋.some((n) => n.身分 === '物頭' && !n.武将));
    const 五人長 = 筋.find((n) => n.身分 === '五人長');
    確('同じ組（五人長の組）に、自分と四人の足軽', 五人長.子.length === 5 && 五人長.子[0].自分 && 五人長.子.slice(1).every((n) => n.身分 === '足軽' && !n.自分) && 五人長.子.slice(1).map((n) => n.名).join('・') === 役.同輩.join('・'),
      五人長.子.map((n) => n.名).join('・'));
    確('架空の者の名は、何度組んでも同じ', JSON.stringify(H.架空の上役(s)) === JSON.stringify(役) && 筋の文(H.組織の木(s)) === 筋の文(木));
    const 武将の名 = new Set(s.generals.map((x) => x.name)), 名ら = [役.物頭, 役.三百人長, 役.百人長, 役.五十人長, 役.十人長, 役.五人長, ...役.同輩];
    確('架空の者の名は、武将の帳の名とも、互いとも重ならない', 名ら.every((n) => !武将の名.has(n)) && new Set(名ら).size === 名ら.length && !名ら.includes(f.名), 名ら.join('・'));
    /* 字下げの段 */
    const みな = 節みな(木).filter((n) => !n.手勢), 段の表 = new Map();
    let そろう = true; for (const n of みな) { const k = 鍵(n, 木); if (段の表.has(k) && 段の表.get(k) !== n.段) そろう = false; 段の表.set(k, n.段); }
    const 並べた = [...段の表.entries()].sort((a, z) => 段の並び.indexOf(a[0]) - 段の並び.indexOf(z[0]));
    確('字下げは身分ごとにそろう（同じ身分は同じ段。段は身分の並びの順に一つずつ深くなり、木にいない身分は飛ばして詰める）', そろう && 並べた.every(([, 段], i) => 段 === i),
      並べた.map(([k, 段]) => `${k}${段}`).join('・'));
    確('織田家には旗頭・国主・後見・宿老がいないので、城主の次の段が家老（大名0・城主1・家老2）', 段の表.get('大名') === 0 && 段の表.get('城主') === 1 && 段の表.get('家老') === 2 && !段の表.has('旗頭') && !段の表.has('国主') && !段の表.has('宿老'));
    確('子はいつも親より深い段', 節みな(木).every((n) => n.子.every((k) => k.段 > n.段)));
    確('手勢・同じ組の足軽の段：同じ組の足軽は自分と同じ段', 五人長.子.every((n) => n.段 === 五人長.子[0].段) && 五人長.子[0].段 === 五人長.段 + 1);
    /* 今川家：国主の城に住む */
    const 今 = 始める('imagawa'), 今木 = H.組織の木(今), 今筋 = H.自分の筋(今木);
    確('上司の武将が侍大将なら、架空の物頭（姓と名）が上司の下に入る', 今筋.some((n) => n.身分 === '物頭' && !n.武将 && n.名 === H.架空の上役(今).物頭 && n.名.length >= 4)
      && 今筋[今筋.findIndex((n) => n.上司) + 1].身分 === '物頭', 筋の文(今木));
    確('自分の住む城の城主の下に筋が付く（今川家：遠江の国主・掛川城主 朝比奈泰能の下）', 今筋[1].名 === '朝比奈泰能' && /国主/.test(今筋[1].身分) && /掛川城/.test(今筋[1].添), `${今筋[1].身分}${今筋[1].名}（${今筋[1].添}）`);
    const 駿府 = 今.castles.find((c) => c.id === (今.generals.find((x) => x.faction === 'imagawa' && x.lord) || {}).at);
    const 今の家臣 = 今木.子.filter((n) => !役か(n));
    確('大名の下には、まず大名の城（駿府城）の後見・宿老・家老が出る（国主・城主より前）', 今の家臣.length >= 1 && 今木.子.slice(0, 今の家臣.length).every((n) => !役か(n))
      && 今の家臣.every((n) => n.武将 && 家臣の位.includes(n.身分) && 居る城(今, 今.generals.find((g) => g.id === n._id)) === 駿府.id), 今の家臣.map((n) => `${n.身分}${n.名}`).join('・'));
    確('国主の段は大名の一つ下、城主はその下（今川家には旗頭がいない）', 今筋[1].段 === 1 && (節を探す(今木, (n) => n.役.length === 1 && n.役[0] === '城主') || {}).段 === 2);
    /* 城の家臣：城主の下にその城の宿老・家老 */
    const s6 = 始める(), 信光 = s6.generals.find((g) => g.name === '織田信光'), 勝幡 = s6.castles.find((c) => c.name === '勝幡城');
    信光.本領 = 勝幡.id; 信光.at = 勝幡.id;
    const 木6 = H.組織の木(s6), 勝幡の主 = 節を探す(木6, (n) => /勝幡城/.test(n.添 || ''));
    確('城主の下に、その城の家老が出る（織田信光を勝幡城に移せば、城主 柴田勝家の下に）', H.rankName(信光, s6) === '家老' && !!勝幡の主 && 勝幡の主.子.some((n) => n.名 === '織田信光' && n.身分 === '家老' && n.武将)
      && 節を数える(木6, (n) => n.名 === '織田信光') === 1 && (勝幡の主.子.findIndex(役か) < 0 || 勝幡の主.子.findIndex((n) => n.名 === '織田信光') < 勝幡の主.子.findIndex(役か)),
      勝幡の主 && 勝幡の主.子.map((n) => `${n.身分}${n.名}`).join('・'));
    確('城の家臣は 後見・宿老・家老 だけ（侍大将・物頭は城主の下に出ない）', 節みな(木6).filter((n) => n.武将 && !役か(n) && !n.筋 && n !== 木6).every((n) => 家臣の位.includes(n.身分)));
    /* 取り立てれば、自分の身分より下の上役は筋から外れ、自分の下に手勢が出る */
    f.勲功 = 50; H.取り立てを見る(s);
    const 木2 = H.組織の木(s), 筋2 = H.自分の筋(木2), 我2 = 筋2[筋2.length - 1];
    確('十人長になれば、筋は 五十人長 → 自分（十人長）。十人長・五人長の上役は出ない', 筋2.map((n) => n.身分).join('・').endsWith('物頭・三百人長・百人長・五十人長・十人長') && 筋2[0].身分 === '大名'
      && 筋2.slice(1, 筋2.findIndex((n) => n.上司)).every((n) => n.武将) && 我2.自分 && !節を探す(木2, (n) => n.身分 === '五人長' && !n.武将), 筋の文(木2));
    確('自分の下に手勢（五人隊二つ）。手勢は自分の一つ下の段', 我2.子.length === 2 && 我2.子.every((n) => n.身分 === '五人隊' && n.段 === 我2.段 + 1), 我2.子.map((n) => `${n.名}（${n.添}）`).join('・'));
    /* 物頭：上司は城主（当主の城なら当主）。上役も城の家臣も間に入らない */
    f.身分 = '三百人長'; f.勲功 = 270; 要件をそろえて取り立てる(s);
    const 木3 = H.組織の木(s), 筋3 = H.自分の筋(木3);
    確('物頭は上司（当主の城なので大名）のすぐ下に出る。大名に上司の印', 筋3.length === 2 && 筋3[0] === 木3 && 木3.上司 && 筋3[1].自分 && 筋3[1].身分 === '物頭', 筋の文(木3));
    const s7 = 始める(); s7.風雲.身分 = '三百人長'; s7.風雲.勲功 = 270; 要件をそろえて取り立てる(s7);
    s7.風雲.城 = s7.castles.find((c) => c.name === '勝幡城').id; H.上司を見直す(s7);
    const 木7 = H.組織の木(s7), 筋7 = H.自分の筋(木7);
    確('ほかの城に住む物頭は、その城の城主（上司）のすぐ下に出る', 筋7.length === 3 && /城主/.test(筋7[1].身分) && 筋7[1].名 === '柴田勝家' && 筋7[1].上司 && 筋7[2].自分 && !木7.上司, 筋の文(木7));
    /* 家老：城主の一人として木に入る */
    const s4 = 家老の風雲(), 木4 = H.組織の木(s4), 我4 = 節を探す(木4, (n) => n.自分);
    確('家老は城主の一人として木に入る（あなたの印・筋）', s4.風雲.身分 === '家老' && 我4 && 我4.武将 && /城主/.test(我4.身分) && 我4.筋 && 節を数える(木4, (n) => n.自分) === 1, `${我4 && 我4.身分}${我4 && 我4.名}（${我4 && 我4.添}）`);
    const 上4 = s4.generals.find((x) => x.id === s4.風雲.上司);
    確('城主の主人公は、上司（ここでは当主）に上司の印。自分の城の家臣は自分の下に出る', !!上4 && 上4.lord && 木4.上司 && 節みな(木4).filter((n) => n.上司).length === 1
      && 我4.子.filter((n) => !役か(n)).every((n) => n.武将 && 家臣の位.includes(n.身分)), `${上4 && 上4.name}・${我4.子.map((n) => `${n.身分}${n.名}`).join('・')}`);
    /* 上司が旗頭なのに寄親の筋が無ければ、主人公を上司の下へ移す */
    const s8 = 家老の風雲(), 柴田 = s8.generals.find((g) => g.name === '柴田勝家'), 我8 = H.主人公の武将(s8);
    柴田.役 = '旗頭'; 我8.寄親 = null; s8.風雲.上司 = 柴田.id;
    const 木8 = H.組織の木(s8), 柴田の節 = 木8.子.find((n) => n.名 === '柴田勝家');
    確('上司（旗頭）の下にいなければ、主人公を上司の下へ移し、上司の印を付ける', !!柴田の節 && 柴田の節.上司 && 柴田の節.子.some((n) => n.自分) && !木8.子.some((n) => n.自分) && !木8.上司 && 節を数える(木8, (n) => n.自分) === 1,
      柴田の節 && 柴田の節.子.map((n) => `${n.身分}${n.名}`).join('・'));
    /* 寄親の筋：国主の寄騎の城主は国主の下、旗頭の寄騎の国主は旗頭の下 */
    const s5 = 始める('imagawa'), 国主 = s5.generals.find((x) => x.faction === 'imagawa' && x.役 === '国主' && x.役国 === '遠江');
    const 城主 = s5.castles.filter((c) => c.faction === 'imagawa' && c.kuni === '遠江').map((c) => H.castellanOf(s5, c)).find((g) => g && !g.lord && g !== 国主);
    城主.寄親 = 国主.id;
    const 旗 = s5.generals.find((x) => x.faction === 'imagawa' && x.役 === '国主' && x.役国 === '三河');
    旗.役 = '旗頭'; 国主.寄親 = 旗.id;                 // 木の組み方を見るために、三河の国主を旗頭にして、遠江の国主をその寄騎にする
    const 木5 = H.組織の木(s5), 旗の節 = 木5.子.find((n) => n.名 === 旗.name), 国の節 = 旗の節 && 旗の節.子.find((n) => n.名 === 国主.name);
    確('旗頭は大名のすぐ下、寄騎の国主は旗頭の下、国主の寄騎の城主は国主の下', !!旗の節 && /旗頭/.test(旗の節.身分) && !!国の節 && !!国の節.子.find((n) => n.名 === 城主.name)
      && !木5.子.some((n) => n.名 === 国主.name || n.名 === 城主.name), `${旗.name} → ${国主.name} → ${城主.name}`);
    確('子は 役の無い者（城の家臣・自分の筋）→ 旗頭 → 国主 → 城主 の順に並ぶ', 節みな(木5).every((p) => { const 順 = { 旗頭: 0, 国主: 1, 城主: 2 }; const v = p.子.map((n) => (n.役.length ? Math.min(...n.役.map((r) => 順[r])) : -1)); return v.every((x, i) => i === 0 || v[i - 1] <= x); }));
    確('段は 大名0・旗頭1・国主2・城主3（今川家で三河の国主を旗頭にしたとき）', 木5.段 === 0 && 旗の節.段 === 1 && 国の節.段 === 2 && 国の節.子.find((n) => n.名 === 城主.name).段 === 3);
  }

  console.log('\n── 五　屋敷の画面：仕官の札と「家中の組織」');
  {
    const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 6)); }); };
    const s = 始める();
    let 今 = s;
    function 包む() {
      const [g, setG] = React.useState(s);
      今 = g;
      return React.createElement(H.FuunYashiki, { g, land: true, onTitle: () => {}, on月送り: () => {}, on知らせを閉じる: () => {},
        on風雲を改める: (改) => setG((p) => { const n = structuredClone(p); 改(n.風雲, n); return n; }) });
    }
    const root = createRoot(document.getElementById('r'));
    await act(async () => { root.render(React.createElement(包む)); }); await flush(); await flush();
    const 文 = () => document.body.textContent;
    const 釦 = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t);
    確('始めの月に仕官の札が出る（物語の三つの文と「仕官する」）', H.仕官の物語(s).every((t) => 文().includes(t)) && !!釦('仕官する'));
    await act(async () => { 釦('仕官する').click(); }); await flush();
    確('「仕官する」で札が閉じ、記録に見たことが残る（二度は出ない）', !釦('仕官する') && 今.風雲.序を見た === true);
    確('屋敷に「家中の組織」の釦がある', !!釦('家中の組織'));
    await act(async () => { 釦('家中の組織').click(); }); await flush();
    const 役 = H.架空の上役(今);
    確('家中の組織を開けば、家の名・大名・上司・架空の上役・自分（あなた）・同じ組の者が出る', /家中の組織/.test(文()) && 文().includes('織田家') && 文().includes('織田信秀') && 文().includes('織田信長')
      && 文().includes(役.五人長) && 文().includes(役.三百人長) && 役.同輩.every((n) => 文().includes(n)) && /あなた/.test(文()) && /上司/.test(文()));
    /* 字下げ：行の左の寄せ（親の枠の marginLeft・borderLeft・paddingLeft の和）が、身分の段ごとに一段 15 ずつ */
    const 寄せ = (名) => { const sp = [...document.querySelectorAll('.modal span')].find((e) => e.textContent === 名); let el = sp && sp.parentElement, 計 = 0;
      while (el && !(el.classList && el.classList.contains('modal'))) {
        計 += (parseFloat(el.style.paddingLeft) || 0) + (parseFloat(el.style.marginLeft) || 0) + (parseFloat(el.style.borderLeftWidth) || 0); el = el.parentElement; }
      return sp ? 計 : NaN; };
    const 木 = H.組織の木(今), 段 = (名) => (節を探す(木, (n) => n.名 === 名) || {}).段;
    const 名ら = ['織田信秀', '織田信長', 役.三百人長, 役.五人長, 今.風雲.名, ...木.子.filter((n) => n.役.length).map((n) => n.名)];
    確('組織の窓の字下げは身分の段にそろう（一段 15。飛ばした身分のぶん子を下げる）', 名ら.every((名) => Math.abs(寄せ(名) - 寄せ('織田信秀') - 段(名) * 15) < 0.01),
      名ら.map((名) => `${名}:${寄せ(名) - 寄せ('織田信秀')}/${段(名)}`).join('・'));
    確('窓の説明：城の宿老・家老（自分の住む城なら上司たちと自分）、字下げをそろえ、いない身分は飛ばす', /大名・旗頭・国主・城主の下に、まずその城の宿老・家老（自分の住む城なら上司たちと自分）を出す/.test(文()) && /字下げは身分ごとにそろえ、いない身分は飛ばす/.test(文()));
    await act(async () => { 釦('閉じる').click(); }); await flush();
    確('「閉じる」で閉じる', !/家中の組織を|武将の帳に載らない家中の者/.test(文()) && !!釦('家中の組織'));
    await act(async () => { root.unmount(); }); await flush();
    /* 古い記録（序を見た の無い記録）には札を出さない */
    const s2 = 始める(); delete s2.風雲.序を見た;
    const root2 = createRoot(document.getElementById('r'));
    await act(async () => { root2.render(React.createElement(H.FuunYashiki, { g: s2, land: true, onTitle: () => {}, on月送り: () => {}, on知らせを閉じる: () => {}, on風雲を改める: () => {} })); }); await flush();
    確('札を見たかの控えの無い古い記録には、仕官の札を出さない', !釦('仕官する'));
    await act(async () => { root2.unmount(); }); await flush();
  }

  console.log('\n── 六　身の上（自分の能力と自隊。足軽のときから）');
  {
    const s = 始める(), f = s.風雲, 役 = H.架空の上役(s), 上 = s.generals.find((x) => x.id === f.上司);
    const 身 = H.身の上を見る(s);
    確('自分：名・身分・齢・家と城・上司・覚え・勲功（五人長まであと二十）・体力・能力・金・合戦', 身.自分.名 === f.名 && 身.自分.身分 === '足軽' && 身.自分.齢 === 13
      && 身.自分.家 === '織田家' && 身.自分.城 === '那古野城' && 身.自分.上司.名 === '織田信長' && 身.自分.覚え === f.覚え && 身.自分.次.名 === '五人長' && 身.自分.次.あと === 20
      && 身.自分.体力 === f.体力 && 身.自分.武勇 === f.武勇 && 身.自分.統率 === f.統率 && 身.自分.金 === f.金 && 身.自分.合戦 === 0 && !身.自分.禄, JSON.stringify(身.自分).slice(0, 120));
    確('足軽の自隊は五人長の組：五人長・自分・同じ組の四人（組織の木と同じ名）', 身.隊.種 === '組' && 身.隊.列.length === 6 && 身.隊.列[0].身分 === '五人長' && 身.隊.列[0].名 === 役.五人長
      && 身.隊.列[1].自分 && 身.隊.列[1].名 === f.名 && 身.隊.列.slice(2).map((m) => m.名).join('・') === 役.同輩.join('・'), 身.隊.列.map((m) => m.名).join('・'));
    確('属する隊は上司の隊（将・身分・直属の兵・練度）', 身.隊.属する && 身.隊.属する.将 === 上.name && 身.隊.属する.兵 === Math.round(上.retinue) && 身.隊.属する.練度 === Math.round(上.retTrain),
      JSON.stringify(身.隊.属する));
    f.勲功 = 20; H.取り立てを見る(s); const 名簿 = f.手勢.名簿;
    名簿[0] = { ...名簿[0], 新参: false, 名: '試し', 素質: 60, 練れ: 0.8, 武勇: 55, 扶持: 3, 単: 3 };
    const 身2 = H.身の上を見る(s);
    確('五人長の自隊は手勢：人数・統率（手勢・自分・合戦で）・武勇・扶持と、名簿の五人', 身2.隊.種 === '手勢' && 身2.隊.人 === 5 && 身2.隊.定 === 5 && 身2.隊.列.length === 5
      && 身2.隊.統率 === H.手勢の統率を量る(名簿) && 身2.隊.合戦の統率 === H.実効の統率(f.統率, 身2.隊.統率) && 身2.隊.扶持 === H.名簿の扶持(名簿) && 身2.隊.枠 === 16 && !身2.隊.馬上
      && 身2.隊.列[0].名 === '試し' && 身2.隊.列[0].統率 === 48 && 身2.隊.列[0].武勇 === 55, `${身2.隊.名}・統率${身2.隊.統率}→${身2.隊.合戦の統率}・扶持${身2.隊.扶持}／${身2.隊.枠}`);
    確('五人長も属する隊（上司の隊）を出す', 身2.隊.属する && 身2.隊.属する.将 === 上.name);
    f.身分 = '五十人長'; H.手勢の名簿を整える(f, s.year, s.month);
    確('五十人長からは馬上で率いる', H.身の上を見る(s).隊.馬上 === true && H.身の上を見る(s).隊.定 === 50);
    f.身分 = '三百人長'; f.勲功 = 270; 要件をそろえて取り立てる(s);
    const 身3 = H.身の上を見る(s), 上3 = s.generals.find((x) => x.id === f.上司);
    確('物頭の自隊は預かる隊（上司＝城主の隊）。禄高と知行を出す', 身3.隊.種 === '預かる隊' && 身3.隊.将 === 上3.name && 身3.隊.兵 === Math.round(上3.retinue) && 身3.自分.禄 && 身3.自分.禄.知行 === f.知行 && !身3.自分.次,
      `${身3.隊.名}・直属${身3.隊.兵}・禄高${身3.自分.禄.禄高}`);
    const s4 = 家老の風雲(), 身4 = H.身の上を見る(s4), 我4 = H.主人公の武将(s4), 城4 = H.主人公の城(s4);
    確('家老の自隊は自分の隊（直属の兵・練度）と、城主として預かる城', 身4.隊.種 === '自分の隊' && 身4.隊.将 === 我4.name && 身4.隊.兵 === Math.round(我4.retinue) && 身4.隊.城 && 身4.隊.城.名 === 城4.name,
      `${身4.隊.名}・直属${身4.隊.兵}・${身4.隊.城 && 身4.隊.城.名}`);
  }

  console.log('\n── 七　地図の左（全体図の下）に「組織」「身の上」。足軽のときから開ける');
  {
    const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 6)); }); };
    dom.window.storage = { get: async () => null, set: async (k, v) => ({ key: k, value: v }), delete: async () => ({}), list: async () => ({ keys: [] }) };
    const root = createRoot(document.getElementById('r'));
    await act(async () => { root.render(React.createElement(H.App)); }); await flush(); await flush();
    const 釦 = (t) => [...document.querySelectorAll('button,.mbtn')].find((b) => b.textContent.trim().includes(t) && !b.disabled);
    const 押す = async (el) => { for (const t of ['mousedown', 'mouseup', 'click']) await act(async () => { el.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true })); }); await flush(); };
    await 押す(釦('風雲モード')); await flush();
    const 家 = [...document.querySelectorAll('.mn')].find((e) => e.textContent.trim() === '織田家'); await 押す(家.parentElement);
    await 押す(釦('この家に足軽として仕える')); await flush(); await flush();
    if (釦('仕官する')) await 押す(釦('仕官する'));
    const 左 = [...document.querySelectorAll('.mapctl.l .mbtn')].map((b) => b.textContent.trim());
    確('地図の左の列は 拡大・縮小・居所・全体図 の下に 組織・身の上', 左.join('｜') === '＋拡大｜−縮小｜◎居所｜⛶全体図｜系組織｜身身の上', 左.join('｜'));
    const 組 = [...document.querySelectorAll('.mapctl.l .mbtn')].find((b) => /組織/.test(b.textContent));
    await 押す(組);
    確('足軽のときに「組織」を押せば、家中の組織が開く', /家中の組織/.test(document.body.textContent) && /あなた/.test(document.body.textContent));
    await 押す([...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '閉じる'));
    確('「閉じる」で閉じる', !/家中の組織/.test(document.body.textContent.replace(/家中の組織$/, '')) || ![...document.querySelectorAll('.modal')].some((m) => /家中の組織/.test(m.textContent)));
    const 身 = [...document.querySelectorAll('.mapctl.l .mbtn')].find((b) => /身の上/.test(b.textContent));
    await 押す(身);
    const 窓 = [...document.querySelectorAll('.modal')].find((m) => /身の上/.test(m.textContent));
    確('足軽のときに「身の上」を押せば、自分と自隊（五人長の組）が一つの窓に出る', !!窓 && /自分/.test(窓.textContent) && /能力/.test(窓.textContent) && /自隊（属する組）/.test(窓.textContent)
      && /五人長/.test(窓.textContent) && /あなた/.test(窓.textContent) && /属する隊/.test(窓.textContent));
    await 押す([...窓.querySelectorAll('button')].find((b) => b.textContent.trim() === '閉じる'));
    確('「閉じる」で身の上も閉じる', ![...document.querySelectorAll('.modal')].some((m) => /身の上/.test(m.textContent)));
    await act(async () => { root.unmount(); }); await flush();
  }

  const 拾う = errs.filter((e) => !/act\(|not wrapped|ReactDOMTestUtils/.test(e));
  if (拾う.length) console.log('\n咎めの書き出し:', 拾う.slice(0, 3));
  console.log(咎.length ? `\n★ ${咎.length}件の咎：${咎.join('／')}` : '\n確かめ：みな通った');
  console.log(`エラー: ${拾う.length ? 拾う.length + '件' : 'なし'}`);
  process.exit(咎.length || 拾う.length ? 1 : 0);
})().catch((e) => { console.log('★ 試しが途中で止まった', e && e.stack); console.log('エラー: 例外'); process.exit(1); });
