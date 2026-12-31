/* 城攻めの堀（battle/castleMap.js 堀の輪ら・堀の帯か・堀の持ち場・堀を回る、battle/engine.js 堀を踏めるか）。

   遊ぶ側の申し出は「城攻めの堀に落ちまくっているのが気になります。堀での挙動以外は概ね問題
   ありません。堀に落ちないような移動と門の攻めができればしたいです」であった。測ると、寄せ手
   六千五百の清洲攻めで、兵の一割七分ほど（千百人あまり）が水堀の中に立っていた。隊の道は堀を
   避けて引いてあるが、組（五十人の列）は陣形の席へまっすぐ歩くので、堀の外を回る隊は陣の片側が、
   橋を渡る隊は橋より広い陣の両脇が、門に取り付いた隊は陣の後ろの列が、堀に掛かっていた。
   ここで確かめること。
     一、輪と橋   … 堀は「輪と橋」の寸法で持つ。橋は外の門ごとに一つ、出城の空堀には前と背の
                    土橋。輪の寸法は、地の判じ（堀・空堀・橋）と食い違わない
     二、持ち場   … 堀に掛かった席は、隊が堀の外にいれば外の岸へ、橋の上か橋の前にいれば橋の幅へ、
                    塀の下の帯を行くなら帯の内へ寄せる。堀の向こうの席も、隊のいる側の岸へ出す。
                    岸の席は一線に重ねない
     三、回り道   … まっすぐ歩くと堀を跨ぐ組は、橋の口（城を挟むなら輪の角）へ向かう
     四、水堀     … 采配に任せた城攻めで、崩れていない組が水堀に立つ時が無い。将と馬廻の絵も堀の上に
                    立たない。組は橋を渡り、門を叩く
     五、空堀     … 山城の空堀でも同じ
     六、出城     … 出城の空堀にも立たない。土橋を渡って出城の門を叩く
     七、回る隊   … 堀ぎわを回って裏の門へ向かう隊の組は、堀の外の岸を行く（翼の組だけが遠くの橋へ
                    走って、隊が足を緩めることが無い）。裏の門に取り付く
     八、出る     … 堀の向こうへの道は、見通せても堀を突っ切らず橋を渡る（旗印も堀に入らない）。
                    堀の中を押した下知は岸で止まる。堀の中に置かれた組は岸へ上がる。崩れた隊は
                    堀を越えて逃げられる（堀の内に取り残されない）
     九、速さ     … 席の寄せ直しと回り道の判じは軽い
     十、兵の絵   … 組の芯は岸にいても、列の後ろや脇の兵が水の上に描かれていた（城攻めの眺めを作り替えて目に付いた）。
                    一人ずつの立ち所も、岸か橋の上に収まる。一列には重ねない。崩れて堀を越える組は寄せない。
                    四〜六の戦でも、描く兵が堀の中に立たない（battle/castleMap.js 堀と兵の絵・battle/shinga.js） */
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const entry = path.join(ROOT, 'build', 'hori-entry.js');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(entry,
  'export { buildCastleMap, layoutCastleField, setBattleMap, 寄せ手の陣, 堀の輪ら, 堀の帯か, 堀の持ち場, 堀を回る, 堀を跨ぐか, 堀の岸へ, 城の中の道, 出城の内か, 堀のきわか, 堀の兵の所, 堀の兵の道, 堀から出す } from "../src/battle/castleMap.js";\n'
+ 'export { makeCorps, placeSquads, corpsMen, issueOrder, 門へ向かわせる, 城の中を動かす } from "../src/battle/corps.js";\n'
+ 'export { battleAI } from "../src/battle/ai.js";\n'
+ 'export { createBattle, stepBattle } from "../src/battle/engine.js";\n'
+ 'export { FIELD, terrainAt, passable, fieldScale, setFieldKind } from "../src/battle/field.js";\n'
+ 'export { 持ち場を並べる } from "../src/battle/defense.js";\n'
+ 'export { 新絵状態を進める, 組の見た目 } from "../src/battle/shinga.js";\n'
+ 'export { 守りの割り付け } from "../src/core/garrison.js";\n');
const out = path.join(ROOT, 'build', 'hori.cjs');
esbuild.buildSync({ entryPoints: [entry], bundle: true, format: 'cjs', outfile: out, loader: { '.jsx': 'jsx' }, logLevel: 'error' });
const A = require(out);

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};
let 種 = 0x5eed;
Math.random = function () {
  種 |= 0; 種 = (種 + 0x6D2B79F5) | 0;
  let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const 将 = (i, 器 = 60) => ({ id: `g${i}`, name: `将${i}`, lead: 器 + 2, valor: 器, wit: 58, gov: 55, retinue: 500, retTrain: 70, unity: 60 });
/* 構えの違う三城（tests/demaru と同じ組み方）。清洲は水堀の平城、吉田郡山は空堀の山城 */
const 城々 = { 清洲: ['kiyosu', '清洲城', 55, 0xdeadbeef], 郡山: ['koriyama_a', '吉田郡山城', 72, 0x9e3779b1] };
function 組む(名, 出城 = false) {
  const [id, name, def, s] = 城々[名];
  A.setFieldKind('街道');
  const castle = { id, name, def, local: 1200, localTrain: 70, najimi: 70, rost: null, 出城: 出城 ? { 名: '出城' } : null };
  const m = A.layoutCastleField(A.buildCastleMap(castle), { 広く: true, 城id: id, 種: s });
  A.setBattleMap(m);
  return m;
}
const 堀の地 = { moat: 1, karabori: 1 };
const 堀か = (x, y) => !!堀の地[A.terrainAt(x, y)];
/* 輪の内（0）・帯（1）・外（2） */
const 側 = (R, x, y) => { const dx = Math.abs(x - R.cx), dy = Math.abs(y - R.cy); return dx <= R.内w && dy <= R.内h ? 0 : dx <= R.外w && dy <= R.外h ? 1 : 2; };
const 面の点 = (R, face, u, v) => (face === 'S' ? { x: R.cx + u, y: R.cy + v } : face === 'N' ? { x: R.cx + u, y: R.cy - v }
  : face === 'E' ? { x: R.cx + v, y: R.cy + u } : { x: R.cx - v, y: R.cy + u });
const 内外 = (R, face) => (face === 'S' || face === 'N' ? [R.内h, R.外h] : [R.内w, R.外w]);
const 橋の芯 = (R, B) => { const [内, 外] = 内外(R, B.face); return 面の点(R, B.face, (B.u0 + B.u1) / 2, (内 + 外) / 2); };
/* 輪の寸法で見た「橋でない帯」 */
const 帯の水 = (R, x, y) => {
  if (側(R, x, y) !== 1) return false;
  const dx = x - R.cx, dy = y - R.cy;
  for (const B of R.橋) {
    const u = B.face === 'S' || B.face === 'N' ? dx : dy, v = B.face === 'S' ? dy : B.face === 'N' ? -dy : B.face === 'E' ? dx : -dx;
    if (v > 0 && u >= B.u0 && u <= B.u1) return false;
  }
  return true;
};

console.log('■ 一、輪と橋');
for (const [名, 出城, 題] of [['清洲', false, '清洲城（水堀）'], ['郡山', false, '吉田郡山城（空堀）'], ['清洲', true, '清洲城（出城あり）']]) {
  const m = 組む(名, 出城), 輪 = A.堀の輪ら(m), R = 輪[0];
  確(`${題}：堀の輪は${出城 ? '二つ（城の堀と出城の空堀）' : '一つ'}`, 輪.length === (出城 ? 2 : 1), `${輪.length}`);
  確(`${題}：橋は外の門ごとに一つ`, R.橋.length === m.layers[0].gates.length, `橋 ${R.橋.length}・門 ${m.layers[0].gates.length}`);
  確(`${題}：橋の真ん中は橋の地で、堀の帯の内`, R.橋.every((B) => { const p = 橋の芯(R, B); return A.terrainAt(p.x, p.y) === 'bridge' && A.堀の帯か(m, p.x, p.y); }),
    R.橋.map((B) => { const p = 橋の芯(R, B); return A.terrainAt(p.x, p.y); }).join('・'));
  if (出城) {
    const D = 輪[1];
    確(`${題}：出城の空堀には、前と背に土橋が一つずつ`, D.橋.length === 2 && D.橋.every((B) => { const p = 橋の芯(D, B); return A.terrainAt(p.x, p.y) === 'bridge2'; }),
      D.橋.map((B) => { const p = 橋の芯(D, B); return `${B.face}:${A.terrainAt(p.x, p.y)}`; }).join('・'));
  }
  /* 輪の寸法と地の判じを、輪のまわりの升目で突き合わせる（際の一歩半は除く） */
  let 数 = 0, 違い = 0, 水 = 0; const 例 = [];
  for (const Q of 輪) {
    for (let y = Q.cy - Q.外h - 30; y <= Q.cy + Q.外h + 30; y += 7) for (let x = Q.cx - Q.外w - 30; x <= Q.cx + Q.外w + 30; x += 7) {
      const dx = Math.abs(x - Q.cx), dy = Math.abs(y - Q.cy);
      const 際 = (v, e) => Math.abs(v - e) < 1.5;
      if (際(dx, Q.内w) || 際(dx, Q.外w) || 際(dy, Q.内h) || 際(dy, Q.外h)) continue;
      if (Q.橋.some((B) => { const u = B.face === 'S' || B.face === 'N' ? x - Q.cx : y - Q.cy; return Math.abs(u - B.u0) < 1.5 || Math.abs(u - B.u1) < 1.5; })) continue;
      if (側(Q, x, y) !== 1) continue;
      数++;
      const 寸 = 帯の水(Q, x, y), 地 = 堀か(x, y);
      if (寸) 水++;
      if (寸 !== 地) { 違い++; if (例.length < 3) 例.push(`(${Math.round(x - Q.cx)},${Math.round(y - Q.cy)})${A.terrainAt(x, y)}`); }
    }
  }
  確(`${題}：輪の寸法は地の判じ（${m.moat.空堀 ? '空堀' : '水堀'}と橋）と食い違わない`, 違い === 0 && 水 > 200, `帯の升目 ${数}・うち堀 ${水}・食い違い ${違い}${例.length ? ' ' + 例.join(' ') : ''}`);
}

console.log('■ 二、持ち場');
{
  const m = 組む('清洲'), R = A.堀の輪ら(m)[0];
  const 南 = R.橋.find((B) => B.face === 'S'), 橋芯 = 橋の芯(R, 南), 心u = (南.u0 + 南.u1) / 2;
  const 半 = 140;
  /* 堀の外（南の岸、橋から離れた所）を行く隊 */
  const 隊 = { x: R.cx + 南.u1 + 260, y: R.cy + R.外h + 40 };
  const 水の席 = { x: 隊.x - 30, y: R.cy + (R.内h + R.外h) / 2 }, 浅い席 = { x: 隊.x - 30, y: R.cy + R.外h - 6 }, 塀下の席 = { x: 隊.x - 30, y: R.cy + R.内h - 20 };
  const p1 = A.堀の持ち場(m, 隊.x, 隊.y, 半, 半, 水の席.x, 水の席.y), p0 = A.堀の持ち場(m, 隊.x, 隊.y, 半, 半, 浅い席.x, 浅い席.y);
  const p2 = A.堀の持ち場(m, 隊.x, 隊.y, 半, 半, 塀下の席.x, 塀下の席.y);
  確('堀の外を行く隊：水に掛かった席は、隊の側の外の岸へ出る', !!p1 && 側(R, p1.x, p1.y) === 2 && !堀か(p1.x, p1.y) && p1.y > R.cy + R.外h && Math.abs(p1.x - 水の席.x) < 1e-6,
    p1 ? `岸から ${(p1.y - R.cy - R.外h).toFixed(1)}歩` : '寄せず');
  確('堀の外を行く隊：堀の向こう（塀の下）の席も、外の岸へ出る', !!p2 && 側(R, p2.x, p2.y) === 2 && !堀か(p2.x, p2.y) && p2.y > R.cy + R.外h,
    p2 ? `岸から ${(p2.y - R.cy - R.外h).toFixed(1)}歩` : '寄せず');
  確('岸の席は一線に重ねない（深く踏み込んだ席ほど岸から離す）', !!p0 && !!p1 && !!p2 && p0.y < p1.y && p1.y < p2.y,
    [p0, p1, p2].map((p) => (p ? (p.y - R.cy - R.外h).toFixed(1) : '—')).join(' < '));
  確('堀の外の席は寄せない', A.堀の持ち場(m, 隊.x, 隊.y, 半, 半, 隊.x + 40, 隊.y + 30) === null);
  確('橋の上の席は寄せない', A.堀の持ち場(m, 隊.x, 隊.y, 半, 半, 橋芯.x, 橋芯.y) === null);
  /* 橋の上の隊（門に取り付いた隊の後ろの列も同じ） */
  const 端 = 南.u1 - 心u;                                    // 橋の真ん中から端まで
  const 左 = A.堀の持ち場(m, 橋芯.x, 橋芯.y, 半, 半, 橋芯.x - 端 - 40, 橋芯.y), 右 = A.堀の持ち場(m, 橋芯.x, 橋芯.y, 半, 半, 橋芯.x + 端 + 40, 橋芯.y);
  const 中 = A.堀の持ち場(m, 橋芯.x, 橋芯.y, 半, 半, 橋芯.x + 端 + 8, 橋芯.y);
  確('橋の上の隊：水に掛かった席は、橋の幅へ絞る', [左, 右, 中].every((p) => !!p && A.terrainAt(p.x, p.y) === 'bridge'),
    [左, 右, 中].map((p) => (p ? A.terrainAt(p.x, p.y) : '—')).join('・'));
  確('絞っても横の並びは保つ', !!左 && !!右 && !!中 && 左.x < 橋芯.x && 橋芯.x < 中.x && 中.x < 右.x, [左, 中, 右].map((p) => (p ? Math.round(p.x - 橋芯.x) : '—')).join('・'));
  /* 堀の内（塀の下）にいる隊 */
  const 内 = { x: 橋芯.x, y: R.cy + R.内h - 20 };
  確('堀の内にいる隊：内の席は寄せない', A.堀の持ち場(m, 内.x, 内.y, 半, 半, 内.x + 60, 内.y) === null);
  const 後 = A.堀の持ち場(m, 内.x, 内.y, 半, 半, 内.x + 120, R.cy + (R.内h + R.外h) / 2);
  確('堀の内にいる隊：水に掛かった後ろの席は、橋の幅へ絞る', !!後 && A.terrainAt(後.x, 後.y) === 'bridge', 後 ? A.terrainAt(後.x, 後.y) : '—');
  確('堀の内にいる隊：堀の外の席は寄せない（後ろの列は岸で待つ）', A.堀の持ち場(m, 内.x, 内.y, 半, 半, 内.x + 120, R.cy + R.外h + 30) === null);
  /* 塀の下の帯を、橋から離れて行く隊（清洲の西には門が無い） */
  const 帯 = { x: R.cx - R.内w + 26, y: R.cy };
  const 帯の水 = A.堀の持ち場(m, 帯.x, 帯.y, 半, 半, R.cx - (R.内w + R.外w) / 2, 帯.y + 80), 帯の外 = A.堀の持ち場(m, 帯.x, 帯.y, 半, 半, R.cx - R.外w - 70, 帯.y - 60);
  const 帯の内か = (p) => !!p && 側(R, p.x, p.y) === 0 && !堀か(p.x, p.y) && A.passable(p.x, p.y) && p.x < R.cx - R.内w + R.帯;
  確('塀の下の帯を行く隊：堀と、堀の向こう（外）に掛かった席は、帯の内へ寄せる（遠くの橋へ飛ばさない）', 帯の内か(帯の水) && 帯の内か(帯の外)
    && Math.abs(帯の水.y - (帯.y + 80)) < 1e-6 && Math.abs(帯の外.y - (帯.y - 60)) < 1e-6 && 帯の外.x > 帯の水.x,
    [帯の水, 帯の外].map((p) => (p ? `内の際から ${(p.x - (R.cx - R.内w)).toFixed(1)}歩` : '—')).join('・'));
  確('塀の下の帯を行く隊：帯の内の席は寄せない', A.堀の持ち場(m, 帯.x, 帯.y, 半, 半, 帯.x, 帯.y + 100) === null);
}

console.log('■ 三、回り道');
{
  const m = 組む('清洲'), R = A.堀の輪ら(m)[0];
  const 南 = R.橋.find((B) => B.face === 'S');
  const 外 = { x: R.cx + 南.u1 + 220, y: R.cy + R.外h + 40 }, 塀下 = { x: R.cx + 南.u1 + 220, y: R.cy + R.内h - 20 };
  const 口 = A.堀を回る(m, 外.x, 外.y, 塀下.x, 塀下.y);
  const 橋の筋 = (p) => p.x - R.cx >= 南.u0 && p.x - R.cx <= 南.u1;
  確('外から内へ：橋の手前の口へ向かう', !!口 && 側(R, 口.x, 口.y) === 2 && 橋の筋(口) && 口.y > R.cy + R.外h && 口.y < R.cy + R.外h + 12,
    口 ? `橋の幅の内・岸から ${(口.y - R.cy - R.外h).toFixed(0)}歩` : '回らず');
  const 向こう = 口 ? A.堀を回る(m, 口.x, 口.y, 塀下.x, 塀下.y) : null;
  確('口に着いたら、橋の幅の内をまっすぐ向こうの口へ渡る', !!向こう && 橋の筋(向こう) && Math.abs(向こう.x - 口.x) < 1e-6 && 向こう.y < R.cy + R.内h + 1,
    向こう ? `内の際から ${(向こう.y - R.cy - R.内h).toFixed(0)}歩` : '回らず');
  /* 口から向こうの口までの筋は水を踏まない */
  let 水を踏む = 0;
  if (口 && 向こう) for (let k = 0; k <= 20; k++) if (堀か(口.x + (向こう.x - 口.x) * k / 20, 口.y + (向こう.y - 口.y) * k / 20)) 水を踏む++;
  確('渡る筋は水を踏まない', !!口 && !!向こう && 水を踏む === 0, `${水を踏む}`);
  const 戻り = A.堀を回る(m, 塀下.x, 塀下.y, 外.x, 外.y);
  確('内から外へ：橋の内の口へ向かう', !!戻り && 橋の筋(戻り) && 側(R, 戻り.x, 戻り.y) === 0, 戻り ? `(${Math.round(戻り.x - R.cx)},${Math.round(戻り.y - R.cy)})` : '回らず');
  確('堀を跨がない歩みは回らない（外の岸に沿う・堀の内どうし）',
    A.堀を回る(m, 外.x, 外.y, 外.x + 200, 外.y + 20) === null && A.堀を回る(m, 塀下.x, 塀下.y, 塀下.x + 100, 塀下.y) === null);
  const 北 = { x: R.cx + 60, y: R.cy - R.外h - 60 }, 南の外 = { x: R.cx + R.外w - 120, y: R.cy + R.外h + 60 };
  const 角 = A.堀を回る(m, 南の外.x, 南の外.y, 北.x, 北.y);
  確('城を挟んで外から外へ：輪の角を回る', !!角 && 側(R, 角.x, 角.y) === 2 && !堀か(角.x, 角.y) && Math.abs(Math.abs(角.x - R.cx) - R.外w - 8) < 1e-6 && Math.abs(Math.abs(角.y - R.cy) - R.外h - 8) < 1e-6,
    角 ? `(${Math.round(角.x - R.cx)},${Math.round(角.y - R.cy)})` : '回らず');
}

/* ------------------------------------------ 四〜六、采配に任せた城攻め（tests/demaru の「攻める」と同じ組み方）。
   刻みは画面と同じ〇.〇三秒 */
function 攻める(名, 出城あり, 賽, 秒) {
  種 = 賽;
  const m = 組む(名, 出城あり), [id, name, def] = 城々[名];
  const n = 6;
  const atk = [...Array(n).keys()].map((k) => {
    const sp = A.寄せ手の陣(m, k, n);
    const c = A.makeCorps('P', 将(k), 500, 1500, 75, 75, sp.x, sp.y, sp.f, '#2F5D8C');
    c.formation = '方陣'; A.placeSquads(c, true); c.auto = true;
    return c;
  });
  const 場の門 = A.持ち場を並べる(m).filter((p) => p.gate), gates = 場の門.map((p) => p.gate);
  const 城 = { id, name, faction: 'f', local: 2600, localTrain: 70, koku: 20000, def };
  const 将ら = [将(100, 76), 将(101, 66), 将(102, 60), 将(103, 56)].map((g) => ({ ...g, at: id, 本領: id, faction: 'f', captive: null }));
  const 割 = A.守りの割り付け({ generals: 将ら, castles: [城], factions: { f: { name: '某家' } }, year: 1570, month: 1 }, 城, gates);
  const def2 = [];
  for (const p of 場の門) {
    const 決 = 割.門[p.gate.key] || {};
    const gen = 決.genId ? 将ら.find((x) => x.id === 決.genId) : null;
    const 兵 = Math.max(0, Math.round(決.men || 0));
    if (!gen && 兵 < 40) continue;
    const c = A.makeCorps('E', gen || { id: `gar-${p.gate.key}`, name: '守備隊', lead: 50, valor: 30, wit: 28, gov: 30, retinue: 0, retTrain: 58, unity: 45 },
      gen ? gen.retinue : 0, 兵, 72, 72, p.x, p.y, p.f, '#B0483C');
    c.holdGate = p.gate; if (!gen) c.守備隊 = true;
    def2.push(c);
  }
  const b = A.createBattle(atk, def2, 'P');
  b.mode = 'castle'; b.map = m; b.phase = 'fight'; b.dusk = 99999;
  const 輪 = A.堀の輪ら(m), 出門 = m.出城 ? m.出城.gates[0] : null;
  let 見 = 0, 寄の堀 = 0, 城の堀 = 0, 出城の堀 = 0, 橋の上 = 0, 土橋の上 = 0, 峰 = 0, 底 = 0, 将の堀 = 0, 兵見 = 0, 兵の堀 = 0, 兵の峰 = 0, 兵の近 = 0, 近の組 = 0;
  const 取付いた = new Set();
  for (let k = 0; b.t < 秒; k++) {
    A.stepBattle(b, 0.03);
    if (k % 8 === 0) A.battleAI(b);
    /* 描く兵の立ち所（十）。門に取り付くころの七十秒を、一人ずつ見る */
    if (b.t >= 60 && b.t < 130 && k % 2 === 0) {
      A.新絵状態を進める(b, b.t / 0.6, null);
      if (k % 34 === 0) {
        let 今兵 = 0;
        for (const c of b.corps) {
          if (c.dead || c.destroyed || c.routed) continue;
          for (const q of c.squads) {
            if (!(q.men > 0) || 帯の水(輪[0], q.x, q.y) || (輪[1] && 帯の水(輪[1], q.x, q.y))) continue;
            const s = A.組の見た目(q); if (!s || !s.初) continue;
            const 立 = []; for (let n = 0; n < 50; n++) if (s.生[n]) { 兵見++; 立.push([s.sx[n], s.sy[n]]); if (帯の水(輪[0], s.sx[n], s.sy[n]) || (輪[1] && 帯の水(輪[1], s.sx[n], s.sy[n]))) 今兵++; }
            if (立.length >= 20 && A.堀のきわか(m, q.x, q.y, 8)) { let 計 = 0; for (const p of 立) { let d = 1e9; for (const r of 立) if (r !== p) d = Math.min(d, Math.hypot(p[0] - r[0], p[1] - r[1])); 計 += d; } 兵の近 += 計 / 立.length; 近の組++; }
          }
        }
        兵の堀 += 今兵; 兵の峰 = Math.max(兵の峰, 今兵);
      }
    }
    for (const g of m.gates) if (g.layer === 0 && g.slot) 取付いた.add(g.key);
    if (k % 33 === 0) {
      見++; let 今 = 0;
      for (const c of b.corps) {
        if (c.dead || c.destroyed || c.routed) continue;
        if (c.gx != null && 堀か(c.gx, c.gy)) 将の堀++;
        for (const q of c.squads) {
          if (!(q.men > 0)) continue;
          const 地 = A.terrainAt(q.x, q.y);
          if (地 === 'bridge' && c.side === 'P') 橋の上++;
          if (地 === 'bridge2' && c.side === 'P') 土橋の上++;
          if (!堀の地[地]) continue;
          if (c.side === 'P') { 今++; if (輪[1] && 側(輪[1], q.x, q.y) === 1) 出城の堀++; } else 城の堀++;
        }
        if (m.出城 && !m.出城.落ちた && c.side === 'P') {
          const mx = c.mx == null ? c.x : c.mx, my = c.my == null ? c.y : c.my;
          /* engine.js「空堀の底」と同じ見方。門に就いた隊は、前の列が堀の帯に立っていれば底にいるものとする */
          const 底に立つ = (x, y) => A.出城の内か(m, x, y, m.t + m.出城.堀 + 4) && !A.出城の内か(m, x, y, m.t);
          if (底に立つ(mx, my) || (c.門席 && c.門席.門.出城 && c.squads.some((q) => q.men > 0 && 底に立つ(q.x, q.y)))) 底++;
        }
      }
      寄の堀 += 今; 峰 = Math.max(峰, 今);
    }
    if (b.result) break;
  }
  return { m, b, 兵見, 兵の堀, 兵の峰, 兵の近: 兵の近 / Math.max(1, 近の組), 近の組, 見, 寄の堀, 城の堀, 出城の堀, 橋の上, 土橋の上, 峰, 底, 将の堀, 取付いた,
    叩いた: m.gates.filter((g) => g.layer === 0 && (g.broken || g.hp < g.max * 0.98)).length,
    出門を叩いた: !!出門 && (出門.broken || 出門.hp < 出門.max * 0.98) };
}
/* 十の後ろ半分。描く兵のうち、堀の中に立つ者（押し合いで踏み出した刹那の数人は許す。もとは延べで兵の百人に一人、多い時で二百人を超えた） */
const 兵の絵を確かめる = (r) => {
  確('描く兵も堀の上に立たない', r.兵見 > 50000 && r.兵の堀 <= r.兵見 * 0.0002 && r.兵の峰 <= 6, `延べ ${r.兵の堀}人／${r.兵見}人（いちばん多い時 ${r.兵の峰}人）`);
  確('堀のきわの組の兵は、一列に重ならずに立つ', r.近の組 > 20 && r.兵の近 > 1.2, `隣との間 平均 ${r.兵の近.toFixed(2)}歩（${r.近の組}組）`);
};
for (const [番, 名, 題] of [['四', '清洲', '水堀（清洲城）'], ['五', '郡山', '空堀（吉田郡山城）']]) {
  console.log(`■ ${番}、${題}`);
  const r = 攻める(名, false, 0x4321, 240);
  確('崩れていない寄せ手の組が堀に立つ時が無い', r.寄の堀 === 0, `延べ ${r.寄の堀}組（いちばん多い時 ${r.峰}組）・${r.見}度見た`);
  確('城方の組も堀に立たない', r.城の堀 === 0, `延べ ${r.城の堀}組`);
  確('将と馬廻（絵に描く将の居所）も堀の上に立たない', r.将の堀 === 0, `延べ ${r.将の堀}度`);
  確('組は橋を渡る', r.橋の上 > 0, `橋の上に延べ ${r.橋の上}組`);
  確('外の門の二つ以上に取り付き、門を叩く', r.取付いた.size >= 2 && r.叩いた >= 2, `取り付いた門 ${r.取付いた.size}・叩いた門 ${r.叩いた}`);
  兵の絵を確かめる(r);
}
console.log('■ 六、出城');
{
  const r = 攻める('郡山', true, 0x4321, 240);
  確('出城の空堀にも、城の堀にも、寄せ手の組が立たない', r.寄の堀 === 0, `延べ ${r.寄の堀}組（うち出城の空堀 ${r.出城の堀}組）`);
  確('将と馬廻（絵に描く将の居所）も堀の上に立たない', r.将の堀 === 0, `延べ ${r.将の堀}度`);
  確('土橋を渡って出城の門を叩く', r.土橋の上 > 0 && r.出門を叩いた, `土橋の上に延べ ${r.土橋の上}組`);
  /* 出城の射の規則（engine.js「空堀の底」）は変えていない。土橋の前に詰めた隊には今までどおり掛かる */
  確('出城の門に詰めた隊は、今までどおり出城の重い矢玉を受ける（規則は据え置き）', r.底 > 0, `掛かった延べ ${r.底}隊`);
  兵の絵を確かめる(r);
}

console.log('■ 十、兵の絵');
for (const [名, 出城, 題] of [['清洲', false, '水堀'], ['郡山', true, '空堀・出城']]) {
  const m = 組む(名, 出城);
  for (const [i, R] of A.堀の輪ら(m).entries()) {
    const B = R.橋.find((b) => b.face === 'S'), 芯u = (B.u0 + B.u1) / 2, 幅 = (B.u1 - B.u0) / 2, 印 = `${題}${i ? '（出城の堀）' : ''}`;
    /* 組の芯から二十歩の内の兵を、格子にして全部引く */
    const 引く = (p) => { const 出 = []; for (let a = -18; a <= 18; a += 1.5) for (let c = -18; c <= 18; c += 1.5) { const x = p.x + a, y = p.y + c, r = A.堀の兵の所(m, p.x, p.y, x, y); 出.push([r ? r[0] : x, r ? r[1] : y, !!r, x, y]); } return 出; };
    const 所 = { 内の岸: 面の点(R, 'S', 芯u + 幅 + 60, R.内h - 3), 外の岸: 面の点(R, 'S', 芯u + 幅 + 60, R.外h + 3), 橋の上: 面の点(R, 'S', 芯u + 幅 - 4, (R.内h + R.外h) / 2) };
    for (const [名2, p] of Object.entries(所)) {
      const L = 引く(p), 寄 = L.filter((v) => v[2]), 水 = L.filter((v) => 帯の水(R, v[0], v[1])).length, 元の水 = L.filter((v) => 帯の水(R, v[3], v[4])).length;
      const 向こう = 名2 === '橋の上' ? 0 : L.filter((v) => 側(R, v[0], v[1]) === (名2 === '内の岸' ? 2 : 0)).length;
      確(`${印}：${名2}の組の兵は、岸か橋の上に収まる`, 元の水 > 20 && 水 === 0 && 向こう === 0, `水に掛かる持ち場 ${元の水}か所 → ${水}か所`);
      const 並 = 寄.map((v) => Math.round((名2 === '橋の上' ? v[0] : v[1]) * 2));
      確(`${印}：${名2}へ寄せた兵は、一線に重ならない`, new Set(並).size >= 5, `際からの隔たり ${new Set(並).size}とおり`);
    }
    const 水の芯 = 面の点(R, 'S', 芯u + 幅 + 60, (R.内h + R.外h) / 2);
    確(`${印}：堀の中を行く組（崩れて越える隊）の兵は寄せない`, 引く(水の芯).every((v) => !v[2]));
    const 遠 = 面の点(R, i ? 'S' : 'N', 芯u + 幅 + 60, R.外h + 60);   // 城の堀は、出城の無い北で見る
    確(`${印}：堀から離れた組は、早見で外れる`, !A.堀のきわか(m, 遠.x, 遠.y, 30) && A.堀のきわか(m, 所.外の岸.x, 所.外の岸.y, 30));
    /* 遅れた兵：外の岸に残った兵は、内の組へ橋を回って追う。水へ踏み出した兵は際へ戻る */
    const 残 = 面の点(R, 'S', 芯u + 幅 + 12, R.外h + 4), 先 = A.堀の兵の道(m, 残.x, 残.y, 所.内の岸.x, 所.内の岸.y);
    確(`${印}：岸を隔てて遅れた兵は、橋の口へ向かう`, !!先 && 先.x - R.cx >= B.u0 && 先.x - R.cx <= B.u1, 先 ? `(${Math.round(先.x - R.cx - 芯u)}, ${Math.round(先.y - R.cy - R.外h)})` : 'まっすぐ');
    const 踏 = 面の点(R, 'S', 芯u + 幅 + 60, R.内h + 2), 戻 = A.堀から出す(m, 踏.x, 踏.y), 深 = A.堀から出す(m, 水の芯.x, 水の芯.y);
    確(`${印}：水へ二歩踏み出した兵は際へ戻し、深い所の兵は動かさない`, !!戻 && !帯の水(R, 戻[0], 戻[1]) && Math.hypot(戻[0] - 踏.x, 戻[1] - 踏.y) < 4 && 深 === null);
  }
}

/* 一隊だけを動かす戦。矢倉は黙らせ、城方は本丸の芯に小さな隊を一つ置く（歩みだけを見る） */
const 一隊の戦 = (m, x, y, f, 兵 = [500, 1500]) => {
  const c = A.makeCorps('P', { id: 'g0', name: '将0', lead: 70, valor: 70, wit: 60, gov: 50, retinue: 兵[0], retTrain: 70, unity: 60 },
    兵[0], 兵[1], 72, 70, x, y, f, '#2F5D8C');
  c.auto = false; c.formation = '方陣'; A.placeSquads(c, true);
  const 本丸 = m.layers[m.layers.length - 1];
  const d = A.makeCorps('E', { id: 'g9', name: '城の将', lead: 50, valor: 50, wit: 50, gov: 50, retinue: 30, retTrain: 60 }, 30, 0, 60, 60,
    m.cx + (本丸.ox || 0), m.cy + (本丸.oy || 0), 0, '#B0483C');
  d.auto = false; d.order = '待機';
  const b = A.createBattle([c], [d], 'P');
  b.mode = 'castle'; b.map = m; b.phase = 'fight'; b.dusk = 99999; b.鼓舞なし = true;
  for (const f2 of m.fac) if (f2.kind === '矢倉') f2.hp = 0;
  return { b, c };
};
const 生きた組 = (c) => c.squads.filter((q) => q.men > 0);

console.log('■ 七、回る隊');
{
  const m = 組む('清洲'), R = A.堀の輪ら(m)[0];
  const 搦手 = m.gates.find((g) => g.layer === 0 && g.face === 'N');
  const sp = A.寄せ手の陣(m, 0, 6);
  const { b, c } = 一隊の戦(m, sp.x, sp.y, sp.f);
  A.門へ向かわせる(b, c, 搦手);
  let 取付 = null, 見 = 0, 内へ = 0, 水 = 0, 回る見 = 0;
  for (let k = 0; b.t < 300; k++) {
    A.stepBattle(b, 0.03);
    if (取付 == null && 搦手.slot === c.id) 取付 = b.t;
    if (k % 33 === 0) {
      見++;
      const qs = 生きた組(c);
      水 += qs.filter((q) => 堀か(q.x, q.y)).length;
      /* 隊が堀の外にいて、どの橋からも二百歩より離れているあいだ（堀ぎわを回っているあいだ） */
      const 遠い = R.橋.every((B) => { const p = 橋の芯(R, B); return Math.hypot(p.x - c.x, p.y - c.y) > 200; });
      /* 門に取り付いた後は数えない。雨の日は足が遅く、取り付いてもしばらくは隊の芯が橋から遠いが、先頭の組はもう橋へ出ている */
      if (取付 == null && 側(R, c.x, c.y) === 2 && 遠い) { 回る見++; 内へ += qs.filter((q) => 側(R, q.x, q.y) !== 2).length; }
    }
    if (取付 != null && b.t > 取付 + 20) break;
  }
  確('南の陣から裏の搦手門へ回って取り付く', 取付 != null && 取付 < 240, 取付 == null ? '取り付かず' : `${Math.round(取付)}秒`);
  確('回っているあいだ、組は堀の外の岸を行く（堀にも、堀の向こうにも入らない）', 回る見 > 20 && 内へ === 0, `${回る見}度見て、堀の外に居ない組 延べ ${内へ}`);
  確('回るあいだも取り付いた後も、組が堀に立たない', 水 === 0, `延べ ${水}組・${見}度見た`);
}

console.log('■ 八、出る');
{
  /* 西の塀の下（清洲は西に門が無い）に収まる小さな隊（三百人）。二千人の方陣は幅が百四十歩あり、
     五十歩の帯に収まらない */
  const m = 組む('清洲'), R = A.堀の輪ら(m)[0];
  const 西の内 = { x: R.cx - R.内w + 26, y: R.cy }, 西の外 = { x: R.cx - R.外w - 260, y: R.cy };
  const 小 = [150, 150];
  const 芯の水 = (c) => (堀か(c.x, c.y) ? 1 : 0);
  {
    /* 道：外の岸から塀の下へ。まっすぐなら堀を跨ぐ（塀は挟まないので見通せる）。道は橋を渡る */
    const 道 = A.城の中の道(m, 西の外.x, 西の外.y, 西の内.x, 西の内.y);
    let 水 = 0, 橋 = 0, 数 = 0, p0 = { x: 西の外.x, y: 西の外.y };
    for (const q of 道 || []) {
      const n = Math.max(1, Math.ceil(Math.hypot(q.x - p0.x, q.y - p0.y) / 5));
      for (let k = 1; k <= n; k++) { const x = p0.x + (q.x - p0.x) * k / n, y = p0.y + (q.y - p0.y) * k / n; 数++; if (堀か(x, y)) 水++; if (A.terrainAt(x, y) === 'bridge') 橋++; }
      p0 = q;
    }
    確('堀の向こうへの道は、見通せても堀を突っ切らず、橋を渡る', !!道 && 道.length > 1 && 水 === 0 && 橋 > 0, 道 ? `道の歩み ${数 * 5}歩・うち堀 ${水 * 5}歩・橋 ${橋 * 5}歩` : '道を引かず');
    確('堀を跨がない歩みは、これまでどおりまっすぐ（道を引かない）', A.城の中の道(m, 西の外.x, 西の外.y, 西の外.x - 100, 西の外.y + 300) === null);
  }
  {
    const { b, c } = 一隊の戦(m, 西の内.x, 西の内.y, Math.PI, 小);
    for (let k = 0; k < 100; k++) A.stepBattle(b, 0.03);
    const 初 = 生きた組(c), 初の内 = 初.filter((q) => 側(R, q.x, q.y) === 0).length;
    A.城の中を動かす(b, c, 西の外.x, 西の外.y);
    const 道あり = !!(c.wp && c.wp.length);
    let 水 = 0, 芯 = 0, 外に = 0, 着 = null, 離れ = 0;
    for (let k = 0; b.t < 600; k++) {
      A.stepBattle(b, 0.03);
      if (k % 33 === 0) {
        const qs = 生きた組(c);
        水 += qs.filter((q) => 堀か(q.x, q.y)).length; 芯 += c.gx != null && 堀か(c.gx, c.gy) ? 1 : 0;
        if (側(R, c.x, c.y) !== 2) for (const q of qs) 離れ = Math.max(離れ, Math.hypot(q.x - c.x, q.y - c.y));
        外に = qs.filter((q) => 側(R, q.x, q.y) === 2).length / qs.length;
        if (着 == null && 外に === 1 && Math.hypot(c.x - 西の外.x, c.y - 西の外.y) < 80) 着 = b.t;
      }
      if (着 != null) break;
    }
    確('塀の下の隊は、初めはみな堀の内にいる', 初の内 === 初.length && 初.length >= 4, `${初の内}／${初.length}組`);
    確('堀の内から外へ動く隊は、橋を渡って着く（組も将の居所も堀に入らない）', 道あり && 着 != null && 水 === 0 && 芯 === 0,
      `${着 == null ? '着かず（外に出た組 ' + Math.round(外に * 100) + '％）' : Math.round(着) + '秒'}・堀に立った組 延べ ${水}・将の居所が堀の上 ${芯}度`);
    確('帯を行くあいだ、組は隊から離れない（遠くの橋へ先走らない）', 離れ < 150, `隊からいちばん離れた組 ${Math.round(離れ)}歩`);
  }
  {
    /* 堀の中を押した下知は、隊のいる側の岸へ寄せる */
    const 堀中 = { x: R.cx - (R.内w + R.外w) / 2, y: R.cy + 40 };
    const { b, c } = 一隊の戦(m, 西の外.x, 西の外.y, 0, 小);
    A.城の中を動かす(b, c, 堀中.x, 堀中.y);
    let 芯 = 0, 水 = 0;
    for (let k = 0; b.t < 60; k++) { A.stepBattle(b, 0.03); if (k % 33 === 0) { 芯 += 芯の水(c); 水 += 生きた組(c).filter((q) => 堀か(q.x, q.y)).length; } }
    確('堀の中を押した下知は、外の岸で止まる（隊の芯も組も堀に入らない）', 芯 === 0 && 水 === 0 && 側(R, c.x, c.y) === 2 && Math.abs(c.x - (R.cx - R.外w)) < 60,
      `隊の芯が堀の上 ${芯}度・堀に立った組 延べ ${水}・岸から ${Math.round(R.cx - R.外w - c.x)}歩`);
  }
  {
    /* 堀の真ん中に置かれた隊（常の戦では起きない）。組は岸へ上がる */
    const 堀中 = { x: R.cx - (R.内w + R.外w) / 2, y: R.cy };
    const { b, c } = 一隊の戦(m, 堀中.x, 堀中.y, Math.PI);
    const 初 = 生きた組(c).filter((q) => 堀か(q.x, q.y)).length;
    for (let k = 0; b.t < 40; k++) A.stepBattle(b, 0.03);
    const 後 = 生きた組(c).filter((q) => 堀か(q.x, q.y)).length;
    確('堀の中に置かれた組は、岸へ上がる', 初 > 0 && 後 === 0, `初め ${初}組・四十秒の後 ${後}組`);
  }
  {
    /* 崩れた隊。矢倉の矢が届く所で崩れれば、堀を越えて逃げられる。寄せ手は矢玉の届かぬ所まで退く（battle/oshihiki.js）ので、
       西の塀の下のうち、起こした矢倉の真西に立たせて見る。何も届かなければ、その場で息をつく */
    const 矢倉 = m.fac.filter((f) => f.kind === '矢倉').sort((p, q) => Math.hypot(p.x - 西の内.x, p.y - 西の内.y) - Math.hypot(q.x - 西の内.x, q.y - 西の内.y))[0];
    const { b, c } = 一隊の戦(m, 西の内.x, 矢倉.y, Math.PI, 小); 矢倉.hp = 矢倉.max;
    for (let k = 0; k < 100; k++) A.stepBattle(b, 0.03);
    const 初の内 = 生きた組(c).filter((q) => 側(R, q.x, q.y) === 0).length;
    c.routed = true; c.order = '敗走'; c.崩れた刻 = b.t; c.morale = 20;
    let 外に = 0, 峰 = 0, 渡った = 0;
    for (let k = 0; b.t < 150; k++) {
      A.stepBattle(b, 0.03);
      if (k % 33 === 0) { const qs = 生きた組(c); 渡った += qs.filter((q) => 堀か(q.x, q.y)).length; 外に = qs.length ? qs.filter((q) => 側(R, q.x, q.y) === 2).length / qs.length : 1; 峰 = Math.max(峰, 外に); }
      if (峰 === 1) break;
    }
    確('崩れた隊は堀の内に取り残されない（堀を越えて逃げる）', 初の内 >= 4 && 峰 === 1, `初め堀の内 ${初の内}組・堀の外へ出た組 ${Math.round(峰 * 100)}％・堀の中を見た延べ ${渡った}組`);
    const 静 = 一隊の戦(m, 西の内.x, 西の内.y, Math.PI, 小);
    for (let k = 0; k < 100; k++) A.stepBattle(静.b, 0.03);
    const 所 = { x: 静.c.x, y: 静.c.y }; 静.c.routed = true; 静.c.order = '敗走'; 静.c.崩れた刻 = 静.b.t; 静.c.morale = 20;
    for (let k = 0; k < 400; k++) A.stepBattle(静.b, 0.03);
    const 動 = Math.hypot(静.c.x - 所.x, 静.c.y - 所.y);
    確('矢玉の届かぬ所で崩れた寄せ手は、その場で息をつく', 動 < 60 && !生きた組(静.c).some((q) => 堀か(q.x, q.y)), `十二秒で動いた隔たり ${動.toFixed(0)}歩`);
  }
}

console.log('■ 九、速さ');
{
  const m = 組む('清洲', true), R = A.堀の輪ら(m)[0];
  const 点 = [];
  for (let i = 0; i < 400; i++) 点.push({ x: R.cx + (Math.random() * 2 - 1) * (R.外w + 120), y: R.cy + (Math.random() * 2 - 1) * (R.外h + 120) });
  const t0 = process.hrtime.bigint();
  let n = 0;
  for (let k = 0; k < 250; k++) for (let i = 0; i < 400; i++) { const p = 点[i], q = 点[(i * 7 + k) % 400]; if (A.堀の持ち場(m, q.x, q.y, 140, 140, p.x, p.y)) n++; }
  const 秒1 = Number(process.hrtime.bigint() - t0) / 1e9;
  const t1 = process.hrtime.bigint();
  let n2 = 0;
  for (let k = 0; k < 250; k++) for (let i = 0; i < 400; i++) { const p = 点[i], q = 点[(i * 7 + k) % 400]; if (A.堀を回る(m, p.x, p.y, q.x, q.y)) n2++; }
  const 秒2 = Number(process.hrtime.bigint() - t1) / 1e9;
  確('十万回の席の寄せ直しが一秒の内', 秒1 < 1, `${秒1.toFixed(3)}秒・寄せた ${n}`);
  確('十万回の回り道の判じが三秒の内', 秒2 < 3, `${秒2.toFixed(3)}秒・回った ${n2}`);
}

console.log('');
if (咎.length) { console.log('★背いた事:'); for (const x of 咎) console.log('   ' + x); }
console.log('エラー:', 咎.length ? `${咎.length}件` : 'なし');
process.exit(咎.length ? 1 : 0);
