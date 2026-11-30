/* ============================================================
   開戦の釦（tests/kaisen.cjs は海路と水軍の試験。こちらは開戦の釦。ui/BattleScreen.jsx 開戦待ち・開戦する、hitori/SenakaFuda.jsx 開戦待ち）の試験

   遊ぶ人の申し出：合戦の始めに左の真ん中に出る方向キーの手引き（長い説明の札）について「開戦ボタンを作って、そのボタンが
   押されるまで表示、押したら消すかたちにしましょう」。風雲の、背中越しで始まる足軽から三百人長の合戦は、止めたまま
   方向キーの手引きと開戦の釦を出し、開戦の釦を押すまで始めない。
     一、背中越しで始まれば、止めたまま（盤の刻が進まない）手引きと開戦の釦を出す。「合戦を止めている」は出さない。
         一人の欄にも開戦の釦を出す
     二、開戦の釦（指が触れた時）を押せば、手引きと釦が消え、背中越しの微速で合戦が始まる（盤の刻が進む）
     三、開戦の釦を押さずに上の微速を押しても、開戦したことになる（手引きが消える）
     四、委ねて結果を見るでも、開戦したことになる
     五、盤の視点では、一人の欄の開戦の釦で始められる
     六、風雲でない一人働き（盤から始まる）は開戦を待たない（これまでどおり微速で始まる）
   を確かめる。
   ============================================================ */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
let rafMap = new Map(), rafId = 0;
global.requestAnimationFrame = (cb) => { rafId++; rafMap.set(rafId, cb); return rafId; };
global.cancelAnimationFrame = (id) => rafMap.delete(id);
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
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
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 180));
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, React, BattleScreen } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 0x6B5E;
Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* 野の戦を一つ仕立てる（布陣の段から） */
const 仕立てる = (種名) => {
  H.setBattleMap(null); H.setFieldSeed(種名, 'y'); H.layoutField(7000, 6);
  const W = H.FIELD.w, Hh = H.FIELD.h;
  const 将 = (i) => ({ id: `g${i}`, name: `将${i}`, lead: 65, valor: 65, wit: 58, gov: 55, retinue: 500, retTrain: 70, unity: 62 });
  const P = [0, 1].map((k) => H.makeCorps('P', 将(k), 0, 900, 75, 75, W * (0.4 + k * 0.2), Hh * 0.7, -Math.PI / 2, '#2F5D8C'));
  const E = [0, 1].map((k) => H.makeCorps('E', 将(10 + k), 0, 900, 75, 75, W * (0.4 + k * 0.2), Hh * 0.3, Math.PI / 2, '#B0483C'));
  for (const c of [...P, ...E]) { c.formation = '横陣'; H.placeSquads(c, true); }
  const b = H.createBattle(P, E, 'P');
  b.mode = 'field'; b.phase = 'deploy'; b.dusk = 1100; b.face = 'S'; b.myFar = false;
  return b;
};
/* 風雲の一人働き（十人長。手勢十人を率いる） */
const 風雲の一人 = () => ({ 身分: '足軽', 隊id: 'g0', 体力: 80, 武勇: 45, 統率: 20, 一度きり: true, 名: '与平', 風雲: true, 首の勲功: H.首の勲功, 雑兵の端: 0, 段: '十人長', 手勢: 10 });

(async () => {
  const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 8)); }); };
  const 描く = async (ctx, land = true) => {
    const root = createRoot(document.getElementById('r'));
    await act(async () => { root.render(React.createElement(BattleScreen, { ctx, land, onEnd: () => {} })); });
    await flush();
    return root;
  };
  const 釦 = (t) => [...document.querySelectorAll('.mbtn,button')].find((x) => (x.textContent || '').trim() === t);
  const 押 = async (el) => { await act(async () => { el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); }); await flush(); };
  const 触れる = async (el) => { await act(async () => { el.dispatchEvent(new dom.window.PointerEvent('pointerdown', { bubbles: true, pointerId: 3, clientX: 100, clientY: 400 })); }); await flush(); };
  const 速さの釦 = () => [...document.querySelectorAll('.hayasa button')];
  const 選ばれた = () => (速さの釦().find((x) => x.classList.contains('on')) || {}).textContent || '';
  const 手引き = () => document.querySelector('.snk-hint'), 開戦の釦 = () => document.querySelector('.snk-kaisen');
  const 欄の開戦 = () => [...document.querySelectorAll('.bpanel button')].find((x) => x.textContent.trim() === '開戦');
  const 札 = () => (document.querySelector('.snk') || {}).textContent || '';
  let 刻 = 30000;
  const 回す = async (ts) => { await act(async () => { const cbs = [...rafMap.values()]; rafMap.clear(); for (const cb of cbs) cb(ts); }); };
  const 進むか = async (b) => { await 回す((刻 += 1000)); const t0 = b.t; for (let i = 0; i < 4; i++) await 回す((刻 += 50)); return b.t - t0; };

  console.log('── 一　背中越しで始まれば、止めたまま手引きと開戦の釦を出す');
  const b1 = 仕立てる('kaisen1');
  let root = await 描く({ b: b1, pName: '織田家', eName: '今川家', pColor: '#2F5D8C', eColor: '#B0483C', place: '試しの野', mode: 'field', 一人: 風雲の一人() });
  確('背中越しで始まる（降りきっている）', (window.__降り && window.__降り()) === 1 && !!document.querySelector('.snk-me'), `u=${window.__降り && window.__降り()}`);
  確('方向キーの手引きと開戦の釦が出る', !!手引き() && !!開戦の釦() && 開戦の釦().textContent.trim() === '開戦' && 手引き().contains(開戦の釦()));
  確('合戦は止まっている（速さは停止。盤の刻が進まない）', 選ばれた() === '停止' && b1.phase === 'fight' && (await 進むか(b1)) === 0, `選ばれた釦「${選ばれた()}」・段「${b1.phase}」`);
  確('「合戦を止めている（上の微速で進める）」は出さない（開戦の釦で始める）', !/合戦を止めている/.test(札()));
  確('一人の欄にも開戦の釦を出す（盤の視点で使う）', !!欄の開戦());

  console.log('\n── 二　開戦の釦を押せば、手引きと釦が消え、微速で合戦が始まる');
  await 触れる(開戦の釦());
  確('手引きも開戦の釦も消える', !手引き() && !開戦の釦() && !欄の開戦());
  const 進み = await 進むか(b1);
  確('背中越しの微速で合戦が始まる（盤の刻が進む）', 選ばれた() === '微速' && 進み > 0, `選ばれた釦「${選ばれた()}」・四コマで ${進み.toFixed(4)} 秒`);
  確('もう手引きは出ない（与平が止まっていても）', !手引き());
  await act(async () => { root.unmount(); }); await flush();

  console.log('\n── 三　開戦の釦を押さずに微速を押しても、開戦したことになる');
  const b3 = 仕立てる('kaisen3');
  root = await 描く({ b: b3, pName: '織田家', eName: '今川家', pColor: '#2F5D8C', eColor: '#B0483C', place: '試しの野', mode: 'field', 一人: 風雲の一人() });
  確('はじめは手引きと開戦の釦が出ている', !!手引き() && !!開戦の釦());
  await 押(速さの釦().find((x) => x.textContent === '微速'));
  確('上の微速を押せば、手引きと開戦の釦が消えて進む', !手引き() && !開戦の釦() && 選ばれた() === '微速' && (await 進むか(b3)) > 0);
  await act(async () => { root.unmount(); }); await flush();

  console.log('\n── 四　委ねて結果を見るでも、開戦したことになる');
  const b4 = 仕立てる('kaisen4');
  root = await 描く({ b: b4, pName: '織田家', eName: '今川家', pColor: '#2F5D8C', eColor: '#B0483C', place: '試しの野', mode: 'field', 一人: 風雲の一人() });
  await 押(釦('委ねて結果を見る'));
  確('委ねれば手引きと開戦の釦が消える', !手引き() && !開戦の釦() && !欄の開戦());
  await act(async () => { root.unmount(); }); await flush();

  console.log('\n── 五　盤の視点では、一人の欄の開戦の釦で始められる');
  const b5 = 仕立てる('kaisen5');
  root = await 描く({ b: b5, pName: '織田家', eName: '今川家', pColor: '#2F5D8C', eColor: '#B0483C', place: '試しの野', mode: 'field', 一人: 風雲の一人() });
  await act(async () => { window.__降り(0); }); await flush();
  確('盤の視点へ昇っても、まだ止まったまま（一人の欄に開戦の釦）', !document.querySelector('.snk') && !!欄の開戦() && 選ばれた() === '停止');
  await 押(欄の開戦());
  確('一人の欄の開戦の釦で始まる（盤の微速〇.一二）', !欄の開戦() && 選ばれた() === '微速' && (await 進むか(b5)) > 0);
  await act(async () => { window.__降り(1); }); await flush();
  確('背中越しへ降りても、手引きはもう出ない', !!document.querySelector('.snk-me') && !手引き() && !開戦の釦());
  await act(async () => { root.unmount(); }); await flush();

  console.log('\n── 六　風雲でない一人働き（盤から始まる）は開戦を待たない');
  const b6 = 仕立てる('kaisen6');
  root = await 描く({ b: b6, pName: '織田家', eName: '今川家', pColor: '#2F5D8C', eColor: '#B0483C', place: '試しの野', mode: 'field', 一人: { 身分: '足軽' } });
  確('盤から始まり、微速で進む（開戦の釦は出ない）', !document.querySelector('.snk') && !欄の開戦() && 選ばれた() === '微速' && (await 進むか(b6)) > 0, `選ばれた釦「${選ばれた()}」`);
  await act(async () => { window.__降り(1); }); await flush();
  確('背中越しへ降りても、手引きと開戦の釦は出ない', !!document.querySelector('.snk-me') && !手引き() && !開戦の釦());
  await act(async () => { root.unmount(); }); await flush();

  console.log('');
  const 本の咎 = errs.filter((e) => !/not wrapped in act|Warning/.test(e));
  console.log(咎.length ? `★ ${咎.length}件の咎：${咎.join('／')}` : '確かめ：みな通った');
  console.log('エラー:', 本の咎.slice(0, 2).join(' | ') || 'なし');
  process.exit(咎.length || 本の咎.length ? 1 : 0);
})().catch((e) => {
  console.log('例外:', e.message, '\n', (e.stack || '').split('\n').slice(0, 5).join('\n'));
  console.log('エラー: 例外で終わった');
  process.exit(1);
});
