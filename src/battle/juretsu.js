/* 街道の縦の列。両脇が森・山・深田・川でふさがった街道では、隊は横に並べない。組を一つずつ縦に連ね、道の上を進む。

   ・列のあいだは、組はみな道の上を歩む。森や深田に踏み込まないので、足も隊列も道のものになる
   ・そのかわり、敵に当たれば先頭の組から順にしか戦えない。敵が見えれば列を解くが、後ろの組が追いついて横に並ぶまでに刻がかかる
   ・狭い所を抜けた隊は、口のすぐ先で足を緩め、後ろの組が出そろうのを待つ（engine.js の「伸びきった隊は足を緩める」決まりのまま）
   ・後から来た味方の隊は、前の隊の列の末が進むのを待つ（待ちの限り まで）
   ・遊ぶ人の手勢（背中越し・風雲）は、上司の隊の列に組ごと入り、将のすぐ後ろを歩む（手勢を列に入れる）

   縦の列になるのは、道順（c.wp）に沿って歩む隊（敵の隊と、委ねた隊）である。遊ぶ人が手ずから指した隊は、指した所へまっすぐ進むので、
   まっすぐの筋が狭い街道と重なっているとき（筋から街道まで四十歩の内）だけ、同じ所へ道の上を縦の列で進む。筋が街道から離れていれば、列にはしない。
   使うのは街道ごとの実際の土地の戦場だけ。値はみな仮 */
import { 格種, 実の場 } from "./field.js";
import { clamp } from "../core/util.js";
import { 手ずからか } from "./corps.js";

const 刻み = 20, 脇 = [32, 48];                       // 街道を調べる間隔と、両脇を見る隔たり（歩）
const 塞ぐ地 = new Set(["forest", "yamamori", "kyushamen", "marsh", "fukada", "fukami", "ford", "ogawa", "deep"]);
const 埋める切れ目 = 3, 短い続き = 5;                  // 狭い所の途切れを埋める数、狭い所とみなす続きの下限（刻みの数）
const 列にする数 = 6, 開けの限り = 10, 外れの限り = 4;  // 道順に沿う狭い所がこれより短ければ、列にしない。開けた所・街道を外れた所がこれより続けば、そこで列を終える
const 口まで = 3;                                     // 狭い所がこの内（刻みの数）に始まるなら、列を作り始める
const 列にする組 = 3;                                 // 組がこれより少なければ、列にするまでもない
export const 組の間 = 15;                             // 列の組と組のあいだ（歩）
const 絞り = 120;                                     // 口へ寄せ始める隔たり（歩）
const 敵に備える = 420, 敵がいれば組まぬ = 560;         // 見えている敵がこの内に来れば列を解く。この内にいれば列にしない（歩）
const 待ちの限り = 20, 待たぬ刻 = 30;                  // 前の隊の列を待つ秒の限りと、待ちきれずに出たあと待たない秒
const 升 = 60;

/* ---- 盤の街道のうち、両脇がふさがった所 ---- */
export function 狭い街道(場) {
  if (!場 || !場.実 || 場.実.城 || !場.格 || !場.設 || !場.設.街道の列) return null;
  if (場.狭い街道 !== undefined) return 場.狭い街道;
  const { ce, w, h, d } = 場.格, { FW, FH } = 場.実, 点 = [], 桶 = new Map(); let 有 = false;
  const 地 = (x, y) => 格種[d[clamp((y / ce) | 0, 0, h - 1) * w + clamp((x / ce) | 0, 0, w - 1)]];
  (場.実.道 || []).forEach((r, 道) => {
    const P = []; let 余 = 0;
    for (let n = 0; n + 1 < r.節.length; n++) {
      const [ax, ay] = r.節[n], [bx, by] = r.節[n + 1], L = Math.hypot(bx - ax, by - ay); if (L < 0.01) continue;
      const ux = (bx - ax) / L, uy = (by - ay) / L; let s = 余;
      for (; s < L; s += 刻み) {
        const x = ax + ux * s, y = ay + uy * s, 外 = x < 40 || y < 40 || x > FW - 40 || y > FH - 40;
        const 側 = (e) => 脇.every((v) => 塞ぐ地.has(地(x - uy * v * e, y + ux * v * e)));
        P.push({ x, y, ux, uy, 道, k: P.length, 狭: !外 && 側(1) && 側(-1), 外 });
      }
      余 = s - L;
    }
    /* 短い途切れを埋め、短い続きを捨てる */
    for (let k = 1; k < P.length; k++) if (!P[k].狭 && P[k - 1].狭) { let e = k; while (e < P.length && !P[e].狭) e++; if (e < P.length && e - k <= 埋める切れ目) for (let j = k; j < e; j++) P[j].狭 = !P[j].外; k = e; }
    for (let k = 0; k < P.length; k++) if (P[k].狭) { let e = k; while (e < P.length && P[e].狭) e++; if (e - k < 短い続き) for (let j = k; j < e; j++) P[j].狭 = false; else 有 = true; k = e; }
    点.push(P);
    for (const p of P) { const 鍵 = Math.floor(p.x / 升) * 4096 + Math.floor(p.y / 升); if (!桶.has(鍵)) 桶.set(鍵, []); 桶.get(鍵).push(p); }
  });
  return 場.狭い街道 = 有 ? { 点, 桶 } : null;
}
function 近い点(表, x, y, 限) {
  const i = Math.floor(x / 升), j = Math.floor(y / 升), n = Math.ceil(限 / 升); let 良 = null, 隔 = 限 * 限;
  for (let a = i - n; a <= i + n; a++) for (let b = j - n; b <= j + n; b++) { const Q = 表.桶.get(a * 4096 + b); if (Q) for (const p of Q) { const v = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (v < 隔) { 隔 = v; 良 = p; } } }
  return 良;
}

/* ---- 道順を、狭い街道の上の点に置き直す ----
   道順は四十八歩の升を真っすぐ結ぶので、街道から二、三十歩ずれて通る。狭い所では、街道の節をそのまま辿らせる。狭い所に掛からなければ null */
function 道を据える(表, c, 道順 = c.wp, 寄り = 48, 外れ = 外れの限り) {
  const 先 = []; let x = c.x, y = c.y, 進 = 0;
  for (let i = 0; i < 道順.length && 進 < 2400; i++) {
    const w = 道順[i], L = Math.hypot(w.x - x, w.y - y); if (L < 1) continue;
    const k = Math.max(1, Math.round(L / 刻み));
    for (let q = 1; q <= k; q++) 先.push({ i, 点: 近い点(表, x + (w.x - x) * q / k, y + (w.y - y) * q / k, 寄り) });
    進 += L; x = w.x; y = w.y;
  }
  const a = 先.findIndex((p) => p.点 && p.点.狭); if (a < 0 || a > 口まで) return null;
  let z = a, 空 = 0, 数 = 0;
  for (let j = a; j < 先.length; j++) { const p = 先[j].点; if (p && p.狭) { z = j; 空 = 0; 数++; } else if (++空 > (p ? 開けの限り : 外れ)) break; }
  if (数 < 列にする数) return null;
  const 節 = []; for (let j = a; j <= z; j++) { const p = 先[j].点; if (!p) continue; const 前 = 節[節.length - 1]; if (前 && 前.道 === p.道) 前.末 = p.k; else 節.push({ 道: p.道, 初: p.k, 末: p.k }); }
  const 出 = []; let 歩 = 0;
  for (const s of 節) { const P = 表.点[s.道], e = s.末 >= s.初 ? 1 : -1; for (let k = s.初; ; k += e) { const p = P[k], 前 = 出[出.length - 1]; if (前) 歩 += Math.hypot(p.x - 前.x, p.y - 前.y); if (!前 || k === s.末 || Math.hypot(p.x - 前.x, p.y - 前.y) >= 刻み * 1.5) 出.push({ x: p.x, y: p.y, r: 14, 列: true }); if (k === s.末) break; } }
  if (歩 > (z - a + 1) * 刻み * 1.7 + 60) return null;                         // 街道が大きく曲がりくねり、道順がそれを突っ切っているときは、道順のまま
  return [...出, ...道順.slice(先[z].i)];
}
/* 手ずから指した隊。指した所までのまっすぐの筋が狭い街道と重なっていれば、街道の節を辿って同じ所へ行く道順を返す */
const 重なり = 40;
const 沿う道 = (表, c) => (c.order === "移動" || c.order === "前進") && !c.狙い && Math.hypot(c.tx - c.x, c.ty - c.y) > 列にする数 * 刻み ? 道を据える(表, c, [{ x: c.tx, y: c.ty }], 重なり, 1) : null;

/* ---- 隊の縦の列 ----
   c.縦列 = { 跡: [{x, y, s}…]（目印の通った筋。s は口からの歩）, 頭: 目印の s, 仮: 列の頭とみなす s, 出: 列を解く所の s（決まるまで null）, 順: 組の並び, 口 }
   組の持つ印 … 列態（0 口で待つ・1 列の中・2 列を出た）、列位（前にいる生きた組の数）、列s（筋の上の、いまの所） */
const 向き = (c, 点) => { const p = 点.find((q) => Math.hypot(q.x - c.x, q.y - c.y) > 24) || 点[0]; return Math.atan2(p.y - c.y, p.x - c.x); };
function 列を作る(b, c, 新) {
  const 向 = 向き(c, 新), ux = Math.cos(向), uy = Math.sin(向), 元x = c.席x == null ? c.x : c.席x, 元y = c.席y == null ? c.y : c.席y;
  const 順 = c.squads.filter((q) => q.men > 0).map((q) => { const 前 = q.slotX * ux + q.slotY * uy, 横 = Math.abs(-q.slotX * uy + q.slotY * ux); return [q, (q.reserve ? 1e4 : 0) - 前 + 横 * 0.6]; }).sort((p, q) => p[1] - q[1]).map((p) => p[0]);
  c.縦列 = { 主: c, 客: null, 跡: [{ x: c.x, y: c.y, s: 0 }], 頭: 0, 仮: 0, 出: null, 出刻: 0, 急: 1, 足: 0, 順, 口: { x: 元x, y: 元y, 向 }, 道: 新, 始: b.t, 待数: 順.length, 末組: null };
  順.forEach((q, i) => { q.列態 = 0; q.列位 = i; q.列s = 0; q.列x = q.slotX; q.列y = q.slotY; });
  c.wp = 新; c.stuck = 0; c.lastD = null; c.列待ち秒 = 0;
}
export function 縦列を解く(c) { const T = c.縦列; if (!T) return; if (T.主 !== c) { 手勢を列から出す(c); return; } if (T.客) 手勢を列から出す(T.客); for (const q of c.squads) { q.列態 = null; q.遠い刻 = 0; } c.縦列 = null; }
/* 手勢（遊ぶ人の組。上司の隊に付いて歩むあいだだけ）を、上司の隊の列に入れる。手勢の目印の行き先を返す。列が無いか、もう解いていれば null */
export function 手勢を列に入れる(親, c) {
  const T = 親.縦列; if (!T || T.主 !== 親) { if (c.縦列) 手勢を列から出す(c); return null; }
  if (T.出 != null) return null;                       // 列を解く所まで来た。手勢の組も、そこを過ぎた順に手勢の座へ戻る
  if (c.縦列 !== T) {
    if (c.縦列) 手勢を列から出す(c);
    const 今 = 筋へ下ろす(T, c.x, c.y, 0, 1e9), 番 = clamp(Math.round((T.頭 - 今.s) / 組の間) - 1, 0, T.順.length), ux = Math.cos(T.口.向), uy = Math.sin(T.口.向);
    const 組 = c.squads.filter((q) => q.men > 0).map((q) => [q, -(q.slotX * ux + q.slotY * uy) + Math.abs(-q.slotX * uy + q.slotY * ux) * 0.6]).sort((p, q) => p[1] - q[1]).map((p) => p[0]);
    T.順.splice(番, 0, ...組); T.客 = c; c.縦列 = T; const 遅い = T.頭 > 60;
    組.forEach((q, i) => { q.列態 = 遅い ? 1 : 0; q.列位 = 番 + i; q.列s = 遅い ? 今.s : 0; q.列x = c.x + q.slotX - T.口.x; q.列y = c.y + q.slotY - T.口.y; });
    T.順.forEach((q, i) => { if (q.列態 != null && q.列態 !== 2) q.列位 = i; });
  }
  const 頭組 = c.squads.find((q) => q.men > 0 && q.列態 != null && q.列態 !== 2); if (!頭組) return null;
  return 筋の点(T, Math.max(0, T.頭 - Math.min(...c.squads.filter((q) => q.men > 0 && q.列態 != null).map((q) => q.列位)) * 組の間 + T.足 * 0.15));
}
export function 手勢を列から出す(c) { const T = c.縦列; if (!T) return; if (T.主 === c) { 縦列を解く(c); return; } T.順 = T.順.filter((q) => !c.squads.includes(q)); if (T.客 === c) T.客 = null; for (const q of c.squads) { q.列態 = null; q.遠い刻 = 0; } c.縦列 = null; }
function 列を出す(b, T, 急) { if (T.出 != null) { T.急 = Math.max(T.急, 急); return; } T.出 = T.頭; T.出刻 = b.t; T.急 = 急; }

const 見える敵が = (c, alive, x, y, 限) => alive.some((o) => o.side !== c.side && !o.routed && !(o.ambush && !o.revealed) && (o.seen || Math.hypot(o.x - x, o.y - y) < 200) && Math.hypot(o.x - x, o.y - y) < 限);
/* 同じ向きへ行く味方の隊の列の末が、行く手のすぐ先にあるか */
function 前の列に当たる(c, alive, 向) {
  const ux = Math.cos(向), uy = Math.sin(向);
  for (const o of alive) {
    if (o === c || o.side !== c.side || !o.縦列 || o.縦列.主 !== o || o.routed || o.withdraw) continue;
    const T = o.縦列, 同 = Math.cos(T.口.向 - 向);
    if (T.待数 > 0 && 同 > 0 && T.始 <= (c.縦列 ? c.縦列.始 : Infinity) && Math.hypot(T.口.x - c.x, T.口.y - c.y) < 170 && !(c.縦列 && c.縦列.待数 === 0)) return true;
    const q = T.末組; if (!q || q.men <= 0) continue;
    const dx = q.x - c.x, dy = q.y - c.y, d = Math.hypot(dx, dy); if (d < 46 && dx * ux + dy * uy > -8 && Math.cos((q.列向 == null ? T.口.向 : q.列向) - 向) > 0.2) return true;
  }
  return false;
}

/* 隊ごとに、盤の刻みごと。道順を辿る段の前に呼ぶ（道順を街道の節に置き直す） */
export function 縦列を見る(b, c, alive) {
  const 表 = 狭い街道(実の場), T = c.縦列;
  if (!表) { if (T) 縦列を解く(c); return; }
  const 止 = c.order === "待機" || c.order === "守備" || c.order === "転回";
  const 歩める = !止 && !c.routed && !c.withdraw && !c.手勢 && !c.従い && !c.detach && !c.門席, 手ずから = 歩める && !T && !(c.wp && c.wp.length) && 手ずからか(b, c);
  const 行 = (手ずから || !!(c.wp && c.wp.length)) && 歩める, 噛 = c.squads.some((q) => q.men > 0 && q.engaged);
  if (T) {
    if (c.routed || c.withdraw) { 縦列を解く(c); return; }
    /* 列を終える。手ずから指した隊は、道順を捨てて、指した所へまっすぐ向かう */
    const 終える = (急) => { 列を出す(b, T, 急); if (T.的 && c.wp && c.wp === T.道) { c.wp = null; c.tx = T.的.x; c.ty = T.的.y; } };
    if (噛) 終える(1.6);
    if (T.出 != null) return;
    /* 列で歩むあいだに、手ずから指し直した。新しい筋も同じ街道に重なっていれば、列のまま、新しい所へ向かう（続けて指すたびに列を組み直さない） */
    if (歩める && !(c.wp && c.wp.length) && 手ずからか(b, c)) { const 新 = 沿う道(表, c); if (新) { T.的 = { x: c.tx, y: c.ty }; c.wp = T.道 = 新; c.stuck = 0; c.lastD = null; return; } }
    if (!行) { 終える(1.2); return; }
    if (c.wp !== T.道) { T.的 = null; const 新 = 道を据える(表, c); if (!新) { 終える(1); return; } c.wp = T.道 = 新; c.stuck = 0; c.lastD = null; }
    if (!c.wp[0].列) { 終える(1); return; }                                    // 狭い所を抜けた
    if (!(b.t < (c.縦列刻 || 0))) {
      c.縦列刻 = b.t + 0.2;
      if (見える敵が(c, alive, c.x, c.y, 敵に備える)) { 終える(1.6); return; }
      const 向 = 向き(c, c.wp); c.列待ち = !(b.t < (c.列待たぬ || 0)) && 前の列に当たる(c, alive, 向);
    }
    return;
  }
  c.列待ち = false;
  if (!行 || 噛 || b.t < (c.縦列刻 || 0)) { if (!行) c.列待ち秒 = 0; return; }
  c.縦列刻 = b.t + 0.3;
  if (c.squads.length < 列にする組) return;
  const 近 = 近い点(表, c.x, c.y, 120); if (!近) return;
  const 新 = 手ずから ? 沿う道(表, c) : 道を据える(表, c); if (!新 || 見える敵が(c, alive, c.x, c.y, 敵がいれば組まぬ)) return;
  if (!(b.t < (c.列待たぬ || 0)) && 前の列に当たる(c, alive, 向き(c, 新))) { c.列待ち = true; return; }
  const 的 = 手ずから ? { x: c.tx, y: c.ty } : null; 列を作る(b, c, 新); if (的) c.縦列.的 = 的;
}
/* 前の列を待つ秒を量る。隊の足に掛ける割（〇か一）を返す */
export function 列待ちの足(b, c, dt) {
  if (!c.列待ち) { c.列待ち秒 = Math.max(0, (c.列待ち秒 || 0) - dt); return 1; }
  c.stuck = 0; c.列待ち秒 = (c.列待ち秒 || 0) + dt;
  if (c.列待ち秒 > 待ちの限り) { c.列待ち = false; c.列待ち秒 = 0; c.列待たぬ = b.t + 待たぬ刻; return 1; }
  return 0;
}
/* 隊の目印が動いたあと。通った筋を継ぎ、列の中の組の順を数え直す */
export function 縦列を進める(b, c, dt) {
  const T = c.縦列; if (!T || T.主 !== c) return;
  const 末 = T.跡[T.跡.length - 1];
  if (T.出 == null) {
    const d = Math.hypot(c.x - 末.x, c.y - 末.y); T.頭 = T.仮 = 末.s + d; if (d > 8) T.跡.push({ x: c.x, y: c.y, s: T.頭 });
    if (dt > 0) T.足 += ((c.歩いた幅 || 0) / dt - T.足) * Math.min(1, dt / 0.8);
  } else {
    if (T.頭 > 末.s) T.跡.push({ x: T.頭x == null ? c.x : T.頭x, y: T.頭y == null ? c.y : T.頭y, s: T.頭 });
    T.仮 += Math.max(T.足, 60) * T.急 * dt;
  }
  if (T.出 == null) { T.頭x = c.x; T.頭y = c.y; }
  let i = 0, 残 = 0, 待 = 0, 末組 = null; for (const q of T.順) { if (!(q.men > 0) || q.列態 == null) continue; q.列位 = i++; if (q.列態 !== 2) 残++; if (q.列態 === 0) 待++; if (q.列態 === 1) 末組 = q; }
  T.待数 = 待; T.末組 = 末組;
  const 要 = 末組 ? 末組.列s : 0; while (T.跡.length > 2 && !待 && T.跡[1].s < 要 - 60) T.跡.shift();
  if (!残 || (T.出 != null && b.t - T.出刻 > 12 + i * 0.35)) 縦列を解く(c);
}
/* 筋の上の、s 歩の所 */
function 筋の点(T, s) {
  const P = T.跡, n = P.length; if (s <= P[0].s || n < 2) return { x: P[0].x, y: P[0].y, 向: n > 1 ? Math.atan2(P[1].y - P[0].y, P[1].x - P[0].x) : T.口.向 };
  let a = 0, z = n - 1; while (z - a > 1) { const m = (a + z) >> 1; if (P[m].s <= s) a = m; else z = m; }
  const p = P[a], q = P[z], L = q.s - p.s || 1, t = Math.min(1, (s - p.s) / L); return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, 向: Math.atan2(q.y - p.y, q.x - p.x) };
}
/* 組のいまの所を筋へ下ろす。前に下ろした所の少し後ろから先だけを見る（折り返す道で、隣の折り目へ飛ばない） */
function 筋へ下ろす(T, x, y, 前s, 先 = 90) {
  const P = T.跡; let 良 = 1e18, s = 前s, 隔 = 0;
  for (let k = 0; k + 1 < P.length; k++) { if (P[k + 1].s < 前s - 24) continue; if (P[k].s > 前s + 先) break; const p = P[k], q = P[k + 1], dx = q.x - p.x, dy = q.y - p.y, L = dx * dx + dy * dy || 1, t = clamp(((x - p.x) * dx + (y - p.y) * dy) / L, 0, 1), v = (x - p.x - dx * t) ** 2 + (y - p.y - dy * t) ** 2; if (v < 良) { 良 = v; s = p.s + (q.s - p.s) * t; } }
  if (良 < 1e17) 隔 = Math.sqrt(良); else 隔 = Math.hypot(x - P[0].x, y - P[0].y);
  return { s, 隔 };
}
/* 組の、列の中の行き先。列にいない（列を出た）組は null。{ x, y, 向, 遅れ } */
export function 縦列の席(c, q) {
  const T = c.縦列; if (!T || q.列態 == null || q.列態 === 2) return null;
  const 番s = T.仮 - q.列位 * 組の間;
  if (q.列態 === 0) {
    if (番s < 0 || T.跡.length < 2) { const t = clamp(-番s / 絞り, 0, 1); return { x: T.口.x + q.列x * t, y: T.口.y + q.列y * t, 向: T.口.向, 遅れ: 0, 待: true }; }
    q.列態 = 1; q.列s = 0;
  }
  const 今 = 筋へ下ろす(T, q.x, q.y, q.列s); q.列s = 今.s;
  const 限 = T.出 == null ? 番s : Math.min(番s, T.出);
  if (T.出 != null && (今.s >= T.出 - 18 && 今.隔 < 40)) { q.列態 = 2; q.遠い刻 = 0; return null; }
  /* 筋から外れている組（口の脇から来た組）は、まず筋へ寄る。筋の上なら、番の所へ（一息に四十五歩先まで） */
  const p = 筋の点(T, Math.max(今.s, Math.min(限, 今.s + (今.隔 > 30 ? 24 : 45)))); q.列向 = p.向;      // 番の所より前に出ていれば、列が進むのを待つ（後ずさりしない）
  return { ...p, 遅れ: Math.max(0, 限 - 今.s) };
}
/* 列の伸び。番の所からいちばん遅れた組の、遅れの歩（隊の足を緩めるかを決める。engine.js）。列でなければ null */
export function 縦列の伸び(c) {
  const T = c.縦列; if (!T || T.主 !== c || T.出 != null) return null; let 遅 = 0;
  for (const q of T.順) if (q.men > 0 && q.列態 === 1) { const v = T.仮 - q.列位 * 組の間 - q.列s; if (v > 遅) 遅 = v; }
  return 遅;
}
/* 将の居所（絵）。列の頭から二組めの後ろ */
export function 縦列の将(c) { const T = c.縦列; if (!T || T.主 !== c || T.出 != null || T.頭 < 組の間 * 2) return null; return 筋の点(T, T.頭 - 組の間 * 1.5); }
/* 縦の列で進んでいる最中か（隊の欄に出す） */
export const 縦列中 = (c) => !!(c.縦列 && c.縦列.出 == null);
