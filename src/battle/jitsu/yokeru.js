/* 兵が、家と木の幹をよけて歩く（絵だけ。盤の組の居場所は動かさない。battle/shinga.js が使う）。実際の土地の盤のためのもの。

   遊ぶ人の申し出：「今のところ、オブジェクトを通り抜けられるようになっていますね。木々や集落など、本来はリアルに通り抜けられないことによる制限を
   加えたかった」（二〇二六年十二月二十九日）。家をよける決まりは前からあった（sato.js 家をよける）が、盤を実際の土地に替えたとき、よける相手が
   元の村の一覧のままで、空になっていた。盤の足の落ち方（field.js 実の足）と合わせて、兵一人ずつにも家と幹を回らせる。

     家 … 軒の先まで塞ぐ（軒の下に立つと、立てた槍が屋根を突き抜けて見える）。当たれば壁に沿って歩き、角を回る。回る向きは、当たったところで
          行き先までの近いほうを選び、逆回りがはっきり近くなるまで替えない。壁の接した家は、まとめて一つの四角にする（くぼみに入り込んで迷わない）
     幹 … 幹と体の幅だけ塞ぐ。若木と藪は踏み分ける
     持ち場 … 家の中や幹の上に当たる持ち場は、いちばん近い壁の外（幹のわき）へ移す。どの壁かは兵ごとに覚え、少し近いだけでは替えない
     詰まり … 三秒のあいだ壁を離れられない者は、通り抜けさせる（抜けられない所に置き去りにしない）

   歩は盤の歩、刻は盤の秒。軒の出・体の幅・秒は、値は仮 */
const 升 = 16, 木の升 = 256, 木の小升 = 8, 小数 = 木の升 / 木の小升;
const 軒 = { 城: 1.6, 蔵: 1, 本堂: 3.5, 山門: 3.5, 鐘楼: 3.5, 庫裏: 3.5, 町家: 1.6 }, 並の軒 = 2.4, 体 = 0.5;      // 軒の先からあける幅
const 覚えの刻 = 0.4, 詰まりの刻 = 3, 面の替え幅 = 3, 回りの替え幅 = 6, 一足 = 8;

/* 四角は [x, y, c, s, a, b]。芯、向き (c, s)、向きに沿う半分 a、横の半分 b */
const 角ら = ([x, y, c, s, a, b]) => [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
/* 二つの四角のあいだの隙と、その向き（P から Q へ）。負なら重なっている */
const 隙 = (P, Q) => { const p = 角ら(P), q = 角ら(Q), 良 = { g: -1e9, nx: 1, ny: 0 }, f = (L, ax, ay) => { let lo = 1e9, hi = -1e9; for (const [x, y] of L) { const v = x * ax + y * ay; if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; }; for (const [, , c, s] of [P, Q]) for (const [ax, ay] of [[c, s], [-s, c]]) { const [a0, a1] = f(p, ax, ay), [b0, b1] = f(q, ax, ay); if (b0 - a1 > 良.g) { 良.g = b0 - a1; 良.nx = ax; 良.ny = ay; } if (a0 - b1 > 良.g) { 良.g = a0 - b1; 良.nx = -ax; 良.ny = -ay; } } return 良; };
/* 二つをまとめて覆う、いちばん小さい四角（どちらかの向きに合わせる） */
const 覆う = (P, Q) => { const 点 = [...角ら(P), ...角ら(Q)]; let 良 = null; for (const [, , c, s] of [P, Q]) { let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, y] of 点) { const u = x * c + y * s, v = -x * s + y * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const a = (u1 - u0) / 2, b = (v1 - v0) / 2, u = (u0 + u1) / 2, v = (v0 + v1) / 2; if (!良 || a * b < 良[4] * 良[5]) 良 = [u * c - v * s, u * s + v * c, c, s, a, b]; } return 良; };
/* 塞ぐ四角を作る。壁と壁のあいだが人の通れないほど狭い（通れる隙 に足りない）家は、まとめて一つにする（まとめた広さが、二つの広さの和の二.二倍まで）。
   通れる隙はあるが、軒どうしでは塞がる家は、向き合う側だけ軒の出を削って、軒の下を一人ずつ通れるようにする。角と角のあいだに塞がった
   くぼみが残ると、そこへ入った兵が抜けられないので、離れるまで削る */
const 通れる隙 = 2.2, 軒の底 = 0.35, 広げた = ({ 壁: [x, y, c, s, a, b], 出: [e0, e1, e2, e3] }) => { const u = (e0 - e2) / 2, v = (e1 - e3) / 2; return [x + u * c - v * s, y + u * s + v * c, c, s, a + (e0 + e2) / 2, b + (e1 + e3) / 2]; };
export function 家をまとめる(家ら) {
  const L = 家ら.map((h) => { const 出 = (軒[h.種] != null ? 軒[h.種] : 並の軒) + 体; return { 壁: [h.x, h.y, Math.cos(h.向 || 0), Math.sin(h.向 || 0), h.hw, h.hh], 出: [出, 出, 出, 出] }; });
  const 近い組 = (使う) => { const 升ら = new Map(), 鍵 = (x, y) => Math.floor(x / 64) * 100003 + Math.floor(y / 64); L.forEach((o, i) => { if (!o) return; const k = 鍵(o.壁[0], o.壁[1]); if (!升ら.has(k)) 升ら.set(k, []); 升ら.get(k).push(i); }); L.forEach((o, i) => { if (!o) return; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of 升ら.get(鍵(o.壁[0] + a * 64, o.壁[1] + b * 64)) || []) if (j > i) 使う(i, j, 隙(o.壁, L[j].壁)); }); };
  for (let 回 = 0; 回 < 4; 回++) {
    const 組 = []; 近い組((i, j, 間) => { if (間.g >= 通れる隙) return; const P = L[i].壁, Q = L[j].壁, m = 覆う(P, Q), r = m[4] * m[5] / (P[4] * P[5] + Q[4] * Q[5]); if (r < 2.2) 組.push([r, i, j, m]); });
    if (!組.length) break; 組.sort((a, b) => a[0] - b[0]); const 済 = new Set(); for (const [, i, j, m] of 組) { if (済.has(i) || 済.has(j)) continue; 済.add(i); 済.add(j); const 出 = Math.max(L[i].出[0], L[j].出[0]); L[i] = { 壁: m, 出: [出, 出, 出, 出] }; L[j] = null; }
  }
  /* 向き (x, y) に向く側（その向きの成分のある側のうち、出の大きいほうから削る）を δ だけ削る */
  const 削る = (o, x, y, δ) => { const u = x * o.壁[2] + y * o.壁[3], v = -x * o.壁[3] + y * o.壁[2], ら = [[u > 0 ? 0 : 2, Math.abs(u)], [v > 0 ? 1 : 3, Math.abs(v)]].sort((a, b) => b[1] - a[1]); for (const [k, c] of ら) { if (δ <= 0 || c < 0.12) break; const 余 = Math.max(0, o.出[k] - 軒の底), 引 = Math.min(余, δ / c); o.出[k] -= 引; δ -= 引 * c; } };
  近い組((i, j, { g }) => { if (g < 通れる隙 || g > 12) return; for (let 度 = 0; 度 < 6; 度++) { const 間 = 隙(広げた(L[i]), 広げた(L[j])); if (間.g > 0.1) break; const δ = (0.14 - 間.g) / 2; 削る(L[i], 間.nx, 間.ny, δ); 削る(L[j], -間.nx, -間.ny, δ); } });
  return L.filter(Boolean).map(広げた);
}

const 控え = new WeakMap();
/* 盤 場（michiba.js・ba.js）の、家と幹をよける手。塞ぐものを … 家のほかに塞ぐ四角（{x, y, hw, hh, 向, 種}。城の内の建物など）の並びを返す手。初めの一度だけ呼ぶ */
export function よける手(場, 塞ぐものを = null) {
  let 手 = 控え.get(場); if (!手) { 手 = 手を作る(場, 場.実, 塞ぐものを && 塞ぐものを(場)); 控え.set(場, 手); } return 手.支度();
}
function 手を作る(場, 実, 塞ぐもの) {
  const 箱 = 家をまとめる([...(実.家 || []), ...(塞ぐもの || [])]), n家 = 箱.length, H = new Float64Array(n家 * 6); 箱.forEach((o, i) => H.set(o, i * 6));
  const gw = Math.ceil(実.FW / 升) + 1, gh = Math.ceil(実.FH / 升) + 1, 始 = new Int32Array(gw * gh + 1), 升番 = (x, y) => { const i = (x / 升) | 0, j = (y / 升) | 0; return x < 0 || y < 0 || i >= gw || j >= gh ? -1 : j * gw + i; };
  const 覆い = (k, 使う) => { const o = k * 6, a = H[o + 4], b = H[o + 5], c = Math.abs(H[o + 2]), s = Math.abs(H[o + 3]), ex = c * a + s * b + 一足 + 1, ey = s * a + c * b + 一足 + 1; for (let j = Math.max(0, Math.floor((H[o + 1] - ey) / 升)); j <= Math.min(gh - 1, Math.floor((H[o + 1] + ey) / 升)); j++) for (let i = Math.max(0, Math.floor((H[o] - ex) / 升)); i <= Math.min(gw - 1, Math.floor((H[o] + ex) / 升)); i++) 使う(j * gw + i); };
  for (let k = 0; k < n家; k++) 覆い(k, (c) => 始[c + 1]++); for (let c = 0; c < gw * gh; c++) 始[c + 1] += 始[c];
  const 並 = new Int32Array(始[gw * gh]), 筆 = 始.slice(); for (let k = 0; k < n家; k++) 覆い(k, (c) => { 並[筆[c]++] = k; });

  /* 幹。量った盤（chikei_jitsu.js）の木の升を、入った所から順に、八歩の小升へ分けて控える */
  const tw = Math.ceil(実.FW / 木の升), th = Math.ceil(実.FH / 木の升), 林 = new Array(tw * th); let 木表 = null, 木の元 = null;
  const 林を = (x, y) => {
    const 盤 = 木の元; if (!盤 || x < 0 || y < 0) return null;
    const i = (x / 木の升) | 0, j = (y / 木の升) | 0; if (i >= tw || j >= th) return null; const k = j * tw + i; let L = 林[k]; if (L !== undefined) return L;
    const c = 木表.get(k); if (!c) return (林[k] = null); const v = 盤.木v, x0 = i * 木の升, y0 = j * 木の升, 幹 = [], 頭 = new Uint16Array(小数 * 小数 + 1), 入 = [];
    for (let m = c.始 * 8, 末 = m + c.数 * 8; m < 末; m += 8) { if (v[m + 4] % 8 === 6) continue; const X = v[m], Y = v[m + 2], r = 1.15 + Math.min(1, v[m + 3] * 0.032); if (家の内(X, Y, r)) continue; 幹.push(X, Y, r); const q = 幹.length / 3 - 1; for (let b = Math.max(0, Math.floor((Y - r - y0) / 木の小升)); b <= Math.min(小数 - 1, Math.floor((Y + r - y0) / 木の小升)); b++) for (let a = Math.max(0, Math.floor((X - r - x0) / 木の小升)); a <= Math.min(小数 - 1, Math.floor((X + r - x0) / 木の小升)); a++) { 入.push(b * 小数 + a, q); 頭[b * 小数 + a + 1]++; } }
    if (!幹.length) return (林[k] = null); for (let q = 0; q < 小数 * 小数; q++) 頭[q + 1] += 頭[q]; const 並び = new Uint16Array(入.length / 2), 筆 = 頭.slice(); for (let q = 0; q < 入.length; q += 2) 並び[筆[入[q]]++] = 入[q + 1];
    return (林[k] = { x0, y0, 幹: new Float32Array(幹), 頭, 並: 並び });
  };
  /* (x, y) に体のかかる幹の番（林 L の中の）。無ければ −1 */
  const 幹に = (L, x, y) => { const q = (((y - L.y0) / 木の小升) | 0) * 小数 + (((x - L.x0) / 木の小升) | 0); for (let i = L.頭[q], 末 = L.頭[q + 1]; i < 末; i++) { const k = L.並[i] * 3, dx = x - L.幹[k], dy = y - L.幹[k + 1], r = L.幹[k + 2]; if (dx * dx + dy * dy < r * r) return k; } return -1; };
  /* (x, y) を中に含む家の番（余 … 四角を広げる幅）。無ければ −1 */
  const 家の番 = (x, y, 余 = 0) => { const c = 升番(x, y); if (c < 0) return -1; for (let i = 始[c], 末 = 始[c + 1]; i < 末; i++) { const o = 並[i] * 6, dx = x - H[o], dy = y - H[o + 1], u = dx * H[o + 2] + dy * H[o + 3], v = -dx * H[o + 3] + dy * H[o + 2]; if (Math.abs(u) < H[o + 4] + 余 && Math.abs(v) < H[o + 5] + 余) return 並[i]; } return -1; }, 家の内 = (x, y, 余 = 0) => 家の番(x, y, 余) >= 0;

  /* 八歩の升ごとの印。一 … 家の四角から一足のうち、二 … 幹から一足のうち。何も無い野を歩む兵は、ここを一度見るだけで済む（一万八千人の戦で、兵を進める
     手間が一コマに二ミリ秒ほど増えていたのを抑える）。幹は、量った盤（chikei_jitsu.js）が届いたときに付ける */
  const 細 = 8, fw = Math.ceil(実.FW / 細) + 1, fh = Math.ceil(実.FH / 細) + 1, 印ら = new Uint8Array(fw * fh);
  for (let k = 0; k < n家; k++) {
    const o = k * 6, C = H[o + 2], S = H[o + 3], a = H[o + 4] + 一足 + 6, b = H[o + 5] + 一足 + 6, ex = Math.abs(C) * a + Math.abs(S) * b, ey = Math.abs(S) * a + Math.abs(C) * b;
    for (let j = Math.max(0, Math.floor((H[o + 1] - ey) / 細)); j <= Math.min(fh - 1, Math.floor((H[o + 1] + ey) / 細)); j++) for (let i = Math.max(0, Math.floor((H[o] - ex) / 細)); i <= Math.min(fw - 1, Math.floor((H[o] + ex) / 細)); i++) {
      const dx = (i + 0.5) * 細 - H[o], dy = (j + 0.5) * 細 - H[o + 1]; if (Math.abs(dx * C + dy * S) < a && Math.abs(-dx * S + dy * C) < b) 印ら[j * fw + i] |= 1;
    }
  }
  const 幹の印を付ける = (盤) => {
    木の元 = 盤; 木表 = new Map(); for (const c of 盤.木升) if (c.x > 0 && c.y > 0 && c.x < tw * 木の升 && c.y < th * 木の升) 木表.set(Math.floor(c.y / 木の升) * tw + Math.floor(c.x / 木の升), c); 林.fill(undefined);
    for (let q = 0; q < 印ら.length; q++) 印ら[q] &= 1; const v = 盤.木v, 広 = 一足 / 2 + 2.2;
    for (const c of 木表.values()) for (let m = c.始 * 8, 末 = m + c.数 * 8; m < 末; m += 8) {
      if (v[m + 4] % 8 === 6) continue; const X = v[m], Y = v[m + 2];
      for (let j = Math.max(0, ((Y - 広) / 細) | 0), je = Math.min(fh - 1, ((Y + 広) / 細) | 0); j <= je; j++) for (let i = Math.max(0, ((X - 広) / 細) | 0), ie = Math.min(fw - 1, ((X + 広) / 細) | 0); i <= ie; i++) 印ら[j * fw + i] |= 2;
    }
  };
  const 近く = (x, y) => (x < 0 || y < 0 || x > 実.FW || y > 実.FH ? 0 : 印ら[((y / 細) | 0) * fw + ((x / 細) | 0)]);
  /* 一コマに一度、使う前に呼ぶ（木は、野の絵の支度が済んだところで届く） */
  const 支度 = () => { const 盤 = 場.量った盤; if (盤 && 木の元 !== 盤) 幹の印を付ける(盤); return 出入; };

  const 出 = { x: 0, y: 0 };
  /* 面の番は、〇 向きの先（＋u）、一 ＋v、二 −u、三 −v。角 k は、面 k と面 k＋一のあいだ */
  const 角u = [1, -1, -1, 1], 角v = [1, 1, -1, -1];
  /* 面 f から、向き d（一 … 番の増えるほう、−一 … 減るほう）へ角を回って行き先 (qu, qv) まで行く長さ */
  const 回りの長さ = (pu, pv, qu, qv, a, b, f, d) => { let k = d > 0 ? f : (f + 3) & 3, u = 角u[k] * a, v = 角v[k] * b, L = Math.abs(pu - u) + Math.abs(pv - v); for (let n = 0; n < 3; n++) { if (!((qu - u) * 角u[k] < 0 && (qv - v) * 角v[k] < 0)) break; k = (k + d + 4) & 3; const u2 = 角u[k] * a, v2 = 角v[k] * b; L += Math.abs(u2 - u) + Math.abs(v2 - v); u = u2; v = v2; } return L + Math.sqrt((qu - u) ** 2 + (qv - v) ** 2); };
  /* 覚え M … 兵ごとの { 回: Int8Array, 回刻: Float32Array, 当初: Float32Array }。出 を (mx, my) だけ動かす */
  const 家を歩む = (mx, my, tx, ty, M, n, 今) => {
    let vx = mx, vy = my, 余り = 0;
    for (let 度 = 0; 度 < 6; 度++) {
      const l = Math.sqrt(vx * vx + vy * vy); if (l < 1e-4) return; const c = 升番(出.x, 出.y); if (c < 0) { 出.x += vx; 出.y += vy; return; }
      let 早 = 1, 当 = -1, 面 = 0;
      for (let i = 始[c], 末 = 始[c + 1]; i < 末; i++) {
        const o = 並[i] * 6, C = H[o + 2], S = H[o + 3], a = H[o + 4], b = H[o + 5], dx = 出.x - H[o], dy = 出.y - H[o + 1], pu = dx * C + dy * S, pv = -dx * S + dy * C, wu = vx * C + vy * S, wv = -vx * S + vy * C;
        if (pu > -a && pu < a && pv > -b && pv < b) {                 // 中にいる者は、いちばん近い壁から歩いて出る
          const eu = a - Math.abs(pu), ev = b - Math.abs(pv), 足 = Math.max(l, 0.3); let u = pu, v = pv; if (eu < ev) u = pu >= 0 ? Math.min(a + 0.02, pu + 足) : Math.max(-a - 0.02, pu - 足); else v = pv >= 0 ? Math.min(b + 0.02, pv + 足) : Math.max(-b - 0.02, pv - 足);
          出.x = H[o] + u * C - v * S; 出.y = H[o + 1] + u * S + v * C; return;
        }
        let t0 = 0, t1 = 早, f = -1;
        if (Math.abs(wu) < 1e-9) { if (pu <= -a || pu >= a) continue; } else { const p = (-a - pu) / wu, q = (a - pu) / wu, 入 = Math.min(p, q), 抜 = Math.max(p, q); if (入 > t0) { t0 = 入; f = wu > 0 ? 2 : 0; } if (抜 < t1) t1 = 抜; if (t0 >= t1) continue; }
        if (Math.abs(wv) < 1e-9) { if (pv <= -b || pv >= b) continue; } else { const p = (-b - pv) / wv, q = (b - pv) / wv, 入 = Math.min(p, q), 抜 = Math.max(p, q); if (入 > t0) { t0 = 入; f = wv > 0 ? 3 : 1; } if (抜 < t1) t1 = 抜; if (t0 >= t1) continue; }
        if (f >= 0 && t0 < 早) { 早 = t0; 当 = 並[i]; 面 = f; }
      }
      if (当 < 0) { 出.x += vx; 出.y += vy; if (余り <= 0.02) return; const gx = tx - 出.x, gy = ty - 出.y, g = Math.sqrt(gx * gx + gy * gy); if (g < 1e-3) return; const k = Math.min(1, 余り / g); vx = gx * k; vy = gy * k; 余り = 0; continue; }
      const o = 当 * 6, C = H[o + 2], S = H[o + 3], a = H[o + 4], b = H[o + 5], 横 = 面 & 1, 符 = 面 < 2 ? 1 : -1;
      let dx = 出.x + vx * 早 - H[o], dy = 出.y + vy * 早 - H[o + 1], pu = dx * C + dy * S, pv = -dx * S + dy * C; if (横) pv = 符 * (b + 0.02); else pu = 符 * (a + 0.02);
      出.x = H[o] + pu * C - pv * S; 出.y = H[o + 1] + pu * S + pv * C;
      const gx = tx - H[o], gy = ty - H[o + 1], qu = gx * C + gy * S, qv = -gx * S + gy * C, 残 = (1 - 早) * l + 余り; 余り = 0;
      if (横 ? qv * 符 >= b - 0.1 : qu * 符 >= a - 0.1) {                // 行き先が同じ面の前にある。壁に沿うぶんだけ動く
        const w = 横 ? (vx * C + vy * S) * (1 - 早) : (-vx * S + vy * C) * (1 - 早); if (横) { vx = w * C; vy = w * S; } else { vx = -w * S; vy = w * C; } continue;
      }
      { const 新 = 今 - M.回刻[n] > 覚えの刻 || !M.回[n], 差 = 回りの長さ(pu, pv, qu, qv, a, b, 面, 1) - 回りの長さ(pu, pv, qu, qv, a, b, 面, -1);      // 差 … 番の増えるほうへ回るのが、どれだけ遠いか
        if (新) { M.回[n] = Math.abs(差) < 1.5 ? (n & 1 ? 1 : -1) : 差 < 0 ? 1 : -1; M.当初[n] = 今; } else if (M.回[n] * 差 > 回りの替え幅) M.回[n] = -M.回[n]; }
      M.回刻[n] = 今; M.末 = 今; if (今 - M.当初[n] > 詰まりの刻) { M.回[n] = 2; 出.x += vx * (1 - 早); 出.y += vy * (1 - 早); return; }
      /* 面に沿う向き。＋u の面なら番の増えるほうは ＋v、＋v の面なら −u、−u の面なら −v、−v の面なら ＋u */
      const d = M.回[n]; let 横2 = 横, 沿 = 横 ? -符 * d : 符 * d, 角まで = 横 ? a - pu * 沿 : b - pv * 沿;
      if (角まで < 0.1) {                                              // もう角にいる。次の面へ回り、その壁に沿って進む（行き先へ真っすぐ向き直ると、同じ角へ戻され続ける）
        const 次 = (面 + d + 4) & 3, 符2 = 次 < 2 ? 1 : -1; 横2 = 次 & 1; if (横2) { pv = 符2 * (b + 0.02); 沿 = -符2 * d; pu = -沿 * a; 角まで = 2 * a; } else { pu = 符2 * (a + 0.02); 沿 = 符2 * d; pv = -沿 * b; 角まで = 2 * b; }
        出.x = H[o] + pu * C - pv * S; 出.y = H[o + 1] + pu * S + pv * C;
      }
      const 行 = Math.min(残, 角まで + 0.03); 余り = 残 - 行;
      if (横2) { vx = 沿 * 行 * C; vy = 沿 * 行 * S; } else { vx = -沿 * 行 * S; vy = 沿 * 行 * C; }
    }
  };
  /* 兵 n が (x, y) から (mx, my) だけ動く。行き先は (tx, ty)。家と幹をよけた先を 出 に置き、動きが変われば true */
  const 歩む = (x, y, mx, my, tx, ty, M, n, 今) => {
    const nx = x + mx, ny = y + my, 印 = 近く(x, y) | 近く(nx, ny); if (!印) return false; const 家あり = !!(印 & 1), L = 印 & 2 ? 林を(nx, ny) : null; if (!家あり && !L) return false; 出.x = x; 出.y = y;
    if (M.回[n] === 2) { if (家の内(x, y) || 家の内(nx, ny)) { 出.x = nx; 出.y = ny; return false; } M.回[n] = 0; }
    if (家あり) { const l = Math.sqrt(mx * mx + my * my), 段 = Math.min(12, Math.ceil(l / 一足)) || 1; for (let k = 0; k < 段; k++) 家を歩む(mx / 段, my / 段, tx, ty, M, n, 今); } else { 出.x = nx; 出.y = ny; }
    if (L) { const k = 幹に(L, 出.x, 出.y); if (k >= 0) {
      const X = L.幹[k], Y = L.幹[k + 1], r = L.幹[k + 2] + 0.01, l = Math.min(r, Math.sqrt(mx * mx + my * my)); let ax = x - X, ay = y - Y, g = Math.sqrt(ax * ax + ay * ay); if (g < 0.05) { ax = n & 1 ? 1 : -1; ay = 0; g = 1; }
      ax /= g; ay /= g; const 沿 = -ay * mx + ax * my, 向 = Math.abs(沿) < 0.04 * l ? (n & 1 ? 1 : -1) : 沿 > 0 ? 1 : -1, 角 = 向 * Math.min(1.2, l / r), C = Math.cos(角), S = Math.sin(角), px = X + (ax * C - ay * S) * r, py = Y + (ax * S + ay * C) * r;
      if (!家の内(px, py)) { 出.x = px; 出.y = py; } } }
    return 出.x !== nx || 出.y !== ny;
  };
  /* 持ち場 (x, y) が家の中や幹の上なら、外の所を 出 に置いて true。面 … 兵ごとの、どの壁の外に立つかの覚え（Int8Array。〇 は無し）。
     (兵x, 兵y) … 兵のいまの所。幹のまん中に近い持ち場は、兵のいる側へ外す */
  const 持ち場 = (x, y, 面, n, 兵x = x, 兵y = y) => {
    const 印 = 近く(x, y); if (!印) { if (面 && 面[n]) 面[n] = 0; return false; }
    let 変 = false; 出.x = x; 出.y = y; let k = 印 & 1 ? 家の番(x, y) : -1;
    if (k < 0) { if (面) 面[n] = 0; } else for (let 度 = 0; k >= 0 && 度 < 3; 度++) {
      const o = k * 6, C = H[o + 2], S = H[o + 3], a = H[o + 4], b = H[o + 5], dx = 出.x - H[o], dy = 出.y - H[o + 1]; let u = dx * C + dy * S, v = -dx * S + dy * C; const 隔 = [a - u, b - v, a + u, b + v]; let f = 0; for (let i = 1; i < 4; i++) if (隔[i] < 隔[f]) f = i;
      if (面 && 度 === 0) { const 前 = 面[n] - 1; if (前 >= 0 && 隔[前] - 隔[f] < 面の替え幅) f = 前; 面[n] = f + 1; }
      /* 奥の持ち場ほど、壁から離れて立つ（同じ所へ重ならない） */
      const 外へ = 0.1 + 隔[f] * 0.6; if (f === 0) u = a + 外へ; else if (f === 1) v = b + 外へ; else if (f === 2) u = -a - 外へ; else v = -b - 外へ;
      出.x = H[o] + u * C - v * S; 出.y = H[o + 1] + u * S + v * C; 変 = true; k = 家の番(出.x, 出.y);
    }
    const L = 林を(出.x, 出.y); if (L) { const q = 幹に(L, 出.x, 出.y); if (q >= 0) { const X = L.幹[q], Y = L.幹[q + 1], r = L.幹[q + 2] + 0.12; const hx = 兵x - X, hy = 兵y - Y, hg = Math.sqrt(hx * hx + hy * hy) + 1e-6; let ax = 出.x - X + hx / hg * 0.4, ay = 出.y - Y + hy / hg * 0.4, g = Math.sqrt(ax * ax + ay * ay); if (g < 0.02) { ax = hx + 0.01; ay = hy; g = Math.sqrt(ax * ax + ay * ay); } 出.x = X + ax / g * r; 出.y = Y + ay / g * r; 変 = true; } }
    return 変;
  };
  /* 押し合いなどで家の中へ入った者を、いちばん近い壁の外へ出す（出 に置いて true） */
  const 家から出す = (x, y) => { if (!(近く(x, y) & 1)) return false; const k = 家の番(x, y); if (k < 0) return false; const o = k * 6, C = H[o + 2], S = H[o + 3], a = H[o + 4], b = H[o + 5], dx = x - H[o], dy = y - H[o + 1]; let u = dx * C + dy * S, v = -dx * S + dy * C; if (a - Math.abs(u) < b - Math.abs(v)) u = u >= 0 ? a + 0.02 : -a - 0.02; else v = v >= 0 ? b + 0.02 : -b - 0.02; 出.x = H[o] + u * C - v * S; 出.y = H[o + 1] + u * S + v * C; return true; };
  const 出入 = { 出, 歩む, 持ち場, 家から出す, 家の内, 箱, 近く, 印ら, 印幅: fw, 支度, 幹か: (x, y) => { 支度(); const L = 林を(x, y); return !!L && 幹に(L, x, y) >= 0; } };
  return 出入;
}
/* 兵の数だけの覚え */
export const よけの覚え = (数) => ({ 末: -99, 回: new Int8Array(数), 回刻: new Float32Array(数).fill(-99), 当初: new Float32Array(数).fill(-99), 面: new Int8Array(数) });
export const よけの席を移す = (M, i, j) => { M.回[i] = M.回[j]; M.回刻[i] = M.回刻[j]; M.当初[i] = M.当初[j]; M.面[i] = M.面[j]; };
