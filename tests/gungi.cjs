/* ============================================================
   軍議（物頭・侍大将。hitori/gungi.js・ui/BattleScreen.jsx 軍議の札・hitori/fuun.js 預かる隊の勲功）の試験

   遊ぶ人への案：「戦一『軍議で持ち場を願い出る・策を献じる』：合戦前に、先手・脇備え・後備えのどれを願うかを選びます（覚えで
   通るかが決まる）。知略で伏兵・迂回などの策を献じ、採用されれば盤の始めの形が変わります」。答え：「⑵いったんその提案内容で
   実装してみてください」。
     一、軍議を開けるのは、風雲の野戦で物頭（盤の身分）が組下の組頭を持つとき。城攻め・山賊退治・威力偵察・物頭より下では開かない
     二、持ち場：先手は覚え四十から、脇備えは二十五から、後備えはいつでも。容れられれば、組下（組頭の組をみな）を率いて
         預かる隊を離れ、先手は味方のいちばん前の隊の前、後備えはいちばんうしろの隊のうしろ、脇備えはいちばん外の隊の外に立つ。
         覚えが足りなければ容れられず、預かる隊の内で戦う
     三、策：伏兵は自軍に近い半分の森・林・集落に伏せ、迂回は敵の脇へ回り込んだ所に立つ。見込みは（知略－十五）÷七十（一割から
         九割）。容れられなければ持ち場を見る。総大将の作戦（battle/sakusen.js の四つ。正面・待ち受け・包む）を献じて容れられれば、全軍の
         はじめの動きがそれに変わり、持ち場も別に願い出られる。献じた伏兵が容れられれば、残りの全軍は、組下が現れるまで待つ
     四、組下の隊は主人公を将とする隊（統率・武勇・知略は主人公のもの）。組を出す・帰るの親は組下の隊。合戦が終われば、
         組下の隊はもとの隊へ戻す（損の帳も移す）
     五、勲功：組下の隊の働きで量り、持ち場の倍（先手一.五・後備え〇.七）を掛け、策が当たれば二を足す
     六、盤の画面：合戦の前に軍議の札が出て、合戦は始まらない。持ち場を選んで軍議を終えれば、組下の隊が預かる隊になって合戦が始まる
   を確かめる。値はみな仮。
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
let 種 = 0x6A11;
const 種を置く = (v) => { 種 = v; };
Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 新しい風雲 = (身分) => { const s = initState('oda'); H.風雲を始める(s); s.風雲.身分 = 身分; H.組下を整える(s); return s; };
const 兵 = (c) => Math.round(c.squads.reduce((a, q) => a + Math.max(0, q.men), 0));

/* 野の戦を一つ仕立てる。味方は本陣（総大将。預かる隊）を後ろの段の真ん中に、二隊を前の段に並べる（ui/MapScreen.jsx の並べ方と同じ形） */
const 仕立てる = (seed, 段 = 'fight') => {
  H.setBattleMap(null); H.setFieldSeed('fuun', seed); H.layoutField(7000, 6);
  const W = H.FIELD.w, Hh = H.FIELD.h;
  const 将 = (i, lord) => ({ id: `g${i}`, name: `将${i}`, lead: 65, valor: 65, wit: 58, gov: 55, retinue: 500, retTrain: 70, unity: 62, lord: !!lord });
  const P = [H.makeCorps('P', 将(0, true), 0, 1200, 75, 75, W * 0.5, Hh * 0.82, -Math.PI / 2, '#2F5D8C'),
    H.makeCorps('P', 将(1), 0, 900, 75, 75, W * 0.42, Hh * 0.74, -Math.PI / 2, '#2F5D8C'),
    H.makeCorps('P', 将(2), 0, 900, 75, 75, W * 0.58, Hh * 0.74, -Math.PI / 2, '#2F5D8C')];
  const E = [H.makeCorps('E', 将(10, true), 0, 1500, 75, 75, W * 0.5, Hh * 0.2, Math.PI / 2, '#B0483C'),
    H.makeCorps('E', 将(11), 0, 900, 75, 75, W * 0.4, Hh * 0.26, Math.PI / 2, '#B0483C')];
  for (const c of [...P, ...E]) { c.formation = '横陣'; H.placeSquads(c, true); }
  const b = H.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 段; b.dusk = 1100; b.face = 'S'; b.myFar = false;
  for (const c of P) c.auto = true;
  return { b, P, E };
};
const 回す = (b, 秒, dt = 0.25, 止め = null) => { const 終 = b.t + 秒; while (b.t < 終 && b.phase === 'fight') { H.stepBattle(b, dt); if (止め && 止め()) break; } };
/* 自陣から敵陣へ向かう軸で測った前後・左右 */
const 軸 = (b) => { const P = b.陣.P, E = b.陣.E, L = Math.hypot(E.x - P.x, E.y - P.y); return { P, ux: (E.x - P.x) / L, uy: (E.y - P.y) / L }; };
const 前後 = (b, c) => { const A = 軸(b); return (c.x - A.P.x) * A.ux + (c.y - A.P.y) * A.uy; };
const 左右 = (b, c) => { const A = 軸(b); return -(c.x - A.P.x) * A.uy + (c.y - A.P.y) * A.ux; };
const 一人を作る = (s, 改 = {}) => ({ ...H.風雲の一人(s), 隊id: 'g0', ...改 });
const 組む = (s, 改 = {}, seed = 'g1') => { const 盤 = 仕立てる(seed); const 一人 = 一人を作る(s, 改); H.組を組む(盤.b, 'g0', 一人, false); return { ...盤, 一人 }; };

(async () => {
  console.log('── 一　軍議を開けるか');
  {
    const s = 新しい風雲('物頭');
    const { b, 一人 } = 組む(s);
    確('風雲の野戦で物頭が組下を持てば開ける', H.軍議を開けるか(b, 一人, 'field') === null && 一人.覚え === s.風雲.覚え && 一人.知略 === s.風雲.知略);
    確('城攻め・山賊退治・威力偵察では開かない', H.軍議を開けるか(b, 一人, 'castle') !== null && H.軍議を開けるか(b, 一人, '主命') !== null && H.軍議を開けるか(b, 一人, '偵察') !== null);
    確('物頭より下（盤の身分が足軽）や、風雲でない合戦では開かない', H.軍議を開けるか(b, { ...一人, 身分: '足軽' }, 'field') !== null && H.軍議を開けるか(b, { ...一人, 風雲: false }, 'field') !== null);
    const 盤2 = 仕立てる('g1b');
    確('組下の組頭がいなければ開かない', H.軍議を開けるか(盤2.b, 一人, 'field') === '組下の組頭がいない');
  }

  console.log('\n── 二　持ち場');
  {
    const s = 新しい風雲('物頭'); s.風雲.覚え = 50;
    const { b, P, 一人 } = 組む(s);
    const 前の最前 = Math.max(...P.map((c) => 前後(b, c))), 本陣の兵 = 兵(P[0]);
    const 果 = H.軍議を決める(b, 一人, { 持ち場: '先手' }, 'field', () => 0.99);
    const 隊 = 果.隊;
    確('覚え五十で先手を願い出れば容れられ、組下（四百五十人）を率いて本陣を離れる', !!隊 && 兵(隊) === 450 && 兵(P[0]) === 本陣の兵 - 450 && b.corps.includes(隊), 果.文);
    確('先手は味方のいちばん前の隊のさらに前に立つ', 前後(b, 隊) > 前の最前 + 50, `組下の隊 ${Math.round(前後(b, 隊))}・前の隊 ${Math.round(前の最前)}`);
    確('組下の隊は主人公を将とする（統率・武勇・知略は主人公のもの）', 隊.gen.name === s.風雲.名 && 隊.gen.lead === s.風雲.統率 && 隊.gen.valor === s.風雲.武勇 && 隊.gen.wit === s.風雲.知略 && !隊.gen.lord);
    確('組の親は組下の隊になる（組を出せば組下の隊から出る）', b.組下.親 === 隊.id && b.組下.預かる隊 === 'g0' && (() => { const c = H.組を出す(b, 0); return !!c && c.parentId === 隊.id && 兵(隊) === 300; })());
    確('軍議を記に残す（容れられた持ち場）', b.軍議.持ち場 === '先手' && b.軍議.倍 === 1.5 && b.log.some((l) => /軍議：先手を願い出て容れられた/.test(l.text)));
  }
  {
    const s = 新しい風雲('物頭'); s.風雲.覚え = 30;
    const { b, P, 一人 } = 組む(s);
    const 果 = H.軍議を決める(b, 一人, { 持ち場: '先手' }, 'field', () => 0.99);
    確('覚え三十では先手は容れられず、預かる隊の内で戦う', !果.隊 && b.軍議.持ち場 === null && b.組下.親 === 'g0' && 兵(P[0]) === 1200 && /覚えが足りず容れられなかった（覚え40から）/.test(果.文), 果.文);
    確('容れられなかったことは、合戦のあとの勲功の記に添える', /^軍議では先手を願い出たが、覚えが足りず容れられなかった（覚え40から）。預かる隊/.test(H.預かる隊の勲功(b, 'g0').文), H.預かる隊の勲功(b, 'g0').文);
  }
  {
    const s = 新しい風雲('物頭'); s.風雲.覚え = 30;
    const { b, P, 一人 } = 組む(s);
    const 外 = Math.max(...P.map((c) => Math.abs(左右(b, c))));
    const 果 = H.軍議を決める(b, 一人, { 持ち場: '脇備え' }, 'field', () => 0.99);
    確('脇備え（覚え二十五から）は、いちばん外の隊のさらに外に立つ', !!果.隊 && Math.abs(左右(b, 果.隊)) > 外 + 50 && b.軍議.倍 === 1, 果.隊 ? `外 ${Math.round(外)}・組下 ${Math.round(左右(b, 果.隊))}` : 果.文);
  }
  {
    const s = 新しい風雲('物頭'); s.風雲.覚え = 0;
    const { b, P, 一人 } = 組む(s);
    const 最後 = Math.min(...P.map((c) => 前後(b, c)));
    const 果 = H.軍議を決める(b, 一人, { 持ち場: '後備え' }, 'field', () => 0.99);
    確('後備えは覚えに関わらず容れられ、いちばんうしろの隊のさらにうしろに立つ（勲功〇.七倍）', !!果.隊 && 前後(b, 果.隊) < 最後 - 50 && b.軍議.倍 === 0.7, 果.隊 ? `最後 ${Math.round(最後)}・組下 ${Math.round(前後(b, 果.隊))}` : 果.文);
  }

  console.log('\n── 三　策');
  {
    確('見込みは（知略－十五）÷七十で、一割から九割', Math.abs(H.策の見込み(25) - 10 / 70) < 1e-9 && H.策の見込み(10) === 0.1 && Math.abs(H.策の見込み(50) - 0.5) < 1e-9 && H.策の見込み(90) === 0.9);
    const s = 新しい風雲('物頭'); s.風雲.知略 = 50; s.風雲.覚え = 50;
    /* 伏せ場のある野を探す */
    let 盤 = null;
    for (let k = 0; k < 12 && !盤; k++) { const x = 組む(s, {}, `g3-${k}`); if (H.策の所(x.b, '伏兵', x.P[0])) 盤 = x; }
    確('伏せられる森・林・集落のある野がある', !!盤);
    if (盤) {
      const { b, 一人 } = 盤, 場 = H.策の所(b, '伏兵', 盤.P[0]);
      const 果 = H.軍議を決める(b, 一人, { 持ち場: '先手', 策: '伏兵' }, 'field', () => 0.3);
      確('知略五十（見込み五割）で伏兵の策が容れられれば、持ち場の代わりに伏せ場に伏せる', !!果.隊 && 果.隊.ambush && !果.隊.revealed && Math.hypot(果.隊.x - 場.x, 果.隊.y - 場.y) < 1
        && b.軍議.策 === '伏兵' && b.軍議.持ち場 === null && b.軍議.倍 === 1, 果.文);
      確('伏せた所は森・林・集落', ['forest', 'wood', 'village'].includes(H.terrainAt(果.隊.x, 果.隊.y)), H.terrainAt(果.隊.x, 果.隊.y));
      確('伏せ場は味方の隊のそば（二百六十歩のうち）ではない', 盤.P.every((c) => Math.hypot(c.x - 果.隊.x, c.y - 果.隊.y) >= 260 * H.fieldScale()),
        盤.P.map((c) => Math.round(Math.hypot(c.x - 果.隊.x, c.y - 果.隊.y))).join('・'));
    }
    const { b: b2, P: P2, 一人: 一人2 } = 組む(s, {}, 'g3b');
    const 果2 = H.軍議を決める(b2, 一人2, { 持ち場: '先手', 策: '迂回' }, 'field', () => 0.7);
    確('策が容れられなければ（見込み五割で〇.七を振る）、持ち場を見る（先手）', !!果2.隊 && b2.軍議.策 === null && b2.軍議.持ち場 === '先手' && /迂回の策を献じたが、容れられなかった/.test(果2.文), 果2.文);
    const { b: b3, P: P3, 一人: 一人3 } = 組む(s, {}, 'g3c');
    const 外 = Math.max(...P3.map((c) => Math.abs(左右(b3, c))));
    const 果3 = H.軍議を決める(b3, 一人3, { 策: '迂回' }, 'field', () => 0);
    確('迂回の策が容れられれば、両陣のあいだへ出て、味方のいちばん外の隊よりさらに外に立つ', !!果3.隊 && Math.abs(左右(b3, 果3.隊)) > 外 + 100 && 前後(b3, 果3.隊) > Math.max(...P3.map((c) => 前後(b3, c))),
      果3.隊 ? `左右 ${Math.round(左右(b3, 果3.隊))}・前後 ${Math.round(前後(b3, 果3.隊))}` : 果3.文);
  }

  {
    /* 総大将の作戦を献じる */
    const s = 新しい風雲('物頭'); s.風雲.知略 = 50; s.風雲.覚え = 50;
    const { b, P, 一人 } = 組む(s, {}, 'g3d'); H.作戦を決める(b, 'P', '正面');
    const 果 = H.軍議を決める(b, 一人, { 持ち場: '脇備え', 策: '包む' }, 'field', () => 0.3);
    確('総大将の作戦を献じて容れられれば、全軍のはじめの動きがそれに変わり、持ち場も別に願い出られる', b.作戦.P.鍵 === '包む' && b.軍議.全軍 && b.軍議.策 === '包む' && b.軍議.持ち場 === '脇備え' && !!果.隊, 果.文);
    回す(b, 4); 確('合戦が始まれば、全軍がその作戦で動く', P.every((c) => c.作戦中) && b.作戦.P.始 != null);
    const { b: b2, 一人: 一人2 } = 組む(s, {}, 'g3e'); H.作戦を決める(b2, 'P', '正面');
    const 果2 = H.軍議を決める(b2, 一人2, { 策: '包む' }, 'field', () => 0.9);
    確('容れられなければ、総大将の考えのまま', b2.作戦.P.鍵 === '正面' && !b2.軍議.全軍 && /片側から包む」の策を献じたが、容れられなかった/.test(果2.文), 果2.文);
    let 盤 = null; for (let k = 0; k < 12 && !盤; k++) { const x = 組む(s, {}, `g3-${k}`); if (H.策の所(x.b, '伏兵', x.P[0])) 盤 = x; }
    const 果3 = H.軍議を決める(盤.b, 盤.一人, { 策: '伏兵' }, 'field', () => 0.3); 回す(盤.b, 4);
    確('献じた伏兵が容れられれば、残りの全軍は、組下が現れるまで待つ', 盤.b.作戦.P.鍵 === '伏兵' && 盤.b.作戦.P.隊 === 果3.隊.id && 果3.隊.ambush && !果3.隊.revealed && 盤.P.every((c) => c.作戦中 && c.order === '待機'));
  }

  console.log('\n── 四・五　合戦のあと（組下の隊を戻す・勲功）');
  {
    const s = 新しい風雲('物頭'); s.風雲.覚え = 60;
    種を置く(0x5151);
    const { b, P, 一人 } = 組む(s, {}, 'g5');
    const 果 = H.軍議を決める(b, 一人, { 持ち場: '先手' }, 'field', () => 0.99);
    const 隊 = 果.隊;
    回す(b, 700);
    確('合戦が終わる', b.phase === 'over', `${b.phase} ${b.result}`);
    const 働 = H.軍議の働き(b);
    確('組下の隊の働きを数える（組の兵の討ち・損）', !!働 && 働.討ち > 0 && 働.損 > 0, 働 ? `討ち ${Math.round(働.討ち)}・損 ${Math.round(働.損)}・破り ${働.組}` : '');
    const 勲 = H.預かる隊の勲功(b, 'g0');
    const 素 = (働.組 * H.武将の勲功.組) + (b.result === 'P' ? H.武将の勲功.槍を合わせた勝ち : 0);
    確('勲功は組下の隊の働きに先手の倍（一.五）を掛ける', /^軍議で先手を務め、組下の隊で/.test(勲.文) && (素 === 0 || /先手の働きで1.5倍/.test(勲.文)), `${勲.勲功}：${勲.文}`);
    const 本陣の損 = Object.values(P[0].loss).reduce((a, v) => a + v, 0), 組下の損 = Object.values(隊.loss).reduce((a, v) => a + v, 0);
    H.組をみな納める(b);
    確('合戦が終われば、組下の隊はもとの隊（本陣）へ戻す（兵も損の帳も）', !b.corps.includes(隊) && b.組下.親 === 'g0' && !b.組下.預かる隊
      && Math.abs(Object.values(P[0].loss).reduce((a, v) => a + v, 0) - (本陣の損 + 組下の損)) < 1e-6 && P[0].squads.some((q) => q.組下 != null));
    const 勲2 = H.預かる隊の勲功(b, 'g0');
    確('戻したあとも勲功は変わらない', 勲2.勲功 === 勲.勲功 && 勲2.文 === 勲.文);
  }
  {
    /* 策の功：勝ち戦で伏兵が現れれば二を足す（勝ち・伏せの印を作って量る） */
    const s = 新しい風雲('物頭'); s.風雲.知略 = 80;
    let 盤 = null;
    for (let k = 0; k < 12 && !盤; k++) { const x = 組む(s, {}, `g3-${k}`); if (H.策の所(x.b, '伏兵', x.P[0])) 盤 = x; }
    const { b, 一人 } = 盤;
    const 果 = H.軍議を決める(b, 一人, { 策: '伏兵' }, 'field', () => 0);
    b.result = 'P'; b.組下の討ち = { 0: 12 }; 果.隊.feats.push('伏兵成功');
    const 勲 = H.預かる隊の勲功(b, 'g0');
    確('勝ち戦で伏兵が現れれば、策の功（二）を足す', 勲.勲功 === H.武将の勲功.槍を合わせた勝ち + H.策の功 && /伏兵の策が当たって2を足し/.test(勲.文), `${勲.勲功}：${勲.文}`);
    H.組をみな納める(b);
    確('組下の隊を戻しても、伏せの当たりは控えてある', b.軍議.伏せ成功 === true && H.預かる隊の勲功(b, 'g0').勲功 === 勲.勲功);
  }

  {
    /* 全軍の作戦の功：勝ち戦で槍を合わせていれば二を足す。持ち場を願い出たか（組下の隊で量る）、願い出ないか（預かる隊で量る）によらない */
    const s = 新しい風雲('物頭'); s.風雲.知略 = 80; s.風雲.覚え = 50;
    const 量る = (選, 勝) => { const { b, P, 一人 } = 組む(s, {}, 'g5c'), 果 = H.軍議を決める(b, 一人, 選, 'field', () => 0); b.result = 勝 ? 'P' : 'E'; b.組下の討ち = { 0: 12 }; if (!果.隊) P[0].loss = { 槍足軽: 9 }; return H.預かる隊の勲功(b, 'g0'); };
    const 甲 = 量る({ 策: '正面' }, true), 乙 = 量る({ 持ち場: '脇備え', 策: '正面' }, true), 丙 = 量る({ 策: '正面' }, false);
    確('献じた全軍の作戦で勝てば、策の功（二）を足す（組下の隊を立てても、立てなくても）', [甲, 乙].every((x) => x.勲功 === H.武将の勲功.槍を合わせた勝ち + H.策の功 && /献じた「正面から押す」の策が当た/.test(x.文)), `${甲.勲功}：${甲.文}／${乙.勲功}：${乙.文}`);
    確('負ければ足さない', 丙.勲功 === 0 && !/当た/.test(丙.文), 丙.文);
  }

  console.log('\n── 六　盤の画面：軍議の札');
  {
    const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 8)); }); };
    const 札 = () => (document.querySelector('.modal') || {}).textContent || '';
    const 欄 = () => (document.querySelector('.bpanel') || {}).textContent || '';
    const 釦 = (re, 根 = document) => [...根.querySelectorAll('button')].find((x) => re.test(x.textContent || ''));
    const 押 = async (el) => { await act(async () => { el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); }); await flush(); };
    const s = 新しい風雲('物頭'); s.風雲.覚え = 50;
    種を置く(0x6161); const { b, P } = 仕立てる('g6', 'deploy');
    const 一人 = 一人を作る(s);
    const ctx = { b, pName: '織田家', eName: '今川家', pColor: '#2F5D8C', eColor: '#B0483C', place: '那古野', mode: 'field', 一人 };
    const root = createRoot(document.getElementById('r'));
    await act(async () => { root.render(React.createElement(H.BattleScreen, { ctx, land: true, onEnd: () => {} })); }); await flush();
    確('物頭の風雲の野戦では、合戦の前に軍議の札が出て、合戦は始まらない', /軍議/.test(札()) && /持ち場を願い出る（いまの覚え 50）/.test(札()) && b.phase === 'deploy', 札().slice(0, 80));
    確('持ち場の釦に勲功の倍と覚えの条件を出す', !!釦(/^先手勲功1.5倍・覚え40から$/) && !!釦(/^後備え勲功0.7倍・いつでも$/) && !!釦(/^上司に任せる$/));
    確('策の釦に知略と見込みを出す', /策を献じる（いまの知略 \d+・容れられる見込み \d割）/.test(札()) && !!釦(/^迂回/) && !!釦(/^献じない$/));
    確('総大将の考えと、四つの作戦が並ぶ', !!b.作戦 && !!b.作戦.P && /総大将の考え/.test(札()) && H.作戦の並び.every((k) => 札().includes(H.作戦の表[k].名)), b.作戦 && b.作戦.P && b.作戦.P.鍵);
    await 押(釦(/^先手/));
    確('持ち場を選べば釦が選ばれた形になる', 釦(/^先手/).classList.contains('on') && !釦(/^上司に任せる$/).classList.contains('on'));
    確('軍議のあいだは盤のまま（背中越しには降りない）', !window.__背中の態());
    await 押(釦(/^軍議を終えて合戦へ$/));
    const 隊 = b.corps.find((c) => c.組下の隊);
    確('軍議を終えれば合戦が始まり、組下の隊が預かる隊として選ばれる', b.phase === 'fight' && !document.querySelector('.modal') && !!隊 && 欄().includes(`${隊.name} の命令`), 欄().slice(0, 120));
    const 態 = window.__背中の態();
    確('軍議を終えれば、風雲の合戦の決まりどおり背中越しに降り、地の眺めは組下の隊につく', window.__降り() === 1 && !!態 && 態.隊 === 隊, 態 ? 態.隊.name : 'まだ盤');
    確('組を出す欄の一つめは「組下の隊」', !!釦(/^組下の隊\d+人$/, document.querySelector('.bpanel')), 欄().slice(0, 160));
    await act(async () => { root.unmount(); }); await flush();
  }
  {
    const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 8)); }); };
    const s = 新しい風雲('物頭');
    const { b } = 仕立てる('g6b', 'deploy');
    const 一人 = { 身分: '物頭' };            // 風雲でない一人働き（ichinin の試しの形）
    const ctx = { b, pName: '織田家', eName: '今川家', pColor: '#2F5D8C', eColor: '#B0483C', place: '桶狭間', mode: 'field', 一人 };
    const root = createRoot(document.getElementById('r'));
    await act(async () => { root.render(React.createElement(H.BattleScreen, { ctx, land: true, onEnd: () => {} })); }); await flush();
    確('風雲でない物頭の合戦では、軍議を開かずにすぐ始まる', b.phase === 'fight' && !document.querySelector('.modal'));
    await act(async () => { root.unmount(); }); await flush();
  }

  const 拾う = errs.filter((e) => !/act\(|not wrapped|ReactDOMTestUtils/.test(e));
  if (拾う.length) console.log('\n咎めの書き出し:', 拾う.slice(0, 3));
  console.log(咎.length ? `\n★ ${咎.length}件の咎：${咎.join('／')}` : '\n確かめ：みな通った');
  console.log(`エラー: ${拾う.length ? 拾う.length + '件' : 'なし'}`);
  process.exit(咎.length || 拾う.length ? 1 : 0);
})().catch((e) => { console.log('★ 試しが途中で止まった', e && e.stack); process.exit(1); });
