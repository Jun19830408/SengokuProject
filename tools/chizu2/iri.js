/* 新しい地図の試しページ（ゲームとは別のページ）。見本二・見本三・関ヶ原を、指で動かして眺め、手元の機器での速さを測る。
   ゲームの記録には触れない（ブラウザの記憶は読みも書きもしない） */
import { FIELD } from "./src/battle/field.js";
import { stepBattle } from "./src/battle/engine.js";
import { 遠近の兵 } from "./src/battle/shinga.js";
import { 描き手を作る, 眺めを作る, 地へ, 質ら, 兵を整える手 } from "./src/battle/jitsu/egaku.js";
import { 兵の棚を作る } from "./src/battle/jitsu/hei.js";
import { 場面ら, 軍勢を据える, 場を開く } from "./bamen.js";
import { rad, clamp } from "./src/battle/jitsu/gl.js";

const $ = (id) => document.getElementById(id), コマ = () => new Promise((r) => requestAnimationFrame(r)), 速 = 0.12;
/* 上下の画角。横長の画面は四十二度。縦長の画面では左右が狭くなりすぎないように広げる */
const 画角を = (w, h) => clamp(2 * Math.atan(Math.tan(20 * rad) / (w / h)) / rad, 42, 62);
let 場名 = "見本二", 質 = "標準", 手 = null, 棚 = null, 兵手 = null, b = null, 盤 = null, 目 = null, 番 = 0, 動く = true, 測中 = false, 兵を出す = true, 秒 = 0, 任せ = true, 支度秒 = 0, 果文 = "";
const 告 = (s) => { $("tsuge").textContent = s || ""; $("tsuge").style.display = s ? "block" : "none"; };
const 装置名 = (gl) => { try { const x = gl.getExtension("WEBGL_debug_renderer_info"); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || "不明"); } catch (e) { return "不明"; } };

/* ---- 眺め。地の上の一点を、向・俯・遠さ で見る ---- */
const 眺を直す = () => { const v = 目; v.俯 = clamp(v.俯, 5, 72); v.遠 = clamp(v.遠, 45, 場面ら[場名].遠さ限り || 3600); v.x = clamp(v.x, 60, FIELD.w - 60); v.y = clamp(v.y, 60, FIELD.h - 60); };
const 目の所 = () => { const v = 目, a = v.向 * rad, p = v.俯 * rad, z = 盤.丈(v.x, v.y), q = [v.x - Math.cos(a) * Math.cos(p) * v.遠, z + Math.sin(p) * v.遠, v.y - Math.sin(a) * Math.cos(p) * v.遠]; q[0] = clamp(q[0], -500, FIELD.w + 500); q[2] = clamp(q[2], -500, FIELD.h + 500); let 下 = -1e9; for (const [i, j] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]) 下 = Math.max(下, 盤.丈(q[0] + i, q[2] + j)); q[1] = Math.max(q[1], 下 + 13); return q; };
const 掴限 = () => Math.max(6000, (場面ら[場名].遠さ限り || 0) * 2);
const 今の眺め = () => 眺めを作る({ 目: 目の所(), 向: 目.向, 俯: 目.俯, 画角: 画角を(手.gl.canvas.width, 手.gl.canvas.height), W: 手.gl.canvas.width, H: 手.gl.canvas.height, 遠: 場面ら[場名].遠 });
const はじめの眺め = () => { const S = 場面ら[場名].眺, v = 眺めを作る({ 目: [S.x, 盤.丈(S.x, S.y) + S.高, S.y], 向: S.向, 俯: S.俯, 画角: 42, W: 16, H: 9 }), p = 地へ(v, 盤.丈, 0.5, 0.5, 掴限()) || [S.x, 0, S.y]; 目 = { x: p[0], y: p[2], 向: S.向, 俯: S.俯, 遠: Math.hypot(p[0] - S.x, p[1] - 盤.丈(S.x, S.y) - S.高, p[2] - S.y) }; };

/* ---- 開く ---- */
const 画を合わせる = () => { const cv = 手 ? 手.gl.canvas : null; if (!cv) return; const k = Math.min(質ら[質].倍率, window.devicePixelRatio || 1), w = Math.max(2, Math.round(cv.clientWidth * k)), h = Math.max(2, Math.round(cv.clientHeight * k)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
async function 開く(名, 眺を残す) { const 我 = ++番, 前目 = 眺を残す && 目 ? { ...目 } : null; 場名 = 名; for (const k of Object.keys(場面ら)) $("ba-" + k).className = k === 名 ? "on" : ""; $("setsu").textContent = 場面ら[名].説; $("shutten").textContent = 場面ら[名].出典 || ""; $("kekka").style.display = "none"; 告("地形を量っています"); await コマ(); await コマ(); if (我 !== 番) return;
  const t0 = performance.now(); if (手) { const e = 手.gl.getExtension("WEBGL_lose_context"); 手.捨てた = true; if (e) e.loseContext(); } 手 = 棚 = 兵手 = null; const 古 = $("e"), cv = document.createElement("canvas"); cv.id = "e"; 古.replaceWith(cv); 指を付ける(cv);
  try { const S = 場面ら[名]; ({ 盤, b } = 場を開く(名)); await コマ(); if (我 !== 番) return; const H = 描き手を作る(cv, 盤, { ...質ら[質], ...S.描, ...(質 === "軽" ? S.軽描 : {}) }); if (!H) { 告("このブラウザでは、新しい地図を描けません（WebGL2 が使えません）。"); return; }
    cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (H.捨てた) return; H.捨てた = true; 番++; if (質 === "標準") { 任せ = false; 告("描く装置の記憶が足りないようなので、軽い描き方に替えます。"); setTimeout(() => 質を替える("軽"), 500); } else 告("描く装置が止まりました。画面を開き直してください。"); }); let 前 = performance.now(); for (const s of H.支度()) if (performance.now() - 前 > 24) { 告(s + "を支度しています"); await コマ(); if (我 !== 番) return; 前 = performance.now(); }
    手 = H; 棚 = 兵の棚を作る(H.G, { 寸: 1024, 層: 質ら[質].札層, 限: 13000, 焼ms: 6 }); 兵手 = 兵を整える手(H, 棚, 遠近の兵, 13000, S.兵間); if (前目) 目 = 前目; else はじめの眺め(); 画を合わせる();
    /* はじめの眺めに映る兵の絵を、先に焼いておく（長くても六秒で切り上げる。残りは動かしながら焼く） */
    { 告("兵の絵を支度しています"); await コマ(); const 始 = performance.now(); for (let i = 0; i < 400; i++) { 兵手.整える(b, i / 30, 今の眺め(), { 焼ms: 160 }); if (!(棚.計.欠 + 棚.計.影欠) || performance.now() - 始 > 6000) break; await new Promise((r) => setTimeout(r, 0)); if (我 !== 番) return; } } 告("");
  } catch (e) { 告("しくじりました：" + String(e && e.message).slice(0, 200)); console.error(e); return; } 支度秒 = (performance.now() - t0) / 1000; 秒 = 0; 回す(我); }

/* ---- 毎コマ。兵の並べ直しは、重い機器では二、三コマに一度にする（札は盤の上に据わっているので、眺めだけ動かしても崩れない） ---- */
const 間ら = []; let 遅 = 0, 整えms = 0, 済 = 0;                    // 済 … 決着がついてからの秒。五秒で新しい軍勢を据える
const 描く選び = () => (場面ら[場名].霞ませ ? { 霞: 場面ら[場名].霞ませ(目.遠) } : undefined);
const 無い範 = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };        // 布陣したままの軍勢は、組の中の並びを初めの一度だけ量り、あとは量り直さない
function 回す(我) { let 前 = 0, 出 = 0, 前整 = 0, 前眺 = "", 据えた = null; const 始 = performance.now(); const 一コマ = (t) => { if (我 !== 番 || !手) return; requestAnimationFrame(一コマ); if (document.hidden) { 前 = 0; return; } const dt = 前 ? t - 前 : 16; if (前) 間ら.push(dt); 前 = t; 画を合わせる(); 眺を直す(); const v = 今の眺め(), 実 = Math.min(0.1, (t - (前整 || t - 16)) / 1000);
    const 眺印 = b.動かず ? [目.x, 目.y, 目.向, 目.俯, 目.遠, v.W].map((n) => n.toFixed(1)).join() : ""; if (兵を出す && t - 前整 >= (b.動かず && 眺印 === 前眺 && !(棚.計.欠 + 棚.計.影欠) ? 120 : Math.min(120, 整えms * 1.6) - 4)) { 前眺 = 眺印; const q = performance.now(); if (動く && !b.動かず) { if (b.phase === "fight") { stepBattle(b, 実 * 速); 済 = 0; } else if ((済 += 実) > 5) { b = 軍勢を据える(場名); 済 = 0; } } if (動く) 秒 += 実; 兵手.整える(b, 秒, v, b.動かず && 据えた === b ? { 範: 無い範 } : undefined); 据えた = b; 整えms = 整えms * 0.8 + (performance.now() - q) * 0.2; 前整 = t; } 手.描く(v, t / 1000, 兵を出す ? 棚 : null, 描く選び());
    if (!測中 && t - 出 > 600 && 間ら.length) { 出 = t; const s = 間ら.reduce((a, x) => a + x, 0) / 間ら.length; 間ら.length = 0; const 枚 = Math.round(1000 / s); $("mai").textContent = `1秒に${枚}枚`; if (任せ && 質 === "標準" && performance.now() - 始 > 4000) { 遅 = 枚 < 14 ? 遅 + 1 : 0; if (遅 >= 7) { 任せ = false; 遅 = 0; 質を替える("軽"); 告("この機器では重いので、軽い描き方に替えました。"); setTimeout(() => { if (/軽い描き方/.test($("tsuge").textContent)) 告(""); }, 5000); } } } }; requestAnimationFrame(一コマ); }

/* ---- 指と鼠。一本の指 … つかんだ地を動かす、二本 … 広げて寄る・回して向きを替える・上下で見下ろす角を替える ---- */
function 指を付ける(cv) { const 指 = new Map(); let 前二 = null; const 所 = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const つかむ = (p, q) => { if (!手 || !目) return; const v = 今の眺め(), a = 地へ(v, 盤.丈, p[0], p[1], 掴限()), c = 地へ(v, 盤.丈, q[0], q[1], 掴限()); if (!a || !c) { const k = 目.遠 * 1.1, t = 目.向 * rad, dx = (p[0] - q[0]) * k, dy = (q[1] - p[1]) * k; 目.x += -Math.sin(t) * dx + Math.cos(t) * dy; 目.y += Math.cos(t) * dx + Math.sin(t) * dy; } else { const m = Math.hypot(q[0] - p[0], q[1] - p[1]) * 目.遠 * 3.5, dx = a[0] - c[0], dy = a[2] - c[2], L = Math.hypot(dx, dy) || 1, s = Math.min(1, m / L); 目.x += dx * s; 目.y += dy * s; } 眺を直す(); };
  const 二本を = () => { const [a, c] = [...指.values()].map((o) => o.p), as = cv.clientWidth / cv.clientHeight, d = [(c[0] - a[0]) * as, c[1] - a[1]]; return { L: Math.hypot(d[0], d[1]), A: Math.atan2(d[1], d[0]), m: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2] }; };
  cv.addEventListener("pointerdown", (e) => { if (測中) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* 掴めずともよい */ } 指.set(e.pointerId, { p: 所(e), 右: e.button === 2 || e.ctrlKey || e.shiftKey }); 前二 = 指.size === 2 ? 二本を() : null; });
  const 離す = (e) => { 指.delete(e.pointerId); 前二 = null; }; cv.addEventListener("pointerup", 離す); cv.addEventListener("pointercancel", 離す); cv.addEventListener("contextmenu", (e) => e.preventDefault());
  cv.addEventListener("pointermove", (e) => { const f = 指.get(e.pointerId); if (!f || 測中 || !目) return; const q = 所(e), p = f.p; f.p = q; if (指.size === 1) { if (f.右) { 目.向 += (q[0] - p[0]) * 150; 目.俯 += (q[1] - p[1]) * 70; 眺を直す(); } else つかむ(p, q); return; } if (指.size === 2) { const 今 = 二本を(); if (前二) { let r = 今.A - 前二.A; r -= Math.round(r / (2 * Math.PI)) * 2 * Math.PI; 目.遠 *= clamp(前二.L / Math.max(0.02, 今.L), 0.8, 1.25); 目.向 -= r / rad; 目.俯 += (今.m[1] - 前二.m[1]) * 75; つかむ([前二.m[0], 0.6], [今.m[0], 0.6]); 眺を直す(); } 前二 = 今; } });
  cv.addEventListener("wheel", (e) => { e.preventDefault(); if (目 && !測中) { 目.遠 *= Math.exp(clamp(e.deltaY, -120, 120) * 0.0016); 眺を直す(); } }, { passive: false }); }

/* ---- 速さを測る ---- */
const 括る = (a) => { const s = a.slice().sort((x, y) => x - y), 平 = s.reduce((p, v) => p + v, 0) / Math.max(1, s.length); return { 枚: Math.round(1000 / Math.max(1, 平)), 遅い時: Math.round(s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] || 0) }; };
async function 測る() { if (測中 || !手) return; 測中 = true; const 元 = { ...目 }, 我 = 番, 果 = []; $("kekka").style.display = "none"; はじめの眺め(); const S = 場面ら[場名]; if (S.測) Object.assign(目, S.測); const 基 = { ...目 };   // 測 … 初めの眺めに兵が少ない場では、兵の多い所で測る
  for (const [名, 遠, 俯] of [["寄り", 130, 14], ["中ほど", 基.遠, 基.俯], ["引き", S.測引き || 1500, 30]]) for (const 兵 of [false, true]) { if (我 !== 番) break; 兵を出す = 兵; 告(`測っています：${名}・${兵 ? "兵も描く" : "地図だけ"}`); 目.遠 = 遠; 目.俯 = 俯; const 始 = performance.now(); let 溜 = false; for (;;) { await コマ(); const u = (performance.now() - 始) / 1000; if (u > 3.4 || 我 !== 番) break; if (!溜 && u > 0.9) { 溜 = true; 間ら.length = 0; } 目.x = 基.x + Math.sin(u * 1.5) * 60; 目.y = 基.y + Math.sin(u * 1.0) * 40; 目.向 = 基.向 + Math.sin(u * 0.9) * 14; } 果.push([名, 兵, 括る(間ら)]); 間ら.length = 0; }
  兵を出す = true; 測中 = false; if (我 !== 番) return; 目 = 元; 告(""); const z = (n) => String(n).padStart(2, "0"), d = new Date(), 字 = (r) => `1秒に${r.枚}枚（遅い時 ${r.遅い時}ミリ秒）`;
  果文 = [`新しい地図の試し　速さの控え　${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}　${window.__BUILD__ || ""}`, `${場名}　描き方 ${質}　画面 ${window.innerWidth}×${window.innerHeight}（描いた細かさ ${手.gl.canvas.width}×${手.gl.canvas.height}）　描く装置 ${装置名(手.gl)}`, ...["寄り", "中ほど", "引き"].map((n) => `${n}　地図だけ ${字(果.find((r) => r[0] === n && !r[1])[2])}　兵も ${字(果.find((r) => r[0] === n && r[1])[2])}`), `支度 ${支度秒.toFixed(1)}秒`].join("\n"); $("bun").value = 果文; $("utsusu").textContent = "写す"; $("kekka").style.display = "block"; }

const 質を替える = (q) => { 質 = q; $("shitsu").textContent = q === "標準" ? "軽い描き方にする" : "標準の描き方にする"; 開く(場名, true); };
for (const k of Object.keys(場面ら)) $("ba-" + k).onclick = () => { if (!測中 && k !== 場名) 開く(k); };
$("tomeru").onclick = () => { 動く = !動く; $("tomeru").textContent = 動く ? "止める" : "進める"; }; $("moto").onclick = () => { if (!測中 && 盤) はじめの眺め(); }; $("shitsu").onclick = () => { if (!測中) { 任せ = false; 質を替える(質 === "標準" ? "軽" : "標準"); } }; $("hakaru").onclick = 測る;
$("tojiru").onclick = () => { $("kekka").style.display = "none"; }; $("utsusu").onclick = async () => { try { await navigator.clipboard.writeText(果文); $("utsusu").textContent = "写しました"; } catch (e) { $("bun").focus(); $("bun").select(); } };
/* 測る道具のための口。止める … 毎コマの輪を止める、一度 … 一コマだけ描いて、兵を整えた手間と描いた手間（描き終わるまで待つ）をミリ秒で返す */
const 一度 = (焼ms = 0.01) => { 画を合わせる(); 眺を直す(); const v = 今の眺め(), 無 = new Uint8Array(4), t0 = performance.now(); 兵手.整える(b, 秒, v, { 焼ms, ...(b.動かず && b.据え済 ? { 範: 無い範 } : {}) }); b.据え済 = true; const t1 = performance.now(); 手.描く(v, 0, 兵を出す ? 棚 : null, 描く選び()); 手.gl.readPixels(0, 0, 1, 1, 手.gl.RGBA, 手.gl.UNSIGNED_BYTE, 無); return [t1 - t0, performance.now() - t1]; };
$("fuda").textContent = window.__BUILD__ || ""; window.addEventListener("resize", 画を合わせる); window.__試し = { get 目() { return 目; }, set 目(v) { 目 = v; }, set 任せ(v) { 任せ = v; }, 場面ら, 止める: () => { 番++; }, 一度, get 手() { return 手; }, get 棚() { return 棚; }, get b() { return b; }, 整える: (選) => 兵手.整える(b, 秒, 今の眺め(), 選), get 支度秒() { return 支度秒; } }; 開く(場名);
