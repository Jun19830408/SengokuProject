/* 城の姿と城門の画面。城攻めで使う城を、戦の外で眺め、城門ごとの数字を読む。

   遊ぶ人の申し出：「城をタップしたら自国の城攻めで使う城が見れて城防によって各城門のパラメータが見れたりできるといいですよね。
   それで、他国の城も偵察が完了していたらマップで城をタップしたら同じように城の情報まで見れるようになるといいなと思っています。」

   城も門の数字も、城攻めの始まり（ui/MapScreen.jsx startAssault）と同じ手で組んだものをそのまま出す。ここで別に計算しない。
     縄張りと門の堅さ … battle/castleMap.js buildCastleMap（実際の縄張りのある城は battle/nawabari.js）
     土地と据え所     … battle/jitsu/shiroba.js 城の野を組む。土地の元が手もとに無ければ取り寄せる（battle/jitsu/michiba.js）
     立体の眺め       … battle/jitsu/enkin.js。組み終わるまでは、平らな縄張りの図と数字を先に出す
   開けるのは、城の帳（ui/CastleSheet.jsx）が内情を出す城だけ（自家の城・偵察して一年のうちの城・忍びの里を味方にしているとき）。
   戻り口は二つ。上の「← 戻る」は城の帳へ、下の「地図へ戻る」は帳も閉じて地図へ。どちらも、携帯の時計の帯と切り欠き・下の横棒を避けて置く
   （遊ぶ人の申し出：「一度見ると元のマップに戻れません」。もとは上の端の小さな釦ひとつで、全画面で開いた携帯では時計の帯の下に入ってしまう置き方だった） */
import React, { useEffect, useRef, useState } from "react";
import { U, fmt, clamp } from "../core/util.js";
import { buildCastleMap, layoutCastleField, setBattleMap, axisOf, fromUV, gatePos, inLayer } from "../battle/castleMap.js";
import { 持つ場, 場を取り寄せる } from "../battle/jitsu/michiba.js";
import { 城の場の名, 城の野を組む } from "../battle/jitsu/shiroba.js";
import { 城の札所 } from "../battle/jitsu/shiroe.js";
import { 縄張りを引く } from "../data/nawabari.js";
import { 天守を見る } from "../data/tenshu.js";
import { 落とせる橋 } from "../data/otosu.js";
import { fieldScale, setFieldKind, setFieldSeed, 実の場, 橋を落とす, 筋書きを解く } from "../battle/field.js";
import { 遠近を作る } from "../battle/jitsu/enkin.js";
import { 二本の指, 捻り始め, 捻りを読む, 捻った向き, 地を指へ, 次の四方, 手前の方角 } from "./hineri.js";

const 矢倉の届き = 165;                       // battle/engine.js の矢倉の射程と同じ（歩。盤の尺を掛ける）
const 登りの隔 = 170;                         // 門の外、これだけ離れた所からの高さの差を「登り」とする（歩。一歩は半メートル）
const 段の名 = ["外から一つめ", "外から二つめ", "外から三つめ", "外から四つめ", "外から五つめ"];
const 札の字 = "600 12.5px 'Hiragino Sans','Yu Gothic UI','Meiryo','IPAPGothic',sans-serif";
const 曲輪の字 = "15px 'Hiragino Mincho ProN','Yu Mincho','IPAPMincho',serif";

/* ---------------- 門ごとの数字 ----------------
   m … 組んだ縄張り（buildCastleMap か、盤に据えた layoutCastleField の返し）。場 … 実際の土地（無ければ登りは零）
   堅 … 門の耐え（これが尽きると門が破れる）　堀 … その門の前の堀　矢倉 … 門の前に矢の届く矢倉の数　増 … 城防が十上がると増える堅さ */
export function 門の表(m, 場, 城防) {
  const 丈 = (x, y) => (場 && 場.丈 ? 場.丈(x, y) : 0);
  const 輪ら = [...(m.出城 ? [[m.出城, -1]] : []), ...m.layers.map((l, i) => [l, i])];
  return 輪ら.flatMap(([l, i]) => l.gates.map((g) => {
    const a = axisOf(l, g), 所 = gatePos(m, l, g), 前 = fromUV(m, a, g.off, a.half + m.t + 30);
    const 先 = fromUV(m, a, g.off, a.half + m.t + (g.masu || 0) + 登りの隔);
    const 内か = (f) => m.layers[f.layer] && !f.出城 && inLayer(m, m.layers[f.layer], 前.x, 前.y);
    const 矢倉 = m.fac.filter((f) => f.kind === "矢倉" && Math.hypot(f.x - 前.x, f.y - 前.y) < 矢倉の届き * fieldScale() && !内か(f)).length;
    const 堀 = l.出城 ? "空堀"
      : l.堀 ? (l.堀.種 === "moat" ? "水堀" : l.堀.切岸 ? "切岸" : "空堀")
        : i === 0 && m.moat && m.moat.band > 0 ? (m.moat.空堀 ? "空堀" : "水堀") : "なし";
    return {
      g, 段: i, 曲輪: l.name, 名: g.name, 堅: g.max, 幅: Math.round(g.w), 堀, 矢倉, x: 所.x, y: 所.y,
      大手: !!g.大手 && !g.name.includes("大手"),              // 名に「大手」の付かない、大手筋の門だけに印を添える
      表: !!(g.大手 || g.face === "S"),                        // 札の地を濃くする門
      登り: Math.round((丈(所.x, 所.y) - 丈(先.x, 先.y)) * 0.5),
      増: Math.round(g.max * 160 / (110 + 城防 * 16)),         // 門の堅さは「百十＋城防×十六」に比例する（castleMap.js・nawabari.js）
    };
  }));
}

/* ---------------- 門の札と曲輪の名 ----------------
   置 … 札を立てる点（画面）を返す手。重なる札は近くの空きへずらし、門まで細い線を引く。返すのは、押しを当てるための札の枠 */
function 札を置く(c, 札ら, 置, ww, hh, 選, 下余) {
  const 跡 = [], 枠ら = [];
  c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
  const 先か = (q) => (q.元 && q.元 === 選 ? -1000 : q.順);
  for (const q of [...札ら].sort((a, z) => 先か(a) - 先か(z))) {
    const 門か = q.種 === "門", p = 置(q);
    if (!p || p[0] < -10 || p[0] > ww + 10 || p[1] < -10 || p[1] > hh + 20) continue;
    const 表か = 門か && (q.元.大手 || q.元.face === "S"), 選か = 門か && q.元 === 選;
    const 字 = 門か ? `${q.字}　${fmt(q.元.max)}` : q.字, 高 = 門か ? 21 : 18;
    c.font = 門か ? 札の字 : 曲輪の字;
    const 幅 = c.measureText(字).width + (門か ? 12 : 4);
    const 枠を = (x, y) => { const X = clamp(x, 幅 / 2 + 3, ww - 幅 / 2 - 3), Y = clamp(y, 高 + 3, hh - 下余); return [X - 幅 / 2, Y - 高, X + 幅 / 2, Y]; };
    const 空くか = (r) => !跡.some((k) => r[0] < k[2] + 2 && r[2] > k[0] - 2 && r[1] < k[3] + 2 && r[3] > k[1] - 2);
    let 良 = null, 近 = 1e9;
    for (const dy of 門か ? [-6, -30, 32, -54, 56, -78, 80] : [0, -22, 22]) {
      for (const dx of 門か ? [0, -幅 / 2 - 12, 幅 / 2 + 12, -幅 - 10, 幅 + 10] : [0]) {
        const r = 枠を(p[0] + dx, p[1] + dy), d = Math.hypot(dx * 0.8, dy + 6);
        if (d < 近 && 空くか(r)) { 近 = d; 良 = r; }
      }
    }
    if (!良) { if (!門か) continue; 良 = 枠を(p[0], p[1] - 6); }
    跡.push(良);
    const x = (良[0] + 良[2]) / 2, y = (良[1] + 良[3]) / 2;
    if (!門か) {
      c.lineWidth = 3.5; c.strokeStyle = "rgba(255,252,240,.85)"; c.strokeText(字, x, y); c.fillStyle = "#3A3626"; c.fillText(字, x, y);
      continue;
    }
    枠ら.push([良, q.元]);
    if (Math.hypot(x - p[0], y - p[1] + 8) > 16) {
      c.strokeStyle = "rgba(30,26,18,.8)"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(p[0], p[1]);
      c.lineTo(clamp(p[0], 良[0] + 6, 良[2] - 6), p[1] < 良[1] ? 良[1] : 良[3]); c.stroke();
      c.beginPath(); c.arc(p[0], p[1], 2.6, 0, 7); c.fillStyle = "#8A2F24"; c.fill();
    }
    c.fillStyle = 選か ? "#8A2F24" : 表か ? "rgba(38,34,26,.92)" : "rgba(255,253,246,.95)";
    c.beginPath(); if (c.roundRect) c.roundRect(良[0], 良[1], 幅, 高, 5); else c.rect(良[0], 良[1], 幅, 高); c.fill();      // 古い機器には角の丸い枠を描く手が無い
    c.strokeStyle = 選か ? "#fff" : "rgba(38,34,26,.55)"; c.lineWidth = 1; c.stroke();
    c.fillStyle = 選か || 表か ? "#FFF8E6" : "#26221A"; c.fillText(字, x, y + 0.5);
  }
  return 枠ら;
}

/* ---------------- 平らな縄張りの図 ----------------
   立体の支度が済むまでのあいだ、すぐに出す。土地の元が無いとき・立体を描けない機器では、これだけを出す */
function 平面を描く(cv, m, 選) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), ww = cv.clientWidth, hh = cv.clientHeight; if (!ww) return;
  cv.width = ww * dpr; cv.height = hh * dpr;
  const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = "#B9BE94"; c.fillRect(0, 0, ww, hh);
  const 輪ら = [...m.layers, ...(m.出城 ? [m.出城] : [])];
  const 点ら = (l) => (l.形 ? l.形.点 : [[l.ox - l.hw, l.oy - l.hh], [l.ox + l.hw, l.oy - l.hh], [l.ox + l.hw, l.oy + l.hh], [l.ox - l.hw, l.oy + l.hh]]);
  const 堀の = (l, i) => (l.出城 ? { 内: m.t, 幅: l.堀, 水: false }
    : m.折 ? l.堀 && { 内: l.堀.内, 幅: l.堀.幅, 水: l.堀.種 === "moat", 掘る: l.堀.掘る, 点: l.堀.形.点 }
      : i === 0 && m.moat.band ? { 内: m.t + (l.masu || 0), 幅: m.moat.band, 水: !m.moat.空堀 } : null);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  輪ら.forEach((l, i) => {
    const h = 堀の(l, i), e = h ? h.内 + h.幅 : m.t;
    for (const [x, y] of (h && h.点) || 点ら(l)) { x0 = Math.min(x0, x - e); x1 = Math.max(x1, x + e); y0 = Math.min(y0, y - e); y1 = Math.max(y1, y + e); }
  });
  const s = Math.min((ww - 50) / (x1 - x0), (hh - 96) / (y1 - y0));
  const X = (x) => ww / 2 + (x - (x0 + x1) / 2) * s, Y = (y) => (hh - 30) / 2 + 12 + (y - (y0 + y1) / 2) * s;
  const 道 = (L) => { c.beginPath(); L.forEach(([x, y], k) => (k ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.closePath(); };
  c.lineJoin = "round";
  輪ら.forEach((l, i) => {
    const h = 堀の(l, i);
    if (h) {
      const 引 = () => {
        if (!h.掘る) { 道(h.点 || 点ら(l)); return; }
        c.beginPath(); for (const e of h.掘る) { c.moveTo(X(e.ax), Y(e.ay)); c.lineTo(X(e.bx), Y(e.by)); }
      };
      引(); c.lineWidth = (h.内 + h.幅) * 2 * s; c.strokeStyle = h.水 ? "#6F9DB6" : "#8B8360"; c.stroke();
      引(); c.lineWidth = h.内 * 2 * s; c.strokeStyle = "#C9C39C"; c.stroke();
    }
    道(点ら(l)); c.fillStyle = ["#DED5B2", "#E6DEC0", "#EEE8D0", "#F5F0DE"][Math.min(3, i)]; c.fill();
    c.lineWidth = Math.max(2, m.t * 1.4 * s); c.strokeStyle = "#4A4232"; c.stroke();
  });
  for (const f of m.fac) { if (f.kind !== "矢倉") continue; c.fillStyle = "#6A5A44"; c.fillRect(X(f.x) - 3.5, Y(f.y) - 3.5, 7, 7); }
  const 札ら = 輪ら.flatMap((l, i) => l.gates.map((g, k) => { const p = gatePos(m, l, g); return { 種: "門", 元: g, 字: g.name, x: p.x, y: p.y, 順: (i + 1) * 10 + k }; }));
  for (const q of 札ら) { c.fillStyle = "#8A2F24"; c.beginPath(); c.arc(X(q.x), Y(q.y), 4.5, 0, 7); c.fill(); }
  札を置く(c, 札ら, (q) => [X(q.x), Y(q.y) - 4], ww, hh, 選, 46);
}

/* 画面の左右の端の余白。横に持った携帯の切り欠きを避ける */
const 端 = (側) => `max(10px, env(safe-area-inset-${側}, 0px))`;
const 二コマ = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

/* 城を組む。元 … 土地の元（無ければ null。そのときは四角の縄張りで、城攻めも同じ） */
export function 城を組む(g, castle, 元) {
  setFieldSeed(castle.id, castle.id); setFieldKind("街道");
  const 縄 = buildCastleMap(castle, 元 ? 縄張りを引く(castle.id, 元) : null);
  縄.天守 = 天守を見る(g, castle);
  return 縄;
}
function 城を据える(castle, 縄, 元) {
  const m = layoutCastleField(縄, { 広く: true, 城id: castle.id, 実: 元 ? (q, 域r, 開き口) => 城の野を組む(q, 元, 域r, 開き口) : null });
  setBattleMap(m);
  const 橋 = castle.落橋 && 元 ? 落とせる橋(castle.id) : null;      // 前の城攻めで落としたままの橋（core/hashi.js）は、ここでも落ちている
  if (橋) 橋を落とす(橋);
  return m;
}

export function 城の姿({ g, castle, land, onClose, on地図へ }) {
  const 宿 = useRef(null), 上 = useRef(null), 図 = useRef(null), 枠 = useRef(null), 遠 = useRef(null), 初 = useRef(null);
  const cam = useRef({ x: 0, y: 0, s: 0.3 }), 向 = useRef(0), 選 = useRef(null), 動いた = useRef(0);
  const 指 = useRef({ 点: new Map(), 捻: null, 動: 0 });
  const [表, set表] = useState(null), [段, set段] = useState("城の土地を取り寄せています"), [済, set済] = useState(false);
  const [選び, set選び] = useState(null), [方, set方] = useState(""), [構, set構] = useState(null);
  選.current = 選び;
  const 触る = () => { 動いた.current = performance.now(); };

  useEffect(() => {
    let 生 = true, 回 = 0;
    (async () => {
      const 名 = 城の場の名(castle.id);
      try { await 場を取り寄せる(名); } catch (e) { /* 手もとに無いまま進む */ }
      if (!生) return;
      const 元 = 持つ場(名), 縄 = 城を組む(g, castle, 元);
      const 仮 = 門の表(縄, null, castle.def).map((v) => ({ ...v, 仮: true }));      // 登りと矢倉は、土地に据えてから
      set表(仮); set構({ 構: 縄.構, 縄張: 縄.縄張, 段: 縄.n, 門: 仮.length, 矢倉: 縄.fac.filter((f) => f.kind === "矢倉").length, 回: 縄.回 });
      if (図.current) 平面を描く(図.current, 縄, null);
      set段("立体の城を組んでいます"); await 二コマ(); if (!生) return;
      const m = 城を据える(castle, 縄, 元);
      set表(門の表(m, 実の場, castle.def)); set方(手前の方角(向.current, m.回));
      if (!実の場 || !宿.current) { set段(""); return; }                              // 土地の元が無い城は、平らな図だけ
      const w = 枠.current, E = 遠.current = 遠近を作る(実の場, 宿.current);
      const b = { corps: [], fx: [], arrows: [], log: [], phase: "fight", weather: "晴", t: 0, map: m, attacker: "E" };
      const 札ら = 城の札所(実の場.実).filter((q) => q.種 === "門" || q.種 === "曲輪"), 形 = 実の場.実.城.形;
      const W = () => w.clientWidth, H = () => w.clientHeight;
      const 収 = () => {
        Object.assign(cam.current, E.収める(形.x - 形.外[0], 形.y - 形.外[1], 形.x + 形.外[0], 形.y + 形.外[1], W(), H(), 向.current, false, 0.94, 46, 26));
      };
      初.current = 収; 収(); E.据える(cam.current, W(), H(), 向.current, false);
      const 裏 = document.createElement("canvas"); 裏.width = 裏.height = 2;
      const 裏g = 裏.getContext("2d"), dpr = Math.min(2, window.devicePixelRatio || 1);
      const 札を描く = () => {
        const cv = 上.current; if (!cv) return;
        const ww = W(), hh = H(), pw = Math.round(ww * dpr), ph = Math.round(hh * dpr);
        if (cv.width !== pw) cv.width = pw; if (cv.height !== ph) cv.height = ph;
        const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, ww, hh);
        E.札の枠 = 札を置く(c, 札ら, (q) => E.写す(q.x, q.y, q.種 === "門" ? 26 : 10), ww, hh, 選.current, 46);
      };
      let 出た = false, 枚 = 0;
      const 回す = (ts) => {
        if (!生) return;
        回 = requestAnimationFrame(回す);
        if (!宿.current) return;
        if (E.段 === "支度") { E.進める(b, 60); set段(E.進み); return; }
        if (E.段 !== "済") { set段("この機器では、立体の眺めを描けません"); return; }
        if (!出た) { 出た = true; 収(); set済(true); 触る(); }
        /* 手を止めて一秒たったら、四コマに一度だけ描く（眺めるだけの画面で、電池と熱を使わない） */
        枚++; if (performance.now() - 動いた.current > 1000 && 枚 % 4) return;
        E.据える(cam.current, W(), H(), 向.current, false); E.描く(裏g, b, {}, 1, ts); 札を描く();
      };
      回 = requestAnimationFrame(回す);
    })();
    return () => {
      生 = false; cancelAnimationFrame(回);
      if (遠.current) 遠.current.捨てる(); 遠.current = null;
      setBattleMap(null); 筋書きを解く();                                              // 次の合戦へ、この城の盤と土地を残さない
    };
  }, [castle.id]);

  /* ---- 指と釦 ---- */
  const 描けるか = () => 遠.current && 遠.current.段 === "済";
  const 所 = (e) => { const r = 枠.current.getBoundingClientRect(); return { clientX: e.clientX - r.left, clientY: e.clientY - r.top }; };
  const 寄 = (倍, px, py) => {
    const E = 遠.current; if (!描けるか()) return; 触る();
    const G = E.地へ(px, py); cam.current.s = clamp(cam.current.s * 倍, 0.06, 4);
    E.据える(cam.current, E.目.W, E.目.H, 向.current, false);
    if (!G.空) E.合わせる(cam.current, G, px, py, 400 / cam.current.s);
  };
  const 芯で寄 = (倍) => 寄(倍, 枠.current.clientWidth / 2, 枠.current.clientHeight / 2);
  const 押 = (e) => {
    if (e.target.closest("button")) return;
    const P = 指.current; 枠.current.setPointerCapture(e.pointerId); P.点.set(e.pointerId, 所(e)); P.動 = 0;
    if (P.点.size === 2) P.捻 = 捻り始め(二本の指(...P.点.values()));
  };
  const 動 = (e) => {
    const P = 指.current, E = 遠.current, 前 = P.点.get(e.pointerId); if (!前 || !描けるか()) return;
    const 今 = 所(e); P.点.set(e.pointerId, 今); P.動 += Math.hypot(今.clientX - 前.clientX, 今.clientY - 前.clientY); 触る();
    if (P.点.size === 1) { E.ずらす(cam.current, 今.clientX - 前.clientX, 今.clientY - 前.clientY); return; }
    if (!P.捻) return;
    const 新 = 二本の指(...P.点.values()), { 倍, 回, 元 } = 捻りを読む(P.捻, 新), G = E.地へ(元.x, 元.y);
    cam.current.s = clamp(cam.current.s * 倍, 0.06, 4);
    if (回) { 向.current = 捻った向き(向.current, 回); if (構) set方(手前の方角(向.current, 構.回)); }
    E.据える(cam.current, E.目.W, E.目.H, 向.current, false);
    地を指へ(E, cam.current, G, 新.x, 新.y, Math.hypot(新.x - 元.x, 新.y - 元.y), 回, 倍);
  };
  const 離 = (e) => {
    const P = 指.current, E = 遠.current, p = P.点.get(e.pointerId); P.点.delete(e.pointerId); P.捻 = null;
    if (!p || P.動 >= 8 || !E || !E.札の枠) return;
    const q = E.札の枠.find(([r]) => p.clientX >= r[0] - 4 && p.clientX <= r[2] + 4 && p.clientY >= r[1] - 4 && p.clientY <= r[3] + 4);
    if (q) { set選び(q[1]); 触る(); }
  };
  const 門へ = (v) => {
    set選び(v.g); if (!描けるか()) return; 触る();
    cam.current.x = v.x; cam.current.y = v.y; if (cam.current.s < 0.55) cam.current.s = 0.55;
  };
  const 回る = () => { 向.current = 次の四方(向.current); 触る(); if (構) set方(手前の方角(向.current, 構.回)); };
  const 全体 = () => { set選び(null); 触る(); if (描けるか() && 初.current) 初.current(); };

  const 家 = g.factions[castle.faction], 堅の最大 = 表 && 表.length ? Math.max(...表.map((v) => v.堅)) : 1;
  const 大手の門 = 表 && (表.find((v) => v.段 === 0 && v.表) || 表[0]);
  const 止める = (e) => e.stopPropagation();
  const 釦の形 = { border: `1px solid ${U.line}`, borderRadius: 6, background: "rgba(255,255,255,.94)", font: "inherit", fontSize: 13, padding: "6px 10px", minHeight: 34 };
  const 敷 = { position: "absolute", inset: 0 }, 広 = { width: "100%", height: "100%" }, 見出 = { fontWeight: 400 }, 右 = { textAlign: "right" };

  return (
    <div className="sugata" onMouseDown={止める} onMouseUp={止める} onTouchStart={止める} onTouchEnd={止める} onWheel={止める}
      style={{ position: "fixed", inset: 0, zIndex: 400, touchAction: "pan-y", background: "#FBF8F0", color: U.text, display: "flex", flexDirection: "column" }}>
      {/* 上の帯の中身は、時計の帯・切り欠きの下から始める。左上の版の札（tools/shisaku.cjs）にも掛からないよう、上に少し空ける */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flex: "0 0 auto", borderBottom: `1px solid ${U.line}`, flexWrap: "wrap",
        padding: `calc(env(safe-area-inset-top, 0px) + 13px) ${端("right")} 7px ${端("left")}` }}>
        <button className="btn" style={{ minHeight: 38 }} onClick={onClose}>← 戻る</button>
        <span className="mn" style={{ fontSize: 20 }}>{castle.name}</span>
        <span className="pill" style={{ background: 家.color }}>{家.name}</span>
        <span style={{ fontSize: 12, color: U.dim }}>{構 ? `${構.構}・${構.縄張}　曲輪${構.段}　門${構.門}　矢倉${構.矢倉}` : ""}</span>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: land ? "row" : "column" }}>
        <div ref={枠} onPointerDown={押} onPointerMove={動} onPointerUp={離} onPointerCancel={離}
          onWheel={(e) => { const p = 所(e); 寄(e.deltaY < 0 ? 1.14 : 0.88, p.clientX, p.clientY); }}
          style={{ position: "relative", flex: land ? 1 : "0 0 54%", minHeight: 0, overflow: "hidden", background: "#C9D2D6", touchAction: "none", cursor: "grab" }}>
          <div ref={宿} style={{ ...敷, visibility: 済 ? "visible" : "hidden" }} />
          {!済 && <canvas ref={図} style={{ ...敷, ...広 }} />}
          <canvas ref={上} style={{ ...敷, ...広, pointerEvents: "none" }} />
          {!済 && 段 && <div style={{ position: "absolute", left: 0, right: 0, top: 8, textAlign: "center", fontSize: 12, color: "#3A3626" }}>{段}</div>}
          <div style={{ position: "absolute", right: 6, bottom: 6, display: 済 ? "flex" : "none", gap: 5 }}>
            <button style={釦の形} aria-label="寄る" onClick={() => 芯で寄(1.35)}>＋</button>
            <button style={釦の形} aria-label="引く" onClick={() => 芯で寄(0.74)}>−</button>
            <button style={釦の形} aria-label="向きを回す" onClick={回る}>↻</button>
            <button style={釦の形} onClick={全体}>全体</button>
          </div>
          {方 && <div style={{ position: "absolute", left: 6, bottom: 6, fontSize: 11, color: "#3A3626", background: "rgba(255,255,255,.84)", borderRadius: 4, padding: "2px 6px" }}>手前が{方}</div>}
        </div>
        <div style={{ flex: land ? "0 0 400px" : 1, minHeight: 0, display: "flex", flexDirection: "column", borderLeft: land ? `1px solid ${U.line}` : "none" }}>
         <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: land ? `10px ${端("right")} 10px 12px` : "10px 12px" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
            <b style={{ fontSize: 15 }}>城門</b>
            <span style={{ fontSize: 13 }}>城防 <b>{Math.round(castle.def)}</b> / 100</span>
            {大手の門 && castle.def < 100 && <span style={{ fontSize: 11, color: U.dim }}>城防が10上がると、{大手の門.名}の堅さは{fmt(大手の門.増)}増える</span>}
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, marginTop: 6 }}>
            <thead><tr style={{ color: U.dim, fontSize: 11, textAlign: "right" }}>
              <th style={{ ...見出, textAlign: "left", padding: "2px 0" }}>門</th><th style={見出}>堅さ</th><th style={見出}>間口</th><th style={見出}>堀</th><th style={見出}>登り</th><th style={見出}>矢倉</th>
            </tr></thead>
            <tbody>{表 && 表.map((v, i) => (
              <React.Fragment key={v.g.key}>
                {(i === 0 || 表[i - 1].曲輪 !== v.曲輪) && (
                  <tr><td colSpan={6} style={{ paddingTop: 8, fontSize: 12, color: U.dim, borderBottom: `1px solid ${U.line}` }}>{v.曲輪}{v.段 >= 0 ? `　${段の名[v.段] || ""}` : "　大手の前"}</td></tr>)}
                <tr onClick={() => 門へ(v)} style={{ cursor: "pointer", background: 選び === v.g ? "#F3E3C8" : "transparent", borderBottom: `1px solid ${U.line}` }}>
                  <td style={{ padding: "7px 0 5px" }}>{v.名}{v.大手 && <span style={{ fontSize: 10, color: "#8A2F24", marginLeft: 4 }}>大手</span>}</td>
                  <td style={{ ...右, width: 92 }}><b>{fmt(v.堅)}</b>
                    <div style={{ height: 4, background: "#E6DFCE", borderRadius: 2, marginTop: 2 }}><i style={{ display: "block", height: 4, width: `${v.堅 / 堅の最大 * 100}%`, background: "#8A6A34", borderRadius: 2 }} /></div></td>
                  <td style={右}>{v.幅}歩</td><td style={右}>{v.堀}</td><td style={右}>{v.仮 ? "…" : v.登り > 1 ? `${v.登り}m` : "平ら"}</td><td style={右}>{v.仮 ? "…" : v.矢倉}</td>
                </tr>
              </React.Fragment>))}</tbody>
          </table>
          <div style={{ fontSize: 11, color: U.dim, marginTop: 10, lineHeight: 1.7 }}>
            堅さが尽きると門が破れる。登りは、門の外およそ{登りの隔 / 2}mの所からの高さの差。矢倉は、門の前に矢の届く数。
          </div>
         </div>
         <div style={{ flex: "0 0 auto", borderTop: `1px solid ${U.line}`, padding: `7px ${land ? 端("right") : "10px"} max(7px, env(safe-area-inset-bottom, 0px)) 10px` }}>
           <button className="btn dark" style={{ width: "100%", minHeight: 44, fontSize: 15, fontWeight: 600 }} onClick={on地図へ || onClose}>地図へ戻る</button>
         </div>
        </div>
      </div>
    </div>
  );
}
