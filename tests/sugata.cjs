/* 城の姿と城門の画面（ui/ShiroSugata.jsx）。

   遊ぶ人の申し出：「城をタップしたら自国の城攻めで使う城が見れて城防によって各城門のパラメータが見れたりできるといいですよね。
   それで、他国の城も偵察が完了していたらマップで城をタップしたら同じように城の情報まで見れるようになるといいなと思っています。」

     一　数字：画面の門の名と堅さが、城攻めの始まりの盤（buildCastleMap → layoutCastleField）と同じ。全城を四角の縄張りで、
         土地の元のある城（tests/ba/s_*.json）は実際の縄張りで比べる
     二　城防：城防が十上がると増える堅さの添え書きが、実際に組み直した城の差と合う。出城を構えた城は、出城の門も並ぶ
     三　城の帳の釦：自家の城は開ける。よその家の城は、偵察して一年のうちは開け、していなければ押せない。風雲の「見るだけ」の帳も同じ
     四　開け閉め：開くと、縄張りの要目と門の表が出る。閉じると、次の合戦へ盤も土地も残さない
     五　戻り口：「← 戻る」で城の帳へ、「地図へ戻る」で帳も閉じて地図へ。画面は帳（縦に繰る枠）の外に出し、釦は携帯の時計の帯と
         下の横棒を避けて置く（遊ぶ人の申し出：「一度見ると元のマップに戻れません。早急に戻れるように…戻るボタンを設置してください」） */
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
global.requestAnimationFrame = (cb) => setTimeout(() => cb(0), 2); global.cancelAnimationFrame = (id) => clearTimeout(id);
dom.window.requestAnimationFrame = global.requestAnimationFrame; dom.window.cancelAnimationFrame = global.cancelAnimationFrame;
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
const 書いた字 = [];
const 筆 = new Proxy({}, { set: () => true, get: (t, p) => (p === 'measureText' ? (x) => ({ width: String(x).length * 11 }) : p === 'fillText' ? (x) => { 書いた字.push(String(x)); } : p === 'canvas' ? { width: 400, height: 400 } : p === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : p === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : () => ({ addColorStop: () => {} })) });
dom.window.HTMLCanvasElement.prototype.getContext = (種) => (/webgl/.test(種) ? null : 筆);
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() { return 390; } }); Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return 420; } });
if (!dom.window.structuredClone) dom.window.structuredClone = structuredClone;
global.Path2D = dom.window.Path2D = class { moveTo() {} lineTo() {} closePath() {} rect() {} arc() {} ellipse() {} quadraticCurveTo() {} bezierCurveTo() {} addPath() {} };
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 300));
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { initState, buildCastleMap, layoutCastleField, 縄張りを引く, 城の野を組む, 城の場の名, 場を据え置く, 城を組む, 門の表, createRoot, act, React, CastleSheet, FIELD } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
const 門ら = (m) => [...(m.出城 ? [m.出城] : []), ...m.layers].flatMap((l) => l.gates.map((g) => `${l.name}${g.name}${g.max}/${g.hp}`)).join(' ');
const 表の門ら = (表) => 表.map((v) => `${v.曲輪}${v.名}${v.堅}/${v.g.hp}`).join(' ');
const 土地 = Object.fromEntries(fs.readdirSync(path.join(__dirname, 'ba')).filter((f) => /^s_/.test(f)).map((f) => [f.slice(2, -5), JSON.parse(fs.readFileSync(path.join(__dirname, 'ba', f), 'utf8'))]));

const s = initState('oda');
console.log('── 一　数字');
{
  let 違 = 0, 門 = 0, 例 = '';
  for (const c of s.castles) {
    const 表 = 門の表(城を組む(s, c, null), null, c.def), 盤 = layoutCastleField(buildCastleMap(c, null), { 広く: true, 城id: c.id }); 門 += 表.length;
    if (表の門ら(表) !== 門ら(盤)) { 違++; 例 = c.name; }
  }
  確('四角の縄張り：全城の門の名と堅さが、城攻めの盤と同じ', s.castles.length > 200 && 違 === 0, `${s.castles.length}城・門${門}・違い${違}${例}`);
  const 名ら = ['inabayama', 'inuyama', 'kiyosu', 'oka', 'nagashima'].filter((id) => 土地[id]); let 実違 = 0, 実門 = 0, 折 = 0; const 添 = [];
  for (const id of 名ら) {
    const c = s.castles.find((x) => x.id === id), 元 = 土地[id], 縄 = 城を組む(s, c, 元); if (縄.折) 折++;
    const 盤 = layoutCastleField(buildCastleMap(c, 縄張りを引く(c.id, 元)), { 広く: true, 城id: c.id, 実: (q, 域r, 開き口) => 城の野を組む(q, 元, 域r, 開き口) });
    const 仮 = 門の表(縄, null, c.def), 表 = 門の表(盤, H.実の場, c.def); 実門 += 表.length;
    if (表の門ら(仮) !== 門ら(盤) || 表の門ら(表) !== 門ら(盤)) { 実違++; 添.push(c.name); }
    if (表.some((v) => !(v.幅 > 20 && v.幅 < 200 && ['なし', '空堀', '水堀', '切岸'].includes(v.堀) && v.矢倉 >= 0 && Number.isFinite(v.登り)))) { 実違++; 添.push(`${c.name}の欄`); }
  }
  確('土地の元のある城：実際の縄張りでも、門の名と堅さが城攻めの盤と同じ', 名ら.length === 5 && 折 >= 3 && 実違 === 0, `${名ら.length}城（実際の縄張り${折}）・門${実門}・違い${実違}　${添.join(' ')}`);
  H.筋書きを解く(); H.setBattleMap(null);
}

console.log('── 二　城防');
{
  let 違 = 0, 数 = 0;
  for (const c of s.castles) for (const [d, 元] of [[40, null], [70, null], [50, 土地[c.id]]]) {
    if (元 === undefined) continue;
    const 前 = 門の表(城を組む(s, { ...c, def: d }, 元), null, d), 後 = new Map(門の表(城を組む(s, { ...c, def: d + 10 }, 元), null, d + 10).map((v) => [v.曲輪 + v.名, v.堅]));
    for (const v of 前) { const w = 後.get(v.曲輪 + v.名); if (w === undefined) continue; 数++; if (Math.abs(w - v.堅 - v.増) > 1) 違++; }
  }
  確('城防が十上がると増える堅さの添え書きが、組み直した城の差と合う', 数 > 2000 && 違 === 0, `門${数}・違い${違}`);
  const 清 = s.castles.find((c) => c.id === 'kiyosu'), 無 = 門の表(城を組む(s, { ...清, 出城: false }, null), null, 清.def), 有 = 門の表(城を組む(s, { ...清, 出城: true }, null), null, 清.def);
  確('出城を構えた城は、出城の門も並ぶ', 有.length > 無.length && 有[0].段 === -1 && 有[0].曲輪 === '出城', `${無.length} → ${有.length}`);
}

(async () => {
  const 文 = () => document.body.textContent.replace(/\s+/g, ' '), 待つ = async (ms) => { await act(async () => { await new Promise((r) => setTimeout(r, ms)); }); };
  const 姿の釦 = () => [...document.querySelectorAll('.sheet button')].find((b) => /城の姿と城門/.test(b.textContent));
  let 閉じた = 0;
  const 帳 = async (g, castle, 見るだけ, 見) => {
    const root = createRoot(document.getElementById('r'));
    await act(async () => { root.render(React.createElement(CastleSheet, { g, castle, land: false, tab: '内政', setTab: () => {}, onClose: () => { 閉じた++; }, 見るだけ })); });
    await 見(); await act(async () => { root.unmount(); });
  };
  console.log('── 三　城の帳の釦');
  const 自 = s.castles.find((c) => c.id === 'kiyosu' && c.faction === 'oda') || s.castles.find((c) => c.faction === 'oda'), 他 = s.castles.find((c) => c.id === 'inabayama');
  await 帳(s, 自, false, async () => { const b = 姿の釦(); 確('自家の城：釦が押せる', !!b && !b.disabled && b.textContent.trim() === '城の姿と城門を見る', b ? b.textContent.trim() : '無い'); });
  await 帳(s, 他, false, async () => { const b = 姿の釦(); 確('偵察していないよその城：釦は押せず、わけが書いてある', !!b && b.disabled && /偵察すれば見られる/.test(b.textContent)); if (b) await act(async () => { b.click(); }); 確('押しても開かない', !document.querySelector('.sugata')); });
  const 察 = structuredClone(s), 的 = 察.castles.find((c) => c.id === 他.id); 察.intel[的.id] = { y: 察.year, m: 察.month };
  const 見える = H.canSee(察, 的);
  await 帳(察, 的, false, async () => { const b = 姿の釦(); 確('偵察したよその城：釦が押せる', !!b && !b.disabled, `見える${見える}`); });
  await 帳(察, 的, true, async () => { const b = 姿の釦(); 確('風雲の「見るだけ」の帳でも、同じ決まりで押せる', !!b && !b.disabled); });

  console.log('── 四　開け閉め');
  for (const [題, 元] of [['土地の元が無い', null], ['土地の元がある', 土地.kiyosu]]) {
    const c = s.castles.find((x) => x.id === 'kiyosu'), g = structuredClone(s); g.castles.find((x) => x.id === 'kiyosu').faction = 'oda';
    場を据え置く(城の場の名('kiyosu'), 元); 書いた字.length = 0;
    await 帳(g, g.castles.find((x) => x.id === 'kiyosu'), false, async () => {
      await act(async () => { 姿の釦().click(); }); await 待つ(200);
      for (let k = 0; 元 && k < 60 && !/立体の眺めを描けません/.test(文()); k++) await 待つ(200);            // 土地を量り終えるまで
      const 表 = 門の表(城を組む(g, c, 元), null, c.def), 窓 = document.querySelector('.sugata'), t = 窓 ? 窓.textContent.replace(/\s+/g, ' ') : '';
      確(`${題}：縄張りの要目と、門の表が出る`, !!窓 && t.includes('清洲城') && /曲輪\d+ 門\d+ 矢倉\d+/.test(t) && 表.every((v) => t.includes(v.名) && t.includes(v.堅.toLocaleString('ja-JP'))), t.slice(0, 70));
      確(`${題}：平らな図に、門の名と堅さの札が立つ`, 表.every((v) => 書いた字.includes(`${v.名}　${v.堅.toLocaleString('ja-JP')}`)), `${書いた字.length}字列`);
      確(`${題}：登りと矢倉の欄が埋まる（「…」が残らない）`, !!窓 && !t.includes('…'));
      if (元) 確('この試験の頁は立体を描けないので、そのわけを添えて平らな図のまま見られる', /立体の眺めを描けません/.test(t), t.slice(0, 200).slice(-90));
      const 戻る = (字) => [...document.querySelectorAll('.sugata button')].find((b) => b.textContent.trim() === 字);
      確(`${題}：戻り口が二つあり、画面は城の帳（繰る枠）の外にある`, !!戻る('← 戻る') && !!戻る('地図へ戻る') && !窓.closest('.sheet'));
      const 前 = 閉じた; await act(async () => { 戻る('← 戻る').click(); });
      確(`${題}：「← 戻る」で城の帳に帰る`, !document.querySelector('.sugata') && !!document.querySelector('.sheet') && 閉じた === 前);
      確(`${題}：閉じたあと、盤も土地も残らない`, H.実の場 === null && H.terrainAt(FIELD.w / 2, FIELD.h / 2) !== undefined);
    });
  }
  場を据え置く(城の場の名('kiyosu'), null);

  console.log('── 五　戻り口');
  for (const 見るだけ of [false, true]) await 帳(s, 自, 見るだけ, async () => {
    await act(async () => { 姿の釦().click(); }); await 待つ(60); const 前 = 閉じた, b = [...document.querySelectorAll('.sugata button')].find((x) => x.textContent.trim() === '地図へ戻る'); if (b) await act(async () => { b.click(); });
    確(`「地図へ戻る」で、城の画面も城の帳も閉じる（${見るだけ ? '風雲の見るだけの帳' : '自家の城の帳'}）`, !!b && !document.querySelector('.sugata') && 閉じた === 前 + 1);
  });
  const 文の元 = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui', 'ShiroSugata.jsx'), 'utf8');
  確('上の帯は時計の帯の下から、下の釦は横棒の上に置く（端の余白を見ている）', /padding: `calc\(env\(safe-area-inset-top, 0px\) \+ 13px\)/.test(文の元) && /max\(7px, env\(safe-area-inset-bottom, 0px\)\)/.test(文の元));

  確('画面の誤りが出ていない', errs.length === 0, errs[0] || '');
  console.log(咎.length ? `\nエラー: ${咎.join('／')}` : '\nエラー: なし');
  process.exit(咎.length ? 1 : 0);
})();
