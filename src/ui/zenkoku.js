/* 全国の地図の絵。
   下絵（実際の標高・森・川を焼いた絵の札）・勢力の色・境の線・道を、一枚の控えに描いておき、引きずるあいだは控えを貼るだけにする。
   境は一本ずつ格を決めて、一度だけ引く：持ち主の家が違えば勢力の境、国が違えば国境、同じ国の中なら郡境（寄ったときだけ）、同じ郡を城ごとに分けた所は引かない。 */
import { MAPW, MAPH, px, py } from "../data/geo.js";
import { GUN } from "../data/gun.js";
import { buildTerrainCanvas } from "../core/terrainCanvas.js";

/* 札の置き場。頁と同じ置き場の zenkoku/。住所の末尾の「/」を省いて開いた頁（…/shisaku3）でも届くように、そのときは頁の名を頭に付ける。
   決め方は合戦の盤の元（battle/jitsu/michiba.js 場の置き場）と同じ。ただし、その部品をここで読み込んではいけない。
   この部品は題名の画面から読まれるので、合戦の部品が先に立ち上がる順になり、柵（battle/saku.js）が地の障りとして登録されなくなる */
const 置場 = () => { const p = typeof window === "undefined" || !window.location ? "" : window.location.pathname || "", 末 = p.slice(p.lastIndexOf("/") + 1); return (末 && !末.includes(".") ? 末 + "/" : "") + "zenkoku/"; };
const 元 = { 状: 0, 境: [], 道: [], 郡路: new Map(), 札: { 2: new Set(), 4: new Set() }, 絵: new Map(), 版: 0 };
let 報せる = () => {};
let 報 = 0;
export const 地図の報せ = (f) => { 報せる = f || (() => {}); if (!f) 控えを捨てる(); };      // 画面を離れるときは控えも捨てる（次の画面に、別の盤の家の色が一瞬でも出ないように）
const 知らせる = () => { 元.版 += 1; 報せる(); };
const まとめて知らせる = () => { 元.版 += 1; if (!報) 報 = setTimeout(() => { 報 = 0; 報せる(); }, 60); };      // 札は続けて何枚も届く。一枚ごとに描き直さない
function 絵(名) {
  let e = 元.絵.get(名);
  if (e && !(e.誤 && performance.now() - e.始 > 15000)) { e.時 = performance.now(); return e.済 ? e.im : null; }      // 届かなかった札は、十五秒おいて取り直す
  e = { im: new Image(), 済: false, 時: performance.now(), 始: performance.now() }; 元.絵.set(名, e);
  e.im.onload = () => { const 済む = () => { e.済 = true; まとめて知らせる(); }; if (e.im.decode) e.im.decode().then(済む, 済む); else 済む(); }; e.im.onerror = () => { e.誤 = true; };
  e.im.src = 置場() + 名 + ".webp";
  if (元.絵.size > 90) { let 古 = null; for (const [k, v] of 元.絵) if (k !== "0" && v.時 < 焼き.始 && (!古 || v.時 < 古[1].時)) 古 = [k, v]; if (古) 元.絵.delete(古[0]); }      // 九十枚を超えたら古い札から捨てる。ただし、いまの眺めで使っている札は残す（広い画面では九十枚を超える。捨てると取り直しが止まらなくなる）
  return null;
}
export const 地図は整ったか = () => 元.状 === 2;
export const 地図は読めぬか = () => 元.状 === -1;
/* もとの下絵（手描きの海岸と山）。新しい地図の札が読めないとき（書類を手元で開いたときなど）だけ、そのとき初めて作る */
let もとの下絵 = null;
export const 古い下絵 = () => (もとの下絵 || (もとの下絵 = typeof document === "undefined" ? null : buildTerrainCanvas()));
/* 札が届くまでのあいだの眺め。海の色だけ敷き、引きの絵が先に届いていれば、それを見せる */
export function 地図を待つ(ctx, view, W, H) { ctx.fillStyle = "#4A7496"; ctx.fillRect(0, 0, W, H); const 引 = 元.状 ? 絵("0") : null, s = view.s; if (引) ctx.drawImage(引, -view.x * s + W / 2, -view.y * s + H / 2, MAPW * s, MAPH * s); }
export function 地図を取り寄せる() {
  if (元.状 || typeof fetch === "undefined" || typeof Image === "undefined" || typeof document === "undefined") return;      // 絵を読む仕組みの無い所（試験の環境）では取り寄せない
  元.状 = 1; 絵("0"); 取りに行く(0);
}
/* つながりが切れていて届かなければ、もとの下絵に替えて描き、三十秒おきに二十度まで取り直す。届けば新しい地図に替わる */
function 取りに行く(度) {
  fetch(置場() + "moto.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => {
    for (const k of [2, 4]) for (const [i, j] of d.札[k]) 元.札[k].add(i * 1000 + j);
    元.境 = d.境.map((r) => 線にする(r, 2)); 元.道 = d.道.map((r) => ({ 種: r[0], 端: [r[1], r[2]], ...線にする([0, 0, ...r.slice(3)], 2) })); 元.無郡 = d.無郡; 元.川名 = d.川名 || [];
    元.湖路 = new Path2D(); for (const r of d.湖 || []) { 元.湖路.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) 元.湖路.lineTo(r[i], r[i + 1]); 元.湖路.closePath(); }
    輪にする(); 元.状 = 2; 知らせる();
  }).catch(() => { if (元.状 !== 2) { if (元.状 !== -1) { 元.状 = -1; 知らせる(); } if (度 < 20) setTimeout(() => 取りに行く(度 + 1), 30000); } });
}
function 線にする(r, k) {
  const ps = new Float32Array(r.slice(k)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < ps.length; i += 2) { x0 = Math.min(x0, ps[i]); x1 = Math.max(x1, ps[i]); y0 = Math.min(y0, ps[i + 1]); y1 = Math.max(y1, ps[i + 1]); }
  const 路 = new Path2D(); 路.moveTo(ps[0], ps[1]); for (let i = 2; i < ps.length; i += 2) 路.lineTo(ps[i], ps[i + 1]);
  return { 左: r[0], 右: r[1], ps, x0, y0, x1, y1, 路 };
}
/* 郡ごとの囲みの輪。線の端どうしを結ぶ。郡を左に見る向きに揃える（隣り合う郡を一つの塗りに重ねたとき、継ぎ目が出ない） */
function 輪にする() {
  const 持 = new Map(), 足す = (k, l, 逆) => { if (k < 0) return; if (!持.has(k)) 持.set(k, []); 持.get(k).push({ l, 逆 }); };
  for (const l of 元.境) { 足す(l.左, l, false); 足す(l.右, l, true); }
  const 鍵 = (x, y) => Math.round(x * 10) * 100000 + Math.round(y * 10);
  for (const [k, L] of 持) {
    const 始 = new Map(), 残 = new Set(L), 路 = new Path2D(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of L) { const p = q.l.ps, n = p.length, a = q.逆 ? 鍵(p[n - 2], p[n - 1]) : 鍵(p[0], p[1]); q.尾 = q.逆 ? 鍵(p[0], p[1]) : 鍵(p[n - 2], p[n - 1]); if (!始.has(a)) 始.set(a, []); 始.get(a).push(q); q.頭 = a; x0 = Math.min(x0, q.l.x0); y0 = Math.min(y0, q.l.y0); x1 = Math.max(x1, q.l.x1); y1 = Math.max(y1, q.l.y1); }
    for (const q0 of L) {
      if (!残.has(q0)) continue;
      let q = q0, 初 = true;
      while (q) {
        残.delete(q); const p = q.l.ps, n = p.length;
        if (q.逆) for (let i = n - 2; i >= 0; i -= 2) { if (初) { 路.moveTo(p[i], p[i + 1]); 初 = false; } else 路.lineTo(p[i], p[i + 1]); }
        else for (let i = 0; i < n; i += 2) { if (初) { 路.moveTo(p[i], p[i + 1]); 初 = false; } else 路.lineTo(p[i], p[i + 1]); }
        if (q.尾 === q0.頭) break;
        q = (始.get(q.尾) || []).find((z) => 残.has(z)) || null;
      }
      路.closePath();
    }
    元.郡路.set(k, { 路, x0, y0, x1, y1 });
  }
  元.陸路 = new Path2D(); for (const q of 元.郡路.values()) 元.陸路.addPath(q.路);
}
function 持ち主ら(g) {
  const 印 = g.castles.map((c) => c.faction).join();
  if (元.主の印 === 印) return 元.主;
  const 家 = new Map(g.castles.map((c) => [c.id, c.faction])), 主 = new Map();
  for (const k of 元.郡路.keys()) { const 城 = k >= 2000 ? (元.無郡[k] || null) : GUN[k] && GUN[k].城; 主.set(k, 城 ? 家.get(城) || null : null); }
  元.主の印 = 印; 元.主 = 主; 元.家路 = new Map();
  for (const [k, f] of 主) { if (!f) continue; let q = 元.家路.get(f); if (!q) 元.家路.set(f, q = { 路: new Path2D(), x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }); const r = 元.郡路.get(k); q.路.addPath(r.路); q.x0 = Math.min(q.x0, r.x0); q.y0 = Math.min(q.y0, r.y0); q.x1 = Math.max(q.x1, r.x1); q.y1 = Math.max(q.y1, r.y1); }
  return 主;
}
const 国 = (k) => (k >= 2000 ? "蝦夷" : (GUN[k] || {}).国), 郡名 = (k) => (k >= 2000 ? k : (GUN[k] || {}).元 || (GUN[k] || {}).名);
const 締 = (v, a, b) => Math.max(a, Math.min(b, v)), 混 = (a, b, t) => a + (b - a) * 締(t, 0, 1);
/* 線の片側に、幅 w（地図の目）の帯を敷くための、ずらした道 */
function ずらす(路, ps, w) {
  const n = ps.length / 2; let px = 0, py = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let dx = ps[b * 2] - ps[a * 2], dy = ps[b * 2 + 1] - ps[a * 2 + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    px = ps[i * 2] + dy * w; py = ps[i * 2 + 1] - dx * w; if (i) 路.lineTo(px, py); else 路.moveTo(px, py);
  }
}
/* 控え。い＝いま見せているもの、下＝裏で焼いている途中のもの、空＝使い回す板。
   焼くのは重い（スマホで三割秒ほど）ので、途中で手を休めながら焼く。yield の所で手を止め、指の動きや描き直しを先に通す */
export const 焼き = { い: null, 下: null, 空: null, 回: 0, 手: 0, 始: 0 };
function* 焼く(cv, x, y, s, W, H, 余, dpr, g) {
  const CW = W + 余 * 2, CH = H + 余 * 2;
  const w = Math.round(CW * dpr), h = Math.round(CH * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const c = cv.getContext("2d"), k = s * dpr, ox = w / 2 - x * k, oy = h / 2 - y * k; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
  c.fillStyle = "#4A7496"; c.fillRect(0, 0, w, h);
  const 引 = 絵("0"); if (引) c.drawImage(引, ox, oy, MAPW * k, MAPH * k);
  const 倍 = k > 2.5 ? 4 : k > .85 ? 2 : 0;
  const 札を敷く = function* (倍) {
    const 目 = 512 / 倍, i0 = Math.max(0, Math.floor((0 - ox) / k / 目)), i1 = Math.floor((w - ox) / k / 目), j0 = Math.max(0, Math.floor((0 - oy) / k / 目)), j1 = Math.floor((h - oy) / k / 目); let 欠 = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (!元.札[倍].has(i * 1000 + j)) continue; const im = 絵(`${倍}/${i}_${j}`); if (!im) { 欠++; continue; } const a = Math.round(ox + i * 目 * k), b = Math.round(oy + j * 目 * k); c.drawImage(im, a, b, Math.round(ox + (i + 1) * 目 * k) - a, Math.round(oy + (j + 1) * 目 * k) - b); yield; }
    return 欠;
  };
  yield; if (倍 === 4) yield* 札を敷く(2); if (倍) yield* 札を敷く(倍);
  if (元.状 !== 2) return;
  c.setTransform(k, 0, 0, k, ox, oy);
  const wx0 = (0 - ox) / k, wx1 = (w - ox) / k, wy0 = (0 - oy) / k, wy1 = (h - oy) / k, 見 = (q) => q.x1 >= wx0 && q.x0 <= wx1 && q.y1 >= wy0 && q.y0 <= wy1, 主 = 持ち主ら(g), 一 = 1 / s, 細 = 締(s / .62, .34, 1);       // 一＝画面の一画素ぶんの目。細＝全国を一目で見る眺めほど、境の線を細くする割
  /* 家の色。引いた眺めほど濃く（誰の土地か）、寄るほど薄く（土地の姿） */
  const 塗 = s < 1 ? .46 : s < 3 ? 混(.40, .22, (s - 1) / 2) : 混(.22, .08, (s - 3) / 4);
  const 明 = s < 3 ? .17 : 混(.17, .08, (s - 3) / 3), 色割 = 混(.9, .6, (s - .8) / 1.6), 塗割 = 混(.55, .3, (s - .8) / 1.6);      // 明＝土地を少し明るく沈める割。色割・塗割＝家の色を、色合いとして重ねる割と、上から塗る割
  c.globalAlpha = 明; c.fillStyle = "#F2EACB"; c.fill(元.陸路, "nonzero"); yield;
  for (const [f, q] of 元.家路) { if (!見(q)) continue; c.globalCompositeOperation = "color"; c.globalAlpha = Math.min(1, 塗 * 色割); c.fillStyle = (g.factions[f] || {}).color || "#888"; c.fill(q.路, "nonzero"); yield; }
  c.globalCompositeOperation = "source-over"; for (const [f, q] of 元.家路) { if (!見(q)) continue; c.globalAlpha = Math.min(1, 塗 * 塗割); c.fillStyle = (g.factions[f] || {}).color || "#888"; c.fill(q.路, "nonzero"); yield; }
  /* 郡の内の小さな湖。家の色がかかって紫や赤に見えるので、下絵の湖の色で塗り直す（島は残る） */
  c.globalAlpha = 1; c.fillStyle = "#6793AB"; c.fill(元.湖路, "evenodd"); if (s > 1) { c.globalAlpha = .6; c.lineWidth = 締(.5 + s * .1, .6, 1.2) * 一; c.strokeStyle = "#16303C"; c.stroke(元.湖路); c.globalAlpha = 1; }
  yield;
  /* 海岸。海の側に明るい帯、境目に暗い細い線（青い家の色がかぶっても、陸と海を見分けられる） */
  { const 岸 = new Path2D(), 沖 = new Path2D(), 幅 = 締(2 + s * 1.1, 2.5, 7) * 細; for (const l of 元.境) { if ((l.左 >= 0) === (l.右 >= 0) || !見(l)) continue; 岸.addPath(l.路); ずらす(沖, l.ps, (l.左 < 0 ? 1 : -1) * 幅 / 2 * 一); } c.lineCap = "butt"; c.lineJoin = "round"; c.globalAlpha = .3; c.lineWidth = 幅 * 一; c.strokeStyle = "#D6ECF2"; c.stroke(沖); yield; c.globalAlpha = .5; c.lineWidth = 幅 * .45 * 一; const 渚 = new Path2D(); for (const l of 元.境) { if ((l.左 >= 0) === (l.右 >= 0) || !見(l)) continue; ずらす(渚, l.ps, (l.左 < 0 ? 1 : -1) * 幅 * .22 * 一); } c.stroke(渚); yield; c.globalAlpha = .78; c.lineWidth = 締(.7 + s * .14, .8, 1.5) * 細 * 一; c.strokeStyle = "#16303C"; c.stroke(岸); c.globalAlpha = 1; } yield;
  /* 道。山や川と同じ「土地のもの」なので、境の線より下に置く */
  c.lineCap = "round"; c.lineJoin = "round";
  if (s > .5) {
    const 太 = 締(.8 + s * .42, 1, 3); for (const 種 of [3, 2, 1, 0]) {
      if (種 && s < 1.1) continue; if (種 === 2 && s < 1.6) continue;
      const 路 = new Path2D(); let 有 = false; for (const r of 元.道) if (r.種 === 種 && 見(r)) { 路.addPath(r.路); 有 = true; } if (!有) continue;
      if (種 === 3) { c.globalAlpha = .55; c.setLineDash([4 * 一, 5 * 一]); c.lineWidth = 1.3 * 一; c.strokeStyle = "#F4F8FA"; c.stroke(路); c.setLineDash([]); yield; continue; }
      const 幅 = 太 * [1, .78, .6][種]; c.setLineDash([]); c.globalAlpha = [.62, .5, .4][種]; c.lineWidth = (幅 + 1.5) * 一; c.strokeStyle = "#4A3214"; c.stroke(路);
      c.globalAlpha = [.98, .92, .85][種]; c.lineWidth = 幅 * 一; c.strokeStyle = ["#FFE9B4", "#F6DDA6", "#EBD3A0"][種]; if (種) c.setLineDash(種 === 1 ? [6 * 一, 4 * 一] : [1.5 * 一, 4 * 一]); c.stroke(路); c.setLineDash([]); yield;
    }
  }
  /* 境。一本ずつ格を決めて、一度だけ引く */
  const 郡境 = new Path2D(), 国境 = new Path2D(), 勢境 = new Path2D(), 帯 = new Map(), 帯幅 = 締(5 + s * 2.2, 6, 16) * 細; let 郡有 = false;
  for (const l of 元.境) {
    if (l.左 < 0 || l.右 < 0 || !見(l)) continue; const a = 主.get(l.左), b = 主.get(l.右);
    if (a !== b) { 勢境.addPath(l.路); for (const [f, 向] of [[a, 1], [b, -1]]) { if (!f) continue; if (!帯.has(f)) 帯.set(f, []); 帯.get(f).push([l.ps, 向]); } }
    else if (国(l.左) !== 国(l.右)) 国境.addPath(l.路);
    else if (s > 3 && 郡名(l.左) !== 郡名(l.右)) { 郡境.addPath(l.路); 郡有 = true; }
  }
  yield; if (郡有) { c.globalAlpha = 混(.25, .6, (s - 3) / 1.5); c.setLineDash([1.6 * 一, 3.6 * 一]); c.lineWidth = 1.2 * 一; c.strokeStyle = "#1E1608"; c.stroke(郡境); c.setLineDash([]); }
  c.globalAlpha = .34; c.lineWidth = 2.8 * 細 * 一; c.strokeStyle = "#FFF8E4"; c.stroke(国境); c.globalAlpha = .82; c.lineWidth = 1.15 * 細 * 一; c.setLineDash([8 * 一, 3 * 一, 1.5 * 一, 3 * 一]); c.strokeStyle = "#2A1E0C"; c.stroke(国境); c.setLineDash([]); yield;
  for (const [f, L] of 帯) for (const [割, 濃] of 帯幅 > 9 ? [[1, .12], [.84, .13], [.68, .14], [.52, .16], [.36, .18], [.2, .2]] : [[1, .22], [.64, .26], [.32, .32]]) { const ww = 帯幅 * 割 * 一, 路 = new Path2D(); for (const [ps, 向] of L) ずらす(路, ps, 向 * ww / 2); c.lineCap = "butt"; c.globalAlpha = 濃; c.lineWidth = ww; c.strokeStyle = (g.factions[f] || {}).color || "#888"; c.stroke(路); yield; }
  c.lineCap = "round";
  c.globalAlpha = .5; c.lineWidth = 3.6 * 細 * 一; c.strokeStyle = "#FFF6DC"; c.stroke(勢境); c.globalAlpha = .95; c.lineWidth = 2 * 細 * 一; c.strokeStyle = "#1E1408"; c.stroke(勢境);
  c.globalAlpha = 1; 焼き.回 += 1;
}
const 余 = 140;                                     // 控えを、画面の外へどれだけ広く焼いておくか（画面の目）
const 控えを捨てる = () => { clearTimeout(焼き.手); 焼き.手 = 0; if (焼き.下) { 焼き.空 = 焼き.下.cv; 焼き.下 = null; } if (焼き.い) { 焼き.空 = 焼き.い.cv; 焼き.い = null; } };
/* ブラウザは板への描きを溜めておき、板を使うときにまとめて描く。溜めたままだと、差し替えの一コマに全部がのしかかる。
   一画素の板へ写して、ここまでの分を描き切らせる（写した先はすぐ空にする。控えの写しを抱えさせないため） */
let 一画素 = null;
function 吐き出す(cv) { if (!一画素) { const k = document.createElement("canvas"); k.width = k.height = 1; 一画素 = k; } 一画素.getContext("2d").drawImage(cv, 0, 0, 1, 1, 0, 0, 1, 1); 一画素.width = 1; }
/* 裏で焼く。一度に手を動かすのは九ミリ秒まで。焼き上がったら、見せている控えと差し替えて知らせる */
function 刻む() {
  焼き.手 = 0; const 下 = 焼き.下; if (!下) return; const t0 = performance.now(); let 済 = false;
  do { 済 = 下.仕.next().done; 吐き出す(下.cv); } while (!済 && performance.now() - t0 < 9);
  if (!済) { 焼き.手 = setTimeout(刻む, 0); return; }
  焼き.下 = null; 焼き.空 = 焼き.い ? 焼き.い.cv : null; 焼き.い = 下; 報せる();
}
/* 画面へ。控えを貼る。縮尺や所が控えと違えば、控えを伸び縮みさせて貼っておき、裏で焼き直す。拡大・縮小のあいだは焼き始めない（九十ミリ秒止まったら始める）。引きずりのときは、すぐに始める */
export function 地図を描く(ctx, view, W, H, dpr, g) {
  const 印 = 元.状 === 2 ? g.castles.map((c) => c.faction).join() : "", 同じ = (q, 幅, 版も) => q && q.s === view.s && q.W === W && q.H === H && q.dpr === dpr && q.印 === 印 && (!版も || q.版 === 元.版) && Math.abs(q.x - view.x) * view.s <= 幅 && Math.abs(q.y - view.y) * view.s <= 幅;
  const 支度 = () => { const cv = 焼き.空 || document.createElement("canvas"); 焼き.空 = null; 焼き.始 = performance.now(); return { cv, x: view.x, y: view.y, s: view.s, W, H, dpr, 印, 版: 元.版, 仕: 焼く(cv, view.x, view.y, view.s, W, H, 余, dpr, g) }; };
  if (!焼き.い) { clearTimeout(焼き.手); 焼き.手 = 0; if (焼き.下) { 焼き.空 = 焼き.下.cv; 焼き.下 = null; } const q = 支度(); while (!q.仕.next().done); 焼き.い = q; }      // 初めの一枚だけは、その場で焼き切る
  else if (!同じ(焼き.い, 余 * .55, true) && !(焼き.下 && 同じ(焼き.下, 余 * .55, false))) {      // 焼いている途中のものが、いまの所と縮尺に合っていれば、そのまま続ける（札が届いた分は、次に焼く）
    if (焼き.下) { 焼き.空 = 焼き.下.cv; 焼き.下 = null; } 焼き.下 = 支度(); clearTimeout(焼き.手); 焼き.手 = setTimeout(刻む, 焼き.い.s === view.s ? 0 : 90);
  }
  const o = 焼き.い, r = view.s / o.s, cw = (o.W + 余 * 2) * r, ch = (o.H + 余 * 2) * r, X = W / 2 + (o.x - view.x) * view.s - cw / 2, Y = H / 2 + (o.y - view.y) * view.s - ch / 2;
  if (X > 0 || Y > 0 || X + cw < W || Y + ch < H) 地図を待つ(ctx, view, W, H);      // 控えの外は、引きの絵で埋めておく
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); if (r === 1 && o.dpr === dpr) { ctx.imageSmoothingEnabled = false; ctx.drawImage(o.cv, Math.round(X * dpr), Math.round(Y * dpr)); } else { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "medium"; ctx.drawImage(o.cv, X * dpr, Y * dpr, cw * dpr, ch * dpr); } ctx.restore();
}
export const 川の名ら = () => 元.川名 || [];
export const 引きの絵 = () => 絵("0");

/* 名の置き場。大事な城（押した城・自家・本城・石高の多い城）から先に置く。上・下・右・左の順に空きを探し、どこも塞がっていれば、その縮尺では出さない（押した城と自家の城は必ず出す）。
   軍の兵数は、自家の軍なら自家の城の名のあと、よその軍なら城の名が済んだあとに置く。城の兵数と町の名は、そのあとの空きにだけ出す。
   塞＝先に場所を取る札（号令の札）。城出す＝城の名を書く縮尺か（書かないのに場所だけ取ると、国の名が出なくなる） */
export function 名を置く(ctx, { 塞 = [], 軍ら = [], 城ら, 町ら, 重み, 必, 城字, 城高, 町字, 兵字, 城出す = true, 兵出す, 町出す, 軍は必ず = false, 枠外, 国を }) {
  const 置 = [], 升 = new Map(), 番 = (v) => Math.floor(v / 64), 出 = { 城: new Map(), 兵: new Map(), 町: new Set(), 軍: new Map() };
  const 置く = (r) => { 置.push(r); for (let i = 番(r[0]); i <= 番(r[2]); i++) for (let j = 番(r[1]); j <= 番(r[3]); j++) { const k = i * 4096 + j, L = 升.get(k); if (L) L.push(r); else 升.set(k, [r]); } };
  const 当 = (r, 身) => { for (let i = 番(r[0]); i <= 番(r[2]); i++) for (let j = 番(r[1]); j <= 番(r[3]); j++) { const L = 升.get(i * 4096 + j); if (L) for (const o of L) if (o[4] !== 身 && o[0] < r[2] && r[0] < o[2] && o[1] < r[3] && r[1] < o[3]) return true; } return false; };
  for (const r of 塞) 置く(r);
  const L = 城ら.filter((q) => 枠外(q.x, q.y)).sort((a, b) => 重み(b.c) - 重み(a.c));
  for (const q of L) { 置く([q.x - q.大 - 2, q.y - q.大 - 2, q.x + q.大 + 2, q.y + q.大 + 2, q.c.id]); if (q.札) 置く([q.x + q.大 - .4, q.y + q.大 + 1.3, q.x + q.大 + 10.6, q.y + q.大 + 9.2, "札"]); }
  for (const a of 軍ら) if (!a.城) 置く([a.x - 12, a.y - 12, a.x + 12, a.y + 12, "軍" + a.番]);      // 道の上の軍の印
  const 町の印を取る = () => { for (const t of 町ら) if (枠外(t.x, t.y)) 置く([t.x - 6, t.y - 6, t.x + 6, t.y + 6, "町" + t.id]); };
  if (町出す) 町の印を取る();      // 寄った眺めでは、町の印が城のすぐ脇に来る。城の名に隠れないよう、先に場所を取る。引いた眺めでは城の名を先にする
  const 空きを探す = (候, w, 高, 身) => { for (const [x, y, 揃] of 候) { const a = 揃 === "center" ? x - w / 2 : 揃 === "left" ? x : x - w, r = [a - 2, y - 高, a + w + 2, y + 2, 身]; if (!当(r, 身)) return [x, y, 揃, r]; } return null; };
  const まし = (候, w, 高, 身) => { let 良 = null, 少 = 1e9; for (const [x, y, 揃] of 候) { const a = 揃 === "center" ? x - w / 2 : 揃 === "left" ? x : x - w, r = [a - 2, y - 高, a + w + 2, y + 2, 身]; let 積 = 0; for (const o of 置) if (o[4] !== 身) { const dx = Math.min(r[2], o[2]) - Math.max(r[0], o[0]), dy = Math.min(r[3], o[3]) - Math.max(r[1], o[1]); if (dx > 0 && dy > 0) 積 += dx * dy; } if (積 < 少) { 少 = 積; 良 = [x, y, 揃, r]; } } return 良; };      // どこも塞がっているとき、いちばん重なりの少ない所
  /* 軍の兵数。道の上の軍は印のまわり、城に重なる軍は城の名と兵数をよけた脇。空きが無ければ、自家の軍と、寄った眺めの軍だけは、いちばん重なりの少ない所に書く（全体図では、どの軍も空きのある所だけ） */
  const 軍を置く = (自) => {
    ctx.font = 兵字;
    for (const a of 軍ら) {
      if (!!a.自 !== 自 || !枠外(a.x, a.y)) continue; const n = a.城 && 出.城.get(a.城), 横 = n && n[2] !== "center", 右 = a.x + a.大 + 6, 左 = a.x - a.大 - 6, 上 = a.y - (横 ? 城高 * .64 + 3 : 4), 下 = a.y + (横 ? 城高 * .36 + 26 : 24), w = ctx.measureText(a.字).width;
      const 候 = a.城 ? [[右, 上, "left"], [左, 上, "right"], [右, 上 - 12, "left"], [左, 上 - 12, "right"], [a.x, a.y - a.大 - 9 - (n && n[1] < a.y && !横 ? 城高 + 2 : 0), "center"], [右, 下, "left"], [左, 下, "right"], [a.x, a.y + a.大 + 18 + (n && n[1] > a.y && !横 ? 城高 + 2 : 0), "center"]]
        : [[a.x + 14, a.y + 4, "left"], [a.x - 14, a.y + 4, "right"], [a.x, a.y - 15, "center"], [a.x, a.y + 24, "center"], [a.x + 11, a.y - 11, "left"], [a.x - 11, a.y - 11, "right"], [a.x + 11, a.y + 20, "left"], [a.x - 11, a.y + 20, "right"]];
      const 可 = 空きを探す(候, w, 10, "軍" + a.番) || ((自 && 城出す) || 軍は必ず ? まし(候, w, 10, "軍" + a.番) : null);
      if (可) { 置く(可[3]); 出.軍.set(a.番, 可); }
    }
    ctx.font = 城字;
  };
  ctx.font = 城字; let 国は済み = !国を, 自軍は済み = false;
  for (const q of L) {
    if (!自軍は済み && 重み(q.c) < 1e7) { 自軍は済み = true; 軍を置く(true); }
    if (!国は済み && 重み(q.c) < 1e6) { 国は済み = true; 国を((r) => !当(r, "空"), (r) => 置く([...r, null])); ctx.font = 城字; }      // 引いた眺めでは、本城と自家の城の名のあと、ほかの城より先に国の名を置く
    if (!城出す) continue;
    const w = ctx.measureText(q.c.name).width, 候 = [[q.x, q.y - q.大 - 9, "center"], [q.x, q.y + q.大 + 城高 + 7, "center"], [q.x + q.大 + 6, q.y + 城高 * .36, "left"], [q.x - q.大 - 6, q.y + 城高 * .36, "right"]]; let 可 = 空きを探す(候, w, 城高, q.c.id);
    if (!可 && 必(q.c)) { const 脇 = q.大 + 2, 斜 = [[q.x + 脇, q.y - 脇 - 2, "left"], [q.x - 脇, q.y - 脇 - 2, "right"], [q.x + 脇, q.y + 脇 + 城高, "left"], [q.x - 脇, q.y + 脇 + 城高, "right"]]; 可 = 空きを探す(斜, w, 城高, q.c.id) || まし([...候, ...斜], w, 城高, q.c.id); }      // 押した城と自家の城は、四方が塞がっていれば斜めも探し、それも塞がっていれば、いちばん重なりの少ない所に書く
    if (可) { 置く(可[3]); 出.城.set(q.c.id, 可); }
  }
  if (!自軍は済み) 軍を置く(true); 軍を置く(false);
  if (兵出す) { ctx.font = 兵字; for (const q of L) { const n = 出.城.get(q.c.id); if (!n) continue; const w = ctx.measureText(q.兵).width, 印 = q.札 ? 8 : 0; for (const [x, y, 揃] of n[2] === "left" ? [[q.x + q.大 + 6 + 印 * .9, q.y + 城高 * .36 + 13, "left"]] : (n[2] === "center" && n[1] > q.y ? [9, 6] : [12, 15]).flatMap((下) => [[q.x + q.大 + 5 + 印, q.y + 下, "left"], [q.x - q.大 - 5, q.y + 下, "right"]])) { const a = 揃 === "left" ? x : x - w, r = [a - 1, y - 10, a + w + 1, y + 2, q.c.id + "兵"]; if (当(r, "兵")) continue; 置く(r); 出.兵.set(q.c.id, [x, y, 揃]); break; } } }
  if (!町出す) 町の印を取る();
  if (町出す) { ctx.font = 町字; for (const t of 町ら) { if (!枠外(t.x, t.y)) continue; const w = ctx.measureText(t.名).width, r = [t.x - w / 2 - 1, t.y + t.r + 4, t.x + w / 2 + 1, t.y + t.r + 17, "町" + t.id]; if (当(r, "町" + t.id)) continue; 置く(r); 出.町.add(t.id); } }
  if (!国は済み) 国を((r) => !当(r, "空"), (r) => 置く([...r, null]));
  出.置 = 置; 出.空くか = (r) => !当(r, "空"); 出.取る = (r) => 置く([...r, null]);
  return 出;
}

/* 城の印の半径。引いた眺めでは小さくする（土地の色が隠れないように） */
export const 城の丸 = (c, s) => 締(4.4 + Math.sqrt(c.koku / 10000) * 1.5, 4.4, 11) * 締(0.5 + s * 0.42, 0.55, 1) * 締(s / 0.5, 0.6, 1);

/* 町・湊・寺社の印を置く所。城と同じ土地にある町は、そのまま描くと印が重なって押せないので、画面の上で重ならないだけ離す。寄るほど実際の所に近づく。
   前は、城のそばの町を、どの縮尺でも地図の上で十五（約九キロ）離していた（core/town.js 町の印の位置。もとの下絵では今もこれを使う）。海岸の細かい地図では、湊の印が沖に浮いて見えた。
   離す向きは城の反対側。ほとんど同じ所なら、町の名から起こす（同じ町はいつも同じ向きに出る）。長島の願証寺だけは、その向きだと海へ出るので、輪中の続く北へ離す。描くほうも押すほうも、この所を使う */
const 町の向き = { nagashima_t: [0, -1] };
const 町の隣 = new WeakMap(); let 町の控え = { 城: null, s: 0, 所: null };
function 隣を調べる(城ら, 町ら) {
  return 町ら.map((t, i) => {
    const x = px(t.lon), y = py(t.lat), 近 = []; let h = 7; for (const ch of String(t.id)) h = (h * 33 + ch.charCodeAt(0)) | 0; const a = ((Math.abs(h) % 360) * Math.PI) / 180;
    for (const c of 城ら) if (Math.hypot(c.x - x, c.y - y) < 42) 近.push(c);
    const 先 = []; for (let j = 0; j < i; j++) if (Math.hypot(px(町ら[j].lon) - x, py(町ら[j].lat) - y) < 42) 先.push(j); return { id: t.id, x, y, 近, 先, 向: 町の向き[t.id] || [Math.cos(a), Math.sin(a)] };
  });
}
export function 町の所ら(城ら, 町ら, s) {
  if (町の控え.城 === 城ら && 町の控え.s === s) return 町の控え.所; let N = 町の隣.get(城ら); if (!N) 町の隣.set(城ら, N = 隣を調べる(城ら, 町ら)); const 所 = new Map(), 並 = [];
  for (const q of N) {
    let x = q.x, y = q.y;
    for (let k = 0; k < 6; k++) {
      let 咎 = 0.02, 的 = null; const 見 = (ox, oy, 間) => { const d = Math.hypot(x - ox, y - oy), e = (間 - d) * s; if (e > 咎) { 咎 = e; 的 = [ox, oy, 間, d]; } };
      for (const c of q.近) 見(c.x, c.y, (城の丸(c, s) + 11.5) / s); for (const j of q.先) 見(並[j].x, 並[j].y, 15 / s); if (!的) break;
      const [ox, oy, 間, d] = 的, u = d > 0.6 ? [(x - ox) / d, (y - oy) / d] : q.向; x = ox + u[0] * 間; y = oy + u[1] * 間;
    }
    const r = { x, y }; 並.push(r); 所.set(q.id, r);
  }
  町の控え = { 城: 城ら, s, 所 }; return 所;
}

/* その点が、その国（旧国）の内か。海の名なら陸の外か。名をずらすときに、よその国や海へ出さないために使う */
let 当て板 = null;
export function 国の内か(名, x, y) {
  if (元.状 !== 2) return true; if (!当て板) 当て板 = document.createElement("canvas").getContext("2d"); if (!元.国路) { 元.国路 = new Map(); for (const [k, q] of 元.郡路) { const n = 国(k); if (!元.国路.has(n)) 元.国路.set(n, []); 元.国路.get(n).push(q); } }
  const L = 元.国路.get(名); if (!L) return 名 === "海" ? ![...元.郡路.values()].some((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1 && 当て板.isPointInPath(q.路, x, y)) : null; return L.some((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1 && 当て板.isPointInPath(q.路, x, y));
}
/* 軍の居所と行く手。道の線に沿わせる（端から端までの進みの割は、もとの決まりのまま） */
function 道の線(a, b) { if (!元.道表) { 元.道表 = new Map(); for (const r of 元.道) { const [x, y] = r.端, n = r.ps.length; const 順 = []; for (let i = 0; i < n; i += 2) 順.push([r.ps[i], r.ps[i + 1]]); 元.道表.set(x + ">" + y, 順); 元.道表.set(y + ">" + x, [...順].reverse()); } } return 元.道表.get(a + ">" + b) || null; }
export function 道の上(a, b, 割) { const P = 道の線(a, b); if (!P) return null; let L = 0; const l = [0]; for (let i = 1; i < P.length; i++) l.push(L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const d = L * 締(割, 0, 1); let i = 1; while (i < P.length - 1 && l[i] < d) i++; const t = (d - l[i - 1]) / (l[i] - l[i - 1] || 1); return { x: P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, y: P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t, 先: [[P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t], ...P.slice(i)] }; }
export function 行く手(path, prog, 名所) { const 出 = []; for (let i = 0; i + 1 < path.length; i++) { const q = 道の上(path[i], path[i + 1], i ? 0 : prog); if (q) 出.push(...q.先); else { const a = 名所(path[i]), b = 名所(path[i + 1]); if (a && b) 出.push(i ? [a.x, a.y] : [a.x + (b.x - a.x) * prog, a.y + (b.y - a.y) * prog], [b.x, b.y]); } } return 出; }
