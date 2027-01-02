/* 軍が着いた月の野戦の、城方の損の分け方と、守り手の数の出し方。

   軍が敵の城に着くと、囲みに入る前に城下で一度戦う（govern/war.js resolveOffscreen。画面を使わない戦）。城方の損は
   城の地の兵からだけ引いていて、武将の手勢は減らなかった。城を保てるかどうかは地の兵の数で見るので、手勢を大勢抱えた
   城でも地の兵が先に尽き、軍の着いた月に落ちていた（四年で主の替わった城の七割）。また、囲みの札と、攻める城を選ぶ
   二つの一覧は、守り手の数に地の兵だけを出していた（葛尾城なら百二十人。実際に戦うのは手勢を合わせた千二百五十人）。

     一　城の損を分ける（core/roster.js）：損を、地の兵と、城にいる将の手勢とで、頭数の割に引く。合わせた数は損と同じ。
         名簿も人数に揃う。捕らわれの者と、よその家の者の手勢には掛けない
     二　着いた月の野戦：地の兵の減り方と、城方全体の減り方が同じ割になる。地の兵が二百を切れば、その月に落ちる（これまでどおり）。
         二倍からの寄せ手には、城方は打って出ずに籠る（tests/komoru.cjs）ので、ここでは二倍に届かない寄せ手で確かめる
     三　囲みの札・攻め寄せる先の一覧・号令の城の一覧：守り手の数は、手勢も合わせた数
     四　旗頭の報せ「囲んだ（城兵○人）」も、手勢を合わせた数 */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
global.requestAnimationFrame = (cb) => setTimeout(() => cb(0), 4); global.cancelAnimationFrame = (id) => clearTimeout(id);
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
dom.window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => ({ addColorStop: () => {}, width: 10 }) });
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 300));
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { initState, resolveOffscreen, 城の損を分ける, rosterSum, createRoot, act, React, SiegePanel, 攻め寄せる問い, 号令の帳 } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
const 賽を据える = (種) => {
  let x = 種 | 0;
  Math.random = () => { x |= 0; x = (x + 0x6D2B79F5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const 城の将 = (s, c) => s.generals.filter((g) => g.at === c.id && g.faction === c.faction && !g.captive);
const 手勢 = (s, c) => 城の将(s, c).reduce((a, g) => a + (g.retinue || 0), 0);
const 城方 = (s, c) => c.local + 手勢(s, c);

/* 村上の葛尾城（地の兵が少なく、手勢が厚い城）を攻める盤 */
const 盤 = ({ 地 = 1000, 手 = [700, 400], 寄 = 9000, 攻 = 'takeda', 旗 = false, 遊 = 'oda' } = {}) => {
  const s = initState(遊), 的 = s.castles.find((c) => c.id === 'katsurao'), 元 = s.castles.find((c) => c.faction === 攻);
  的.local = 地;
  const 将 = 城の将(s, 的).slice(0, 手.length); 将.forEach((g, i) => { g.retinue = 手[i]; });
  for (const g of 城の将(s, 的).slice(手.length)) g.at = 's_dokoka';                       // 数を読みやすくするため、残りの将は外す
  const 率 = s.generals.find((g) => g.faction === 攻 && !g.captive && g.at === 元.id);
  率.retinue = 500; 率.at = null;
  s.armies.push({ id: 'y1', name: '寄せ手', faction: 攻, from: 元.id, gens: [率.id], men: 寄, local: 寄 - 500, localTrain: 60, at: 的.id, path: [的.id], prog: 1, food: 99999, ...(旗 ? { 旗頭: 率.id } : {}) });
  s.pendingArrivals = ['y1'];
  return { s, 的, 率 };
};

console.log('── 一　城の損を分ける');
{
  const { s, 的 } = 盤({ 地: 600, 手: [900, 300] });
  const 捕 = s.generals.find((g) => g.faction !== 的.faction && !g.lord && g.at !== 的.id); 捕.at = 的.id; 捕.captive = true; 捕.retinue = 50;
  const 客 = s.generals.find((g) => g.faction !== 的.faction && !g.lord && g.at !== 的.id && !g.captive); 客.at = 的.id; 客.retinue = 777;
  const 将 = 城の将(s, 的), 前 = [的.local, ...将.map((g) => g.retinue)];
  const 引 = 城の損を分ける(s, 的, 900), 後 = [的.local, ...将.map((g) => g.retinue)];
  確('引いた人数は、損と同じ', 引 === 900 && 前.reduce((a, v) => a + v, 0) - 後.reduce((a, v) => a + v, 0) === 900, `${前.join('・')} → ${後.join('・')}`);
  確('地の兵も、どの将の手勢も、頭数の割（半分）に減る', 後.every((v, i) => Math.abs(v - 前[i] / 2) <= 2));
  確('捕らわれの者と、よその家の者の手勢は減らない', 捕.retinue === 50 && 客.retinue === 777);
  確('地の兵の名簿が、人数に揃う', !的.rost || !的.rost.length || rosterSum(的.rost) === 的.local, `名簿${的.rost ? rosterSum(的.rost) : 'なし'}・人数${的.local}`);
  const 名簿の違い = 将.filter((g) => (g.rost || []).length && rosterSum(g.rost) !== g.retinue);
  確('手勢の名簿も、人数に揃う', 名簿の違い.length === 0, 名簿の違い.map((g) => `${g.name}${rosterSum(g.rost)}/${g.retinue}`).join(' '));
  const 前2 = 城方(s, 的); 確('損が城方より多ければ、城方の数で止まる（負にならない）', 城の損を分ける(s, 的, 99999) === 前2 && 城方(s, 的) === 0 && 的.local === 0);
  確('城方がいなければ、何も引かない', 城の損を分ける(s, 的, 100) === 0 && 城の損を分ける(s, 的, 0) === 0 && 城の損を分ける(s, null, 10) === 0);
}

console.log('── 二　着いた月の野戦');
{
  const 比ら = []; let 勝 = 0, 負 = 0, 囲 = 0;
  for (let 種 = 1; 種 <= 60; 種++) {
    賽を据える(種 * 7919);
    const { s, 的 } = 盤({ 地: 1400, 手: [900, 500], 寄: 種 % 2 ? 5300 : 1500 }), 前 = 城方(s, 的), 前地 = 的.local;
    const t = resolveOffscreen(s, 'y1', 的.id), 後の城 = t.castles.find((c) => c.id === 的.id);
    if (後の城.faction !== 的.faction) { 勝++; continue; }
    const 後 = 城方(t, 後の城); 比ら.push([後の城.local / 前地, 後 / 前]);
    if ((t.sieges || []).some((x) => x.castleId === 的.id)) 囲++; else 負++;
  }
  確('地の兵の減り方と、城方全体の減り方が同じ割', 比ら.length > 30 && 比ら.every(([a, b]) => Math.abs(a - b) < 0.006), `${比ら.length}回。いちばん離れて${Math.max(...比ら.map(([a, b]) => Math.abs(a - b))).toFixed(4)}`);
  確('寄せ手が勝てば囲みに入り、城方は四割六分から六割六分が残る', 囲 > 10 && 比ら.filter(([, b]) => b < 0.7).every(([, b]) => b > 0.45), `囲み${囲}・退けた${負}・落ちた${勝}`);
}
{
  /* 地の兵が二百を切れば、その月に落ちる（これまでどおり。手勢の厚い城でも、損が手勢にも分かれるぶん、切りにくくなった） */
  let 落 = 0, 保 = 0, 退 = 0, 違 = 0;
  for (let 種 = 1; 種 <= 80; 種++) {
    賽を据える(種 * 104729);
    const 地 = 種 % 2 ? 260 : 700, { s, 的 } = 盤({ 地, 手: [600, 530], 寄: Math.round((地 + 1130) * 1.9) });
    const t = resolveOffscreen(s, 'y1', 的.id), 後の城 = t.castles.find((c) => c.id === 的.id);
    if (後の城.faction !== 的.faction) { 落++; if (地 !== 260) 違++; } else if (!(t.sieges || []).some((x) => x.castleId === 的.id)) 退++; else { 保++; if (後の城.local < 200) 違++; }
  }
  確('地の兵が二百を切った城は、その月に落ちる。切らなければ囲みに入る', 落 >= 10 && 保 >= 10 && 違 === 0, `落ちた${落}・囲み${保}・退けた${退}・違い${違}`);
}

(async () => {
  const 文 = () => document.body.textContent.replace(/\s+/g, ' ');
  const 描く = async (要, 見) => { const root = createRoot(document.getElementById('r')); await act(async () => { root.render(要); }); await 見(); await act(async () => { root.unmount(); }); };
  const 数 = (n) => Math.round(n).toLocaleString('ja-JP');

  console.log('── 三　画面の守り手の数');
  {
    const { s, 的 } = 盤({ 地: 120, 手: [700, 430], 遊: 'takeda', 攻: 'takeda' });
    s.armies[0].sieging = true; const sg = { castleId: 的.id, armyId: 'y1', months: 1, decided: null }; s.sieges = [sg];
    await 描く(React.createElement(SiegePanel, { g: s, sg, onChoose: () => {} }), async () => {
      const m = 文().match(/守り手（[^）]*）\s*([\d,]+)人/); 確('囲みの札の守り手は、地の兵と手勢を合わせた数', !!m && m[1] === 数(1250), m ? `${m[1]}人` : '無い');
    });
    /* 攻め寄せる先の一覧：武田の城に陣を張る軍から、次に攻める城を選ぶ */
    const 近 = s.castles.find((c) => c.faction === 'takeda' && (H.ROAD_ADJ[c.id] || []).some((id) => (s.castles.find((x) => x.id === id) || {}).faction !== 'takeda'));
    Object.assign(s.armies[0], { at: 近.id, sieging: false, 在陣: 近.id, path: [] }); s.sieges = [];
    await 描く(React.createElement(攻め寄せる問い, { g: s, armyId: 'y1', onClose: () => {}, onGo: () => {} }), async () => {
      const 行 = [...document.querySelectorAll('label')].map((l) => l.textContent.replace(/\s+/g, ' ')).filter((t) => /城兵/.test(t));
      const 違い = 行.filter((t) => { const c = s.castles.find((x) => t.trim().startsWith(x.name) && t.includes(s.factions[x.faction].name)); return !c || !t.includes(`城兵 ${数(城方(s, c))}`); });
      確('攻め寄せる先の一覧の城兵は、どの城も手勢を合わせた数', 行.length > 3 && 違い.length === 0, `${行.length}城・違い${違い.length}${違い[0] ? '　' + 違い[0] : ''}`);
      確('手勢のいる城が一覧にある（確かめが空振りでない）', 行.some((t) => { const c = s.castles.find((x) => t.trim().startsWith(x.name)); return c && 手勢(s, c) > 0; }));
    });
    /* 号令の城の一覧 */
    await 描く(React.createElement(号令の帳, { g: s, onSend: () => {}, onClose: () => {} }), async () => {
      const 釦 = [...document.querySelectorAll('button')].filter((b) => /（\d+城）/.test(b.textContent)); let 見た = 0, 違い = 0, 手 = 0, 例 = '';
      for (const b of 釦) {
        await act(async () => { b.click(); });
        for (const d of [...document.querySelectorAll('div')].filter((x) => /城兵 [\d,]+／道のり/.test(x.textContent) && x.children.length === 3 && x.children[0].tagName === 'SPAN')) {
          const c = s.castles.find((x) => x.name === d.children[0].textContent && x.kuni === d.children[1].textContent); 見た++; if (c && 手勢(s, c) > 0) 手++;
          if (!c || !d.textContent.includes(`城兵 ${数(城方(s, c))}／`)) { 違い++; 例 = d.textContent; }
        }
      }
      確('号令で攻める城の一覧の城兵も、手勢を合わせた数', 見た > 3 && 手 > 0 && 違い === 0, `${見た}城（手勢のいる城${手}）・違い${違い}${例}`);
    });
  }

  console.log('── 四　旗頭の報せ');
  {
    let 見た = 0, 違い = 0, 例 = '';
    for (let 種 = 1; 種 <= 30; 種++) {
      賽を据える(種 * 6007);
      const { s, 的 } = 盤({ 地: 1500, 手: [900, 600], 寄: 5700, 遊: 'takeda', 攻: 'takeda', 旗: true }), 前の数 = JSON.stringify(s.方面の報せ || null).length;
      const t = resolveOffscreen(s, 'y1', 的.id), 帳 = JSON.stringify(t).match(/葛尾城を囲んだ（城兵([\d,]+)人/); if (!帳) continue;
      見た++; const c = t.castles.find((x) => x.id === 的.id); if (帳[1] !== 数(城方(t, c))) { 違い++; 例 = `${帳[1]}・${城方(t, c)}・${前の数}`; }
    }
    確('「囲んだ（城兵○人）」の数は、残った城方すべて', 見た > 5 && 違い === 0, `${見た}回・違い${違い}${例}`);
  }

  確('画面の誤りが出ていない', errs.length === 0, errs[0] || '');
  console.log(咎.length ? `\nエラー: ${咎.join('／')}` : '\nエラー: なし');
  process.exit(咎.length ? 1 : 0);
})();
