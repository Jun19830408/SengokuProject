/* 折れ線の曲輪のまわりの堀（GDD 9.3）。

   四角の輪の堀は castleMap.js 堀の輪ら から下にある。折れ線の曲輪（kuruwa.js）では、堀の内の際が、曲輪の輪郭（門の前の
   張り出しを足したもの）から決まった隔たりの線になる。ここには、輪を一つ受け取って、四角の輪と同じ問いに答えるものを並べる。
   所は、みな輪の芯からの隔たり（dx, dy）で受け、輪の芯からの所で返す。

     輪 R … { 形（内の際から 内 歩だけ内の輪郭）, 内, 幅, 種（moat 水堀・karabori 空堀と切岸）, 橋: [{ a, u0, u1, v0, v1 }] }
     側 … 〇 内、一 堀の帯（橋も含む）、二 外 */
import { 隔, 最寄り, ぐるり, 軸へ, 軸から } from "./kuruwa.js";
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* 内の際からの隔たり。〇より大きく 幅 までが堀の帯。奥の曲輪の堀は、外の曲輪の塀の内にしか無い（外枠 … 外の曲輪の輪郭。塀から外は、
   堀の外の岸より外とみなす。尾根の城では、奥の堀が外の塀に突き当たり、その先は大手門の前へ出てしまう） */
export const 輪の隔 = (R, dx, dy) => { const d = 隔(R.形, dx, dy) - R.内; if (!R.外枠 || d > R.幅) return d; const e = 隔(R.外枠, dx, dy); return e > 0 ? R.幅 + Math.max(e, 0.01) : d; };
export const 形の側 = (R, dx, dy) => { const d = 輪の隔(R, dx, dy); return d <= 0 ? 0 : d <= R.幅 ? 1 : 2; };
/* 橋（土橋）の上か。余 … 両脇を狭めて見る */
export function 橋の上(R, dx, dy, 余 = 0) {
  for (const B of R.橋) { const { u, v } = 軸へ(B.a, dx, dy); if (u >= B.u0 + 余 && u <= B.u1 - 余 && v >= B.v0 - 8 && v <= B.v1 + 8) return B; }
  return null;
}
export const 形の水か = (R, dx, dy) => { const d = 輪の隔(R, dx, dy); return d > 0 && d <= R.幅 && !橋の上(R, dx, dy); };
/* 線が、橋でない堀に掛かるか。隔たりだけ先へ飛んで見る。出だしの十二歩は細かく見る（五歩ごとでは、橋の脇の小さな堀の角を見落とし、そこに当たった組が
   止まり続けた。深志城の本丸門） */
export function 形を跨ぐか(R, ax, ay, bx, by) {
  const L = Math.hypot(bx - ax, by - ay), ux = L ? (bx - ax) / L : 0, uy = L ? (by - ay) / L : 0;
  for (let s = 0; ; ) {
    const x = ax + ux * s, y = ay + uy * s, d = 輪の隔(R, x, y);
    if (d > 0 && d <= R.幅) { if (!橋の上(R, x, y)) return true; if (s >= L) return false; s = Math.min(L, s + (s < 12 ? 2 : 5)); }
    else { if (s >= L) return false; s = Math.min(L, s + Math.max(s < 12 ? 2 : 5, d > 0 ? d - R.幅 : -d)); }
  }
}
/* 堀の外の岸に沿って回る道。輪ごとに一度だけ作る。塞 … 外の曲輪の塀に突き当たって、岸を回れない所の数（始めからの積み上げ） */
const 外の道 = (R) => {
  if (R.外道) return R.外道;
  const 点 = ぐるり(R.形, R.内 + R.幅 + 8, 24); let s = 0;
  let 塞 = 0;
  点.forEach((p, i) => { p.距 = s; if (R.外枠 && 隔(R.外枠, p.x, p.y) > -8) 塞++; p.塞 = 塞; const q = 点[(i + 1) % 点.length]; s += Math.hypot(q.x - p.x, q.y - p.y); });
  return (R.外道 = { 点, 周: s, 塞 });
};
const いちばん近い = (点, x, y) => { let k = 0, 近 = Infinity; for (let i = 0; i < 点.length; i++) { const d = (点[i].x - x) ** 2 + (点[i].y - y) ** 2; if (d < 近) { 近 = d; k = i; } } return k; };
function 外を回る(R, qx, qy, gx, gy) {
  const { 点, 周, 塞 } = 外の道(R), n = 点.length;
  if (n < 3) return null;
  const i = いちばん近い(点, qx, qy), j = いちばん近い(点, gx, gy), 前 = (点[j].距 - 点[i].距 + 周) % 周; let 向 = 前 <= 周 - 前 ? 1 : -1;
  if (塞) { const 間 = (a, b) => (点[b].塞 - 点[a].塞 + (b < a ? 塞 : 0)), 先へ = 間(i, j), 後へ = 間(j, i); if (先へ && !後へ) 向 = -1; else if (後へ && !先へ) 向 = 1; }      // 塀で行き止まりの向きへは回らない
  /* 組は行き先の五歩ほど手前で足を止めるので、八歩より近い目印は飛ばす（岡山城の内屋敷で、四歩先の目印に「着いた」とみなされて止まった）。
     いちばん近い目印は、進む向きの後ろにあれば使わない（行きつ戻りつになる） */
  const 次 = 点[(i + 向 + n) % n], 前にある = i === j || (点[i].x - qx) * (次.x - 点[i].x) + (点[i].y - qy) * (次.y - 点[i].y) > 0;
  let 先 = null;
  for (let k = 0; k <= 12; k++) {
    const p = 点[(i + 向 * k + n * 13) % n];
    if ((k || 前にある) && Math.hypot(p.x - qx, p.y - qy) >= 8) { if (!形を跨ぐか(R, qx, qy, p.x, p.y)) 先 = p; else if (先) break; }
    if ((i + 向 * k + n * 13) % n === j) break;
  }
  /* 岸の点がどれも見通せないのは、堀の角に当たっているとき。角からいったん離れる（掛川城の南の口で、七組が角に固まって止まった） */
  if (!先) { const e = 最寄り(R.形, qx, qy); for (const 余 of [10, 20, 32]) { const D = R.内 + R.幅 + 余, x = e.x + e.nx * D, y = e.y + e.ny * D; if (Math.hypot(x - qx, y - qy) >= 8 && !(R.外枠 && 隔(R.外枠, x, y) > -8) && !形を跨ぐか(R, qx, qy, x, y)) return { x, y }; } }
  const p = 先 || 点[i];
  return { x: p.x, y: p.y };
}

/* castleMap.js 堀を回る の、折れ線の輪ひとつぶん。跨がなければ undefined */
export function 形を回る(R, qx, qy, gx, gy) {
  const q側 = 形の側(R, qx, qy), g側 = 形の側(R, gx, gy);
  if ((q側 === 0 && g側 === 0) || !形を跨ぐか(R, qx, qy, gx, gy)) return undefined;
  if (q側 === 2 && g側 === 2) return 外を回る(R, qx, qy, gx, gy) || undefined;
  let 良 = null, 費 = Infinity;
  for (const B of R.橋) {
    const q = 軸へ(B.a, qx, qy), g = 軸へ(B.a, gx, gy), lo = B.u0 + 7, hi = Math.max(lo, B.u1 - 7), 渡u = clamp(g.u, lo, hi), 外口v = B.v1 + 6, 内口v = B.v0 - 3;
    const 筋 = q.u >= B.u0 + 1 && q.u <= B.u1 - 1 && q.v > B.v0 - 60 && q.v < B.v1 + 60;                // 橋の幅の内
    const 手前v = q側 === 2 ? 外口v : 内口v, 向こうv = g側 === 2 ? 外口v : 内口v;
    const c = (q側 === 1 ? (筋 ? 0 : 1e6) : Math.hypot(q.u - 渡u, q.v - 手前v)) + Math.hypot(g.u - 渡u, g.v - 向こうv);
    if (c < 費) { 費 = c; 良 = { B, q, 渡u, 外口v, 内口v, 筋, lo, hi }; }
  }
  if (!良) return undefined;
  const { B, q, 渡u, 外口v, 内口v, 筋, lo, hi } = 良, 真 = clamp(q.u, lo, hi);
  /* 堀の帯の中でも、川の浅瀬が堀の角に重なる所には立てる。橋の筋の上でなければ、まず近い岸へ上がる（掛川城の南の口で、七組が角に固まって止まった） */
  if (q側 === 1) return 筋 ? 軸から(B.a, 真, g側 === 2 ? 外口v : 内口v) : 形の岸へ(R, qx, qy, qx, qy);
  if (q側 === 2) {
    if (筋 && q.v <= 外口v + 8) return 軸から(B.a, 真, 内口v);
    const p = 軸から(B.a, 渡u, 外口v);
    return 形を跨ぐか(R, qx, qy, p.x, p.y) ? 外を回る(R, qx, qy, p.x, p.y) || p : p;             // 橋の口まで、まず岸を回る
  }
  return 筋 && q.v >= 内口v - 8 ? 軸から(B.a, 真, 外口v) : 軸から(B.a, 渡u, 内口v);
}

/* castleMap.js 堀の持ち場 の、折れ線の輪ひとつぶん。undefined … この輪は関わらない（次の輪へ）、null … 席はそのまま、所 … 寄せた席 */
export function 形の持ち場(R, cdx, cdy, 半x, 半y, dx, dy) {
  const 席d = 輪の隔(R, dx, dy), 余 = 5;
  if (席d > R.幅) return undefined;
  const 席橋 = 席d > 0 && 橋の上(R, dx, dy);
  if (席橋) return null;
  const 隊d = 輪の隔(R, cdx, cdy);
  let 隊側 = 隊d <= 0 ? 0 : 隊d <= R.幅 ? 1 : 2;
  if (隊側 === 1 && !橋の上(R, cdx, cdy)) 隊側 = R.幅 - 隊d <= 隊d ? 2 : 0;
  if (隊側 === 2) {
    /* 隊のいる側の外の岸へ。岸から踏み込んだ深さの四割だけ、岸から離す */
    const e = 最寄り(R.形, dx, dy), D = R.内 + R.幅 + 余 + Math.min(60, R.幅 - 席d) * 0.4, x = e.x + e.nx * D, y = e.y + e.ny * D;
    if (輪の隔(R, x, y) > R.幅 && Math.hypot(x - dx, y - dy) < 150 && !形を跨ぐか(R, cdx, cdy, x, y)) return { x, y };
    /* 岸の向こう側に出てしまうなら、隊から席へ向かう線の上で、堀に入る手前まで */
    const L = Math.hypot(dx - cdx, dy - cdy), n = Math.max(1, Math.ceil(L / 6)); let px = cdx, py = cdy;
    for (let k = 1; k <= n; k++) { const ax = cdx + (dx - cdx) * k / n, ay = cdy + (dy - cdy) * k / n; if (輪の隔(R, ax, ay) <= R.幅 + 余) break; px = ax; py = ay; }
    return { x: px, y: py };
  }
  if (席d <= 0) return null;                                // 堀の内の席（隊も内か橋の上）
  let B = null, 近 = Infinity;
  for (const b of R.橋) { const p = 軸から(b.a, (b.u0 + b.u1) / 2, (b.v0 + b.v1) / 2), d = Math.hypot(p.x - cdx, p.y - cdy); if (d < 近) { 近 = d; B = b; } }
  if (B) {
    const 半 = Math.abs(B.a.ux) * (半x || 0) + Math.abs(B.a.uy) * (半y || 0), 寄 = 30 + 半 * 0.5, c = 軸へ(B.a, cdx, cdy);
    if (c.v > B.v0 - 320 && c.v < B.v1 + 320 && c.u >= B.u0 - 寄 && c.u <= B.u1 + 寄) {
      const s = 軸へ(B.a, dx, dy);
      if (s.v >= B.v0 - 0.5 && s.v <= B.v1 + 0.5 && Math.abs(s.u - (B.u0 + B.u1) / 2) < 420) {
        const 心 = (B.u0 + B.u1) / 2, 幅 = Math.max(4, (B.u1 - B.u0) / 2 - 余);
        return 軸から(B.a, 心 + clamp((s.u - c.u) * Math.min(1, 幅 / Math.max(幅, 半)), -幅, 幅), s.v);
      }
    }
  }
  /* ほかの堀の席は、隊へ寄せて、初めに堀を出た所で止める */
  const n = Math.max(1, Math.ceil(Math.hypot(cdx - dx, cdy - dy) / 6));
  for (let k = 1; k <= n; k++) { const px = dx + (cdx - dx) * k / n, py = dy + (cdy - dy) * k / n; if (!形の水か(R, px, py)) return { x: px, y: py }; }
  return { x: cdx, y: cdy };
}

/* castleMap.js 堀の岸へ の、折れ線の輪ひとつぶん（堀の中の所だけに呼ぶ） */
export function 形の岸へ(R, dx, dy, cdx, cdy) {
  const e = 最寄り(R.形, dx, dy), d = e.d - R.内, 側 = 形の側(R, cdx, cdy), 外へ = 側 === 2 || (側 === 1 && R.幅 - d <= d), D = 外へ ? R.内 + R.幅 + 8 : R.内 - 8;
  return { x: e.x + e.nx * D, y: e.y + e.ny * D };
}

/* 兵の絵のための寄せ（castleMap.js 堀の兵の所・堀から出す）。折 … 岸から離す割、広 … 脇へ広げる割、際 … 際からの隙 */
export function 形の兵の所(R, cx, cy, dx, dy, 際, 折, 広) {
  const d = 輪の隔(R, dx, dy), 側 = 形の側(R, cx, cy);
  if ((d <= -際 && 側 !== 2) || (d >= R.幅 + 際 && 側 !== 0) || (側 === 1 && !橋の上(R, cx, cy))) return null;
  if (d > -30 && d < R.幅 + 30 && 橋の上(R, dx, dy, 際)) return null;
  const e = 最寄り(R.形, dx, dy), 内へ = 側 === 2 ? Infinity : d + 際, 外へ = 側 === 0 ? Infinity : R.幅 + 際 - d;
  let B = null, 橋へ = Infinity, 橋u = 0, 橋v = 0;
  if (d > 0 && d <= R.幅) for (const b of R.橋) { const { u, v } = 軸へ(b.a, dx, dy); if (v < b.v0 - 8 || v > b.v1 + 8) continue; const 越 = Math.max(b.u0 + 際 - u, u - (b.u1 - 際)); if (越 < 橋へ) { 橋へ = 越; B = b; 橋u = u; 橋v = v; } }
  if (B && 橋へ < Math.min(内へ, 外へ)) {
    const 中 = (B.u1 - B.u0) / 2, 離 = Math.min(中, 際 + 折 * Math.min(14, 橋へ)), c = 軸へ(B.a, cx, cy), p = 軸から(B.a, 橋u < B.u0 + 中 ? B.u0 + 離 : B.u1 - 離, clamp(橋v + 広 * Math.min(20, 橋へ) * clamp((橋v - c.v) / 6, -1, 1), B.v0 - 8, B.v1 + 8));
    return [p.x, p.y];
  }
  const 外か = 外へ <= 内へ, 越 = 外か ? 外へ : 内へ; if (越 === Infinity) return null;
  const D = 外か ? R.内 + R.幅 + 際 + 折 * Math.min(14, 越) : R.内 - 際 - 折 * Math.min(14, 越), 横 = 広 * Math.min(20, 越) * clamp(((dx - cx) * -e.ny + (dy - cy) * e.nx) / 6, -1, 1);
  return [e.x + e.nx * D - e.ny * 横, e.y + e.ny * D + e.nx * 横];
}
export function 形から出す(R, dx, dy, 幅) {
  const e = 最寄り(R.形, dx, dy), d = e.d - R.内, 余 = 0.8; let 良 = d, 先 = [e.x + e.nx * (R.内 - 余), e.y + e.ny * (R.内 - 余)];
  if (R.幅 - d < 良) { 良 = R.幅 - d; const D = R.内 + R.幅 + 余; 先 = [e.x + e.nx * D, e.y + e.ny * D]; }
  for (const b of R.橋) { const { u, v } = 軸へ(b.a, dx, dy); if (v < b.v0 - 8 || v > b.v1 + 8) continue; const 越 = Math.max(b.u0 - u, u - b.u1); if (越 < 良) { 良 = 越; const p = 軸から(b.a, u < b.u0 ? b.u0 + 余 : b.u1 - 余, v); 先 = [p.x, p.y]; } }
  return 良 <= 幅 ? 先 : null;
}
