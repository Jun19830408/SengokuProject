/* ==========================================================================
   要所（GDD 8.5）

   要所とは、橋・瀬・狭い口のうち、そこを塞げば相手が大きく遠回りになる所である。

   遊ぶ人の申し出は「マップを完全に入れ替えたので、このあたりの仕様もあらためて適用させたり修正させたりしたいです」「分遣隊が
   必ず橋に向かってしまって無駄な分遣隊を出したりしていました」であった。もとの守りは、野に一つだけ引いた帯の川（field.js RIVER）の
   橋を目当てにしていて、街道ごとの実際の土地の戦場（川は折れ線で、橋も瀬もいくつもある）では一度も出られなかった。橋があるという
   だけで向かわせれば、脇の瀬を渡られて無駄になる。そこで、盤ごとに道を引き、塞がれたときの損を量って、守る値打ちのある所だけを拾う。

     一、寄せ手の陣から受け手の陣への道を引き、その道が通る橋・瀬・狭い口を拾う。それぞれの軍の、退く道についても同じ
     二、そこを塞いだとして道を引き直し、延びた分（平らな野の歩に直す。下の 量る）が 要所の損 に届けば要所とする
     三、道さがしは一度に一つずつ、采配の一手（〇.六秒）ごとに進める（戦の初めに引っ掛からないように）

   守る隊の条件は五つ（下の 守る要所）。ご了承をいただいた案のとおりである。値はすべて仮
   ========================================================================== */
import { FIELD, FORESTS, RIVER, RIVERS, TERRAIN, WOODS, hasRiver, riverShift, terrainAt, 坂の足, 実の場, 野の足 } from "./field.js";
import { 交わる, 野の道 } from "./route.js";
import { corpsMen, 兵で優る, 守勢の隊 } from "./corps.js";
import { clamp } from "../core/util.js";

export const 要所の損 = 200;                    // 塞げば、相手がこれだけ遠回りになる所を要所とする（平らな野の歩。三秒半ほど）
const 渡りの限り = 4, 陸の限り = 2;              // 一つの道で量る橋・瀬と、狭い口の数
const 狭い幅 = 200, 狭い見る幅 = 160;            // 歩きよい地の幅がこれ以下なら狭い口。両脇を見る長さ
const 行き止まり = 2000;                        // 塞げばほかに道が無いときの損（歩）

/* ------------------------------------------------ 盤の渡り場

   実際の土地の野は、深みのある川の橋と瀬（battle/jitsu/watari.js の 口）。もとの野は、帯の川の橋と浅瀬。
   n … 渡る向き、u … 口の幅に沿う向き、半 … 口のまん中から岸を出るまで、開 … 口の幅の半分、川 … どの川の口か（実際の土地の野だけ。盤の川の番） */
const 近い川 = (x, y) => { let 番 = -1, 近 = 60; 実の場.実.川.forEach((r, i) => { if (r.深み) for (const [a, b] of r.節) { const d = Math.hypot(a - x, b - y); if (d < 近) { 近 = d; 番 = i; } } }); return 番; };
export function 渡り場ら() {
  if (実の場) return !実の場.渡り ? [] : 実の場.渡り.口.map((g) => ({ 種: g.橋 ? "橋" : "瀬", x: g.x, y: g.y, nx: g.nx, ny: g.ny, ux: g.ux, uy: g.uy, 半: g.半, 開: g.橋 ? 20 : g.開 + 26, 川: 近い川(g.x, g.y) }));
  if (RIVERS.length || !hasRiver() || RIVER.bot <= RIVER.top + 4) return [];
  const 口 = (種, [a, b]) => { const x = (a + b) / 2; return { 種, x, y: (RIVER.top + RIVER.bot) / 2 + riverShift(x), nx: 0, ny: 1, ux: 1, uy: 0, 半: (RIVER.bot - RIVER.top) / 2 + 16, 開: Math.max(12, Math.abs(b - a) / 2) }; };
  const 出 = []; if (RIVER.bridge[1] > RIVER.bridge[0] && !RIVER.落ちた橋) 出.push(口("橋", RIVER.bridge)); if (RIVER.ford[1] > RIVER.ford[0]) 出.push(口("瀬", RIVER.ford));
  return 出;
}
const 塞ぐ線 = (z) => ({ x0: z.x - z.ux * (z.開 + 20), y0: z.y - z.uy * (z.開 + 20), x1: z.x + z.ux * (z.開 + 20), y1: z.y + z.uy * (z.開 + 20) });
/* 道（x0, y0 から 道 の点へ）が、その所を跨ぐか。跨ぐなら、跨いだ向き（nx, ny の向きなら一、逆なら −一）。跨がなければ〇 */
export function 道が跨ぐ(z, x0, y0, 道) {
  const s = 塞ぐ線(z); let x = x0, y = y0;
  for (const p of 道 || []) { if (交わる(x, y, p.x, p.y, s)) return (p.x - x) * z.nx + (p.y - y) * z.ny >= 0 ? 1 : -1; x = p.x; y = p.y; }
  return 0;
}

/* 道を歩く手間。土地ごとの足と坂の足で割った長さ（平らな野なら、ほぼ歩数）。castleMap.js 足で量る と同じ量り方で、深み（足四分）もそのまま量る */
function 量る(x, y, 道) {
  let 重 = 0;
  for (const q of 道) { const dx = q.x - x, dy = q.y - y, L = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(L / 12)); for (let k = 0; k < n; k++) { const a = x + dx * (k + 0.5) / n, b = y + dy * (k + 0.5) / n; 重 += L / n / Math.max(0.04, 野の足(terrainAt(a, b)) * (L > 1 ? 坂の足(a, b, dx / L, dy / L, 40) : 1)); } x = q.x; y = q.y; }
  return 重;
}

/* ------------------------------------------------ 狭い口

   道を六十歩ごとにたどり、道に直角に、歩きよい地がどこまで続くかを見る。両脇の歩きにくい地（森・急な斜面・水・湿地）に
   挟まれて、幅が二百歩に足りない所のうち、いちばん狭い所を拾う */
const 歩きよい = (x, y) => { const t = TERRAIN[terrainAt(x, y)]; return !!t && (t.speed || 1) >= 0.75 && !(実の場 && 実の場.傾き(x, y) > 0.22); };
function 狭い口ら(x0, y0, 道, 渡) {
  const 点 = []; let x = x0, y = y0, 余 = 0;
  for (const p of 道) { const L = Math.hypot(p.x - x, p.y - y); if (L < 1) continue; const ux = (p.x - x) / L, uy = (p.y - y) / L; let d = 60 - 余; for (; d <= L; d += 60) 点.push({ x: x + ux * d, y: y + uy * d }); 余 = L - (d - 60); x = p.x; y = p.y; }
  const 幅 = 点.map((p, i) => {
    const a = 点[Math.max(0, i - 1)], b = 点[Math.min(点.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = (b.x - a.x) / l, ny = (b.y - a.y) / l;
    if (!歩きよい(p.x, p.y)) return null;
    const 伸び = (向) => { let 悪 = 0; for (let d = 12; d <= 狭い見る幅; d += 12) { if (歩きよい(p.x - ny * 向 * d, p.y + nx * 向 * d)) 悪 = 0; else if (++悪 >= 4) return d - 48; } return 狭い見る幅 + 1; };
    const l1 = 伸び(-1), l2 = 伸び(1); if (l1 > 狭い見る幅 || l2 > 狭い見る幅 || l1 + l2 > 狭い幅) return null;
    const ずれ = (l2 - l1) / 2; return { 種: "狭い口", x: p.x - ny * ずれ, y: p.y + nx * ずれ, nx, ny, ux: -ny, uy: nx, 半: 30, 開: (l1 + l2) / 2 + 30 };
  });
  const 出 = []; for (let i = 0; i < 幅.length; i++) { if (!幅[i]) continue; let 良 = 幅[i]; while (i + 1 < 幅.length && 幅[i + 1]) { i++; if (幅[i].開 < 良.開) 良 = 幅[i]; } if (!渡.some((z) => Math.hypot(z.x - 良.x, z.y - 良.y) < 260)) 出.push(良); }
  return 出.sort((a, b) => a.開 - b.開).slice(0, 陸の限り);
}

/* ------------------------------------------------ 要所を探る

   b.要所 = { 済, 一覧, 仕事 }。一覧の一つは、上の口に 損 と 家（{ P, E }。その側の家の方へ渡る向き。一か −一）を足したもの。
   寄 … 寄せ手から受け手への道の上にある（守る隊が守る値打ちを見る所） */
export function 要所を探る(b) {
  if (!b || b.map || b.筋書き || !b.陣 || !b.陣.P || !b.陣.E) return null;
  let z = b.要所;
  if (!z) {
    const 攻 = b.attacker === "E" ? "E" : "P", 守 = 攻 === "P" ? "E" : "P", 端 = (側) => { const p = 家の端(b, 側), q = b.陣[側]; return p.縦 ? { x: q.x, y: p.奥 ? FIELD.h - 60 : 60 } : { x: p.奥 ? FIELD.w - 60 : 60, y: q.y }; };
    z = b.要所 = { 済: false, 一覧: [], 仕事: [{ 用: "道", 側: 守, 寄: true, A: b.陣[攻], B: b.陣[守] }, { 用: "道", 側: 攻, A: b.陣[攻], B: 端(攻) }, { 用: "道", 側: 守, A: b.陣[守], B: 端(守) }] };
  }
  if (z.済) return z.一覧;
  const 仕 = z.仕事.shift(); if (!仕) { z.済 = true; return z.一覧; }
  if (仕.用 === "道") {
    const { A, B, 側 } = 仕, 道 = Math.hypot(A.x - B.x, A.y - B.y) > 120 ? 野の道(A.x, A.y, B.x, B.y) : null;
    if (道) {
      仕.素 = 量る(A.x, A.y, 道); 仕.道 = 道;
      const 渡 = 渡り場ら().filter((g) => 道が跨ぐ(g, A.x, A.y, 道)).slice(0, 渡りの限り), 後 = [...渡, ...狭い口ら(A.x, A.y, 道, 渡)].map((g) => ({ 用: "量る", 側, 寄: 仕.寄, 口: g, 元: 仕 }));
      z.仕事.unshift(...後);
    }
    return null;
  }
  const { 口, 元, 側 } = 仕, 敵側 = 側 === "P" ? "E" : "P", 向 = 道が跨ぐ(口, 元.A.x, 元.A.y, 元.道) || 1;
  const 有 = z.一覧.find((g) => Math.hypot(g.x - 口.x, g.y - 口.y) < 40);
  if (有) { if (!有.家[側]) 有.家[側] = 向 * (有.nx * 口.nx + 有.ny * 口.ny >= 0 ? 1 : -1); return null; }
  const 回 = 野の道(元.A.x, 元.A.y, 元.B.x, 元.B.y, { 塞ぐ: [塞ぐ線(口)] }), 損 = 回 ? Math.min(行き止まり, 量る(元.A.x, 元.A.y, 回) - 元.素) : 行き止まり;
  if (損 >= 要所の損) { const 新 = { ...口, 損: Math.round(損), 寄: !!仕.寄, 家: 仕.寄 ? { [側]: 向, [敵側]: -向 } : { [側]: 向 } }; if (分かれるか(b, 新, 側, 敵側)) z.一覧.push(新); }
  return null;
}
/* 両の陣が、その所の向こうとこちらに、はっきり分かれているか（退き口なら、両の陣とも手前にあるか）。同じ川を二度渡る道では、両の陣が同じ岸になる。
   そこを守っても、敵は守る隊の後ろへ出られるので、要所としない */
const 分かれるか = (b, z, 側, 敵側) => { const 己 = 家側か(z, 側, b.陣[側].x, b.陣[側].y), 敵 = 家側か(z, 側, b.陣[敵側].x, b.陣[敵側].y); return !敵 && (z.寄 ? 己 : !己); };
/* その側の家の方（盤の端）。corps.js 退き先 と同じ決め方 */
export function 家の端(b, 側) {
  const face = (b && b.face) || "S", far = !!(b && b.myFar), 縦 = face === "N" || face === "S", 遊 = 縦 ? (face === "S" ? far : !far) : (face === "E" ? far : !far);
  return { 縦, 奥: 側 === "P" ? 遊 : !遊 };
}

/* ------------------------------------------------ 川のどちらの岸か

   口の線のどちら側か、だけでは、曲がった川の離れた所にいる隊を取り違える。川を線の交わる数で見分けても、盤の端で川が二本に分かれて
   いたり、川の筋が途中で継がれていたりすると、やはり取り違えた。そこで、口の両の岸から、その川を渡らずに歩いて行ける地を、同時に塗り広げる。
   先に届いた岸の側が、その升の岸になる。ほかの深い川を越えるのは、回り道の分だけ遅く届くものとする（四十升ぶん）。
   要所を一つ見つけるごとに一度だけ塗る（九千歩の盤で、六、七千分の一秒） */
const 岸升 = 24, 岸の図ら = new WeakMap();
function 岸を塗る(z) {
  const 川ら = 実の場.実.川, w = Math.ceil(FIELD.w / 岸升), h = Math.ceil(FIELD.h / 岸升), N = w * h, 塀 = new Uint8Array(N), 札 = new Int8Array(N), 値 = new Int32Array(N).fill(1 << 30);
  川ら.forEach((r, i) => {
    if (!r.深み) return; const 印 = i === z.川 ? 2 : 1;
    for (let k = 1; k < r.節.length; k++) {
      /* 川の筋の通る升を、角も漏らさずに塗る（上下左右の升へしか進まないので、漏れなければ越えられない） */
      const [ax, ay] = r.節[k - 1], [bx, by] = r.節[k], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6)); let 前 = -1;
      for (let q = 0; q <= n; q++) { const i2 = Math.floor((ax + (bx - ax) * q / n) / 岸升), j2 = Math.floor((ay + (by - ay) * q / n) / 岸升); if (i2 < 0 || j2 < 0 || i2 >= w || j2 >= h) { 前 = -1; continue; } const m = j2 * w + i2; if (塀[m] < 印) 塀[m] = 印; if (前 >= 0 && m !== 前 && i2 !== 前 % w && j2 !== ((前 / w) | 0)) { const c = j2 * w + (前 % w); if (塀[c] < 印) 塀[c] = 印; } 前 = m; }
    }
  });
  const 桶 = Array.from({ length: 64 }, () => []); let 残 = 0;
  for (const s of [1, -1]) { const d = s * (z.半 + 36), i = clamp(Math.floor((z.x + z.nx * d) / 岸升), 0, w - 1), j = clamp(Math.floor((z.y + z.ny * d) / 岸升), 0, h - 1), m = j * w + i; if (値[m] > 0) { 値[m] = 0; 札[m] = s; 桶[0].push(m); 残++; } }
  for (let v = 0; 残 > 0 && v < 1 << 20; v++) {
    const 列 = 桶[v & 63]; if (!列.length) continue; 桶[v & 63] = [];
    for (const m of 列) {
      残--; if (値[m] !== v) continue; const i = m % w, j = (m / w) | 0;
      for (let q = 0; q < 4; q++) { const a = i + (q === 0 ? 1 : q === 1 ? -1 : 0), c = j + (q === 2 ? 1 : q === 3 ? -1 : 0); if (a < 0 || c < 0 || a >= w || c >= h) continue; const t = c * w + a; if (塀[t] === 2) continue; const u = v + (塀[t] ? 40 : 1); if (u < 値[t]) { 値[t] = u; 札[t] = 札[m]; 桶[u & 63].push(t); 残++; } }
    }
  }
  return { w, h, 札, 場: 実の場 };
}
/* その所から見て、どちら側にいるか（渡る向きを正とした隔たり） */
const 渡った隔たり = (z, 側, x, y) => ((x - z.x) * z.nx + (y - z.y) * z.ny) * (z.家[側] || 1);
/* (x, y) が、その所の家の側にあるか。川の口なら、上の 岸を塗る の図で見る。川の筋の上の升と、口のすぐそばと、狭い口は、口の線のどちら側か */
export function 家側か(z, 側, x, y) {
  if (!(z.川 >= 0 && 実の場) || Math.hypot(x - z.x, y - z.y) < z.半 + 40) return 渡った隔たり(z, 側, x, y) > 0;
  let 図 = 岸の図ら.get(z); if (!図 || 図.場 !== 実の場) { 図 = 岸を塗る(z); 岸の図ら.set(z, 図); }
  const 札 = 図.札[clamp(Math.floor(y / 岸升), 0, 図.h - 1) * 図.w + clamp(Math.floor(x / 岸升), 0, 図.w - 1)];
  return 札 ? 札 === (z.家[側] || 1) : 渡った隔たり(z, 側, x, y) > 0;
}
/* 守る隊の立つ所。家の側の、口を出た先 */
export const 守りの席 = (z, 側) => { const d = (z.家[側] || 1) * (z.半 + 36); return { x: z.x + z.nx * d, y: z.y + z.ny * d }; };
const 生きる = (c) => !c.dead && !c.destroyed && !c.潰;
const 立つ敵 = (alive, 側) => alive.filter((o) => o.side !== 側 && 生きる(o) && !o.routed && !o.withdraw);
export const 守りの兵 = 400, 親に残す兵 = 500;   // 守りに割く兵の上限と、親の隊に残す兵（corps.js 守りの組）

/* ------------------------------------------------ 守る要所（采配が守りの分遣を出してよいか）

   条件は五つ。みな揃ったときだけ出す。
     一、守る側であること（受け手。兵で大きく優る受け手は、本隊が敵の方へ出て行くので出さない）
     二、敵の通り道にあること（寄せ手から受け手への道の上）
     三、塞げば敵が二百歩より遠回りになること（要所の一覧に載っていること）
     四、敵より先に着けること
     五、本隊がそこへ行かないこと（本隊がそこにいるなら、また、本隊の道がそこを通るなら、割く用は無い）
   返すのは { 所 } か null */
export function 守る要所(b, c, alive = b.corps) {
  if (!b || b.map || b.筋書き || c.side === b.attacker || !b.要所 || !b.要所.済) return null;
  const 候 = b.要所.一覧.filter((z) => z.寄 && z.家[c.side]); if (!候.length || 兵で優る(b, c.side)) return null;
  const 敵 = 立つ敵(alive, c.side).filter((o) => !o.detach), 味方 = alive.filter((o) => o.side === c.side && 生きる(o) && !o.routed && !o.withdraw && !o.detach);
  if (!敵.length || 味方.some((o) => o.squads.some((q) => q.engaged))) return null;
  let 良 = null;
  for (const z of 候) {
    const 席 = 守りの席(z, c.side), 遠 = Math.hypot(席.x - c.x, 席.y - c.y), 敵遠 = 敵.reduce((m, o) => Math.min(m, Math.hypot(o.x - z.x, o.y - z.y)), 1e9);
    if (遠 * 1.25 > 敵遠 - 60) continue;                                                                      // 四
    if (敵.some((o) => 家側か(z, c.side, o.x, o.y))) continue;                                                 // もう渡られている
    if (!家側か(z, c.side, c.x, c.y)) continue;                                                                // 守る側がまだ向こう岸にいる
    if (味方.some((o) => Math.hypot(o.x - z.x, o.y - z.y) < 250 || !家側か(z, c.side, o.x, o.y) || o.待つ所 || 道が跨ぐ(z, o.x, o.y, o.wp && o.wp.length ? o.wp : [{ x: o.tx, y: o.ty }]))) continue;   // 五
    if (!良 || 遠 < 良.遠) 良 = { 遠, 所: z };
  }
  return 良 ? { 所: 良.所 } : null;
}

/* ------------------------------------------------ 守りの分遣の動き

   口を出た先に構え、渡って来る敵を討つ。采配が出した守りは、用が無くなれば本隊へ帰る。遊ぶ人が手ずから出した守りは、呼び戻すか、
   半ばまで討たれるまで、そこを動かない。帰るなら真を返す */
export function 要所を守る(b, c, alive, 道を付ける) {
  const z = c.守る所; if (!z) return true;
  const 席 = 守りの席(z, c.side), 遠 = Math.hypot(席.x - c.x, 席.y - c.y), 噛 = c.squads.some((q) => q.engaged), 敵 = 立つ敵(alive, c.side);
  if (遠 < 34 && !c.着いた刻) c.着いた刻 = b.t;
  if (!c.手ずから && !噛) {
    const 寄る敵 = 敵.some((o) => { const d = Math.hypot(o.x - z.x, o.y - z.y); return d < z.半 + 120 || (d < 420 && !家側か(z, c.side, o.x, o.y)); });
    /* 敵がよそを渡って、家の側へ回った */
    if (!寄る敵 && 敵.some((o) => 家側か(z, c.side, o.x, o.y) && Math.hypot(o.x - z.x, o.y - z.y) > 200)) return true;
    /* 本隊が戦い始めたのに、ここへは敵が来ない */
    if (!寄る敵 && alive.some((o) => o.side === c.side && !o.detach && 生きる(o) && (o.噛み刻 || 0) > 3)) return true;
    /* 着いて四十秒、だれも来ない */
    if (!寄る敵 && c.着いた刻 && b.t - c.着いた刻 > 40) return true;
  }
  if (遠 > 34 && !噛) 道を付ける(b, c, 席.x, 席.y);
  else {
    c.order = "守備"; c.tx = c.x; c.ty = c.y; c.wp = null; if (!c.feats.includes("橋防衛")) c.feats.push("橋防衛");
    const 向 = Math.atan2(z.y - c.y, z.x - c.x), 差 = ((向 - c.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (!噛 && c.faceTo == null && Math.abs(差) > 0.35) c.faceTo = 向;
  }
  return false;
}

/* ------------------------------------------------ 渡り場の手前で待つ（守る側の本隊）

   もとの野（帯の川）では、受け手は渡り場のこちら岸で敵を待ち、向こう岸へは出て行かない（battle/ai.js 川の掟）。街道ごとの実際の土地の戦場では
   その決まりが働かず、守る側が自分から瀬や橋を渡って、列の割れたまま寄せ手に当たっていた。渡り場は守る側の味方である（渡ると一度に列が割れ、
   橋は一組ずつしか渡れない）。そこで、寄せ手の道の上の要所へ先に着けるなら、その手前に並んで待ち、半ば渡って来た敵から討つ。

     一、守るのは、敵がまだ一隊も渡っておらず、こちらの隊のいちばん近いものが敵より先に着ける要所のうち、いちばん近い所
     二、並びは、口を出た先の正面に一隊、その左右に一隊ずつ、余る隊は後ろの段
     三、敵の組が口を出て来たら、その組に当たる。渡り切った敵の隊には、いつものとおり当たる（battle/ai.js）。向こう岸の敵へは出て行かない
     四、味方の隊が向こう岸で戦っているとき、こちらが兵で優るようになったとき、敵がよそを渡って来たときは、待つのをやめる

   返すのは { 所, 席 }（席 … 並ぶ所と向き）か、{ 所, 討つ }（口を出て来た敵の組）か、null */
const 待つ隔 = 130;
const 隊の半幅 = (c) => clamp(20 + Math.sqrt(Math.max(1, corpsMen(c))) * 2.6, 60, 170);
export function 待つ所を決める(b, 側, alive) {
  const 今 = (b.待つ所 || (b.待つ所 = {}))[側]; if (今 && 今.刻 === b.t) return 今.所;
  let 所 = null;
  if (実の場 && !b.map && !b.筋書き && 側 !== b.attacker && b.要所 && b.要所.済 && !兵で優る(b, 側)) {
    const 敵 = 立つ敵(alive, 側).filter((o) => !o.detach), 味方 = alive.filter((o) => o.side === 側 && 生きる(o) && !o.routed && !o.withdraw && !o.detach);
    if (敵.length && 味方.length) {
      const cx = 味方.reduce((t, o) => t + o.x, 0) / 味方.length, cy = 味方.reduce((t, o) => t + o.y, 0) / 味方.length; let 近 = 1e9;
      for (const z of b.要所.一覧) {
        if (!z.寄 || !z.家[側] || 敵.some((o) => 家側か(z, 側, o.x, o.y)) || 味方.some((o) => !家側か(z, 側, o.x, o.y) && o.squads.some((q) => q.engaged))) continue;
        if (味方.filter((o) => 家側か(z, 側, o.x, o.y)).length * 2 <= 味方.length) continue;                       // 本隊の半ばより多くが、もう向こう岸にいる
        const 席 = 守りの席(z, 側), 遠 = Math.min(...味方.map((o) => Math.hypot(o.x - 席.x, o.y - 席.y))), 敵遠 = Math.min(...敵.map((o) => Math.hypot(o.x - z.x, o.y - z.y)));
        if (!(今 && 今.所 === z) && 遠 * 1.1 > 敵遠 - 40) continue;
        const d = Math.hypot(cx - z.x, cy - z.y) - (今 && 今.所 === z ? 400 : 0); if (d < 近) { 近 = d; 所 = z; }
      }
    }
  }
  if (所 && !(所.告げた || (所.告げた = {}))[側]) { 所.告げた[側] = true; b.log.push({ t: b.t, text: `守る側の本隊が、${所.種}の手前に陣取って待ち受ける。` }); }
  b.待つ所[側] = { 所, 刻: b.t, 席: 今 && 今.所 === 所 ? 今.席 : {} };
  return 所;
}
export function 渡り場で待つ(b, c, alive) {
  if (!守勢の隊(b, c) || c.detach || c.withdraw || c.routed) { c.待つ所 = null; return null; }
  const z = 待つ所を決める(b, c.side, alive); if (!z || !家側か(z, c.side, c.x, c.y)) { c.待つ所 = null; return null; }
  c.待つ所 = z;
  const h = z.家[c.side], ex = z.x + z.nx * h * z.半, ey = z.y + z.ny * h * z.半; let 組 = null, 近 = 1e9;
  for (const o of 立つ敵(alive, c.side)) { if (Math.hypot(o.x - ex, o.y - ey) > 700) continue; for (const q of o.squads) { if (!(q.men > 0) || q.routed) continue; const de = Math.hypot(q.x - ex, q.y - ey); if (de > 300 || (q.x - ex) * z.nx * h + (q.y - ey) * z.ny * h < -10) continue; const d = Math.hypot(q.x - c.x, q.y - c.y); if (d < 近) { 近 = d; 組 = { x: q.x, y: q.y, 隊: o.id }; } } }
  if (組) return { 所: z, 討つ: 組 };
  /* 席。口の正面、その左右、後ろの段の順に、近い隊から着く（一度着いた席は替えない） */
  const 表 = b.待つ所[c.side].席;
  if (表[c.id] == null) { const 使 = new Set(Object.values(表)); let k = 0; while (使.has(k)) k++; 表[c.id] = k; }
  const k = 表[c.id], 段 = k < 3 ? 0 : 1 + Math.floor((k - 3) / 3), 横番 = k < 3 ? [0, 1, -1][k] : [0.5, -0.5, 1.5][(k - 3) % 3], 幅 = Math.max(...alive.filter((o) => o.side === c.side && !o.detach).map(隊の半幅)) * 2 + 16;
  const 奥 = 待つ隔 + 段 * 170 + Math.abs(横番) * 16, 横 = 横番 * 幅; let x = ex + z.nx * h * 奥 + z.ux * 横, y = ey + z.ny * h * 奥 + z.uy * 横;
  x = clamp(x, 70, FIELD.w - 70); y = clamp(y, 70, FIELD.h - 70);
  if (!家側か(z, c.side, x, y) || (実の場.渡り && 実の場.渡り.深みか(x, y))) { x = ex + z.nx * h * 奥; y = ey + z.ny * h * 奥; }         // 曲がった川の内に掛かるなら、正面の後ろに重ねる
  return { 所: z, 席: { x, y, 向: Math.atan2(z.y - y, z.x - x) } };
}
/* 塞がれた渡り場を回るか（寄せ手）。行き先への道が、敵の待ち受ける要所を通るとき、軍のうち知略の高い順に半ばまでの隊は、そこを通らない道へ回る。
   回り道の延びが千歩を超えるなら回らない。返すのは、道さがしへ渡す 塞ぐ 線の並びか null */
export function 塞がれた所を回る(b, c, alive, sx, sy) {
  if (!実の場 || b.map || b.筋書き || c.side !== b.attacker || c.detach || !b.要所 || !b.要所.済) return null;
  if (c.回る所 && b.t - c.回る所.刻 < 60) return [塞ぐ線(c.回る所.所)];
  const 守側 = c.side === "P" ? "E" : "P";
  for (const z of b.要所.一覧) {
    if (!z.寄 || !z.家[守側] || z.損 >= 1000 || 家側か(z, 守側, c.x, c.y) || !家側か(z, 守側, sx, sy) || Math.hypot(c.x - z.x, c.y - z.y) < 160) continue;
    const 席 = 守りの席(z, 守側); if (!立つ敵(alive, c.side).some((o) => o.seen && Math.hypot(o.x - 席.x, o.y - 席.y) < 260)) continue;
    const 組む隊 = alive.filter((o) => o.side === c.side && !o.detach && 生きる(o) && !o.routed && !o.withdraw && !o.gen.lord && !家側か(z, 守側, o.x, o.y)).sort((p, q) => (q.gen.wit || 55) - (p.gen.wit || 55) || (p.id < q.id ? -1 : 1));
    const 番 = 組む隊.indexOf(c); if (番 < 0 || 番 >= Math.floor(組む隊.length / 2)) continue;
    c.回る所 = { 所: z, 刻: b.t }; return [塞ぐ線(z)];
  }
  return null;
}

/* ------------------------------------------------ 殿（しんがり）

   退く隊の後ろへ一隊を残し、橋・瀬・狭い口で追って来る敵を支える。隊の兵の四分の一ほど（槍から）。退く味方が三百歩ほど先へ行くか、
   四十秒ほど支えるか、半ばまで討たれたら、殿も退く。一つの軍で一度に一隊 */
export const 殿の割 = 0.25, 殿の底 = 100, 殿の頂 = 400;
export function 殿の所(b, c) {
  if (!b || b.map || b.筋書き || !b.要所) return null;
  let 良 = null;
  for (const z of b.要所.一覧) {
    if (!z.家[c.side]) continue;
    const 遠 = Math.hypot(z.x - c.x, z.y - c.y); if (遠 > 500 || (遠 > z.半 + 60 && 家側か(z, c.side, c.x, c.y))) continue;             // 遠すぎるか、もう家の側へ渡っている
    if (!良 || 遠 < 良.遠) 良 = { 遠, 所: z };
  }
  return 良 ? { 所: 良.所 } : null;
}
/* 退く隊が殿を残すか（采配。engine.js 隊の引き際）。敵が後ろに迫り、退く道に要所があり、まだ殿が出ていないとき */
export function 殿を残すか(b, c, alive) {
  if (b.map || b.筋書き || c.detach || corpsMen(c) < 殿の底 * 3) return null;
  if (alive.some((o) => o.side === c.side && 生きる(o) && o.task === "殿")) return null;
  if (!立つ敵(alive, c.side).some((o) => Math.hypot(o.x - c.x, o.y - c.y) < 450)) return null;
  return 殿の所(b, c);
}
/* 殿の動き。役目を終えたら真を返す（退く） */
export function 殿を務める(b, c, alive, 道を付ける) {
  const z = c.守る所; if (!z) return true;
  const 席 = 守りの席(z, c.side), 遠 = Math.hypot(席.x - c.x, 席.y - c.y), 噛 = c.squads.some((q) => q.engaged), 敵 = 立つ敵(alive, c.side);
  if (遠 < 34 && !c.着いた刻) c.着いた刻 = b.t;
  const 退く味方 = alive.filter((o) => o.side === c.side && o !== c && 生きる(o) && !o.detach && (o.withdraw || o.routed));
  if (退く味方.length) {
    if (!c.退き始め) c.退き始め = b.t;
    const 済 = 退く味方.every((o) => 家側か(z, c.side, o.x, o.y) && Math.hypot(o.x - z.x, o.y - z.y) > 300);
    if (済 && !噛) return true; if (c.着いた刻 && b.t - Math.max(c.着いた刻, c.退き始め) > 40) return true;
  } else if (c.退き始め) { if (!噛) return true; }                                                     // 味方はみな退ききった
  if (!噛 && 敵.some((o) => 家側か(z, c.side, o.x, o.y) && Math.hypot(o.x - z.x, o.y - z.y) > z.半 + 160)) return true;   // 敵がよそから回り込んだ
  if (遠 > 34 && !(噛 && c.着いた刻)) 道を付ける(b, c, 席.x, 席.y);
  else {
    c.order = "守備"; c.tx = c.x; c.ty = c.y; c.wp = null;
    const 向 = Math.atan2(z.y - c.y, z.x - c.x), 差 = ((向 - c.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (!噛 && c.faceTo == null && Math.abs(差) > 0.35) c.faceTo = 向;
  }
  return false;
}

/* ------------------------------------------------ 森を探る隊

   一度見た敵が、林や村のそばで見えなくなって五秒より経ったとき、その所を探る。戦の初めに遠くてまだ見えていないだけの敵は、数えない。
   返すのは { 的: { x, y } } か null */
export function 見失った所(b, c, alive = b.corps) {
  let 良 = null; if (alive.some((o) => o.side !== c.side && 生きる(o) && !o.routed && o.seen && Math.hypot(o.x - c.x, o.y - c.y) < 420)) return null;      // 目の前に敵がいる隊は、物見を割かない
  for (const o of alive) {
    if (o.side === c.side || !生きる(o) || o.routed || o.withdraw || o.detach || o.seen || !o.lastSeen || !(o.lastSeen.t > 0)) continue;
    const 経 = b.t - o.lastSeen.t; if (経 < 5 || 経 > 60) continue;
    const { x, y } = o.lastSeen, 遠 = Math.hypot(x - c.x, y - c.y); if (遠 > 700 || 遠 < 180) continue;
    if (![...FORESTS, ...WOODS].some((f) => Math.hypot(f.x - x, f.y - y) < f.r + 160) && !["forest", "yamamori", "wood", "village"].includes(terrainAt(x, y))) continue;
    if ((b.探った || []).some((p) => p.側 === c.side && Math.hypot(p.x - x, p.y - y) < 260 && b.t - p.t < 60)) continue;
    if (!良 || 遠 < 良.遠) 良 = { 遠, 的: { x, y } };
  }
  return 良 ? { 的: 良.的 } : null;
}
/* 物見の動き。見失った所の百歩ほど手前まで寄り、敵を見つけるか、八秒ほど見て何も無ければ帰る。帰るなら真 */
export function 所を探る(b, c, alive, 道を付ける) {
  const p = c.探る; if (!p) return true;
  if (立つ敵(alive, c.side).some((o) => o.seen && Math.hypot(o.x - c.x, o.y - c.y) < 260)) return true;             // 見つけた（知らせに戻る）
  const 遠 = Math.hypot(p.x - c.x, p.y - c.y);
  if (遠 > 110) { 道を付ける(b, c, p.x, p.y); return false; }
  c.order = "待機"; c.tx = c.x; c.ty = c.y; c.wp = null; c.着いた刻 = c.着いた刻 || b.t;
  return b.t - c.着いた刻 > 8;
}

/* ------------------------------------------------ 騎馬の回り口

   正面で味方と噛み合っている敵の、横手か後ろへ回り込めるか。左右の横手（敵の隊から二百六十歩、少し後ろ）を見て、そこまでと、そこから敵までの
   筋に、森・水・急な斜面・村・湿地がほとんど無い（一割まで）側を選ぶ。間にほかの敵の隊が立ちふさがる側は選ばない。
   返すのは { 敵, 側 } か null。先 … まだ噛み合っていなくても、近い敵へ回り始めてよい（統率・武勇・知略がいずれも七十五を超える将） */
export const 回りの隔 = 260;
const 馬に悪い = new Set(["forest", "yamamori", "wood", "village", "marsh", "fukada", "ogawa", "ford", "fukami", "deep", "kyushamen", "mountain"]);
function 馬の筋(ax, ay, bx, by) {
  const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / 24)); let 悪 = 0;
  for (let k = 1; k <= n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n; if (x < 60 || y < 60 || x > FIELD.w - 60 || y > FIELD.h - 60) return 1; const t = terrainAt(x, y); if (t === "deep" || t === "fukami") return 1; if (馬に悪い.has(t) || (実の場 && 実の場.傾き(x, y) > 0.25)) 悪++; }
  return 悪 / n;
}
export function 回り口(o, 側) { const f = o.陣向き == null ? o.facing : o.陣向き, ux = Math.cos(f), uy = Math.sin(f); return { x: o.x - uy * 側 * 回りの隔 - ux * 50, y: o.y + ux * 側 * 回りの隔 - uy * 50 }; }
export function 騎馬の回り口(b, c, 馬x, 馬y, alive = b.corps, 先 = false) {
  const 敵ら = 立つ敵(alive, c.side).filter((o) => (o.seen || !o.ambush)); let 良 = null;
  for (const o of 敵ら) {
    const 遠 = Math.hypot(o.x - 馬x, o.y - 馬y); if (o.detach || 遠 > 800) continue;
    if (!((o.噛み刻 || 0) > 6) && !(先 && 遠 < 520)) continue;                                                // 正面が支えられると見てから回す
    for (const 側 of [-1, 1]) {
      const p = 回り口(o, 側), 長 = Math.hypot(p.x - 馬x, p.y - 馬y); if (馬の筋(馬x, 馬y, p.x, p.y) > 0.1 || 馬の筋(p.x, p.y, o.x, o.y) > 0.15) continue;
      if (敵ら.some((e) => e !== o && 線への隔(馬x, 馬y, p.x, p.y, e.x, e.y) < 130)) continue;
      const v = 長 + (o.噛み刻 > 6 ? 0 : 200); if (!良 || v < 良.v) 良 = { v, 敵: o.id, 側 };
    }
  }
  return 良 ? { 敵: 良.敵, 側: 良.側 } : null;
}
function 線への隔(ax, ay, bx, by, px, py) { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); }
