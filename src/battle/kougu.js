/* 攻城の道具（破城槌・竹束・井楼）と、打たれて壊れていく城門の、絵の上の有り様。

   遊ぶ人の申し出：「城攻めのときに城門を破壊するような表現がほしいですね。特に攻撃側には破城槌や竹束、井楼などの道具を
   持っていますので、これも見た目にも反映させたいです。」

   決まり（門の堅さ・道具の効き目・隊の当たり）には触れない。盤の有り様（b）を読むだけで、何も書き込まず、乱数も引かない。
   道具が出るのは、攻城の道具（castleMap.js SIEGE_KIT）を持たせた寄せ手の隊だけである。道具の無い隊が門を打つときは、
   扉の揺れと木くずだけを見せる。

   寸法は歩（人の丈 五.四歩。一メートルをおよそ三.二歩とする）。数・大きさ・動きはすべて仮。破城槌の形は、戦国の頃の図を
   確かめられておらず、推し量って作ったものである。

   絵にするのは jitsu/dougu.js（遠近のある眺め）と hitori/chi_shiro.js（背中越し）。兵をよけさせるのは shinga.js。 */
import { axisOf, fromUV, toUV, 門の輪, gateOpenU, 枡形の切れ目, inLayer, 堀の兵の道, 門の内向き } from "./castleMap.js";
import { terrainAt } from "./field.js";
import { 動時 } from "./rittai_fuda.js";
import { 城の作り, 枡形の筋 } from "./jitsu/shiroe.js";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), 滑 = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const 角差 = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
/* 決まった鳴り（乱数の代わり。戦の乱数には触れない） */
export const 鳴 = (a, b = 0) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

/* ---- 寸法 ---- */
export const 槌の寸 = { 半横: 5.4, 後: -9.4, 前: 11.4, 届き: 12.4 };       // 芯から。届き … 打ち込んだときの、頭の先
export const 楼の寸 = { 半: 5.6, 台: 21.6 };                             // 台 … 射手の立つ床の高さ
export const 束の寸 = { 幅: 6.6, 前: 13.6 };                             // 前 … 組の芯から竹束までの隔たり（兵の一列目は九.七歩まで）
const 束の限 = 30, 槌の間 = 1.9, 組上げ秒 = 16;
/* 背中越しの眺めは一歩を〇.四六m として描くので、道具は人の丈に合わせて縮める（城の丈と同じ割。jitsu/ashimoto.js 城の丈の割）。
   槌は、縮めたぶんだけ前へ寄せて、頭が扉に届くようにする */
export const 背の割 = 1 / (0.46 * 3.2), 槌の寄せ = (割) => (1 - 割) * 槌の寸.届き;

/* ---- 門 ---- */
/* 扉が倒れきるまでの間（動きの刻の秒） */
const 落ちる間 = 0.95;
/* 枡形の塀は、九歩ほどの区切りごとに、少しずつずれて内か外へ倒れる。始 … 倒れ始める刻、間 … 倒れきるまで、
   角 … 倒れきった傾き（ラジアン）。どれも、門が破れてからの動きの刻の秒 */
export const 崩れの間 = 2.4, 崩れ = { 始: 0.10, ずれ: 0.62, 間: 0.95, 角: 1.38 };
export const 塀の節 = { 数: (L) => Math.max(1, Math.round(L / 9)), 遅: (番, k, off) => 鳴(番 * 13.7 + k * 3.1, off), 内か: (番, k, off) => 鳴(番 * 5.3 + k * 7.9, off + 1.7) < 0.5 };
/* 扉ごとの乱れ（〇〜一）。隣り合う扉でも違う値になる。i … 間の番、s … 左（−一）か右（一）か */
export const 扉の乱れ = (門, i, s, 別 = 0) => 鳴((i * 2 + (s > 0 ? 1 : 0)) * 1.73 + 0.4 + 別 * 5.1, 門.off * 1.7 + 別);
const 倒れ始め = (門, i, s) => Math.abs(i - 門.主) * 0.10 + 扉の乱れ(門.g, i, s, 1) * 0.16;
/* 扉一枚の、破れてからの有り様。経 … 破れてからの刻。{ 倒: 倒れた割、開: 振れて開いた割 } */
export const 扉の行く末 = (門, i, s, 経) => { const 振れる = i !== 門.主 && 扉の乱れ(門.g, i, s, 2) < 0.30, 始 = 倒れ始め(門, i, s), u = clamp((経 - 始) / 落ちる間, 0, 1), v = u * u, 跳 = u >= 1 ? Math.max(0, 0.05 * Math.exp(-(経 - 始 - 落ちる間) * 7) * Math.abs(Math.sin((経 - 始 - 落ちる間) * 11))) : 0;
  return 振れる ? { 倒: 0, 開: 滑(u) } : { 倒: v - 跳, 開: 0 }; };
/* 間ごとの傷み（〇〜一）。打たれる間がいちばん早く傷み、破れる前にはどの間も傷む */
export const 間の傷 = (門, i) => { const h = clamp(1 - 門.g.hp / Math.max(1, 門.g.max), 0, 1), d = Math.abs(i - 門.主), f = d === 0 ? 1.12 : d === 1 ? 0.86 : 0.68; return clamp(h * (f + (1 - f) * h * h * h), 0, 0.985); };
/* 扉の揺れ（〇 が静か）。打たれてから、短く震えて止む */
export const 扉の揺れ = (門, i) => { const τ = 動時.刻 - 門.打刻[i]; return τ < 0 || τ > 1.2 ? 0 : 門.打力[i] * Math.exp(-τ * 5.5) * Math.cos(τ * 33); };

const 門を並べる = (m) => { const 作 = 城の作り({ m, 層: m.layers }), t = m.t, 出 = [];
  const 足す = (g, 仕, 出城か) => { const l = 門の輪(m, g), a = axisOf(l, g), 口数 = Math.max(2, Math.round(g.w / 21)), 間 = g.w / 口数, gL = g.off - g.w / 2, 枡 = !出城か && g.masu > 0, 芯 = (i) => gL + 間 * (i + 0.5);
    /* 槌の入れる幅（枡形の口の内で、袖の塀に当たらない所）と、間の順（近い間から） */
    let u0 = gL + 7, u1 = gL + g.w - 7; if (枡) { const [c0, c1] = 枡形の切れ目(g); u0 = Math.max(gL + t / 2 + 5.8, c0 + 5.8); u1 = Math.min(gL + g.w - t / 2 - 5.8, c1 - 5.8); } if (u0 > u1) u0 = u1 = (u0 + u1) / 2;
    const 中 = (u0 + u1) / 2, 外れ = (i) => Math.max(0, u0 - 芯(i), 芯(i) - u1) * 10 + Math.abs(芯(i) - 中), 順 = Array.from({ length: 口数 }, (_, i) => i).sort((p, q) => 外れ(p) - 外れ(q));
    出.push({ g, l, a, 口数, 間, gL, 順, 主: 順[0], 槌u: 順.slice(0, 2).map((i) => clamp(芯(i), u0, u1)), 扉v: a.half + t / 2 + (仕.櫓 && !出城か ? 2.7 : 0.2), 前v: 枡 ? a.half + t * 2 + g.masu + 2 : a.half + t + 3, 所: (u, v) => { const p = fromUV(m, a, u, v); return [p.x, p.y]; },
      向き: 門の内向き(a), 堅: g.hp, 打t: -1e9, 攻: false, 破刻: g.broken ? -1e9 : null, 打刻: new Float64Array(口数).fill(-1e9), 打力: new Float32Array(口数), 次: 0, 番: 0, 槌打ち: false }); };
  m.layers.forEach((l, i) => l.gates.forEach((g) => 足す(g, 作.層[i], false))); if (m.出城) for (const g of m.出城.gates || []) 足す(g, 作.出城, true);
  return 出; };

/* 塵（土煙・木の粉）と屑（飛ぶ木っ端）。時は動きの刻。生まれる時が先のものは、その時まで描かない */
const 塵を = (S, x, y, 高, r0, r1, 命, 濃, 遅 = 0, vx = 0, vy = 0, 上 = 2, 明 = 0) => { if (S.塵.length < 260) S.塵.push({ x, y, 高, r0, r1, 命, 濃, 生: 動時.刻 + 遅, vx, vy, 上, 明, 絵: (S.番++) & 3 }); };
const 屑を = (S, x, y, 高, vx, vy, vz, 長, 遅 = 0) => { if (S.屑.length >= 150) S.屑.shift(); const k = S.番++; S.屑.push({ x, y, 高, vx, vy, vz, 長, 幅: 0.16 + 0.2 * 鳴(k, 1), 生: 動時.刻 + 遅, 角: 鳴(k, 2) * 6.3, 回: (鳴(k, 3) - 0.5) * 16, 種: 鳴(k, 4), 命: 8 + 6 * 鳴(k, 5) }); };
/* 屑のいまの所。{ x, y, 高, 回り, 静か }。高 … 地からの高さ */
export const 屑の所 = (q, 刻) => { const τ = 刻 - q.生; if (τ < 0) return null; const 落 = (q.vz + Math.sqrt(q.vz * q.vz + 4 * 15.7 * q.高)) / (2 * 15.7), u = Math.min(τ, 落); return { x: q.x + q.vx * u, y: q.y + q.vy * u, 高: Math.max(0.15, q.高 + q.vz * u - 15.7 * u * u), 転: q.角 + q.回 * u, 起: τ < 落 ? q.回 * u * 0.8 : 0, 消: clamp((q.命 - τ) / 1.5, 0, 1) }; };

/* 扉を一度打つ。i … 間、力 … 槌で一、手で四割ほど */
const 打つ = (S, 門, i, 力) => { const { g } = 門; 門.番++; for (let k = 0; k < 門.口数; k++) { const d = Math.abs(k - i); 門.打刻[k] = 動時.刻; 門.打力[k] = 力 * (d === 0 ? 1 : d === 1 ? 0.4 : 0.14); }
  const u = 門.gL + 門.間 * (i + 0.5), [x, y] = 門.所(u, 門.扉v + 1.4), 外 = [Math.cos(門.向き + Math.PI), Math.sin(門.向き + Math.PI)], 横 = [-外[1], 外[0]], n = 力 > 0.7 ? 5 : 2;
  塵を(S, x, y, 3.6, 1.2 + 力, 3.2 + 3.4 * 力, 0.7 + 0.5 * 力, 0.20 + 0.24 * 力, 0, 外[0] * 4, 外[1] * 4, 2);
  for (let k = 0; k < n; k++) { const p = 鳴(門.番 * 7 + k, g.off), q = 鳴(門.番 * 3 + k, 5.1), r = 鳴(門.番 + k * 11, 9.3), 前 = 5 + 11 * p * 力, よ = (q - 0.5) * 16; 屑を(S, x + 横[0] * (q - 0.5) * 3, y + 横[1] * (q - 0.5) * 3, 3 + 2.4 * r, 外[0] * 前 + 横[0] * よ, 外[1] * 前 + 横[1] * よ, 7 + 13 * r * (0.5 + 力 / 2), 0.8 + 1.5 * p * (0.5 + 力 / 2)); } };

/* 門が破れた。扉が内へ倒れ込み、枡形の塀が崩れる */
const 破れる = (S, m, 門) => { const { g, a } = 門, t = m.t, 内 = [Math.cos(門.向き), Math.sin(門.向き)]; 門.破刻 = 動時.刻;
  for (let i = 0; i < 門.口数; i++) for (const s of [-1, 1]) { const 始 = 倒れ始め(門, i, s), u = 門.gL + 門.間 * (i + 0.5 + s * 0.24), [x, y] = 門.所(u, 門.扉v - 5), [ox, oy] = 門.所(u, 門.扉v);
    塵を(S, ox - 内[0] * 2, oy - 内[1] * 2, 4, 2.4, 9, 1.4, 0.55, 始 * 0.6, -内[0] * 7, -内[1] * 7, 3, 1); 塵を(S, x, y, 1.6, 4, 13 + 4 * 鳴(i, s), 2.2 + 0.8 * 鳴(s, i), 0.60, 始 + 落ちる間 * 0.96, 内[0] * 3, 内[1] * 3, 3.4, 1);
    塵を(S, ox - 内[0] * 4, oy - 内[1] * 4, 1.4, 4, 12 + 4 * 鳴(i, s + 5), 2.0 + 0.8 * 鳴(s, i + 5), 0.50, 始 + 落ちる間 * 0.98, -内[0] * 10, -内[1] * 10, 2.4, 1);
    for (let k = 0; k < 4; k++) { const p = 鳴(i * 9 + k, s + 1.3), q = 鳴(i * 5 + k, s + 4.7), r = 鳴(i + k * 3, s + 8.1), 前 = (p - 0.35) * 22, よ = (q - 0.5) * 20; 屑を(S, ox, oy, 3 + 5 * r, 内[0] * 前 - 内[1] * よ, 内[1] * 前 + 内[0] * よ, 8 + 16 * r, 1.2 + 2.6 * q, 始 * 0.7); } }
  /* 枡形の塀。区切りの倒れる刻に合わせて、割れる所と、倒れ込んだ先から土煙を上げる */
  if (!m.出城 || !m.出城.gates || !m.出城.gates.includes(g)) if (g.masu > 0) 枡形の筋(g, a.half, t).forEach(([p, q], 番) => { const [px, py] = 門.所(p[0], p[1]), [qx, qy] = 門.所(q[0], q[1]), L = Math.hypot(qx - px, qy - py); if (L < 2) return; const n = 塀の節.数(L), nx = -(qy - py) / L, ny = (qx - px) / L;
    for (let k = 0; k < n; k++) { const e = (k + 0.5) / n, x = px + (qx - px) * e, y = py + (qy - py) * e, z = 鳴(k + 番 * 7, g.off), 始 = 崩れ.始 + 崩れ.ずれ * 塀の節.遅(番, k, g.off), s = 塀の節.内か(番, k, g.off) ? -1 : 1, 倒 = L < 16 ? 3 : 9;
      塵を(S, x, y, L < 16 ? 3 : 8, 3, 9 + 4 * z, 1.3 + 0.6 * z, 0.42, 始 + 0.12, nx * s * 4, ny * s * 4, 2, 1); 塵を(S, x + nx * s * 倒, y + ny * s * 倒, 1.5, 4.5, 13 + 5 * z, 2.0 + z, 0.58, 始 + 崩れ.間 * 0.78, nx * s * 5, ny * s * 5, 3, 1); } }); };

const 門を見る = (S, b, m, 飛) => { for (const 門 of S.門ら) { const { g } = 門;
    if (g.broken) { if (門.破刻 == null) { if (飛) 門.破刻 = -1e9; else 破れる(S, m, 門); } 門.攻 = false; continue; }
    if (門.破刻 != null) 門.破刻 = null;                                   // 夜のうちに繕われた門
    if (g.hp < 門.堅 - 1e-6) 門.打t = b.t; 門.堅 = g.hp; 門.攻 = b.phase === "fight" && b.t - 門.打t < 1.6;
    if (!門.攻 || 飛) { 門.次 = 動時.刻 + 0.3; continue; }
    /* 槌が打っていないときは、掛矢や斧で打つ者がいるものとして、小さく揺らす */
    if (!門.槌打ち && 動時.刻 >= 門.次) { const z = 鳴(門.番, g.off + 2.2); 打つ(S, 門, 門.順[Math.min(門.口数 - 1, z < 0.62 ? 0 : z < 0.88 ? 1 : 2)], 0.38 + 0.12 * 鳴(門.番, 6.6)); 門.次 = 動時.刻 + 0.55 + 0.8 * 鳴(門.番, 3.3); } } };

/* ---- 置ける所 ---- */
const 置けぬ地 = { wall: 1, gate: 1, tower: 1, moat: 1, karabori: 1, deep: 1, ford: 1, kido: 1 };
const 建の内か = (m, x, y) => { for (const f of m.普請 || []) { let dx = x - f.x, dy = y - f.y; if (f.向) { const c = Math.cos(f.向), s = Math.sin(f.向); [dx, dy] = [dx * c + dy * s, dy * c - dx * s]; } if (Math.abs(dx) < f.w / 2 + 2 && Math.abs(dy) < f.h / 2 + 2) return true; } return false; };
const 置けるか = (m, x, y, 向, 横, 前, 後 = -前) => { const fx = Math.cos(向), fy = Math.sin(向); for (const a of [前, 0, 後]) for (const s of [-横, 0, 横]) { const px = x + fx * a - fy * s, py = y + fy * a + fx * s; if (置けぬ地[terrainAt(px, py)] || 建の内か(m, px, py)) return false; } return true; };

/* ---- 運ぶ道 ----
   まっすぐ寄せると塀・閉じた門・堀・深い水の上を通るときは、担う組の歩いた跡をたどる（組はそこを踏まずに歩いている）。
   跡へも行けなければ、堀は兵と同じく橋へ回る（castleMap.js 堀の兵の道）。それも塀に遮られていれば、自分の来た道を戻り、道が開けるのを待つ
   （担う組が門を出たあと、内に残った槌が、塀を抜けて追っていた）。
     跡を付ける … 組ごとに、跡の間 歩ごとの居場所を 跡の数 まで覚える
     来た道を付ける … 道具ごとに、自分の通った所を覚える（戻っているあいだは足さない）
     先の所     … 先に向かう所。まっすぐ行けるなら null。寄り道 … 跡より先に試す所（門の口の前）。
                  道具が多いので、見直すのは盤の時で 〇.二五秒ほどに一度（物ごとに少しずらす） */
const 越えぬ地 = { wall: 1, gate: 1, tower: 1, moat: 1, karabori: 1, deep: 1 }, 跡の間 = 9, 跡の数 = 80;
const 直に行ける = (x0, y0, x1, y1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4); for (let k = 1; k <= n; k++) if (越えぬ地[terrainAt(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n)]) return false; return true; };
const 跡を付ける = (R, c, 改) => { if (改 || !R.跡) R.跡 = new Map(); for (const q of c.squads) { if (!(q.men > 0)) continue; let L = R.跡.get(q); if (!L) R.跡.set(q, L = []); const n = L.length; if (n && Math.hypot(q.x - L[n - 2], q.y - L[n - 1]) < 跡の間) continue; L.push(q.x, q.y); if (n >= 跡の数 * 2) L.splice(0, 2); } };
const 来た道を付ける = (o) => { const L = o.来 || (o.来 = []), n = L.length; if (o.戻 || (n && Math.hypot(o.x - L[n - 2], o.y - L[n - 1]) < 跡の間) || 越えぬ地[terrainAt(o.x, o.y)]) return; L.push(o.x, o.y); if (n >= 跡の数 * 2) L.splice(0, 2); };
const 先の所 = (m, R, o, q, tx, ty, 刻, 寄り道 = null) => { const 遠い = (x, y) => Math.hypot(x - o.x, y - o.y) > 4; 来た道を付ける(o); if (刻 < o.見刻 && 刻 > o.見刻 - 0.4 && (!o.先 || 遠い(o.先[0], o.先[1]))) return o.先 || null;
  o.先 = null; o.見刻 = 刻 + 0.21 + 0.08 * (o.鳴 || 0); if (Math.hypot(tx - o.x, ty - o.y) < 7 || 直に行ける(o.x, o.y, tx, ty)) { o.戻 = false; return null; }
  if (寄り道 && 遠い(寄り道[0], 寄り道[1]) && 直に行ける(o.x, o.y, 寄り道[0], 寄り道[1])) { o.戻 = false; return o.先 = 寄り道; }
  const L = q && R.跡 && R.跡.get(q); if (L) for (let i = L.length - 2, 数 = 0; i >= 0; i -= 数++ < 8 ? 2 : 6) if (遠い(L[i], L[i + 1]) && Math.hypot(L[i] - o.x, L[i + 1] - o.y) < 170 && 直に行ける(o.x, o.y, L[i], L[i + 1])) { o.戻 = false; return o.先 = [L[i], L[i + 1]]; }
  const p = 堀の兵の道(m, o.x, o.y, tx, ty); if (p && 遠い(p.x, p.y) && 直に行ける(o.x, o.y, p.x, p.y)) { o.戻 = false; return o.先 = [p.x, p.y]; }
  const K = o.来; for (let i = K.length - 2; i >= 0; i -= 2) { if (!遠い(K[i], K[i + 1])) { K.length = i; continue; } if (直に行ける(o.x, o.y, K[i], K[i + 1])) { K.length = i + 2; o.戻 = true; return o.先 = [K[i], K[i + 1]]; } }
  return 越えぬ地[terrainAt(o.x, o.y)] ? (p && 遠い(p.x, p.y) ? o.先 = [p.x, p.y] : null) : o.先 = [o.x, o.y]; };

/* 車の付いた物を、目当てへ寄せる。向きを合わせながら進み、着いたら 向 を向く。先 … 先に向かう所（上の 先の所）。
   目当ての組は歩いているので、見通しを確かめてから次に見直すまでのあいだに、線が堀や塀の角に掛かることがある。踏み込む手前で止まり、すぐに見直す */
const 寄せる = (o, tx, ty, 向, dt, 最速, 回 = 1.5, 先 = null) => { const 全 = Math.hypot(tx - o.x, ty - o.y), dx = (先 ? 先[0] : tx) - o.x, dy = (先 ? 先[1] : ty) - o.y, d = Math.hypot(dx, dy), 進 = d > 1e-3 ? Math.atan2(dy, dx) : o.向, 目 = 全 > 5 ? 進 : 向, 差 = 角差(目, o.向), 望 = Math.min(最速, 全 * 1.7) * (全 > 5 ? clamp(Math.cos(差), 0.12, 1) : 1), 加 = 最速 * dt * 1.8; o.速 += clamp(望 - o.速, -加 * 2, 加); let 歩 = Math.min(d, Math.max(0, o.速) * dt);
  if (d > 1e-3) { const x = o.x + dx / d * 歩, y = o.y + dy / d * 歩; if (全 > 7 && 越えぬ地[terrainAt(x, y)] && !越えぬ地[terrainAt(o.x, o.y)]) { 歩 = 0; o.速 = 0; o.見刻 = 0; } else { o.x = x; o.y = y; } } o.向 += clamp(差, -回 * dt, 回 * dt); o.距 += 歩; return 先 ? 全 : d - 歩; };
const 置く = (o, tx, ty, 向) => { o.x = tx; o.y = ty; o.向 = 向; o.速 = 0; o.来 = null; o.戻 = false; };
const 生き組 = (c) => c.squads.filter((q) => q.men > 0);
const 兵数 = (c) => { let n = 0; for (const q of c.squads) n += Math.max(0, q.men); return n; };
/* 隊の向きで見た、組の前（a）と横（l） */
const 組の位 = (c, q) => { const f = c.facing || 0, dx = q.x - c.x, dy = q.y - c.y; return [dx * Math.cos(f) + dy * Math.sin(f), -dx * Math.sin(f) + dy * Math.cos(f)]; };
/* 物を担う組。前 … 一なら前のほう、−一なら後ろのほう。横 … 寄せたい横の所。いまの組が大きく劣らないうちは替えない。除 … もう一台を担っている組（そのすぐそばの組は選ばない） */
const 担う組 = (c, 今, 前, 横, 除 = null) => { let 良 = null, 点 = -1e9, 今点 = -1e9; for (const q of c.squads) { if (!(q.men > 0) || (除 && Math.hypot(q.x - 除.x, q.y - 除.y) < 23)) continue; const [a, l] = 組の位(c, q), p = a * 前 - Math.abs(l - 横) * 0.6 - (q.type === "kiba" ? 60 : 0); if (p > 点) { 点 = p; 良 = q; } if (q === 今) 今点 = p; } return 今 && 今.men > 0 && 今点 > -1e9 && 今点 > 点 - 34 ? 今 : 良; };
/* 組に添えて置く所。除 … 先を行くもう一台。それに重なる所しか無ければ、自（いまの所）で空くのを待つ */
const 重なるか = (x, y, f, o) => { const dx = x - o.x, dy = y - o.y; return Math.abs(dx * Math.cos(f) + dy * Math.sin(f)) < 24.5 && Math.abs(dy * Math.cos(f) - dx * Math.sin(f)) < 12.5; };
const 組に添う = (m, q, 隔ら, 横, 前, 除 = null, 自 = null) => { const f = q.facing || 0, fx = Math.cos(f), fy = Math.sin(f); for (const d of 隔ら) { const x = q.x + fx * d, y = q.y + fy * d; if (置けるか(m, x, y, f, 横, 前) && !(除 && 重なるか(x, y, f, 除))) return [x, y, f]; } return 除 && 自 && 重なるか(q.x, q.y, f, 除) ? [自.x, 自.y, f] : [q.x, q.y, f]; };

/* ---- 破城槌 ---- */
/* 振りの位（〇〜一）から、丸太の出入り（歩）。ゆっくり引いて、一息に突く */
export const 槌の突き = (p) => (p < 0.60 ? -3.6 * 滑(p / 0.60) : p < 0.80 ? -3.6 + 5.2 * ((p - 0.60) / 0.20) ** 2 : 1.6 * (1 - 滑((p - 0.80) / 0.20)));
const 槌を進める = (S, b, m, c, R, dt, d刻, 飛, 捨) => { if (!R.物.length) { const n = 兵数(c) >= 1500 ? 2 : 1; for (let k = 0; k < n; k++) R.物.push({ 種: "槌", x: c.x, y: c.y, 向: c.facing || 0, 速: 0, 距: 0, 相: 0, 突: 0, 組: null, 初: true, 鳴: 鳴(k, c.x) }); }
  const 門 = !捨 && c.gate && !c.gate.broken && c.gate.slot === c.id ? S.門ら.find((q) => q.g === c.gate) : null, 門所 = 門 && 門.所(門.槌u[0], 門.扉v), 寄る = 門 && Math.hypot(c.x - 門所[0], c.y - 門所[1]) < 150;
  R.物.forEach((o, k) => { const 直 = 飛 || o.初; o.初 = false; let 打 = false;
    if (!捨) { if (寄る) { const u = 門.槌u[Math.min(k, 門.槌u.length - 1)], 揃 = k < 門.槌u.length, 着v = 門.扉v + 0.42 + 槌の寸.届き, p = toUV(門.a, o.x - m.cx, o.y - m.cy), 外 = p.v > 門.前v && Math.abs(p.u - u) > 3.5, [tx, ty] = 直 || !外 ? 門.所(u, 揃 ? 着v : 門.前v + 14) : 門.所(u, 門.前v + 13);
        if (直) 置く(o, tx, ty, 門.向き); else { const 残 = 寄せる(o, tx, ty, 門.向き, dt, 40, 2.2, 先の所(m, R, o, o.組, tx, ty, b.t, 門.所(u, 門.前v + 13))); 打 = 揃 && !外 && 残 < 0.8 && Math.abs(角差(門.向き, o.向)) < 0.12 && 門.攻; } if (直 && 揃) 打 = 門.攻; if (打) { 門.槌打ち = true; const 前相 = o.相; o.相 += d刻 / 槌の間 * (1 + (o.鳴 - 0.5) * 0.12); if (前相 < 0.80 && o.相 >= 0.80) 打つ(S, 門, 門.順[k], 1); o.相 %= 1; } }
      else { o.組 = 担う組(c, o.組, 1, R.物.length > 1 ? (k - 0.5) * 44 : 0, k ? R.物[0].組 : null); if (o.組) { const [tx, ty, f] = 組に添う(m, o.組, [1, 7, 13, 20, -6], 4.6, 9, k ? R.物[0] : null, o);      // 組の中ほどに置く。兵がよけて両脇に付くので、押して運んで見える
        /* 二台が同じ跡をたどるときは、後の一台が、先の一台の空けるのを待つ（近づくほうへは進まない） */
        if (直 || Math.hypot(tx - o.x, ty - o.y) > 420) 置く(o, tx, ty, f); else { const ox = o.x, oy = o.y, 前距 = o.距, 一 = k ? R.物[0] : null; 寄せる(o, tx, ty, f, dt, 62, 1.5, 先の所(m, R, o, o.組, tx, ty, b.t)); if (一 && 重なるか(o.x, o.y, o.向, 一) && Math.hypot(o.x - 一.x, o.y - 一.y) < Math.hypot(ox - 一.x, oy - 一.y)) { o.x = ox; o.y = oy; o.距 = 前距; o.速 = 0; } } } } }
    if (!打 && o.相) { o.相 = o.相 < 0.60 ? Math.max(0, o.相 - d刻 * 0.6) : o.相 + d刻 / 槌の間; if (o.相 >= 1) o.相 = 0; } o.突 = 槌の突き(o.相); }); };

/* ---- 井楼 ---- */
const 輪の深さ = (m, x, y) => { let n = 0; for (const l of m.layers) if (inLayer(m, l, x, y)) n++; return n; };
/* 据える所。門の前の、枡形の外の塀の向こうを見込める、道の脇。ほかの井楼と、槌の通り道を避ける */
const 楼の据え所 = (S, m, 門) => { const { g } = 門, 口 = gateOpenU(g), s = (g.open || 1) > 0 ? 1 : -1; let 良 = null, 点 = 1e9;
  for (const dv of [15, 24, 34, 46, 60, 76, 94, 114]) for (const du of [0.62, 0.72, 0.52, -0.52, -0.64, 0.40, 0.86, -0.8, 1.1, -1.1]) { const u = 口 + s * du * g.w, v = 門.前v + dv, p = dv + Math.abs(du - 0.62) * 34; if (p >= 点) continue; if (門.槌u.some((q) => Math.abs(u - q) < 15)) continue; const [x, y] = 門.所(u, v); if (!置けるか(m, x, y, 門.向き, 7, 7) || S.楼ら.some((o) => Math.hypot(o.x - x, o.y - y) < 17)) continue; 点 = p; 良 = [x, y]; }
  return 良; };
const 楼を進める = (S, b, m, c, R, dt, 飛, 捨) => { let o = R.物[0]; const 門 = !捨 && c.gate && !c.gate.broken ? S.門ら.find((q) => q.g === c.gate) : null, 門所 = 門 && 門.所(gateOpenU(門.g), 門.前v), 近い = 門 && Math.hypot(c.x - 門所[0], c.y - 門所[1]) < 230;
  /* 隊が門をくぐって内へ入れば、いまの井楼は外に残し、次の門の前で新しく組み上げる（櫓門の下は低くてくぐれない） */
  if (o && 輪の深さ(m, c.x, c.y) > 輪の深さ(m, o.x, o.y)) { S.残.push(o); R.物.length = 0; o = null; R.次 = true; }
  if (!o) { if (R.次) { if (!近い || b.phase !== "fight") return; const p = 楼の据え所(S, m, 門); if (!p) return; R.物.push({ 種: "楼", x: p[0], y: p[1], 向: 門.向き, 速: 0, 距: 0, 高: 飛 ? 1 : 0, 据: 門, 組: null, 隊: c, 鳴: 鳴(p[0], p[1]) }); return; }
    o = { 種: "楼", x: c.x, y: c.y, 向: c.facing || 0, 速: 0, 距: 0, 高: 1, 据: null, 組: null, 初: true, 隊: c, 鳴: 鳴(c.x, c.y) }; R.物.push(o); }
  const 直 = 飛 || o.初; o.初 = false; o.高 = Math.min(1, o.高 + dt / 組上げ秒); if (捨 || o.高 < 1) return;
  if (近い) { if (o.据 !== 門) { o.据 = 門; o.的 = 楼の据え所(S, m, 門); } } else if (o.据 && 門 && o.据 !== 門) { o.据 = null; o.的 = null; }
  if (o.据 && o.的) { if (直) 置く(o, o.的[0], o.的[1], o.据.向き); else 寄せる(o, o.的[0], o.的[1], o.据.向き, dt, 46, 1.5, 先の所(m, R, o, o.組, o.的[0], o.的[1], b.t)); return; }
  if (o.据) return;
  o.組 = 担う組(c, o.組, -1, 0); if (!o.組) return; const [tx, ty, f] = 組に添う(m, o.組, [0, -8, 8, -16], 5, 5); if (直 || Math.hypot(tx - o.x, ty - o.y) > 420) 置く(o, tx, ty, f); else 寄せる(o, tx, ty, f, dt, 56, 1.5, 先の所(m, R, o, o.組, tx, ty, b.t)); };

/* ---- 竹束 ---- */
/* いちばん前に立つ組ら。前の六十歩の内に味方の組がいない組 */
const 前の組ら = (c) => { const L = []; for (const q of c.squads) if (q.men > 0 && q.type !== "kiba") { const [a, l] = 組の位(c, q); L.push([q, a, l]); } return L.filter(([q, a, l]) => !L.some(([r, a2, l2]) => r !== q && a2 > a + 4 && a2 < a + 60 && Math.abs(l2 - l) < 19)).sort((p, q) => Math.abs(p[2]) - Math.abs(q[2])).map((v) => v[0]); };
/* 組の前（塞がっていれば後ろ）の、番 と 段 の竹束の立ち所。組の芯からの隔たり [前後, 横]。どこにも立てなければ null。
   段ごとに横へ半分ずつずらして立てるので、立てるかどうかも段ごとに見る（もとは一段目だけを見ていたので、枡形の塀のすぐ手前に組が並ぶと、二段目が塀の中に立った） */
const 束の席 = (m, q, 控, 番, 段) => { const f = q.facing || 0, 鍵 = Math.round(q.x / 3) * 7919 + Math.round(q.y / 3) * 104729 + Math.round(f / 0.15); let e = 控.get(q); if (!e || e.鍵 !== 鍵) 控.set(q, e = { 鍵, 席: [] }); const i = 番 + 段 * 3; if (e.席[i] === undefined) { const fx = Math.cos(f), fy = Math.sin(f), s = (番 - 1) * 束の寸.幅 + (段 & 1 ? 束の寸.幅 / 2 : 0); e.席[i] = null; for (const v of [束の寸.前, 11.8, 10.2, -13, -17]) { const d = v + (v > 0 ? 段 : -段) * 3.2; if (置けるか(m, q.x + fx * d - fy * s, q.y + fy * d + fx * s, f, 2.6, 0.8)) { e.席[i] = [d, s]; break; } } } return e.席[i]; };
const 束を進める = (S, b, m, c, R, dt, 飛, 捨) => { if (!R.席控) R.席控 = new WeakMap(); const U = R.束;
  if (!捨 && (飛 || b.t - R.前t > 0.5 || !U.length)) { R.前t = b.t; const 前 = 前の組ら(c); if (!U.length) { const n = Math.min(束の限, 前.length * 3); for (let k = 0; k < n; k++) U.push({ x: c.x, y: c.y, 向: c.facing || 0, 組: null, 番: 0, 段: 0, 初: true, 倒: 0, 種: 鳴(k, c.x * 0.01), 鳴: 鳴(k, 7.7) }); }
    /* 席を割り振る。前に立つ組が替わらないうちは、持ち場を替えない（少しのあいだ後ろへ下がっただけなら待つ） */
    for (const q of 前) R.見 = (R.見 || new Map()).set(q, b.t); const 前か = (q) => q && q.men > 0 && R.見 && b.t - (R.見.get(q) ?? -1e9) < 2.4, 使 = new Set(), 鍵 = (q, k, 段) => 組番(R, q) * 16 + k * 4 + 段;
    for (const u of U) { if (u.組 && 前か(u.組) && !使.has(鍵(u.組, u.番, u.段))) 使.add(鍵(u.組, u.番, u.段)); else u.組 = null; }
    const 空 = []; for (let 段 = 0; 段 < 3 && 空.length < U.length; 段++) for (const q of 前) for (let k = 0; k < 3; k++) if (!使.has(鍵(q, k, 段))) 空.push([q, k, 段, 段 * 1e5]);
    /* 前に立つ組が減って席が足りなければ、余りは後ろの組が持って付いていく（野に立ったまま置き去りにしない） */
    if (空.length < U.filter((u) => !u.組).length) for (const q of c.squads) if (q.men > 0 && !前.includes(q)) for (const k of [1, 0, 2]) if (!使.has(鍵(q, k, 0))) 空.push([q, k, 0, 5e5 + k % 2 * -1e5]);
    for (const u of U) { if (u.組 || !空.length) continue; let 良 = 0, 近 = 1e18; for (let i = 0; i < 空.length; i++) { const [q, k, , 罰] = 空[i], f = q.facing || 0, s = (k - 1) * 束の寸.幅, d = (q.x - Math.sin(f) * s - u.x) ** 2 + (q.y + Math.cos(f) * s - u.y) ** 2 + 罰; if (d < 近) { 近 = d; 良 = i; } } [u.組, u.番, u.段] = 空[良]; 空.splice(良, 1); } }
  for (const u of U) { const q = u.組; if (捨) { u.倒 = Math.min(1, u.倒 + dt * 1.6); continue; } u.倒 = Math.max(0, u.倒 - dt * 1.6);
    /* 塀や閉じた門に掛かった所で持ち手や席を失えば、いちばん近い過去の良い所（良x, 良y）まで引き戻す */
    if (!(b.t < u.良刻)) { u.良刻 = b.t + 0.2; if (!(u.悪 = !!越えぬ地[terrainAt(u.x, u.y)])) { u.良x = u.x; u.良y = u.y; } } const f = q ? q.facing || 0 : 0, 席 = q && q.men > 0 ? 束の席(m, q, R.席控, u.番, u.段) : null; if (!席) { if (u.悪 && !u.初 && u.良x != null) { const dx = u.良x - u.x, dy = u.良y - u.y, e = Math.hypot(dx, dy), 歩 = Math.min(e, 30 * dt); if (e > 1e-3) { u.x += dx / e * 歩; u.y += dy / e * 歩; } } if (q && q.men > 0) u.初 = false; continue; }
    const [d, s] = 席, tx = q.x + Math.cos(f) * d - Math.sin(f) * s, ty = q.y + Math.sin(f) * d + Math.cos(f) * s;
    if (飛 || u.初) { u.x = tx; u.y = ty; u.向 = f; u.初 = false; continue; }
    /* 斬り合いのあいだは、置いた所に立てたままにする（二十六歩までは引きずらない。塀や堀の上には残さない）。
       進むあいだも兵の列より前に立つよう、遅れは七分の一秒ぶんに抑える（遅いと、列の中に埋もれた） */
    const 全 = Math.hypot(tx - u.x, ty - u.y); if (全 > 420) { u.x = tx; u.y = ty; u.向 = f; continue; } const 先 = 先の所(m, R, u, q, tx, ty, b.t), dx = (先 ? 先[0] : tx) - u.x, dy = (先 ? 先[1] : ty) - u.y, e = Math.hypot(dx, dy), 残す = q.engaged && !先 && !u.悪 ? 26 : 0, 動 = Math.min(Math.max(0, e - 残す), Math.min(110, 全 * 7) * dt); if (e > 1e-3) { u.x += dx / e * 動; u.y += dy / e * 動; } if (!q.engaged) u.向 += clamp(角差(f, u.向), -2.4 * dt, 2.4 * dt); } };
const 組番 = (R, q) => { const M = R.組番 || (R.組番 = new Map()); let n = M.get(q); if (n == null) M.set(q, n = M.size + 1); return n; };

/* ---- まとめ ---- */
const 控え = new WeakMap();
export const 攻めの様 = (b) => (b && 控え.get(b)) || null;
/* 一コマぶん進める。盤の時（b.t）と動きの刻（動時.刻）の進みだけで動くので、同じコマに幾度呼んでもよい */
export function 攻めの様を進める(b) {
  const m = b && b.map; if (!m || !m.layers || !m.layers.length) return null;
  let S = 控え.get(b); const 初 = !S || S.図 !== m; if (初) 控え.set(b, S = { 図: m, t: b.t, 刻: 動時.刻, 門ら: 門を並べる(m), 隊: new Map(), 槌ら: [], 楼ら: [], 束ら: [], 残: [], 屑: [], 塵: [], 避: [], 番: 0 });
  const dt0 = b.t - S.t, d刻 = clamp(動時.刻 - S.刻, 0, 0.5), 動く = b.phase === "fight", 飛 = 初 || dt0 < 0 || dt0 > 4 || !動く, dt = clamp(dt0, 0, 0.6); if (!初 && dt0 === 0 && d刻 === 0 && 動く) return S; S.t = b.t; S.刻 = 動時.刻;
  for (const 門 of S.門ら) 門.槌打ち = false;
  for (const c of b.corps) { const 種 = c.kit; if (!種 || 種 === "なし" || c.side !== b.attacker) continue; let R = S.隊.get(c); if (!R || R.種 !== 種) S.隊.set(c, R = { 種, 物: [], 束: [], 前t: -1e9 }); const 捨 = !!(c.dead || c.destroyed || c.routed || c.withdraw) || !生き組(c).length; if (捨 && !R.物.length && !R.束.length) continue; if (!捨) 跡を付ける(R, c, 飛);
    if (種 === "破城槌") 槌を進める(S, b, m, c, R, dt, d刻, 飛, 捨); else if (種 === "井楼") 楼を進める(S, b, m, c, R, dt, 飛, 捨); else if (種 === "竹束") 束を進める(S, b, m, c, R, dt, 飛, 捨); }
  門を見る(S, b, m, 飛);
  S.槌ら.length = S.楼ら.length = S.束ら.length = S.避.length = 0; for (const [, R] of S.隊) { for (const o of R.物) (o.種 === "槌" ? S.槌ら : S.楼ら).push(o); for (const u of R.束) S.束ら.push(u); } for (const o of S.残) S.楼ら.push(o);
  const 割 = S.背 ? 背の割 : 1, 寄 = 槌の寄せ(割), 半 = 楼の寸.半 * 割 + 1.3;
  for (const o of S.槌ら) { const fx = Math.cos(o.向), fy = Math.sin(o.向); S.避.push({ x: o.x + fx * 寄, y: o.y + fy * 寄, fx, fy, 横: 槌の寸.半横 * 割 + 1.2, 後: 槌の寸.後 * 割 - 1.4, 前: 槌の寸.前 * 割 + 1.6 }); }
  for (const o of S.楼ら) S.避.push({ x: o.x, y: o.y, fx: Math.cos(o.向), fy: Math.sin(o.向), 横: 半, 後: -半, 前: 半 });
  const 刻 = 動時.刻; if (S.塵.length) S.塵 = S.塵.filter((q) => 刻 - q.生 < q.命); if (S.屑.length) S.屑 = S.屑.filter((q) => 刻 - q.生 < q.命);
  return S;
}
/* 井楼の上の三人の射手（絵の上だけの者で、隊の人数にも矢の効きにも入らない）。所・向き・癖（h）・隊と、弓を引く拍（〇〜一。射ないあいだは null） */
export const 楼の射手 = (S, b, 割 = 1) => S.楼ら.flatMap((o) => { const c = o.隊; if (o.高 < 1 || !c || c.dead || c.destroyed || c.routed || c.withdraw) return []; const fx = Math.cos(o.向), fy = Math.sin(o.向), 射 = !!o.据 && b.phase === "fight";
  return [0, 1, 2].map((k) => { const h = ((o.鳴 * 1e6 | 0) + k * 2654435761) >>> 0, 前 = (k === 1 ? 2.3 : 1.7) * 割, 横 = (k - 1) * 2.4 * 割; return { x: o.x + fx * 前 - fy * 横, y: o.y + fy * 前 + fx * 横, 向: o.向, h, 楼: o, 隊: c, 過: 射 ? (動時.刻 / 3.3 + (h % 97) / 97) % 1 : null }; }); });
/* 絵に出している槌か井楼の内か（背中越しで、自分が通り抜けないため） */
export const 道具の内か = (S, x, y) => !!S && !!S.見せる && S.避.some((o) => { const dx = x - o.x, dy = y - o.y, a = dx * o.fx + dy * o.fy, l = -dx * o.fy + dy * o.fx; return a > o.後 && a < o.前 && l > -o.横 && l < o.横; });
/* いま描いている眺めを控える。見せる … 道具を絵に出しているか（平らな地図では出さない）、背 … 背中越しか（道具を縮めて描く） */
export const 眺めを控える = (b, 見せる, 背 = false) => { const S = 攻めの様(b); if (S) { S.見せる = 見せる; S.背 = 背; } return S; };
/* 組（x, y）の近くに、よけるべき道具があれば、その並び。絵に出していないとき（平らな地図）は、よけない */
export const 近い道具 = (S, x, y) => { if (!S.見せる) return null; for (const o of S.避) if (Math.abs(o.x - x) < 75 && Math.abs(o.y - y) < 75) return S.避; return null; };
/* 兵の持ち場を、槌と井楼の外へよける（shinga.js）。奥にいた者ほど外へ離し、同じ所に重ならないようにする。側 … 前に選んだ側（一 右・二 左・三 前・四 後ろ。〇 なら、まだ）。返り … [x, y, 側]、よけなくてよければ null */
export function 道具をよける(避ら, x, y, 側) { for (let k = 0; k < 避ら.length; k++) { const o = 避ら[k], dx = x - o.x, dy = y - o.y; if (dx > 24 || dx < -24 || dy > 24 || dy < -24) continue; const a = dx * o.fx + dy * o.fy, l = -dx * o.fy + dy * o.fx; if (a <= o.後 || a >= o.前 || l <= -o.横 || l >= o.横) continue;
    const 右 = o.横 - l, 左 = o.横 + l, 前 = (o.前 - a) * 1.6, 後 = a - o.後, 近 = Math.min(右, 左, 前, 後), 今 = 側 === 1 ? 右 : 側 === 2 ? 左 : 側 === 3 ? 前 : 側 === 4 ? 後 : 1e9; const n = 今 - 近 > 3 ? (近 === 右 ? 1 : 近 === 左 ? 2 : 近 === 後 ? 4 : 3) : 側, da = n === 3 ? (o.前 - a) * 1.4 : n === 4 ? (o.後 - a) * 1.4 : 0, dl = n === 1 ? 右 * 1.4 : n === 2 ? -左 * 1.4 : 0;
    return [x + o.fx * da - o.fy * dl, y + o.fy * da + o.fx * dl, n]; } return null; }
