import React, { useState, useRef, useEffect } from "react";
import { LEVELS } from "../core/state.js";
import { U, clamp, fmt, man } from "../core/util.js";
import { CASTLES, TOWNS } from "../data/castles.js";
import { FACTIONS } from "../data/factions.js";
import { GENERALS } from "../data/generals.js";
import { MAPH, MAPW, SEA_LABELS, px, py } from "../data/geo.js";
import { REGIONS } from "../data/provinces.js";
import { 地図の報せ, 地図を取り寄せる, 地図は整ったか, 地図は読めぬか, 古い下絵, 地図を待つ, 地図を描く, 目に合わせる, 板を貼る, 描き手, 印は } from "./zenkoku.js";
/* 風雲モードで、家ごとに主人公が付く上司（若手の、一門でない将） */
import { 風雲の上司表 } from "../hitori/fuun_joushi.js";

// 本拠は当主が座す城。石高の大きい城とは限らない。
export function seatOf(castles, generals, fid) {
  const cs = castles.filter((c) => c.faction === fid);
  if (!cs.length) return null;
  const lord = generals.find((g) => g.faction === fid && g.lord && !g.captive);
  if (lord) {
    const home = cs.find((c) => c.id === lord.at);
    if (home) return home;
  }
  return [...cs].sort((a, b) => b.koku - a.koku)[0];
}

export function regionOf(fid) {
  const cs = CASTLES.filter((c) => c.faction === fid);
  if (!cs.length) return "―";
  const seat = seatOf(CASTLES, GENERALS, fid);
  const r = REGIONS.find((x) => x.kuni.includes(seat.kuni));
  return r ? r.name : "―";
}

/* 風雲 … 風雲モードで仕える家を選ぶとき（大名としてではなく、その家の足軽として始める。見物は無い） */
/* 大名選びの地図に渡す盤（はじめの持ち主） */
const はじめの盤 = { castles: CASTLES.map((c) => ({ id: c.id, faction: c.faction, x: px(c.lon), y: py(c.lat) })), factions: FACTIONS };
const 名の順 = [...CASTLES].sort((a, b) => b.koku - a.koku);
const 城の所 = (c, 新) => { const q = { id: c.id, x: px(c.lon), y: py(c.lat) }; return 新 ? 印は(q) : q; };      // 城の印を描く所（新しい地図では、城跡の所。ui/zenkoku.js 印は）

export function DaimyoSelect({
 land, onBack, onPick, 風雲 = false }) {
  const [level, setLevel] = useState("普通");
  const [region, setRegion] = useState("すべて");
  const [size, setSize] = useState("すべて");
  const [open, setOpen] = useState(null);
  /* 地図の見え方。s は倍率、x/y は見ている中心（地図座標）。状（useState）に持つと、指を動かすたびに家の一覧まで組み直されて重いので、
     控え（useRef）に持って地図だけを描き直す（名と印は一枚の板に描いておき、指の動きのあいだは貼るだけ。ui/zenkoku.js 板を貼る） */
  const mvRef = useRef({ x: MAPW / 2, y: MAPH / 2, s: 1 });
  const drag = useRef(null);
  const cvRef = useRef(null), drawRef = useRef(null), 手Ref = useRef(null), 縮尺 = (s) => ((cvRef.current ? cvRef.current.width : 720) / MAPW) * s;      // 全体が収まる縮尺に、倍率を掛ける
  if (!手Ref.current) 手Ref.current = 描き手(drawRef);
  const 動かす = (v, 一度に = false) => { mvRef.current = v; if (一度に) 手Ref.current.すぐ(); else 手Ref.current.動いた(); };
  const [地図の版, 版を進める] = useState(0);
  useEffect(() => { 地図の報せ((種) => { if (種 === "元") 版を進める((n) => n + 1); else 手Ref.current.軽く(); }); 地図を取り寄せる(); return () => { 地図の報せ(null); 手Ref.current.去る(); }; }, []);
  // 地図の上で家々を色分けして示し、押した場所の家を選ぶ。
  const 図を描く = function* (ctx, 見, W, H, 外, 新) {      // yield は、裏で描くときに手を休める所
    const base = W / MAPW, k = 見.s, 倍率 = k / base;
    const S = (wx, wy) => [(wx - 見.x) * k + W / 2, (wy - 見.y) * k + H / 2];
    // 版図を家の色で塗る（近い城の家に属するものとみなす。新しい地図は、郡ごとの持ち主で塗ってある）
    const cs = CASTLES.map((c) => {
      const [x, y] = S(px(c.lon), py(c.lat));
      return { x, y, col: (FACTIONS[c.faction] || {}).color || "#888",
        w: 1 + Math.sqrt(c.koku / 10000) * 0.34, fid: c.faction };
    });
    const cell = 6;
    const reach = 26 * (k / base);
    ctx.globalAlpha = 0.34;
    if (!新) for (let y = 0; y < H; y += cell) {
      for (let x = 0; x < W; x += cell) {
        let best = null, bd = 1e9;
        for (const c of cs) {
          const d = Math.hypot(c.x - x, c.y - y) / c.w;
          if (d < bd) { bd = d; best = c; }
        }
        if (!best || bd > reach) continue;
        ctx.fillStyle = best.col;
        ctx.fillRect(x, y, cell + 1, cell + 1);
      }
    }
    ctx.globalAlpha = 1;
    // 城。拡大すれば名も出す。
    const big = 倍率 > 1.8, 置いた = []; let 数 = 0;
    for (const c of 名の順) {
      const 所 = 城の所(c, 新), [x, y] = S(所.x, 所.y);
      if (x < -外 - 30 || x > W + 外 + 30 || y < -外 - 30 || y > H + 外 + 30) continue;
      if (++数 % 40 === 0) yield;
      const on = open === c.faction;
      const col = (FACTIONS[c.faction] || {}).color || "#888";
      const r = (on ? 4.6 : 2.6) * (big ? 1.5 : 1);
      ctx.fillStyle = on ? "#fff" : "rgba(255,255,255,.75)";
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, r * 0.68, 0, 7); ctx.fill();
      if (big) {
        ctx.font = "600 11px 'Hiragino Sans',sans-serif";
        const nm = c.name;
        const w = ctx.measureText(nm).width;
        if (!on && 置いた.some((q) => Math.abs(q[0] - x) < (q[1] + w) / 2 + 7 && Math.abs(q[2] - (y - r)) < 15)) continue;      // 重なる名は、寄るまで出さない（石高の多い城を先に置く）
        置いた.push([x, w, y - r]);
        ctx.fillStyle = "rgba(255,255,255,.82)";
        ctx.fillRect(x - w / 2 - 3, y - r - 15, w + 6, 13);
        ctx.fillStyle = "#2A2A28"; ctx.fillText(nm, x - w / 2, y - r - 5);
      }
    }
    if (open) {
      const seat = seatOf(CASTLES, GENERALS, open);
      if (seat) {
        const 所 = 城の所(seat, 新), [x, y] = S(所.x, 所.y);
        ctx.strokeStyle = (FACTIONS[open] || {}).color || "#888";
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.stroke();
        const nm = (FACTIONS[open] || {}).name || "";
        ctx.font = "600 13px 'Hiragino Sans',sans-serif";
        const w = ctx.measureText(nm).width;
        ctx.fillStyle = "rgba(255,255,255,.92)";
        ctx.fillRect(x - w / 2 - 5, y - 30, w + 10, 18);
        ctx.fillStyle = "#2A2A28"; ctx.fillText(nm, x - w / 2, y - 17);
      }
    }
    ctx.fillStyle = 新 ? "rgba(226,240,246,.72)" : "rgba(40,60,80,.5)";
    ctx.font = `${Math.round(clamp(12 * 倍率, 11, 20))}px serif`;
    for (const q of SEA_LABELS) {
      const [x, y] = S(q.x, q.y);
      if (x < -外 - 40 || x > W + 外 + 40 || y < -外 - 20 || y > H + 外 + 20) continue;
      ctx.fillText(q.name, x - 20, y);
    }
  };
  drawRef.current = (軽) => {
    const cv = cvRef.current; if (!cv) return; const ctx = cv.getContext("2d"), W = cv.width, H = cv.height, mv = mvRef.current, 新 = 地図は整ったか(), 眺 = { x: mv.x, y: mv.y, s: 縮尺(mv.s) }, 見 = 新 ? 目に合わせる(眺, 1) : 眺;
    ctx.clearRect(0, 0, W, H);
    if (新) { 地図を描く(ctx, 見, W, H, 1, はじめの盤, 軽); 板を貼る(手Ref.current, ctx, 見, W, H, 1, 軽, (c, v, 外) => 図を描く(c, v, W, H, 外, true)); return; }
    if (!地図は読めぬか()) 地図を待つ(ctx, 見, W, H); else ctx.drawImage(古い下絵(), 0, 0, MAPW, MAPH, -見.x * 見.s + W / 2, -見.y * 見.s + H / 2, MAPW * 見.s, MAPH * 見.s);
    for (const _ of 図を描く(ctx, 見, W, H, 0, false));
  };
  useEffect(() => { 手Ref.current.すぐ(); }, [open, 地図の版]);

  // 地図の操作。一本指でなぞれば動かし、二本指で拡げ縮めする。
  // 動かさずに離したときだけ、そこの大名を選ぶ。
  const mapXY = (cv, p) => {
    const r = cv.getBoundingClientRect();
    const W = cv.width, H = cv.height;
    const sx = ((p.clientX - r.left) / r.width) * W;
    const sy = ((p.clientY - r.top) / r.height) * H;
    const mv = mvRef.current, k = 縮尺(mv.s);
    return [(sx - W / 2) / k + mv.x, (sy - H / 2) / k + mv.y];
  };
  const onMapDown = (e) => {
    const cv = cvRef.current;
    if (!cv) return;
    if (e.cancelable) e.preventDefault();     // 画面ごと動いてしまうのを防ぐ
    const mv = mvRef.current;
    if (e.touches && e.touches.length === 2) {
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const r = cv.getBoundingClientRect();
      const mx = ((t1.clientX + t2.clientX) / 2 - r.left) / r.width * cv.width;
      const my = ((t1.clientY + t2.clientY) / 2 - r.top) / r.height * cv.height;
      const k = (cv.width / MAPW) * mv.s;
      drag.current = {
        pinch: true, moved: 99,
        d0: Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY),
        s0: mv.s,
        wx: (mx - cv.width / 2) / k + mv.x,
        wy: (my - cv.height / 2) / k + mv.y,
      };
      return;
    }
    const p = e.touches ? e.touches[0] : e;
    drag.current = { x: p.clientX, y: p.clientY, vx: mv.x, vy: mv.y, moved: 0 };
  };
  const onMapMove = (e) => {
    const d = drag.current, cv = cvRef.current;
    if (!d || !cv) return;
    if (e.cancelable) e.preventDefault();     // 地図だけを動かす
    if (d.pinch) {
      if (!e.touches || e.touches.length < 2) return;
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const dd = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      if (!d.d0 || !dd) return;
      const r = cv.getBoundingClientRect();
      const mx = ((t1.clientX + t2.clientX) / 2 - r.left) / r.width * cv.width;
      const my = ((t1.clientY + t2.clientY) / 2 - r.top) / r.height * cv.height;
      const ns = clamp(d.s0 * (dd / d.d0), 1, 8);
      const k = (cv.width / MAPW) * ns;
      // 指の間の土地が動かぬようにする
      動かす({ s: ns, x: d.wx - (mx - cv.width / 2) / k, y: d.wy - (my - cv.height / 2) / k });
      return;
    }
    const p = e.touches ? e.touches[0] : e;
    const r = cv.getBoundingClientRect();
    const mv = mvRef.current, k = (cv.width / MAPW) * mv.s * (r.width / cv.width);
    const dx = (p.clientX - d.x) / k, dy = (p.clientY - d.y) / k;
    d.moved = Math.max(d.moved, Math.hypot(p.clientX - d.x, p.clientY - d.y));
    動かす({ ...mv, x: clamp(d.vx - dx, 0, MAPW), y: clamp(d.vy - dy, 0, MAPH) });
  };
  // 指の追跡が断たれたとき。掴んだままにしない。
  const onMapCancel = () => { drag.current = null; };
  const onMapUp = (e) => {
    const d = drag.current, cv = cvRef.current;
    if (e.cancelable) e.preventDefault();
    drag.current = null;
    if (!d || !cv || d.moved > 8) return;      // なぞった後は選ばない
    const p = (e.changedTouches && e.changedTouches[0]) || e;
    const [mx, my] = mapXY(cv, p);
    let best = null, bd = 1e9; const 新 = 地図は整ったか();
    for (const c of CASTLES) {
      const q = 城の所(c, 新), dd = Math.hypot(q.x - mx, q.y - my);
      if (dd < bd) { bd = dd; best = c; }
    }
    if (!best || bd > 170 / mvRef.current.s) return;
    setOpen(best.faction);
    setRegion("すべて"); setSize("すべて");
  };
  const mapZoom = (kk) => 動かす({ ...mvRef.current, s: clamp(mvRef.current.s * kk, 1, 8) }, true);
  const mapWhole = () => 動かす({ x: MAPW / 2, y: MAPH / 2, s: 1 }, true);

  const stat = (fid) => {
    const cs = CASTLES.filter((c) => c.faction === fid);
    const gs = GENERALS.filter((x) => x.faction === fid);
    const seat = seatOf(CASTLES, GENERALS, fid);
    const lord = gs.find((x) => x.lord) || [...gs].sort((a, b) => (b.lead + b.gov) - (a.lead + a.gov))[0];
    return {
      koku: cs.reduce((a, c) => a + c.koku, 0),
      men: cs.reduce((a, c) => a + c.local, 0) + gs.reduce((a, x) => a + x.retinue, 0),
      gen: gs.length, castles: cs.length,
      towns: TOWNS.filter((t) => t.owner === fid).length,
      seat: seat ? `${seat.name}（${seat.kuni}）` : "―",
      lord: lord ? lord.name : "―",
    };
  };
  // 石高で大身・中堅・小勢力に分ける
  const list = Object.values(FACTIONS)
    .map((f) => ({ f, st: stat(f.id) }))
    .filter(({ f, st }) => st.castles > 0)
    .filter(({ f }) => region === "すべて" || regionOf(f.id) === region)
    .filter(({ st }) => size === "すべて"
      || (size === "大身" && st.koku >= 250000)
      || (size === "中堅" && st.koku >= 100000 && st.koku < 250000)
      || (size === "小勢力" && st.koku < 100000))
    .sort((a, b) => (b.f.id === open ? 1 : 0) - (a.f.id === open ? 1 : 0) || b.st.koku - a.st.koku);
  return (
    <div className="sp" style={{ height: "100dvh", overscrollBehavior: "none" }}>
      <div style={{ flex: 1, display: "flex", minHeight: 0, flexDirection: land ? "row" : "column" }}>
        <div style={{ flex: 1, position: "relative", background: 地図は読めぬか() ? "#DDE4C8" : "#4A7496", overflow: "hidden",
          touchAction: "none", overscrollBehavior: "none" }}>
          <canvas ref={cvRef} width={720} height={760}
            style={{ width: "100%", height: "100%", objectFit: "contain", cursor: "grab", touchAction: "none" }}
            onMouseDown={onMapDown} onMouseMove={onMapMove} onMouseUp={onMapUp} onMouseLeave={() => { drag.current = null; }}
            onTouchStart={onMapDown} onTouchMove={onMapMove} onTouchEnd={onMapUp} onTouchCancel={onMapCancel} />
          <button className="btn" style={{ position: "absolute", left: 14, top: 14 }} onClick={onBack}>← 戻る</button>
          <div style={{ position: "absolute", right: 12, top: 12, display: "flex", flexDirection: "column", gap: 6 }}>
            <button className="btn sm" style={{ padding: "7px 11px" }} onClick={() => mapZoom(1.5)}>＋</button>
            <button className="btn sm" style={{ padding: "7px 11px" }} onClick={() => mapZoom(1 / 1.5)}>－</button>
            <button className="btn sm" style={{ padding: "7px 9px", fontSize: 11 }} onClick={mapWhole}>全図</button>
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 10, textAlign: "center", pointerEvents: "none" }}>
            <span style={{ background: "rgba(252,250,245,.92)", padding: "6px 14px", borderRadius: 14,
              fontSize: 12.5, color: U.dim, boxShadow: "0 1px 4px rgba(0,0,0,.12)" }}>
              {open ? `${(FACTIONS[open] || {}).name} を選んでいます`
                : "地図を押すと、その地の大名が選ばれます（二本指で拡げ縮め・なぞって移動）"}
            </span>
          </div>
        </div>
        <div style={{
          width: land ? 300 : "auto", flex: land ? "0 0 300px" : "0 0 52%",
          borderLeft: land ? `1px solid ${U.line}` : "none", borderTop: land ? "none" : `1px solid ${U.line}`,
          background: U.card, overflowY: "auto", padding: 16,
        }}>
          <div className="sec">難易度</div>
          <div className="g3" style={{ marginBottom: 6 }}>
            {Object.values(LEVELS).map((L) => (
              <button key={L.name} className={`btn sm ${level === L.name ? "on" : ""}`}
                onClick={() => setLevel(L.name)}>{L.name}</button>
            ))}
          </div>
          <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 14, lineHeight: 1.7 }}>
            {(LEVELS[level] || LEVELS["普通"]).desc}
          </div>

          <div className="sec">{風雲 ? "仕える家を選ぶ" : "大名を選ぶ"}（{Object.keys(FACTIONS).length}家）</div>
          <div className="g2" style={{ marginBottom: 8 }}>
            {["すべて", "大身", "中堅", "小勢力"].map((k) => (
              <button key={k} className={`btn sm ${size === k ? "on" : ""}`} onClick={() => setSize(k)}>{k}</button>
            ))}
          </div>
          <div className="g3" style={{ marginBottom: 12 }}>
            {["すべて", ...REGIONS.map((r) => r.name)].map((k) => (
              <button key={k} className={`btn sm ${region === k ? "on" : ""}`} onClick={() => setRegion(k)}>{k}</button>
            ))}
          </div>

          {list.length === 0 && (
            <div style={{ fontSize: 12, color: U.dim, padding: "16px 0" }}>該当する家がありません。</div>
          )}
          {list.map(({ f, st }) => (
            <div key={f.id} style={{ borderBottom: `1px solid ${U.line2}`, padding: "10px 0" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}
                onClick={() => setOpen(open === f.id ? null : f.id)}>
                <span className="dot" style={{ background: f.color }} />
                <span className="mn" style={{ fontSize: 17, flex: 1 }}>{f.name}</span>
                <span className="num" style={{ fontSize: 11.5, color: U.dim }}>
                  {man(st.koku)}万石／{st.castles}城／{st.gen}名
                </span>
              </div>
              {open === f.id && (
                <div style={{ marginTop: 8 }}>
                  {f.desc && (
                    <div style={{ fontSize: 12, color: U.dim, marginBottom: 8, lineHeight: 1.7 }}>{f.desc}</div>
                  )}
                  <div className="tbl">
                    <span className="k">石高</span><span className="v">{man(st.koku)} 万石</span>
                    <span className="k">兵数</span><span className="v">{fmt(st.men)}</span>
                    <span className="k">武将</span><span className="v">{st.gen} 名</span>
                    <span className="k">拠点</span><span className="v">{st.castles}城{st.towns ? `・${st.towns}都市` : ""}</span>
                    <span className="k">本拠</span><span className="v">{st.seat}</span>
                    <span className="k">当主</span><span className="v">{st.lord}</span>
                    {風雲 && (() => {
                      /* 風雲モード：その家を選ぶ＝この将の下に付く（hitori/fuun_joushi.js） */
                      const q = 風雲の上司表[f.id] && GENERALS.find((x) => x.id === 風雲の上司表[f.id]);
                      const c = q && CASTLES.find((x) => x.id === q.at);
                      return (<><span className="k">仕える将</span>
                        <span className="v">{q ? `${q.name}（${q.age}歳）・${c ? c.name : ""}` : "―"}</span></>);
                    })()}
                  </div>
                  {風雲 && !風雲の上司表[f.id] ? (
                    <div style={{ fontSize: 12, color: U.dim, marginTop: 10, lineHeight: 1.7 }}>
                      一門でない家臣がいないため、風雲モードではこの家に仕えられない。
                    </div>
                  ) : (
                  <button className="btn" style={{ width: "100%", marginTop: 10, background: f.color, color: "#fff", borderColor: f.color }}
                    onClick={() => onPick(f.id, false, level)}>{風雲 ? "この家に足軽として仕える" : "この勢力で開始"}</button>
                  )}
                  {!風雲 && <button className="btn sm" style={{ width: "100%", marginTop: 4 }}
                    onClick={() => onPick(f.id, true, level)}>この勢力を任せて見物する</button>}
                </div>
              )}
            </div>
          ))}
          <div style={{ fontSize: 11, color: U.dim, lineHeight: 1.7, borderTop: `1px solid ${U.line2}`, paddingTop: 12, marginTop: 8 }}>
            {風雲 ? "家名を押すと詳しい様子が出ます。風雲モードでは、仕える家もほかの家もすべてAIが動かします。"
              : "家名を押すと詳しい様子が出ます。選ばなかった家はすべてAIが担当します。"}
          </div>
        </div>
      </div>
    </div>
  );
}

