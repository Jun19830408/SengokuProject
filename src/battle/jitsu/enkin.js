/* 遠近のある眺め。実際の土地の合戦（関ヶ原・長篠）を、高い所から奥へ見渡す画で描く。

   遊ぶ人の申し出：「関ヶ原と長篠の作り替え、試しページの草木もいずれもお願いします。」
   これまでの盤は、焼いた地図をどこも同じ縮みで貼っていた（battle/draw.js・naname.js）。こちらは、手前が大きく奥が小さい
   ふつうの写しである。盤の上のカメラ（cam。真ん中に映す盤の所 x・y と、そこの一歩が何点か s）はこれまでと同じに持つので、
   寄る・引く・動かすの決まりも同じである。寄るほど低い所から、引くほど高い所から見る。

   この部品が受け持つのは、
     支度 … 地形を量り、地の色と木と兵の絵を焼く（数秒かかる。少しずつ進める）
     据える・写す・地へ … カメラを据える、盤の所を画面の点へ、画面の点を盤の所へ
     合わせる・収める … つかんだ所を指の下に保つ、ある広さを画に収める
     隊を当てる … 押した所の隊を探す（名札・馬印・組の広がり）
     描く … 地・木・兵・柵・枠を描き、その上（別の画布）に名札と空模様を描く
   描けない機器（WebGL2 が無い・記憶が足りない）では 段 が "失" になり、画面の側は平らな地図（hira.js）で描く。
   値は仮 */
import { clamp, sm, rad } from "./gl.js";
import { 描き手を作る, 眺めを作る, 地へ as 地へ下ろす, 質ら, 兵を整える手 } from "./egaku.js";
import { 兵の棚を作る } from "./hei.js";
import { 質の段, 始めの質, 軽い質, 段の率, 段が同じか, 質の番を作る } from "./shitsu.js";
import { 当時の筆を作る } from "./toji.js";
import { 実の盤を量る段 } from "./chikei_jitsu.js";
import { 印の筆を作る } from "./shirushi.js";
import { 遠近の兵, 遠近の本陣の所 } from "../shinga.js";
import { ownZone, sideColor, 標識を描く, 空模様を被せる } from "../draw.js";
import { 城の札所 } from "./shiroe.js";
import { 地の札 } from "../naname.js";
import { 攻めの様, 眺めを控える, 槌の寸, 楼の寸 } from "../kougu.js";
import { terrainAt } from "../field.js";

const 兵の限 = 26000, 兵間 = [800, 1600, 3000, 5500], 近い兵の限 = 22000;
const 低い俯 = 20, 高い俯 = 54, 真上の俯 = 84;                       // 見下ろす角（度）。寄りきった所・引ききった所・「真上」
const 無い範 = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
const 今ms = () => performance.now();

export function 遠近を作る(場, 宿) {
  const { 実, 設 } = 場, { FW, FH } = 実;
  let 盤 = 場.量った盤 || null, 手 = null, 棚 = null, 兵手 = null, 筆 = null, cv = null;
  let 段 = "支度", 進み = "地形を量っています", 軽 = false, 捨てた = false, 支度の手 = null, 支度始 = 今ms();
  let 目 = null;                                                    // いまの眺め（据える が決める）
  /* 描く細かさ（段の表と決まりは shitsu.js）。点比 … 機器の画素の細かさ、面 … 画の広さ（点）、番 … 段を上げ下げする番 */
  let 点比 = 1;
  const 面 = () => (目 ? 目.W * 目.H : 0);
  const 番 = 質の番を作る({ 数: 質の段.length, 始め: 始めの質, 同じか: (i, j) => 段が同じか(i, j, 点比, 面()) });
  const 札の所 = new Map(), 印の所 = new Map();                      // 隊 → 名札の四角、馬印の点（画面の点。描くたびに控える）

  const 丈 = (x, y) => (盤 ? 盤.丈(x, y) : 場.引く(実.内, clamp(x, 0, FW), clamp(y, 0, FH)));
  const 立 = (x, y) => (盤 ? 盤.立丈(clamp(x, 0, FW), clamp(y, 0, FH)) : 丈(x, y));

  /* ---- カメラ ---- */
  /* 上下の画角。横長の画面は四十二度。縦長の画面では左右が狭くなりすぎないように広げる */
  const 画角を = (w, h) => clamp(2 * Math.atan(Math.tan(20 * rad) / (w / h)) / rad, 42, 62);
  /* cam … { x, y, s }（盤の歩と、真ん中の一歩が何点か）、r … 盤の向き（〇 南から、一 東から、二 北から、三 西から。あいだの値も取る。ui/hineri.js）、上 … 真上から見るか */
  const 据える = (cam, W, H, r, 上) => {
    cam.x = clamp(cam.x, 0, FW); cam.y = clamp(cam.y, 0, FH);
    const 画角 = 画角を(W, H), 焦 = H / 2 / Math.tan(画角 * rad / 2), D = 焦 / cam.s, 向 = -90 - 90 * r, ca = Math.cos(向 * rad), sa = Math.sin(向 * rad), 半 = clamp(D * 0.12, 10, 400);
    let z = 立(cam.x, cam.y) * 2, n = 2; for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4, q = k & 1 ? 半 : 半 * 0.5; z += 立(cam.x + Math.cos(t) * q, cam.y + Math.sin(t) * q); n++; } z /= n;
    /* 見下ろす角。手前の山に遮られるときは、見えるまで高い所へ上がる */
    const 空くか = (p) => { const c = Math.cos(p * rad), q = Math.sin(p * rad); for (let i = 1; i <= 24; i++) { const t = i / 24, d = D * t; if (z + d * q - 丈(cam.x - ca * d * c, cam.y - sa * d * c) < -4 + 17 * Math.min(1, t * 4)) return false; } return true; };
    let 俯 = 上 ? 真上の俯 : 低い俯 + (高い俯 - 低い俯) * (1 - sm(Math.log(0.08), Math.log(5), Math.log(cam.s)));
    if (!空くか(俯)) { let a = 俯, b = 俯; while (b < 真上の俯 && !空くか(b)) { a = b; b = Math.min(真上の俯, b + 1.5); } for (let k = 0; k < 5; k++) { const m = (a + b) / 2; if (空くか(m)) b = m; else a = m; } 俯 = b; }
    const c = Math.cos(俯 * rad), 点 = [cam.x - ca * c * D, z + Math.sin(俯 * rad) * D, cam.y - sa * c * D], 形 = { 目: 点, 向, 俯, 画角, 近: clamp(D * 0.04, 3, 60), 遠: Math.max(30000, D * 2.2) };
    目 = { 形, 線: 眺めを作る({ ...形, W, H }), W, H, D, 焦, r, 上, s: cam.s, x: cam.x, y: cam.y, z };
    return 目;
  };
  /* 盤の所（上 … 地からの高さ。歩）を画面の点へ。[横, 縦, その所の一歩が何点か, 奥行き]。目の後ろなら null */
  const 写す = (x, y, 上 = 0) => 点へ(x, 立(x, y) + 上, y), 点へ = (x, z, y) => { const M = 目.線.VP, w = M[3] * x + M[7] * z + M[11] * y + M[15]; if (w < 目.形.近) return null; return [((M[0] * x + M[4] * z + M[8] * y + M[12]) / w * 0.5 + 0.5) * 目.W, (0.5 - (M[1] * x + M[5] * z + M[9] * y + M[13]) / w * 0.5) * 目.H, 目.焦 / w, w]; };
  const 線の向き = (px, py) => { const { F, R, U, tn } = 目.線, tx = (px / 目.W * 2 - 1) * tn[0], ty = (1 - py / 目.H * 2) * tn[1], d = [0, 1, 2].map((i) => F[i] + R[i] * tx + U[i] * ty), l = Math.hypot(...d); return d.map((v) => v / l); };
  /* 画面の点から地の上の所へ。空を指せば、その向きの盤の果て（空: true）。返す所はいつも盤の内 */
  const 地へ = (px, py) => { const g = 地へ下ろす(目.線, 丈, px / 目.W, py / 目.H, Math.max(16000, 目.D * 4)); if (g) return { x: clamp(g[0], 0, FW), y: clamp(g[2], 0, FH), 空: false };
    const [ex, , ey] = 目.線.目, d = 線の向き(px, py); let t = 1e9; for (const [e, v, L] of [[ex, d[0], FW], [ey, d[2], FH]]) if (Math.abs(v) > 1e-6) { const q = ((v > 0 ? L : 0) - e) / v; if (q > 0) t = Math.min(t, q); } if (t > 1e8) t = 0; return { x: clamp(ex + d[0] * t, 0, FW), y: clamp(ey + d[2] * t, 0, FH), 空: true }; };
  /* 盤の所 G を、画面の点 (px, py) の下へ持ってくる（cam を動かす）。限 … 一度に動かす歩の限り */
  const 合わせる = (cam, G, px, py, 限) => { const x0 = cam.x, y0 = cam.y, z = 立(G.x, G.y), { W, H, r, 上 } = 目; for (let k = 0; k < 4; k++) { const d = 線の向き(px, py), e = 目.線.目; if (d[1] > -0.02) break; const t = (z - e[1]) / d[1]; if (!(t > 0) || t > 目.D * 8) break; const dx = G.x - e[0] - d[0] * t, dy = G.y - e[2] - d[2] * t; cam.x += dx; cam.y += dy; 据える(cam, W, H, r, 上); if (Math.hypot(dx, dy) * cam.s < 0.2) break; }
    const L = Math.hypot(cam.x - x0, cam.y - y0); if (L > 限) { cam.x = x0 + (cam.x - x0) * 限 / L; cam.y = y0 + (cam.y - y0) * 限 / L; 据える(cam, W, H, r, 上); } };
  /* 指の動いたぶん（画面の点）だけ、盤をずらす */
  const ずらす = (cam, dx, dy) => { const { R, 前向 } = 目.線, k = dy / Math.max(0.3, Math.sin(目.形.俯 * rad)); cam.x += (-R[0] * dx + 前向[0] * k) / cam.s; cam.y += (-R[2] * dx + 前向[2] * k) / cam.s; 据える(cam, 目.W, 目.H, 目.r, 目.上); };
  /* 四角（盤の歩）がちょうど画に収まる所と寄り。余 … 画に占めさせる割、隠 … 画の下で操作の欄に隠れる丈（点）、頂 … 画の上で釦の列に隠れる丈（点）。隠れる所を避けて、見える所の真ん中に置く */
  const 収める = (x0, y0, x1, y1, W, H, r, 上, 余 = 0.96, 隠 = 0, 頂 = 0) => { const 見H = Math.max(H * 0.35, H - 隠 - 頂); const 前 = 目, 点 = []; for (const x of [x0, (x0 + x1) / 2, x1]) for (const y of [y0, (y0 + y1) / 2, y1]) 点.push([x, y]);
    if (実.城) { const { 形 } = 実.城; if (形.x > x0 && 形.x < x1 && 形.y > y0 && 形.y < y1) for (const e of [-0.6, 0, 0.6]) 点.push([形.x + 形.外[0] * e, 形.y - 形.外[1] * 0.5, 260], [形.x + 形.外[0] * e, 形.y, 260]); }      // 山の上の城は、盤の奥の縁より高く映る。城の頂と、その上の札も画に入れる
    const 仮 = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, s: 1 };
    const 測る = (s) => { 仮.s = s; let 割 = 9; for (let k = 0; k < 4; k++) { 据える(仮, W, H, r, 上); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, y, 上の = 0] of 点) { const p = 写す(x, y, 上の); if (!p) return 9; if (p[0] < a0) a0 = p[0]; if (p[0] > a1) a1 = p[0]; if (p[1] < b0) b0 = p[1]; if (p[1] > b1) b1 = p[1]; } 割 = Math.max((a1 - a0) / W, (b1 - b0) / 見H); const mx = (a0 + a1) / 2, my = (b0 + b1 + H - 見H) / 2 - 頂, d = 線の向き(mx, my), e = 目.線.目; if (d[1] > -0.02 || 割 > 6) break; const t = (目.z - e[1]) / d[1]; 仮.x = clamp(e[0] + d[0] * t, 0, FW); 仮.y = clamp(e[2] + d[2] * t, 0, FH); } return 割; };
    let lo = Math.log(0.008), hi = Math.log(8), 良 = { x: 仮.x, y: 仮.y, s: 0.008 }; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (測る(Math.exp(m)) > 余) hi = m; else { lo = m; 良 = { x: 仮.x, y: 仮.y, s: Math.exp(m) }; } } 目 = 前; return 良; };
  const 縮み控え = new Map(), 四方の限り = (W, H, r, 上) => { const k = `${W}:${H}:${r}:${上 ? 1 : 0}`; if (!縮み控え.has(k)) 縮み控え.set(k, 収める(0, 0, FW, FH, W, H, r, 上, 0.98).s * 0.9); return 縮み控え.get(k); };
  /* 四方のあいだの向きでは、両隣の限りをなだらかに繋ぐ（回しながら量り直さない） */
  const 縮みの限り = (W, H, r, 上) => { const a = Math.floor(r + 1e-6), f = Math.max(0, r - a), s = 四方の限り(W, H, a % 4, 上); return f < 1e-4 ? s : s * Math.pow(四方の限り(W, H, (a + 1) % 4, 上) / s, f); };
  /* その所（地から四歩の高さ）が、山や丘の陰になっていないか */
  const 見えるか = (x, y) => { const e = 目.線.目, z = 立(x, y) + 4; for (let k = 1; k < 30; k++) { const t = Math.pow(k / 30, 1.7), h = z + (e[1] - z) * t; if (盤 && h > 盤.峯 + 4) return true; if (丈(x + (e[0] - x) * t, y + (e[2] - y) * t) > h + 2) return false; } return true; };

  /* ---- 当たり。押した画面の点の隊を、名札・馬印・組の広がり の順に探す ---- */
  const 隊を当てる = (px, py, 隊ら) => { let 良 = null, 近 = 1e9; for (const c of 隊ら) { const r = 札の所.get(c.id); if (r && px >= r[0] && px <= r[2] && py >= r[1] && py <= r[3]) { const d = Math.hypot(px - (r[0] + r[2]) / 2, py - (r[1] + r[3]) / 2); if (d < 近) { 近 = d; 良 = c; } } } if (良) return 良;
    const g = 地へ(px, py); for (const c of 隊ら) { let dp = 1e9, dg = 1e9; const 見る = (x, y) => { const p = 写す(x, y); if (!p) return; const d = Math.hypot(px - p[0], py - p[1]); if (d < dp) dp = d; if (!g.空) { const e = Math.hypot(g.x - x, g.y - y); if (e < dg) dg = e; } }; 見る(c.x, c.y); for (const q of c.squads) if (q.men > 0) 見る(q.x, q.y); const m = 印の所.get(c.id); if (m) dp = Math.min(dp, Math.hypot(px - m[0], py - m[1])); const d = Math.min(dp / 26, dg / 30); if (d < 1 && d < 近) { 近 = d; 良 = c; } } return 良; };
  /* 隊の芯が、押した所から 点 の内にあるいちばん近い隊 */
  const 芯で当てる = (px, py, 隊ら, 点) => { let 良 = null, 近 = 点; for (const c of 隊ら) for (const p of [写す(c.x, c.y), 印の所.get(c.id)]) if (p) { const d = Math.hypot(px - p[0], py - p[1]); if (d < 近) { 近 = d; 良 = c; } } return 良; };

  /* 押した画面の点の門（城攻め）。候 … 押してよい門の並び。門の札、門の絵、門の外の地の、いちばん近いもの */
  const 門を当てる = (px, py, 候) => { if (!実.城) return null; let 良 = null, 近 = 1; for (const q of 札所 || (札所 = 城の札所(実))) { if (q.種 !== "門" || !候.includes(q.元)) continue; const r = 門札.get(q.元); if (r && px >= r[0] - 4 && px <= r[2] + 4 && py >= r[1] - 4 && py <= r[3] + 4) return q.元; for (const p of [点へ(q.x, q.胴, q.y), 写す(q.口[0], q.口[1])]) { if (!p) continue; const d = Math.hypot(px - p[0], py - p[1]) / Math.max(44, 60 * p[2]); if (d < 近) { 近 = d; 良 = q.元; } } } return 良; };

  /* ---- 支度 ---- */
  function* 支度する(b) {
    if (!盤) { 進み = "地形を量っています"; yield; const it = 実の盤を量る段(実); for (;;) { const r = it.next(); if (r.done) { 盤 = 場.量った盤 = r.value; break; } yield; } }
    進み = "描く道具を支度しています"; yield;
    cv = document.createElement("canvas"); cv.setAttribute("aria-hidden", "true"); Object.assign(cv.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", display: "block" }); 宿.appendChild(cv); 寸を合わせる(1);
    const 元質 = 質ら[軽 ? "軽" : "標準"], 我 = cv, h = 描き手を作る(cv, 盤, { ...元質, 日方: 28, 日高: 36, 霞: 9000, 筆: 当時の筆を作る(設.季 || "秋", !!実.野, !!実.城), 間引き: 2, 木明: 0.92, 木遠: 1200, 木残: 0.03, 木広: 3 });
    if (!h) { 失う(); return; }
    /* 描く装置が止まったとき（記憶が足りない・ほかの頁に取られた）は、軽い描き方で支度からやり直す。二度目なら諦める */
    cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (捨てた || 我 !== cv) return; if (軽) { 失う(); return; } 軽 = true; 番.据える(Math.max(番.質, 軽い質)); 片付ける(); 段 = "支度"; 支度の手 = null; });
    for (const s of h.支度()) { 進み = `${s}を支度しています`; yield; }
    棚 = 兵の棚を作る(h.G, { 寸: 1024, 層: 元質.札層, 限: 兵の限, 焼ms: 6, 側色: { P: [122, 200, 255], E: [255, 190, 182], Y: [255, 236, 160] } }); 兵手 = 兵を整える手(h, 棚, 遠近の兵, 兵の限, 兵間); 筆 = 印の筆を作る(h.G, 盤, h.日); 手 = h; 境を引く(); yield;
    /* はじめの眺めに映る兵の絵を、先に焼いておく（長くても五秒で切り上げる。残りは動かしながら焼く）。背中越しで始まる合戦（口.背で始める）では
       盤の眺めの絵は要らないので飛ばし、画面の側が肩の後ろの眺めで焼く（ui/BattleScreen.jsx 背の仕上げ） */
    進み = "兵の絵を支度しています"; yield; const 始 = 今ms(); if (!口.背で始める) for (let i = 0; i < 400 && 目; i++) { 兵を整える(b, i / 30, 30); if (!(棚.計.欠 + 棚.計.影欠) || 今ms() - 始 > 5000) break; yield; }
    段 = "済";
  }
  const 失う = () => { 段 = "失"; 片付ける(); };
  const 片付ける = () => { const h = 手; 手 = 棚 = 兵手 = 筆 = null; if (cv) { const q = cv; cv = null; if (q.parentNode) q.parentNode.removeChild(q); } if (h) h.捨てる(); };
  /* 支度を ms ミリ秒ぶん進める（毎コマ呼ぶ） */
  const 進める = (b, ms) => { if (段 !== "支度" || 捨てた) return; if (!支度の手) 支度の手 = 支度する(b); const t = 今ms(); try { while (段 === "支度" && 今ms() - t < ms) if (支度の手.next().done) break; } catch (e) { if (typeof console !== "undefined") console.error(e); 失う(); } if (段 === "済") 窓に出す(); };

  /* 画の下の 隠れ 点ぶん（縦に持った画面の、下から出る操作の欄の下）は、見えないので描かない。画布をその上までに縮め、眺めはもとの丈のまま据える */
  let 隠れ = 0, 全丈 = 2; const 寸を合わせる = (率) => { if (!目 || !cv) return; const 隠 = Math.min(隠れ, 目.H * 0.8), w = Math.max(2, Math.round(目.W * 率)), h = Math.max(2, Math.round((目.H - 隠) * 率)), 丈 = 隠 ? `${目.H - 隠}px` : "100%"; 全丈 = Math.max(h, Math.round(目.H * 率)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } if (cv.style.height !== 丈) cv.style.height = 丈; };
  const 今の線 = () => 眺めを作る({ ...目.形, W: cv.width, H: 全丈 });
  const 隠すか = (b) => (c) => c.side !== "P" && ((!c.seen && !c.日和見 && b.phase === "fight") || (c.ambush && !c.revealed));

  /* 一人ずつの動きを進める範（盤の四角）。兵が三画素より大きく映る所までで、兵が多すぎるときは狭める。外の兵は形だけを並べる
     （battle/shinga.js 遠近の兵） */
  const 近い範 = (b, 一m = 3.2) => { const [ex, ey, ez] = 目.線.目, 高 = Math.max(0, ey - 丈(clamp(ex, 0, FW), clamp(ez, 0, FH))), a = 目.形.向 * rad, 幅 = Math.atan(目.線.tn[0] * 1.12); let R = Math.min(1400, 目.焦 * 5.4 / 3.2 * (一m / 3.2)); const R0 = 高 + 60; if (R < R0) return 無い範;
    for (;;) { const q = Math.sqrt(R * R - 高 * 高), 点 = [[ex, ez], ...[-幅, 0, 幅].map((d) => [ex + Math.cos(a + d) * q, ez + Math.sin(a + d) * q])], 範 = { x0: Math.min(...点.map((p) => p[0])) - 40, x1: Math.max(...点.map((p) => p[0])) + 40, y0: Math.min(...点.map((p) => p[1])) - 40, y1: Math.max(...点.map((p) => p[1])) + 40 }; let n = 0; for (const c of b.corps) if (!c.dead && !c.destroyed) for (const s of c.squads) if (s.men > 0 && s.x > 範.x0 && s.x < 範.x1 && s.y > 範.y0 && s.y < 範.y1) n += s.men; if (n <= 近い兵の限) return 範; R *= 0.85; if (R < R0) return 無い範; } };
  let 前整 = 0, 整えms = 0; const 兵を整える = (b, 秒, 焼ms) => { 寸を合わせる(率を()); const t = 今ms(); 兵手.出.隠す = 隠すか(b); 兵手.整える(b, 秒, 今の線(), { 範: 近い範(b), 焼ms }); 前整 = t; 整えms = 整えms * 0.8 + (今ms() - t) * 0.2; };
  const 率を = () => 段の率(番.質, 点比, 面());

  /* 盤の境の線（遊ぶ人の申し出：範囲線だけ描き、撤退した部隊がこの線を越えたら完全撤退となるように） */
  let 境線 = null; const 境を引く = () => { 境線 = []; const 角 = [[0, 0], [FW, 0], [FW, FH], [0, FH]]; for (let k = 0; k < 4; k++) 境線.push([...角[k], ...角[(k + 1) % 4]]); };

  /* ---- 隊の枠・柵・輪。兵より先に、地の上に描く ---- */
  const 印を並べる = (b, { sel, selAll }) => { 筆.始める(); const 引き = 1 - sm(0.30, 0.50, 目.s); if (b.phase === "deploy" && !b.筋書き && (!b.map || b.attacker === "P" || b.朝の布陣)) 筆.布陣の帯(ownZone(b), 目.s); if (境線) for (const [x0, y0, x1, y1] of 境線) { 筆.地に引く(x0, y0, x1, y1, 0, 3.2, [40, 36, 26], 0.38, 60); 筆.地に引く(x0, y0, x1, y1, 0, 1.6, [255, 248, 226], 0.75, 60); }
    const 隠す = 隠すか(b); for (const c of b.corps) { if (c.dead || c.destroyed || 隠す(c)) continue; const 選 = sel === c.id || selAll; const p = 写す(c.x, c.y); if (!p) continue; const 濃 = 選 ? 1 : 引き * (1 - sm(0.24, 0.36, p[2])); if (濃 < 0.05 || p[0] < -300 || p[0] > 目.W + 300) continue; const 生 = c.squads.filter((q) => q.men > 0); if (生.length) 筆.枠(生, c.facing || 0, sideColor(c), 選, c.side !== "P", p[2], 濃); }
    筆.柵を立てる(b, 目.線, 目.焦); 道具の影を敷く(b);
    if (b.fx) for (const f of b.fx) { const a = 1 - f.t / f.life; if (f.k === "鼓舞") { const r = (f.r || 40) * (0.35 + (1 - a) * 0.9); 筆.輪(f.x, f.y, r, [233, 196, 92], a * 0.85, 2.6); 筆.輪(f.x, f.y, r * 0.8, [233, 196, 92], a * 0.35, 6); } else if (f.k === "chip") { const u = f.t; 筆.木屑(f.x + f.vx * u, f.y + f.vy * u, 5 + 26 * u - 130 * u * u, 1.6, u * 9 + f.x, a * 0.85); } } };

  /* 攻城の道具の日影。塀や門に当たる所で止める */
  const 塞ぐ地 = { wall: 1, gate: 1, tower: 1 }, 道具の影を敷く = (b) => { const S = 攻めの様(b); if (!S) return; const 止 = (x, y) => !!塞ぐ地[terrainAt(x, y)], 近いか = (o) => { const p = 写す(o.x, o.y); return p && p[2] > 0.35 && p[0] > -200 && p[0] < 目.W + 200 && p[1] > -200 && p[1] < 目.H + 260; };
    for (const o of S.槌ら) if (近いか(o)) 筆.物の影(o.x, o.y, o.向, 4.9, 槌の寸.後 + 1, 8, 9.2, 0.40, 0.45, 止); for (const o of S.楼ら) if (近いか(o)) 筆.物の影(o.x, o.y, o.向, 楼の寸.半 - 0.4, 0.4 - 楼の寸.半, 楼の寸.半 - 0.4, 25 * o.高, 0.34, 0.8, 止); for (const u of S.束ら) if (近いか(u)) 筆.物の影(u.x, u.y, u.向, 3.3, -1.6, 0.8, 6.2 * (1 - u.倒), 0.34, 1, 止); };

  /* 一人ずつ見える隊。近い順（寄ったときの兵の音は、この先頭の隊の様子で選ぶ。ui/senoto.js） */
  const 見える隊 = (b) => { if (目.s < 1.2) return null; const L = []; for (const c of b.corps) { if (c.dead || c.destroyed) continue; const p = 写す(c.x, c.y); if (!p || p[2] < 1.2 || p[0] < -60 || p[0] > 目.W + 60 || p[1] < -60 || p[1] > 目.H + 60) continue; L.push([Math.hypot(c.x - 目.x, c.y - 目.y), c.id]); } L.sort((a, c) => a[0] - c[0]); return new Set(L.map((v) => v[1])); };

  /* ---- 名札と空模様。別の画布（透けた上の画布）に描く ---- */
  /* 城の札。門と曲輪の名を物の頭の上に立て、門と矢倉には堅さの帯を添える（色と割は battle/draw.js 城の帯を描く と同じ）。隊の標識（名札・馬印・士気の帯）のあとに描き、
     それを避けて置く。頭の上が塞がっていれば、物の足もと、左右の順に空いた所を探す。傷んだ門、外の門、内の門、曲輪の順に置き、置き場の無い札は出さない（傷んだ門だけは
     重なっても出す）。矢倉の帯は、傷んだか、ごく寄ったときだけ出す */
  let 札所 = null; const 門札 = new Map(), 字幅 = new Map();
  const 城の札を描く = (ctx) => { 門札.clear(); if (!実.城) return; const { m } = 実.城.形, 跡 = [], 並 = [];
    for (const q of 札所 || (札所 = 城の札所(実))) { if (q.出城か && m.出城 && m.出城.落ちた) continue; const e = q.元; if (e && (e.broken || !(e.hp > 0) || !e.max)) continue; const 割 = e ? clamp(e.hp / e.max, 0, 1) : null; 並.push({ ...q, 割, 順: 割 != null && 割 < 0.999 ? q.順 - 100 : q.順 }); }
    for (const [id, p] of 印の所) { const r = 札の所.get(id); if (r) 跡.push(r); 跡.push([p[0] - 11, p[1] - 32, p[0] + 15, p[1] + 10], [p[0] - 24, p[1] + 11, p[0] + 25, p[1] + 21]); }
    for (const f of m.付城 || []) 並.push({ 種: "付城", 字: f.name, x: f.x, y: f.y - f.hh, z: 立(f.x, f.y - f.hh) + 12, 順: 64 });
    並.sort((a, c) => a.順 - c.順); ctx.save(); ctx.textAlign = "center"; ctx.lineJoin = "round"; ctx.lineWidth = 3;
    for (const q of 並) { const p = 点へ(q.x, q.z, q.y); if (!p || p[0] < -60 || p[0] > 目.W + 60 || p[1] < -10 || p[1] > 目.H + 30 || (q.種 === "施設" && q.割 > 0.999 && p[2] < 1.2)) continue; const 濃 = (陰か(q, q.x, q.y) ? 0.4 : 1) * (1 - 0.9 * sm(2.6, 6, p[3] / 目.D)); if (濃 < 0.1) continue;
      const 門か = q.種 === "門", 帯 = q.割 != null, 帯幅 = 門か ? 40 : 26, 書 = 門か ? "13px sans-serif" : "13px 'Hiragino Mincho ProN','Yu Mincho',serif"; let 幅 = 帯幅; if (q.字) { ctx.font = 書; const k = 書[5] + q.字; if (!字幅.has(k)) 字幅.set(k, ctx.measureText(q.字).width); 幅 = Math.max(字幅.get(k), 帯 ? 帯幅 : 0); }
      const 丈点 = (q.字 ? 15 : 0) + (帯 ? 8 : 0), 半 = 幅 / 2 + 2, 当 = (x, y) => 跡.some((r) => x - 半 < r[2] && x + 半 > r[0] && y - 丈点 < r[3] && y > r[1]), 候 = [[p[0], p[1] - 4]];
      if (門か) { const 足 = 点へ(q.x, q.胴 - 8, q.y) || p, 口 = 写す(q.口[0], q.口[1]) || 足, 横 = q.元.w / 2 * p[2] + 半 + 6, 中 = (p[1] + 足[1]) / 2 + 丈点 / 2; 候.push([足[0], Math.max(足[1], Math.min(口[1], 足[1] + 40)) + 丈点 + 3], [p[0] - 横, 中], [p[0] + 横, 中], [p[0], p[1] - 4 - 丈点], [p[0], p[1] - 4 - 丈点 * 2]); } else if (q.種 === "曲輪") 候.push([p[0], p[1] + 14], [p[0] - 半 - 8, p[1] - 4], [p[0] + 半 + 8, p[1] - 4], [p[0], p[1] - 24]);
      const 空 = 候.find(([x, y]) => !当(x, y)) || (q.順 < 0 ? 候[0] : null); if (!空) continue; const [cx, y] = 空, 枠 = [cx - 半, y - 丈点, cx + 半, y]; 跡.push(枠); if (門か) 門札.set(q.元, 枠); ctx.globalAlpha = 濃;
      if (q.字) { const z = y - (帯 ? 11 : 3); ctx.strokeStyle = 門か ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.75)"; ctx.fillStyle = 門か ? "rgba(58,54,46,0.95)" : "rgba(62,64,50,0.95)"; ctx.strokeText(q.字, cx, z); ctx.fillText(q.字, cx, z); }
      if (帯) { const x = cx - 帯幅 / 2; ctx.fillStyle = "rgba(20,18,14,0.55)"; ctx.fillRect(x - 1, y - 6, 帯幅 + 2, 6); ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillRect(x, y - 5, 帯幅, 4); ctx.fillStyle = q.割 > 0.5 ? "#5C8C4A" : q.割 > 0.22 ? "#C89A3A" : "#B0483C"; ctx.fillRect(x, y - 5, 帯幅 * q.割, 4); } }
    ctx.restore(); };
  const 陰控え = new Map(); const 陰か = (c, x, y) => { const 鍵 = c.id || c.字 || c.元, e = 陰控え.get(鍵), t = 今ms(); if (e && t - e.t < 250 && Math.hypot(e.x - 目.x, e.y - 目.y) < 40 / 目.s) return e.v; const v = !見えるか(x, y); 陰控え.set(鍵, { t, x: 目.x, y: 目.y, v }); return v; };
  const 上を描く = (ctx, b, { sel, selAll }, dpr, 空 = true) => { const { W, H } = 目; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); b.狙い札 = []; 札の所.clear(); 印の所.clear();
    /* 峰と村の名。遠いものほど薄く */
    ctx.save(); ctx.lineJoin = "round"; for (const p of 地の札.野) { const q = 写す(p.x, p.y, 10); if (!q || q[0] < -80 || q[0] > W + 80 || q[1] < 0 || q[1] > H + 30) continue; const 遠さ = q[3] / 目.D, 濃 = 1 - sm(3, 6.5, 遠さ); if (濃 < 0.06 || !見えるか(p.x, p.y)) continue; ctx.globalAlpha = 濃; ctx.font = p.font.replace(/[\d.]+px/, "15px"); ctx.textAlign = p.align; if (p.縁) { ctx.lineWidth = 3; ctx.strokeStyle = p.st; ctx.strokeText(p.s, q[0], q[1]); } ctx.fillStyle = p.fi; ctx.fillText(p.s, q[0], q[1]); } ctx.restore();
    if (空) 空模様を被せる(ctx, b, W, H);
    const 順 = []; for (const c of b.corps) if (!c.dead) { const q = 写す(c.x, c.y); if (q) 順.push([q[3], c]); } 順.sort((a, z) => z[0] - a[0]);
    標識を描く(ctx, b, { W, H, sel, selAll, shown: 順.map((v) => v[1]), S: (x, y) => 写す(x, y), 倍: (c, p) => p[2], 人で: (c, p) => p[2] >= 1.2, 所: (c) => 遠近の本陣の所(c, b), 陰: 陰か,
      向き: (c, x, y) => { const f = c.facing || 0, a = 写す(x, y), z = 写す(x + Math.cos(f) * 30, y + Math.sin(f) * 30); return a && z ? Math.atan2(z[1] - a[1], z[0] - a[0]) : f; },
      濃さ: (c, p) => 1 - 0.9 * sm(2.6, 6, p[3] / 目.D), 控える: (c, x, y, 札) => { 印の所.set(c.id, [x, y]); if (札) 札の所.set(c.id, 札); } });
    城の札を描く(ctx);
  };

  /* ---- 一コマ ---- */
  /* 描く細かさを見直す。戦の計算に掛かった時（口.算ms。画面の側が毎コマ入れる）は、描く時から差し引く */
  const 質を見る = (ts) => 番.見る({ ts, 算: 口.算ms, 寄り: 目.s, 焼き中: !!棚 && (棚.計.欠 > 0 || 棚.計.焼いたms > 0), 上限: 軽 ? 軽い質 : 0 });
  /* ctx … 上の画布、選 … { sel, selAll }、ts … このコマの刻（ミリ秒） */
  const 描く = (ctx, b, 選, dpr, ts) => { if (段 !== "済" || !手 || !目) return false; 点比 = window.devicePixelRatio || 1; 質を見る(ts); const Q = 質の段[番.質], S = 手.設; S.木遠 = Q.木遠; S.木残 = Q.木残; 寸を合わせる(率を());
    if (今ms() - 前整 >= Math.min(120, 整えms * 1.6) - 4) 兵を整える(b, ts / 1000, 口.焼ms); 印を並べる(b, 選); const 線 = 今の線();
    const 攻 = 口.攻め = 眺めを控える(b, true);
    手.描く(線, ts / 1000, 棚, { 攻め: 攻, 霞: 9000 * Math.max(1, 目.D / 2600), 株: Q.株, 地に: (光) => 筆.描く(光, 線, 率を(), b, 1 - sm(0.45, 0.8, 目.s)) });
    b.__一人ずつ = 見える隊(b); b.__cam = 目.s; 上を描く(ctx, b, 選, dpr); 口.選 = 選.sel || null; return true; };
  /* ---- 背中越しの眺め ----
     背中越し（hitori/senaka.js）の地・空・草木・家・兵・煙も、この描き手で描く。遊ぶ人の申し出：「一人称視点と俯瞰視点で画質というか絵の差がありすぎて、
     一人称視点(特に風雲モードで)がチープに感じます。俯瞰視点の絵を一人称視点にも反映してもらえないでしょうか？」。自分の姿・火花・足もとの輪は、背中越しの側が
     上の画布に描く。
       写 … { 目: [x, 高, y]（歩）, 向, 俯（度）, F（焦。画面の点）, D（真ん中に見る所までの歩）, W, H, 一m（人の一 m を何歩に描くか） }
       選 … { 後(出)（並べた兵へ手を入れる。battle/shinga.js 遠近の兵 の 出 と同じ形で、組・番・薄 を添える）, 跡()（矢玉と煙。hei.js 組む の 跡）,
              範（一人ずつの動きを進めた四角。下の 背中の範）, 印(筆)（足もとの輪などを地に置く。shirushi.js）,
              自（自分に重なる手前の木を薄くする所。{ x, 幅（画面の点）, 奥（歩） }。無ければ null）,
              穴（写しと自分のあいだに残る壁へ、自分のまわりだけ開ける穴。{ x, y, r（画面の点）, 奥（歩。これより手前だけ） }。無ければ null） }
     返り … { 兵（並べた数）, 欠（絵の足りなかった数） }。支度が済んでいなければ null */
  const 写に据える = (写) => { const { W, H } = 写, 形 = { 目: 写.目, 向: 写.向, 俯: 写.俯, 画角: 2 * Math.atan(H / 2 / 写.F) / rad, 近: clamp(写.D * 0.08, 1, 60), 遠: 30000 }; 目 = { 形, 線: 眺めを作る({ ...形, W, H }), W, H, D: 写.D, 焦: 写.F, r: 0, 上: false, s: 写.F / 写.D, x: 写.目[0], y: 写.目[2], z: 写.目[1] }; };
  /* 背中越しの眺めで、一人ずつの動きを進める範（盤の四角。歩。支度が済んでいなければ null）。盤の刻の進みは、一コマのうちの一度目の 新絵状態を進める
     （battle/shinga.js）が使い切る。二度目に別の範を渡すと、そこだけに入る兵は組が歩んでも足が進まない。それで背中越しの側が、突き合いを見る四角と
     この範とを合わせた四角で一度に進め、同じ四角を 選.範 に渡す */
  const 背中の範 = (b, 写) => { if (段 !== "済" || !手) return null; 写に据える(写); return 近い範(b, 写.一m); };
  /* 目の高さで見ると、陰が画の大半を占めて暗くなる。それで背中越しでは陰を少し持ち上げ、森の中では、目が慣れるようにさらに持ち上げる。
     写しのまわりの森の濃さで決め、一秒ほどかけて移す（値は仮） */
  const 陰上げ = { 値: 0, 刻: 0 }, 森の陰 = (写, ts) => { const [x, , y] = 写.目; let f = 0; for (const [a, z] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]) f += 場.引く(実.森, clamp(x + a, 0, 実.FW), clamp(y + z, 0, 実.FH)) / 255 / 5; const 的 = 1.6 + 1.4 * sm(0.2, 0.7, f), dt = ts - 陰上げ.刻; 陰上げ.値 = !陰上げ.刻 || dt > 1000 ? 的 : 陰上げ.値 + (的 - 陰上げ.値) * (1 - Math.exp(-dt / 600)); 陰上げ.刻 = ts; return 陰上げ.値; };
  /* 画の上の点（左上が元）を、画素（左下が元）に直す。隠れたぶんだけ画を低く描くときも、画の上の端は動かない */
  const 穴を = (穴, W, H) => { const k = cv.width / W; return [穴.x * k, cv.height - 穴.y * k, 穴.r * k, 穴.奥]; };
  let 兵の元 = null; const 一人称で描く = (b, 写, 選, ts) => { if (段 !== "済" || !手) return null; 点比 = window.devicePixelRatio || 1; const { W } = 写; 写に据える(写);
    質を見る(ts); const Q = 質の段[番.質], S = 手.設; S.木遠 = Q.木遠; S.木残 = Q.木残; 寸を合わせる(率を()); const 線 = 今の線();
    if (今ms() - 前整 >= Math.min(120, 整えms * 1.6) - 4) { const t = 今ms(), 出 = 兵手.出, 元 = 兵の元 || (兵の元 = { 組: new Array(兵の限).fill(null), 番: new Int16Array(兵の限), 薄: new Uint8Array(兵の限) }); Object.assign(出, 元); 出.隠す = 隠すか(b);
      兵手.整える(b, ts / 1000, 線, { 範: 選.範 || 近い範(b, 写.一m), 焼ms: 口.焼ms, 一m: 写.一m, 矢玉: false, 跡: 選.跡 ? 選.跡() : null, 後: 選.後 }); 出.組 = 出.番 = 出.薄 = null; 前整 = t; 整えms = 整えms * 0.8 + (今ms() - t) * 0.2; }
    if (口.仕上げ中) return { 兵: 兵手.出.数, 欠: 棚.計.欠 };                     // 画に出さないあいだは、兵の絵を焼くだけにする
    筆.始める(); if (選.印) 選.印(筆); 筆.柵を立てる(b, 目.線, 目.焦); 道具の影を敷く(b); const 攻 = 口.攻め = 眺めを控える(b, true);
    手.描く(線, ts / 1000, 棚, { 攻め: 攻, 霞: 9000 * Math.max(1, 写.D / 2600), 株: Q.株, 陰上げ: 森の陰(写, ts) * (写.進 == null ? 1 : 写.進), 曇り: { 雨: 1, 雪: 1, 曇: 0.75 }[b.weather] || 0, 木近: 写.木近 || [2.5, 6], 自: 選.自 ? [選.自.x / W * 2 - 1, 選.自.幅 / W * 2, 0, 選.自.奥] : null, 穴: 選.穴 && 穴を(選.穴, W, 写.H), 地に: (光) => 筆.描く(光, 線, 率を(), b, 0) });
    return { 兵: 兵手.出.数, 欠: 棚.計.欠 }; };
  const 捨てる = () => { 捨てた = true; 片付ける(); if (typeof window !== "undefined" && window.__遠近 === 口) delete window.__遠近; };
  const 窓に出す = () => { if (typeof window !== "undefined") { window.__遠近 = 口; window.__焼き済み = true; 口.支度秒 = (今ms() - 支度始) / 1000; } };

  const 口 = { get 段() { return 段; }, get 進み() { return 進み; }, get 目() { return 目; }, get 手() { return 手; }, get 棚() { return 棚; }, get 筆() { return 筆; }, get 質() { return 番.質; }, set 質(v) { 番.決める(v); } /* 段を決めると、番は止まる（確かめの道具が使う） */, 質の様子: () => ({ 質: 番.質, 率: 率を(), 試し中: 番.試し中, 決めた: 番.決めたか, ...(番.控え ? { 描: 番.控え.描, 間: 番.控え.間, 算: 番.控え.算 } : {}), 覚え: 番.覚え }), 算ms: 0 /* このコマで戦の計算に掛かった時（ミリ秒。画面の側が入れる） */, get cv() { return cv; }, get 隠れ() { return 隠れ; }, set 隠れ(v) { 隠れ = Math.max(0, v || 0); }, 支度秒: 0, 焼ms: 6 /* 一コマで兵の絵を焼く間（ミリ秒） */, 背で始める: false /* 支度が済んだら、すぐ背中越しで描くか（画面の側が入れる） */, 仕上げ中: false /* 兵の絵を焼くだけで、画に出さないか（同じく） */, 攻め: null /* 打たれる門と攻城の道具の有り様（確かめの道具が見る） */, 選: null /* いま選んでいる隊（確かめの道具が見る） */, 整えms: () => 整えms,
    進める, 据える, 写す, 地へ, 合わせる, ずらす, 収める, 縮みの限り, 見えるか, 隊を当てる, 芯で当てる, 門を当てる, 描く, 捨てる, 背中の範, 一人称で描く, 上を描く };
  return 口;
}
