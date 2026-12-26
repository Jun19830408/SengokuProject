/* 数の並びを小さく詰める。二つに一つを選ぶ符号（範囲符号）に、まわりの数から立てた見込みを添える。
   詰めるとき（moto.cjs）と解くとき（jitsu.js、試しページの中）で、見込みの立て方を同じ関数で通す。
     高を通す … 地の高さの並び。左・上・左上などから六通りの見込みを立て、近くで当たっている見込みほど重く見る
     印を通す … 有る無しの並び（森か否か）。まわりの十の升を手がかりにする
   どちらも、値の置き場 V を渡す。詰めるときは V を読み、解くときは V へ書く。済[i] が真の升は、もう知れている値として扱い、符号にしない */
const 札 = (n) => new Uint16Array(n * 2).fill(32768);
/* 一つの手がかりにつき、早く覚える見込みと遅く覚える見込みの二つを持ち、その平均を使う */
const 見込 = (P, i) => { const p = (P[i * 2] + P[i * 2 + 1]) >>> 1; return p < 64 ? 64 : p > 65472 ? 65472 : p; };
const 覚える = (P, i, b) => { const k = i * 2; if (b) { P[k] -= P[k] >>> 4; P[k + 1] -= P[k + 1] >>> 7; } else { P[k] += (65535 - P[k]) >>> 4; P[k + 1] += (65535 - P[k + 1]) >>> 7; } };

export const 読み手 = (B) => { let k = 5, 値 = ((B[1] << 24) | (B[2] << 16) | (B[3] << 8) | B[4]) >>> 0, 幅 = 0xffffffff;
  return { 解く: true, 符(P, i) { const 界 = (幅 >>> 16) * 見込(P, i); let b = 0; if (値 < 界) 幅 = 界; else { b = 1; 値 -= 界; 幅 -= 界; } 覚える(P, i, b); while (幅 < 16777216) { 幅 = (幅 * 256) >>> 0; 値 = ((値 << 8) | (B[k++] || 0)) >>> 0; } return b; } }; };

export const 書き手 = () => { let 低 = 0, 幅 = 0xffffffff, 控 = 0, 数 = 1; const 出 = [];
  const 送る = () => { const l = 低 % 4294967296, 繰 = 低 >= 4294967296 ? 1 : 0; if (l < 0xff000000 || 繰) { let c = 控; do { 出.push((c + 繰) & 255); c = 255; } while (--数); 控 = Math.floor(l / 16777216); } 数++; 低 = (l % 16777216) * 256; };
  return { 解く: false, 符(P, i, b) { const 界 = (幅 >>> 16) * 見込(P, i); if (b) { 低 += 界; 幅 -= 界; } else 幅 = 界; 覚える(P, i, b); while (幅 < 16777216) { 幅 *= 256; 送る(); } return b; }, 閉じる() { for (let i = 0; i < 5; i++) 送る(); return Uint8Array.from(出); } }; };

export function 高を通す(手, w, h, V, 済 = null) {
  const K = 6, 誤 = Array.from({ length: K }, () => [new Float64Array(w + 2), new Float64Array(w + 2)]), 残 = [new Int32Array(w + 2), new Int32Array(w + 2)], 段 = 12, 零 = 札(段), 符 = 札(9), 大 = 札(段 * 24), 余 = 札(40), p = new Float64Array(K);
  /* 見込みとの差の書き方 … 零か、正負、大きさ（一つずつ数える。二十四を超えたら桁で書く） */
  for (let j = 0; j < h; j++) { const 今 = j & 1, 前 = 1 - 今; for (let i = 0; i < w; i++) { const o = j * w + i;
    const L = i ? V[o - 1] : j ? V[o - w] : 0, N = j ? V[o - w] : L, NW = i && j ? V[o - w - 1] : j ? N : L, NE = j && i < w - 1 ? V[o - w + 1] : N, LL = i > 1 ? V[o - 2] : L, NN = j > 1 ? V[o - 2 * w] : N;
    p[0] = L; p[1] = N; p[2] = L + N - NW; p[3] = L + NE - N; p[4] = 2 * N - NN; p[5] = 2 * L - LL;
    let 和 = 0, 重 = 0; for (let k = 0; k < K; k++) { const e = 誤[k], s = 1 + e[今][i] * 2 + e[前][i + 1] * 2 + e[前][i] + e[前][i + 2], q = 1 / (s * s); 和 += p[k] * q; 重 += q; }
    const 見 = Math.floor(和 / 重 + 0.5), r = 残, 荒 = Math.abs(r[今][i]) * 2 + Math.abs(r[前][i + 1]) * 2 + Math.abs(r[前][i]) + Math.abs(r[前][i + 2]), c = 荒 < 1 ? 0 : 荒 < 2 ? 1 : 荒 < 4 ? 2 : 荒 < 6 ? 3 : 荒 < 9 ? 4 : 荒 < 13 ? 5 : 荒 < 18 ? 6 : 荒 < 25 ? 7 : 荒 < 35 ? 8 : 荒 < 50 ? 9 : 荒 < 80 ? 10 : 11;
    let 差; if (済 && 済[o]) 差 = V[o] - 見; else { 差 = 手.解く ? 0 : V[o] - 見; const 有 = 手.符(零, c, 差 ? 1 : 0); if (有) { const s = 手.符(符, (Math.sign(r[今][i]) + 1) * 3 + Math.sign(r[前][i + 1]) + 1, 差 < 0 ? 1 : 0), m = Math.abs(差) - 1; let n = 0; while (n < 24 && 手.符(大, c * 24 + n, m > n ? 1 : 0)) n++;
        if (n === 24) { const t = m - 24 + 1; let 桁 = 0; while (手.符(余, Math.min(桁, 15), !手.解く && t >> (桁 + 1) ? 1 : 0)) 桁++; let u = 1; for (let g = 桁 - 1; g >= 0; g--) u = u * 2 + 手.符(余, 16 + g, (t >> g) & 1); n = 24 + u - 1; }
        差 = s ? -(n + 1) : n + 1; } else 差 = 0; if (手.解く) V[o] = 見 + 差; }
    r[今][i + 1] = 差; for (let k = 0; k < K; k++) 誤[k][今][i + 1] = Math.abs(V[o] - p[k]); }
    for (let k = 0; k < K; k++) 誤[k][前].fill(0); 残[前].fill(0); }
  return V; }

export function 印を通す(手, w, h, V, 済 = null) { const P = 札(1024), 引 = (i, j) => (i < 0 || j < 0 || i >= w ? 0 : V[j * w + i]); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; if (済 && 済[o]) continue;
  const c = 引(i - 1, j) | 引(i - 2, j) << 1 | 引(i, j - 1) << 2 | 引(i - 1, j - 1) << 3 | 引(i + 1, j - 1) << 4 | 引(i + 2, j - 1) << 5 | 引(i - 2, j - 1) << 6 | 引(i, j - 2) << 7 | 引(i - 1, j - 2) << 8 | 引(i + 1, j - 2) << 9, b = 手.符(P, c, V[o]); if (手.解く) V[o] = b; } return V; }

/* 地形の元（moto/<名>.json）の層を、細かいほうから順に通す。標高は 板（盤の内）→ 近 → 遠、森は 林 → 林近 → 林遠。
   外の層のうち、内の層に入っている升は符号にせず、内の層のいちばん近い升から写す。値 … 詰めるときの数の並び（解くときは null）。
   頭 の印のある層は、前の層から写さず、そこから新しく通す（海と湖の層 水 → 水近 → 水遠。街道ごとの戦場にだけある） */
export function 層を通す(手, 元, 値) { const 出 = []; 元.層.forEach((L, k) => { const V = 値 ? 値[k].slice() : L.林 ? new Uint8Array(L.w * L.h) : new Int16Array(L.w * L.h), i0 = k && !L.頭 && !元.層[k - 1].林 === !L.林 ? k - 1 : -1; let 済 = null;
  if (i0 >= 0) { const I = 元.層[i0], U = 出[i0]; 済 = new Uint8Array(L.w * L.h); for (let j = 0; j < L.h; j++) for (let i = 0; i < L.w; i++) { const a = Math.floor((i * L.s - L.余 + I.余) / I.s + 0.5), b = Math.floor((j * L.s - L.余 + I.余) / I.s + 0.5); if (a >= 0 && b >= 0 && a < I.w && b < I.h) { const v = U[b * I.w + a]; V[j * L.w + i] = L.林 ? v : Math.floor(v * I.刻 / L.刻 + 0.5); 済[j * L.w + i] = 1; } } }
  (L.林 ? 印を通す : 高を通す)(手, L.w, L.h, V, 済); 出.push(V); }); return 出; }
