/* 守り手の数（囲みの札・攻め寄せる先の一覧・号令の城の一覧・旗頭の囲みの報せ）。

   城を守って戦うのは、城の兵（地域家臣団）と、城にいる将の手勢の両方である。全国マップの城の印に添える数と、城の札の
   「城の兵」は両方を数えていたが、この四か所は城の兵だけを出していた。手勢の厚い城ほど、実際より少なく見えた
   （はじめの葛尾城なら、二千二百人の籠る城が千七十人と出た）。

     一　囲みの札・攻め寄せる先の一覧・号令の城の一覧：守り手の数は、手勢も合わせた数
     二　旗頭の報せ「囲んだ（城兵○人）」も、手勢を合わせた数
     三　直したのは出す数だけで、戦の決まり（損の引き方・落ちる決まり）は変えていない */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
global.requestAnimationFrame = (cb) => setTimeout(() => cb(0), 4); global.cancelAnimationFrame = (id) => clearTimeout(id);
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
dom.window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => ({ addColorStop: () => {}, width: 10 }) });
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 300));
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { initState, resolveOffscreen, createRoot, act, React, SiegePanel, 攻め寄せる問い, 号令の帳 } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
const 賽を据える = (種) => {
  let x = 種 | 0;
  Math.random = () => { x |= 0; x = (x + 0x6D2B79F5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const 城の将 = (s, c) => s.generals.filter((g) => g.at === c.id && g.faction === c.faction && !g.captive);
const 手勢 = (s, c) => 城の将(s, c).reduce((a, g) => a + (g.retinue || 0), 0);
const 城方 = (s, c) => c.local + 手勢(s, c);

/* 武田が、村上の葛尾城（手勢の厚い城）を攻める盤 */
const 盤 = ({ 地 = 1000, 手 = [700, 400], 寄 = 9000, 旗 = false } = {}) => {
  const s = initState('takeda'), 的 = s.castles.find((c) => c.id === 'katsurao'), 元 = s.castles.find((c) => c.faction === 'takeda');
  的.local = 地;
  const 将 = 城の将(s, 的).slice(0, 手.length); 将.forEach((g, i) => { g.retinue = 手[i]; });
  for (const g of 城の将(s, 的).slice(手.length)) g.at = 's_dokoka';                       // 数を読みやすくするため、残りの将は外す
  const 率 = s.generals.find((g) => g.faction === 'takeda' && !g.captive && g.at === 元.id);
  率.retinue = 500; 率.at = null;
  s.armies.push({ id: 'y1', name: '寄せ手', faction: 'takeda', from: 元.id, gens: [率.id], men: 寄, local: 寄 - 500, localTrain: 60, at: 的.id, path: [的.id], prog: 1, food: 99999, ...(旗 ? { 旗頭: 率.id } : {}) });
  s.pendingArrivals = ['y1'];
  return { s, 的, 率, 将 };
};

(async () => {
  const 文 = () => document.body.textContent.replace(/\s+/g, ' ');
  const 描く = async (要, 見) => { const root = createRoot(document.getElementById('r')); await act(async () => { root.render(要); }); await 見(); await act(async () => { root.unmount(); }); };
  const 数 = (n) => Math.round(n).toLocaleString('ja-JP');

  console.log('── 一　画面の守り手の数');
  {
    const { s, 的 } = 盤({ 地: 120, 手: [700, 430] });
    /* 捕らわれの者と、よその家の者の手勢は数えない */
    const 捕 = s.generals.find((g) => g.faction !== 的.faction && !g.lord && g.at !== 的.id); 捕.at = 的.id; 捕.captive = true; 捕.retinue = 50;
    const 客 = s.generals.find((g) => g.faction !== 的.faction && !g.lord && g.at !== 的.id && !g.captive); 客.at = 的.id; 客.retinue = 777;
    s.armies[0].sieging = true; const sg = { castleId: 的.id, armyId: 'y1', months: 1, decided: null }; s.sieges = [sg];
    await 描く(React.createElement(SiegePanel, { g: s, sg, onChoose: () => {} }), async () => {
      const m = 文().match(/守り手（[^）]*）\s*([\d,]+)人/); 確('囲みの札の守り手は、城の兵と将の手勢を合わせた数（捕らわれの者・よその家の者は数えない）', !!m && m[1] === 数(1250), m ? `${m[1]}人` : '無い');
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

  console.log('── 二　旗頭の報せ');
  {
    let 見た = 0, 違い = 0, 例 = '', 手勢減 = 0;
    for (let 種 = 1; 種 <= 12; 種++) {
      賽を据える(種 * 6007);
      const { s, 的, 将 } = 盤({ 地: 1500, 手: [900, 600], 寄: 12000, 旗: true }), 前 = 将.reduce((a, g) => a + g.retinue, 0);
      const t = resolveOffscreen(s, 'y1', 的.id), 帳 = JSON.stringify(t).match(/葛尾城を囲んだ（城兵([\d,]+)人/); if (!帳) continue;
      見た++; const c = t.castles.find((x) => x.id === 的.id); if (帳[1] !== 数(城方(t, c))) { 違い++; 例 = `${帳[1]}・${城方(t, c)}`; }
      if (手勢(t, c) !== 前 && !/本陣を衝いた/.test(JSON.stringify(t.chronicle))) 手勢減++;
    }
    確('「囲んだ（城兵○人）」の数は、残った城方すべて', 見た > 5 && 違い === 0, `${見た}回・違い${違い}${例}`);
    確('戦の決まりは変えていない（着いた月の野戦の損は、これまでどおり城の兵から引く）', 手勢減 === 0, `手勢の減った回 ${手勢減}`);
  }

  確('画面の誤りが出ていない', errs.length === 0, errs[0] || '');
  console.log(咎.length ? `\nエラー: ${咎.join('／')}` : '\nエラー: なし');
  process.exit(咎.length ? 1 : 0);
})();
