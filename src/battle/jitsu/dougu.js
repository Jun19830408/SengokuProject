/* 城門の扉（傷み・揺れ・倒れ込み）、崩れていく枡形の塀、攻城の道具（破城槌・竹束・井楼）と、飛ぶ木っ端を描く。
   有り様（どこに在り、どう動いているか）は kougu.js が決め、ここは形と塗りだけを受け持つ。

   遊ぶ人の申し出：「城攻めのときに城門を破壊するような表現がほしいですね。特に攻撃側には破城槌や竹束、井楼などの道具を
   持っていますので、これも見た目にも反映させたいです。」

   描き方。形（型）は一度だけ組み、一つずつの所・向き・傾き・動きは十六の数の並びで渡して、同じ型をまとめて描く。扉の割れは、
   板ごとに折れる順と所を決めておき、傷みの割につれて穴を広げる（面の側で抜く。形は箱のまま）。

   型の頂は十三の数（所3・向き3・色3・材1・部3）。型の中の座標は、x … 横、y … 高さ、z … 前。
     部の一番目 … 〇 動かない、一 槌の丸太（前後に動く）、二 車（軸のまわりに回る。二番目と三番目が軸の高さと前後）、
                 三 崩れる塀（端数が倒れ始めの遅れ、二番目が足の高さ、三番目が倒れる向き。出入り には、門が破れてからの刻を渡す）、四 丸太を吊る縄（二番目の高さで丸太と共に動き、三番目の高さで動かない）
   並びの十六 … 所（x・高さ・y）と向き、縦横の倍（x・y・z）と前への傾き、横への傾き・出入り・車の回り・傷み、種・明るさ・見せる高さの限り・空き

   寸法は歩（人の丈 五.四歩）。形も色も仮。破城槌の形は、戦国の頃の図を確かめられておらず、推し量って作ったもの */
import { clamp } from "./gl.js";
import { 組み手, 扉材, 古板, 柱色, 枡形を積む } from "./shiroe.js";
import { 扉の行く末, 扉の乱れ, 間の傷, 扉の揺れ, 崩れの間, 崩れ, 塀の節, 屑の所, 楼の寸, 槌の寄せ } from "../kougu.js";
import { 動時 } from "../rittai_fuda.js";

const 竹材 = 13, 白木材 = 14, 竹 = [0.330, 0.315, 0.120], 青竹 = [0.225, 0.290, 0.085], 縄 = [0.36, 0.28, 0.15], 鉄 = [0.070, 0.072, 0.078], 新木 = [0.40, 0.295, 0.170], 槌木 = [0.31, 0.225, 0.130], 濡れ板 = [0.205, 0.165, 0.120], 白木 = [0.52, 0.39, 0.225], 扉色 = [0.255, 0.168, 0.096];
const 引 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], 外積 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], 単 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/* ---- 型を組む手 ---- */
/* 部 … 頂ごとの部。数の三つか、所から決める関数 */
const 型を組む = (書く) => { const K = 組み手(8000), 出 = []; let 前 = 0; const 締め = (部) => { const v = K.覗く(); for (; 前 < v.length; 前 += 10) { for (let i = 0; i < 10; i++) 出.push(v[前 + i]); const d = typeof 部 === "function" ? 部([v[前], v[前 + 1], v[前 + 2]]) : 部; 出.push(d[0], d[1], d[2]); } }; 書く(K, 締め); 締め([0, 0, 0]); return new Float32Array(出); };
/* 角材。二つの所を結ぶ。r … 半分の太さ */
const 棒 = (K, A, B, r, 色, 材 = 3, 蓋 = false) => { const d = 単(引(B, A)), s = 単(外積(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), t = 外積(s, d), q = (P, a, b) => [P[0] + (s[0] * a + t[0] * b) * r, P[1] + (s[1] * a + t[1] * b) * r, P[2] + (s[2] * a + t[2] * b) * r];
  for (const [a0, b0, a1, b1, a, b] of [[-1, -1, 1, -1, 0, -1], [1, -1, 1, 1, 1, 0], [1, 1, -1, 1, 0, 1], [-1, 1, -1, -1, -1, 0]]) K.面([q(A, a0, b0), q(A, a1, b1), q(B, a1, b1), q(B, a0, b0)], [s[0] * a + t[0] * b, s[1] * a + t[1] * b, s[2] * a + t[2] * b], 色, 材, [0, 0, 1, 1]);
  if (蓋) for (const [P, e] of [[A, -1], [B, 1]]) K.面([q(P, -1, -1), q(P, 1, -1), q(P, 1, 1), q(P, -1, 1)], [d[0] * e, d[1] * e, d[2] * e], 色, 材); };
/* 丸い筒。n … 角の数 */
const 筒 = (K, A, B, r, n, 色, 材 = 3, 蓋色 = 色, 蓋材 = 材, r2 = r) => { const d = 単(引(B, A)), s = 単(外積(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), t = 外積(s, d), 向 = (k) => { const a = (k / n) * Math.PI * 2, c = Math.cos(a), e = Math.sin(a); return [s[0] * c + t[0] * e, s[1] * c + t[1] * e, s[2] * c + t[2] * e]; }, q = (P, k, r) => { const v = 向(k); return [P[0] + v[0] * r, P[1] + v[1] * r, P[2] + v[2] * r]; };
  for (let k = 0; k < n; k++) K.面([q(A, k, r), q(A, k + 1, r), q(B, k + 1, r2), q(B, k, r2)], 向(k + 0.5), 色, 材, [0, 0, 1, 1]); if (蓋色) for (const [P, e, w] of [[A, -1, r], [B, 1, r2]]) K.面(Array.from({ length: n }, (_, k) => q(P, k, w)), [d[0] * e, d[1] * e, d[2] * e], 蓋色, 蓋材, Array(n).fill(1)); };
const 車輪 = (K, 締め, x, y, z, r, 厚) => { 締め([0, 0, 0]); 筒(K, [x - 厚, y, z], [x + 厚, y, z], r, 10, [0.17, 0.125, 0.085], 3); for (const a of [0, Math.PI / 2]) { const c = Math.cos(a) * r * 0.86, s = Math.sin(a) * r * 0.86; for (const e of [-1, 1]) 棒(K, [x + e * (厚 + 0.06), y - s, z - c], [x + e * (厚 + 0.06), y + s, z + c], 0.17, [0.30, 0.22, 0.14]); } 締め([2, y, z]); };

/* 破城槌。四つの車の台に、板屋根を掛け、丸太を縄で吊る。丸太の頭は鉄で巻く */
const 槌の型 = () => 型を組む((K, 締め) => { const 高 = 5.0, 棟 = 9.5, 軒 = 6.9;
  for (const s of [-1, 1]) { 棒(K, [s * 3.2, 2.5, -8], [s * 3.2, 2.5, 8], 0.55, 新木, 3, true); 棒(K, [s * 3.3, 軒 + 0.2, -7.6], [s * 3.3, 軒 + 0.2, 6.8], 0.36, 柱色, 3, true); for (const z of [-7, 0, 6.4]) { 棒(K, [s * 3.2, 2.6, z], [s * 3.3, 軒 + 0.3, z], 0.42, 新木); 棒(K, [s * 3.3, 軒, z], [0, 棟 - 0.2, z], 0.34, 柱色); } 棒(K, [s * 3.25, 3, -6.6], [s * 3.3, 軒, -1], 0.26, 新木); 棒(K, [s * 3.25, 3, 6], [s * 3.3, 軒, 0.8], 0.26, 新木); }
  for (const z of [-7.2, -2.4, 2.4, 7.2]) 棒(K, [-3.4, 2.5, z], [3.4, 2.5, z], 0.42, 新木); 棒(K, [0, 棟 - 0.1, -8], [0, 棟 - 0.1, 7.2], 0.36, 柱色, 3, true);
  /* 板屋根。両の流れを四枚ずつの板で葺く（板の端を少しずつずらす） */
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z0 = -8.3 + i * 4, z1 = z0 + 3.9, 下 = 0.35 * ((i * 7) % 3 - 1), c = 濡れ板.map((v) => v * (0.86 + 0.09 * ((i * 5 + (s > 0 ? 2 : 0)) % 4))), P = (x, y, z) => [s * x, y, z]; const e = 5.0 + 下, ey = 軒 - 0.75 - 下 * 0.7; K.面([P(e, ey, z0), P(e, ey, z1), P(0, 棟 + 0.45, z1), P(0, 棟 + 0.45, z0)], [s * 0.6, 0.8, 0], c, 3, [0, 0, 1, 1]); K.面([P(e, ey - 0.3, z0), P(e, ey - 0.3, z1), P(0, 棟 + 0.1, z1), P(0, 棟 + 0.1, z0)], [-s * 0.6, -0.8, 0], c.map((v) => v * 0.55), 3); for (const z of [z0, z1]) K.面([P(e, ey - 0.3, z), P(e, ey, z), P(0, 棟 + 0.45, z), P(0, 棟 + 0.1, z)], [0, 0, z === z0 ? -1 : 1], c, 3); }
  for (const x of [-4.15, 4.15]) for (const z of [-5.2, 5.0]) 車輪(K, 締め, x, 2.0, z, 2.0, 0.42);
  /* 吊り縄 */
  for (const z of [-4.6, 4.2]) for (const s of [-1, 1]) 棒(K, [s * 1.0, 高, z], [s * 0.25, 棟 - 0.3, z], 0.13, 縄); 締め([4, 高, 棟 - 0.3]);
  /* 丸太と鉄の頭 */
  筒(K, [0, 高, -9.2], [0, 高, 8.6], 1.12, 9, 槌木, 3, [0.46, 0.34, 0.20], 3); 筒(K, [0, 高, 8.4], [0, 高, 10.8], 1.34, 9, 鉄, 4, 鉄, 4, 1.10); for (const z of [-7.6, -4.6, 4.2, 6.6]) 筒(K, [0, 高, z - 0.22], [0, 高, z + 0.22], 1.22, 9, z > 5 || z < -7 ? 鉄 : 縄, 4, null); 締め([1, 0, 0]); });

/* 竹束。青竹を縄で束ねたものを五つ並べ、うしろの枠に立て掛ける */
const 束の型 = () => 型を組む((K) => { for (let i = 0; i < 5; i++) { const x = (i - 2) * 1.32, h = 6.3 + [0.35, 0, 0.5, 0.15, 0.4][i], c = i % 2 ? 竹 : 青竹.map((v, k) => (v + 竹[k]) / 2); 筒(K, [x, 0, 0.45], [x, h, -0.75], 0.70, 7, c, 竹材, [0.42, 0.37, 0.20], 白木材); } 棒(K, [-3.4, 4.6, -1.25], [3.4, 4.6, -1.25], 0.22, 新木); for (const x of [-2.4, 2.4]) { 棒(K, [x, 5.2, -1.1], [x, 0, -4.4], 0.24, 新木); 棒(K, [x, 0.4, -0.6], [x, 0.4, -4.2], 0.18, 新木); } });

/* 井楼。四本の柱を貫と筋交いで固めた櫓。車を付け、上の床のまわりに楯を立てる。うしろに梯子 */
const 楼の型 = () => 型を組む((K, 締め) => { const 台 = 楼の寸.台, 段 = [1.9, 8.3, 14.8, 台], 幅 = (y) => 4.9 - 1.25 * (y / 台), 隅 = (a, b, y) => [a * 幅(y), y, b * 幅(y)], 四 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [a, b] of 四) 棒(K, 隅(a, b, 0.9), 隅(a, b, 台 + 0.3), 0.52, 新木);
  for (let k = 0; k < 段.length; k++) for (let i = 0; i < 4; i++) { const [a, b] = 四[i], [c, d] = 四[(i + 1) % 4]; 棒(K, 隅(a, b, 段[k]), 隅(c, d, 段[k]), k === 0 || k === 3 ? 0.46 : 0.34, k === 0 ? 柱色 : 新木); if (k < 3) { 棒(K, 隅(a, b, 段[k] + 0.4), 隅(c, d, 段[k + 1] - 0.4), 0.20, 槌木); 棒(K, 隅(c, d, 段[k] + 0.4), 隅(a, b, 段[k + 1] - 0.4), 0.20, 槌木); } }
  K.箱([0, 0], [1, 0], 幅(段[2]) - 0.2, 幅(段[2]) - 0.2, 段[2] - 0.15, 段[2] + 0.2, 濡れ板, 3); K.箱([0, 0], [1, 0], 4.5, 4.5, 台 - 0.35, 台 + 0.05, 濡れ板, 3);
  /* 上の床の楯。前は間を空けて射る口にする */
  const 楯 = (x, z, 横, 前か, h) => { const U = 前か ? [1, 0] : [0, 1]; K.箱([x, z], U, 横, 0.18, 台, 台 + h, 古板, 3); }; for (const x of [-3.55, -1.18, 1.18, 3.55]) 楯(x, 4.5, 0.98, true, 3.3); for (const z of [-3.2, 0, 3.2]) for (const s of [-1, 1]) 楯(s * 4.5, z, 1.45, false, 3.5); for (const x of [-3.3, 3.3]) 楯(x, -4.5, 1.1, true, 2.8);
  for (const x of [-1.0, 1.0]) 棒(K, [x, 0.2, -7.0], [x, 台 + 1.6, -4.4], 0.20, 新木); for (let k = 1; k < 13; k++) { const u = k / 13; 棒(K, [-1.0, 0.2 + (台 + 1.4) * u, -7.0 + 2.6 * u], [1.0, 0.2 + (台 + 1.4) * u, -7.0 + 2.6 * u], 0.12, 槌木); }
  for (const x of [-4.95, 4.95]) for (const z of [-3.9, 3.9]) 車輪(K, 締め, x, 1.7, z, 1.7, 0.38); });

/* 扉の一枚（一×一×一。蝶番が x の〇、足が y の〇）と、木っ端 */
const 扉の型 = () => 型を組む((K) => K.箱([0.5, 0], [1, 0], 0.5, 0.5, 0, 1, 扉色, 扉材)), 木片の型 = () => 型を組む((K) => { K.箱([0, 0], [0, 1], 0.5, 0.5, -0.5, 0.5, 白木, 白木材); });
let 型控え = null; export const 道具の型ら = () => 型控え || (型控え = { 扉: 扉の型(), 槌: 槌の型(), 束: 束の型(), 楼: 楼の型(), 片: 木片の型() });

/* ---- 扉の割れ（面の側の式。背中越しの描き手とも同じものを使う） ----
   X … 蝶番からの隔たりと床からの高さ（歩）、w … 傷み・種・幅・丈。返り … x 穴（〇.五より上なら抜く）、y 白い割れ口、z 擦れて木地の出た所、w ひび */
export const 割れの式 = `
float 斑(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(鳴(i),鳴(i+vec2(1.,0.)),f.x),mix(鳴(i+vec2(0.,1.)),鳴(i+vec2(1.,1.)),f.x),f.y);}
vec4 扉の割れ(vec2 X,vec4 w){float d=w.x,s=w.y*61.,n=floor(X.x/2.1),r1=鳴(vec2(n,s)),r2=鳴(vec2(n+3.1,s+7.3)),r3=鳴(vec2(n+9.7,s+2.9)),遠=1.-clamp((n+.5)*2.1/w.z,0.,1.),中x=(n+.5)*2.1;
float 順=遠*.52+r1*.48,開=clamp((d-.20-順*.70)/.42,0.,1.),芯=w.w*.45+(r2-.5)*2.2,上=開*(1.0+2.2*r3+.9*d+(r2>.80?2.4*smoothstep(.72,.95,d):0.)),下=開*(.9+1.7*r2+.5*d);
float 裂=(斑(vec2(X.x*3.7+s,n*3.+s))-.5)*2.4+(鳴(vec2(floor(X.x*5.3),s+n))-.5)*1.0,e=min(X.y-(芯-下)-裂,(芯+上)-裂*.8-X.y);
float f=X.y/w.w,帯=max(step(abs(f-.18),.035),max(step(abs(f-.50),.035),step(abs(f-.82),.035))),穴=step(0.,e)*step(.03,開);
if(帯>.5&&d<.80+.36*r2)穴=0.;
float 隙=abs(X.x-(n+(fract(X.x/2.1)>.5?1.:0.))*2.1),割=step(隙,.13*smoothstep(.25,.90,d)*(.3+斑(vec2(X.y*.8,n+s))))*step(.18,X.x)*step(X.x,w.z-.2);if(帯<.5)穴=max(穴,割);
float 目=斑(vec2(X.x*7.+s,X.y*.7+n)),白=帯>.5?0.:(1.-smoothstep(.05,.75,-e))*step(.03,開)*(.45+.75*目),y=(X.y-w.w*.46)/(1.6+3.2*d),痕=(1.-帯*.8)*smoothstep(.03,.25,d)*smoothstep(.74-.22*d,.90-.20*d,斑(X*vec2(4.6,.75)+s))*exp(-y*y);
float 線=step(abs(X.x-中x-(r1-.5)*.9-.10*sin(X.y*1.7+s*3.)),.035+.05*d)*step(r3,.10+1.1*d)*step(abs(X.y-w.w*(.30+.4*r2)),(1.2+3.6*d))*step(.06,d)*(1.-帯);
return vec4(穴,白,痕,線);}
`;
/* 竹と、割れたばかりの木の塗り（材 十三・十四） */
export const 道具の材 = `vec3 道具の色(vec3 c,float k,vec3 v,vec3 m,float 細,float 揺){float f=clamp((fract(k)-.01)/.98,0.,1.);if(k<14.){float u=v.x*m.z-v.z*m.x,n=floor(u/.34),x=abs(fract(u/.34)-.5)*2.,y=fract(v.y/1.25+鳴(vec2(n,3.1)));c*=(.66+.60*鳴(vec2(n,7.7)))*mix(1.,.40+.60*smoothstep(1.,.50,x),細);c=mix(c,c*1.55+.02,step(.90,y)*細*.7);float 帯=step(abs(f-.20),.026)+step(abs(f-.52),.026)+step(abs(f-.83),.026);c=mix(c,vec3(.33,.255,.135)*(.7+.6*鳴(vec2(floor(v.y*4.),n))),min(1.,帯)*.92);return c*(.74+.34*f)*(.86+.28*揺);}return c*(.74+.52*揺);}
`;

/* ---- 並び（一つにつき十六の数） ---- */
export const 並び = () => { let a = new Float32Array(16 * 64), n = 0; return { 空ける() { n = 0; }, 足す(...v) { if ((n + 1) * 16 > a.length) { const b = new Float32Array(a.length * 2); b.set(a); a = b; } for (let i = 0; i < 16; i++) a[n * 16 + i] = v[i] || 0; n++; }, get 数() { return n; }, 見る: () => a.subarray(0, n * 16) }; };

/* 門の扉の並び。門 … shiroe.js 城の門ら の一つ、様 … kougu.js の門の有り様（無ければ、いまの堅さと開け閉めだけから）。
   背 … 背中越しの高さの読み方 { 割, 丈(x, y, 高さ), 立(x, y) }（丈を縮め、床と地の高さを読み替える）。遠近のある眺めでは渡さない */
export function 扉を並べる(積, 門, 様, 背 = null) { const { 元, U, V, W, 口数, 間, 扉v, 半枚, 中, C } = 門, 割 = 背 ? 背.割 : 1, 丈 = 門.丈 * 割, 床 = 背 ? 背.丈(C[0], C[1], 門.床) : 門.床, 立 = 背 ? 背.立 : 門.立, φ = Math.atan2(V[1], V[0]), 合 = Math.sin(φ) * U[0] - Math.cos(φ) * U[1] > 0 ? 1 : -1, 経 = 元.broken ? (様 && 様.破刻 != null ? 動時.刻 - 様.破刻 : 1e9) : -1, 開け = 元.broken ? 0 : 様 && 様.開け != null ? 様.開け : 元.開いている ? 1 : 0;
  for (let i = 0; i < 口数; i++) { const 傷 = 元.broken ? 0.93 : 様 ? 間の傷(様, i) : clamp(1 - 元.hp / Math.max(1, 元.max), 0, 0.98), 揺 = 様 ? 扉の揺れ(様, i) : 0; for (const s of [-1, 1]) { const u0 = -W / 2 + 間 * i, 蝶 = u0 + (s < 0 ? 0.9 : 間 - 0.9), 種 = 扉の乱れ(元, i, s), [x, y] = 中(蝶, 扉v), 横 = -s * 合, 半 = 半枚 + 0.12;
      let 振 = 開け * Math.PI / 2 + (1 - 開け) * (0.17 * 傷 * 傷 * (0.6 + 0.8 * 種) + 揺 * 0.055), 倒 = 揺 * 0.012, 傾 = 0.05 * clamp((傷 - 0.55) / 0.45, 0, 1) * 種;
      if (経 >= 0) { const q = 扉の行く末(様 || { 元, g: 元, 主: Math.floor(口数 / 2) }, i, s, 経), [bx, by] = 中(蝶 - s * 半枚 * 0.5, 扉v - 丈), 坂 = Math.atan2(立(bx, by) - 床, 丈); 倒 = q.倒 * (Math.PI / 2 - 坂 - 0.035); 振 = 0.17 + q.開 * (1.05 + 0.75 * 種) + q.倒 * (種 - 0.5) * 0.5; 傾 = 0.05 * 種 + q.開 * 0.07; }
      /* 振 … 蝶番のまわりに、内へ開く角。横が負の扉（右の扉）では、回る向きも逆になる */
      積.足す(x, 床 + (0.05 + (経 >= 0 ? 0.42 * Math.min(1, 倒) : 0)) * 割, y, φ - 横 * 振, 横 * 半, 丈, 0.84 * 割, 倒, -横 * 傾, 0, 0, 傷, 種, 1, 1e9, 0); } } }

/* 有り様（S）から、道具の並びを作る。立 … 地の高さ、映る(x, y, 余) … 画に掛かるか。割 … 背中越しでは、人の丈に合わせて全体を縮める割。
   縮めたぶん、槌は頭が扉に届く所まで前へ寄せ、竹束は隣との隙が開かないように横だけ広げる */
export const 束の横 = (割) => (割 === 1 ? 1 : 0.88);
export function 道具を並べる(積ら, S, 立, 映る, 割 = 1) { const 坂 = (x, y, fx, fy, 前, 横) => [Math.atan2(立(x + fx * 前, y + fy * 前) - 立(x - fx * 前, y - fy * 前), 前 * 2), Math.atan2(立(x + fy * 横, y - fx * 横) - 立(x - fy * 横, y + fx * 横), 横 * 2)];
  for (const o of S.槌ら) if (映る(o.x, o.y, 14)) { const fx = Math.cos(o.向), fy = Math.sin(o.向), 寄 = 槌の寄せ(割), x = o.x + fx * 寄, y = o.y + fy * 寄, a = 6 * 割, [p, r] = 坂(x, y, fx, fy, a, 4 * 割), h = (立(x + fx * a, y + fy * a) + 立(x - fx * a, y - fy * a)) / 2; 積ら.槌.足す(x, h, y, o.向, 割, 割, 割, p, r, o.突, o.距 / (2.0 * 割), 0, o.鳴 * 7, 1, 1e9); }
  for (const o of S.楼ら) if (映る(o.x, o.y, 22)) { const h = 楼の足(o, 立, 割); 積ら.楼.足す(o.x, h, o.y, o.向, 割, 割, 割, 0, 0, 0, o.距 / (1.7 * 割), 0, o.鳴 * 7, 1, o.高 >= 1 ? 1e9 : o.高 * 27); }
  for (const u of S.束ら) if (映る(u.x, u.y, 8)) { const h = 立(u.x, u.y); 積ら.束.足す(u.x, h, u.y, u.向 + (u.種 - 0.5) * 0.10, 束の横(割), (0.94 + 0.12 * u.種) * 割, 割, u.倒 * 1.42, 0, 0, 0, 0, u.種 * 9, 0.9 + 0.2 * u.種, 1e9); }
  const 刻 = 動時.刻; for (const q of S.屑) { const p = 屑の所(q, 刻); if (!p || !映る(p.x, p.y, 4)) continue; const k = Math.max(0.05, p.消) * 割; 積ら.片.足す(p.x, 立(p.x, p.y) + p.高 * 割, p.y, p.転, q.幅 * k, q.幅 * 0.7 * k, q.長 * k, p.起, 0, 0, 0, 0, q.種 * 5, 0.8 + 0.4 * q.種, 1e9); } }

/* 井楼の足もとの高さ（四隅の地の高さの均し） */
export const 楼の足 = (o, 立, 割 = 1) => { const a = 4 * 割; return (立(o.x + a, o.y + a) + 立(o.x - a, o.y - a) + 立(o.x + a, o.y - a) + 立(o.x - a, o.y + a)) / 4; };

/* 崩れていく枡形の塀の型。区切りごとに、倒れ始める遅れと、倒れる向きを持たせる（部の三）。節ら … 区切りの端と頭の高さ（下の 残る線） */
export const 崩れの型 = (門) => { const K = 組み手(20000), 出 = [], 節ら = [], off = 門.g.off; let 前 = 0;
  枡形を積む(K, 門, false, null, { 数: 塀の節.数, 済: (番, k, N, P, Q, 頭) => { 節ら.push({ P, Q, 頭, 遅: 塀の節.遅(番, k, off) }); const v = K.覗く(), 部 = 3 + 0.45 * 塀の節.遅(番, k, off), 向 = Math.atan2(N[1], N[0]) + (塀の節.内か(番, k, off) ? Math.PI : 0); for (; 前 < v.length; 前 += 10) { for (let i = 0; i < 10; i++) 出.push(v[前 + i]); 出.push(部, 門.台丈(v[前], v[前 + 2]) + 門.l.下 - 1.2, 向); } } }); const 型 = new Float32Array(出); 型.節ら = 節ら; return 型; };
/* 破れてからまだ倒れきっていない塀と扉が、向こうの者を隠す線 [x0, y0, x1, y1, 頭の高さ0, 頭の高さ1]（shiroe.js 線で遮る と同じ並び。背中越しが読む） */
export const 残る線 = (門, 様, 節ら) => { const 経 = 動時.刻 - 様.破刻, 出 = [], { W, 口数, 間, 扉v, 半枚, 中, 床, 丈 } = 門;
  for (const { P, Q, 頭, 遅 } of 節ら) { const u = clamp((経 - 崩れ.始 - 崩れ.ずれ * 遅) / 崩れ.間, 0, 1), 残 = Math.cos(崩れ.角 * u * u) * (1 - 0.66 * u * u * u), 高 = ([x, y]) => 門.台丈(x, y) + 門.l.下 - 1.2 + (頭 - 門.l.下 + 1.2) * 残; if (残 > 0.35) 出.push([P[0], P[1], Q[0], Q[1], 高(P), 高(Q)]); }
  for (let i = 0; i < 口数; i++) for (const s of [-1, 1]) { const q = 扉の行く末(様, i, s, 経), 残 = Math.cos(q.倒 * 1.5), 振 = 0.17 + q.開 * 1.4, 蝶 = -W / 2 + 間 * i + (s < 0 ? 0.9 : 間 - 0.9); if (残 > 0.35) { const P = 中(蝶, 扉v), Q = 中(蝶 - s * 2 * 半枚 * Math.cos(振), 扉v - 2 * 半枚 * Math.sin(振)); 出.push([P[0], P[1], Q[0], Q[1], 床 + 丈 * 残, 床 + 丈 * 残]); } }
  return 出; };
/* 頂の動き（頂の側の式。背中越しの描き手とも同じものを使う）。塀の倒れ … A 型の中の所、d 部、t 門が破れてからの刻。
   据える … 型の頂（a 所、b 向き、d 部）を、並びの数（I0〜I2）で動かし、盤の所 v・向き n と、型の中の所 p・向き g を返す */
export const 動きの式 = `
vec3 塀の倒れ(vec3 A,vec3 d,float t){float u=clamp((t-${崩れ.始.toFixed(3)}-(d.x-3.)/.45*${崩れ.ずれ.toFixed(3)})/${崩れ.間.toFixed(3)},0.,1.),q=${崩れ.角.toFixed(3)}*u*u,h=max(0.,A.y-d.y);return vec3(A.x+cos(d.z)*h*sin(q)*.85,d.y+h*cos(q)*(1.-.66*u*u*u),A.z+sin(d.z)*h*sin(q)*.85);}
void 据える(vec3 a,vec3 b,vec3 d,vec4 I0,vec4 I1,vec4 I2,out vec3 v,out vec3 n,out vec3 p,out vec3 g){vec3 A=a*I1.xyz,N=normalize(b/I1.xyz);p=A;g=N;
if(d.x>3.5)A.z+=I2.y*I1.z*clamp((d.z-a.y)/(d.z-d.y),0.,1.);else if(d.x>2.5)A=塀の倒れ(A,d,I2.y);else if(d.x>1.5){float s=sin(I2.z),q=cos(I2.z);vec2 e=d.yz*I1.yz,r=A.yz-e;A.yz=e+vec2(r.x*q-r.y*s,r.x*s+r.y*q);N.yz=vec2(N.y*q-N.z*s,N.y*s+N.z*q);}else if(d.x>.5)A.z+=I2.y*I1.z;
float r=cos(I2.x),s=sin(I2.x);A.xy=vec2(A.x*r-A.y*s,A.x*s+A.y*r);N.xy=vec2(N.x*r-N.y*s,N.x*s+N.y*r);r=cos(I1.w);s=sin(I1.w);A.yz=vec2(A.y*r+A.z*s,A.z*r-A.y*s);N.yz=vec2(N.y*r+N.z*s,N.z*r-N.y*s);
r=cos(I0.w);s=sin(I0.w);v=I0.xyz+vec3(A.x*s+A.z*r,A.y,A.z*s-A.x*r);n=vec3(N.x*s+N.z*r,N.y,N.z*s-N.x*r);}
`;

/* ---- 遠近のある眺めの筆（WebGL2） ---- */
const 頂書 = 動きの式 + `layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec4 c;layout(location=3) in vec3 d;layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;layout(location=7) in vec4 i3;uniform mat4 u_vp;
out vec3 v,n,p,g;out vec4 k;flat out vec4 w;flat out float 限;
void main(){据える(a,b,d,i0,i1,i2,v,n,p,g);k=vec4(c.rgb*i3.y,c.a);w=vec4(i2.w,i3.x,abs(i1.x),i1.y);限=i3.z;gl_Position=u_vp*vec4(v,1.);}`;
/* 面の書は、家と城の面（fude.js 建面 に toji.js 城の材 を足したもの）から作る。模様は型の中の座標から、日と影は盤の所から引く */
const 面を書く = (建面) => { let s = 建面; const 直す = (a, b) => { if (!s.includes(a)) throw new Error("道具の筆の直す所が無い: " + a.slice(0, 60)); s = s.split(a).join(b); };
  直す(`in vec3 v,n;in vec4 k;out vec4 o;`, `in vec3 v,n,p,g;in vec4 k;flat in vec4 w;flat in float 限;out vec4 o;`);
  直す(`void main(){vec3 m=normalize(n);vec2 q=vec2(v.x*abs(m.z)+v.z*abs(m.x)+(abs(m.y)>.9?v.x:0.),v.y+(abs(m.y)>.9?v.z:0.));`, 割れの式 + 道具の材 + `void main(){if(p.y>限)discard;bool 扉=k.a>10.9&&k.a<12.;vec3 m=normalize(g),P=扉?p:p+vec3(w.y*37.,0.,w.y*91.);vec2 q=vec2(P.x*abs(m.z)+P.z*abs(m.x)+(abs(m.y)>.9?P.x:0.),P.y+(abs(m.y)>.9?P.z:0.));`);
  直す(`城の色(c,k.a,v,m,a,b,e,D)`, `(k.a>=13.?道具の色(c,k.a,p,m,1.-smoothstep(90.,360.,D),b.b):城の色(c,k.a,P,m,a,b,e,D))`);
  直す(`vec3 L=SUNC*nl*影(v,.7)+天(m,.88);`, `vec3 L=SUNC*nl*影(v,.7)+天(m,.88);if(扉)L+=vec3(.34,.285,.20)*(1.-abs(m.y));`);      // 扉は門の軒の下で暗いので、門前の地の照り返しを足す
  直す(`float nl=max(dot(m,u_sun),0.);`, `if(扉&&w.x>.004){vec4 z=扉の割れ(vec2(abs(p.x),p.y),w);if(z.x>.5)discard;vec3 白木=vec3(.66,.475,.265)*(.50+.80*b.b);c=mix(c,白木,clamp(z.y*.82+z.z*.55,0.,.85))*(1.-.78*z.w);}\nm=normalize(n);float nl=max(dot(m,u_sun),0.);`);
  return s; };
export function 道具の筆を作る(G, 盤, 筆) { const { gl } = G, 筆具 = G.書(頂書, 面を書く(筆.建面)), 型ら = 道具の型ら(), 立 = 盤.立丈, 門ら = 盤.動建.門ら, B = {}, 積ら = {}, B並 = {}; for (const k in 型ら) { B[k] = G.束(型ら[k]); 積ら[k] = 並び(); B並[k] = gl.createBuffer(); }
  const 塀 = new Map(), 塀並 = 並び(), B塀並 = gl.createBuffer();
  const 束を描く = (b, 頂数, 積, 並) => { gl.bindBuffer(gl.ARRAY_BUFFER, 並); gl.bufferData(gl.ARRAY_BUFFER, 積.見る(), gl.DYNAMIC_DRAW); G.頂([4, 5, 6, 7].map((i, k) => [i, 4, 0, 0, k * 16, 64, 1])); gl.bindBuffer(gl.ARRAY_BUFFER, b); [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 3, 40]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 52, o); gl.vertexAttribDivisor(i, 0); }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 頂数, 積.数); 計.三角 += 頂数 / 3 * 積.数; 計.回++; }, 計 = { 三角: 0, 回: 0 };
  /* 値 … 描き手（egaku.js）の光の値、映る … 画に掛かるかを見る手、S … kougu.js の有り様（無ければ、門の扉だけを、いまの堅さで描く） */
  const 描く = (値, 映る, S) => { 計.三角 = 計.回 = 0; for (const k in 積ら) 積ら[k].空ける(); for (const 門 of 門ら) if (映る(門.C[0], 門.C[1], 門.W)) 扉を並べる(積ら.扉, 門, S && S.門ら.find((q) => q.g === 門.元)); if (S) 道具を並べる(積ら, S, 立, 映る);
    G.使う(筆具, 値); for (const k in 積ら) if (積ら[k].数) 束を描く(B[k], 型ら[k].length / 13, 積ら[k], B並[k]);
    /* 崩れていく枡形の塀（門が破れてから二秒あまり） */
    if (S) for (const 門 of 門ら) { const 様 = S.門ら.find((q) => q.g === 門.元), 経 = 様 && 様.破刻 != null ? 動時.刻 - 様.破刻 : 1e9; if (経 > 崩れの間 || !門.元.broken) { const e = 塀.get(門); if (e) { gl.deleteBuffer(e.b); 塀.delete(門); } continue; } if (!映る(門.C[0], 門.C[1], 門.W * 2.2)) continue; let e = 塀.get(門); if (!e) { const v = 崩れの型(門); 塀.set(門, e = { b: G.束(v), 数: v.length / 13 }); } if (!e.数) continue; 塀並.空ける(); 塀並.足す(0, 0, 0, Math.PI / 2, 1, 1, 1, 0, 0, 経, 0, 0, 0, 1, 1e9); 束を描く(e.b, e.数, 塀並, B塀並); }
    G.頂([]); };
  return { 描く, 計 }; }
