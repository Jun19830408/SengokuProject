/* 今の森から、合戦の頃の草木を推しはかって置き換える。
   里に近い山 … 草と低い柴に、まばらな松。沢筋と里の社のまわりに林を残す。里から遠い山 … 今の森のまま。川沿いの低い平地 … 田。
   割合と境の値はすべて仮で、その土地の記録によるものではない */
import { clamp, mix, sm } from "./gl.js";
import { 揺らぎ } from "./buhin.js";
import * as 筆元 from "./fude_jitsu.js";

/* 印のある升からの隔たり（歩）と、いちばん近い印の升の番号 */
function 隔て(印, w, h, g) { const d = new Float32Array(w * h).fill(1e9), 番 = new Int32Array(w * h).fill(-1), 斜 = g * Math.SQRT2; for (let o = 0; o < d.length; o++) if (印[o]) { d[o] = 0; 番[o] = o; }
  const 見る = (o, p, k) => { if (d[p] + k < d[o]) { d[o] = d[p] + k; 番[o] = 番[p]; } };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; if (i) 見る(o, o - 1, g); if (j) { 見る(o, o - w, g); if (i) 見る(o, o - w - 1, 斜); if (i < w - 1) 見る(o, o - w + 1, 斜); } }
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const o = j * w + i; if (i < w - 1) 見る(o, o + 1, g); if (j < h - 1) { 見る(o, o + w, g); if (i < w - 1) 見る(o, o + w + 1, 斜); if (i) 見る(o, o + w - 1, 斜); } }
  return { d, 番 }; }

export function 当時にする(実) {
  const { FW, FH, s, gw, gh, 内, 森, g, ow, oh, 外余, 外, 森外 } = 実, N = ow * oh, 傾 = new Float32Array(N);
  for (let j = 1; j < oh - 1; j++) for (let i = 1; i < ow - 1; i++) { const o = j * ow + i; 傾[o] = Math.hypot(外[o + 1] - 外[o - 1], 外[o + ow] - 外[o - ow]) / (2 * g); }
  /* まとまった平地（里）と、そこからの隔たり・高さ */
  const 平 = new Uint8Array(N), 里 = new Uint8Array(N); for (let o = 0; o < N; o++) 平[o] = 森外[o] < 110 && 傾[o] < 0.13 && !(実.水外 && 実.水外[o] > 127) ? 1 : 0;      // 海と湖（街道ごとの戦場）は、里に数えない
  for (let j = 3; j < oh - 3; j++) for (let i = 3; i < ow - 3; i++) { let c = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) c += 平[(j + b) * ow + i + a]; 里[j * ow + i] = 平[j * ow + i] && c >= 22 ? 1 : 0; }
  const L = 隔て(里, ow, oh, g), 近さ = new Float32Array(N); for (let o = 0; o < N; o++) 近さ[o] = L.番[o] < 0 ? 0 : (1 - sm(900, 2100, L.d[o])) * (1 - sm(150, 330, 外[o] - 外[L.番[o]]));
  /* 尾根と沢（まわり二百歩の平らかさとの差） */
  const 均 = new Float32Array(N); for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) { let c = 0, n = 0; for (let b = -4; b <= 4; b += 2) for (let a = -4; a <= 4; a += 2) { const y = j + b, x = i + a; if (x >= 0 && y >= 0 && x < ow && y < oh) { c += 外[y * ow + x]; n++; } } 均[j * ow + i] = 外[j * ow + i] - c / n; }
  const 引く = (V, x, y) => { const a = clamp((x + 外余) / g, 0, ow - 1.001), b = clamp((y + 外余) / g, 0, oh - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * ow + i; return (V[o] * (1 - u) + V[o + 1] * u) * (1 - v) + (V[o + ow] * (1 - u) + V[o + ow + 1] * u) * v; };
  const n1 = 揺らぎ(101), n2 = 揺らぎ(102), n3 = 揺らぎ(103), n4 = 揺らぎ(104);
  /* 残る林の度。沢筋ほど残り、尾根ほど草になる */
  const 残る = (x, y) => sm(0.02, 0.17, n1(x / 520, y / 520) * 0.62 + n2(x / 190, y / 190) * 0.42 + n3(x / 62, y / 62) * 0.16 - clamp(引く(均, x, y) / 13, -1, 1) * 0.21);
  /* 社の森。村ごとに一つ、山の側の外れに */
  const 社 = 実.村.map((v, k) => { let 良 = null; for (let a = 0; a < 12; a++) { const t = a / 12 * 6.283 + k, x = v.x + Math.cos(t) * (v.r + 45), y = v.y + Math.sin(t) * (v.r + 45) * 0.8; if (x < 60 || y < 60 || x > FW - 60 || y > FH - 60) continue; const h = 引く(外, x, y); if (!良 || h > 良[3]) 良 = [x, y, 26 + (k * 7) % 16, h]; } return 良; }).filter(Boolean);
  const 柴 = new Uint8Array(gw * gh); let 前 = 0, 後 = 0, 草 = 0;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const o = j * gw + i, x = i * s, y = j * s; let f = 森[o] / 255; 前 += f; if (f > 0) { const k = 引く(近さ, x, y), r = 残る(x, y), v = f * mix(1, r, k), b = f - v; 柴[o] = 255 * clamp(b * (0.16 + 0.84 * sm(-0.08, 0.34, n2(x / 150 + 7, y / 150) * 0.8 + n3(x / 52, y / 52 + 3) * 0.75)), 0, 1); f = v; } for (const [a, b, q] of 社) { const d = Math.hypot(x - a, y - b); if (d < q + 14) f = Math.max(f, 1 - sm(q - 8, q + 10, d + n3(x / 18, y / 18) * 16)); } 後 += f; if (柴[o] > 8) 草++; 森[o] = 255 * f; }
  for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) { const o = j * ow + i, x = i * g - 外余, y = j * g - 外余; if (!森外[o]) continue; 森外[o] *= mix(1, mix(0.10, 1, 残る(x, y)), 近さ[o]); }
  実.柴 = 柴;

  /* 田。川の水の位から六歩ほどまでの高さで、傾きのごく緩い所 */
  const 水 = new Uint8Array(N), 位 = new Float32Array(N); for (const r of 実.川) r.節.forEach(([x, y], n) => { const i = Math.round((x + 外余) / g), j = Math.round((y + 外余) / g); if (i >= 0 && j >= 0 && i < ow && j < oh) { 水[j * ow + i] = 1; 位[j * ow + i] = r.位[n]; } });
  if (実.水外) for (let o = 0; o < N; o++) if (実.水外[o] > 127) { 水[o] = 1; 位[o] = 実.水位外[o]; }      // 海と湖の岸辺も、水の位から田を量る
  const W = 隔て(水, ow, oh, g), 田 = new Uint8Array(gw * gh), 細 = (i, j) => 内[clamp(j, 0, gh - 1) * gw + clamp(i, 0, gw - 1)]; let 田数 = 0;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const o = j * gw + i, x = i * s, y = j * s, q = clamp(Math.round((y + 外余) / g), 0, oh - 1) * ow + clamp(Math.round((x + 外余) / g), 0, ow - 1); if (W.番[q] < 0 || 森[o] > 60 || 柴[o] > 60 || (実.水 && 実.水[o] > 76)) continue; const d = 引く(W.d, x, y), h = 内[o] - 位[W.番[q]], k = Math.hypot(細(i + 4, j) - 細(i - 4, j), 細(i, j + 4) - 細(i, j - 4)) / (8 * s), v = (1 - sm(260, 420, d + n1(x / 260, y / 260) * 240)) * (1 - sm(6.5, 11, h)) * (1 - sm(0.035, 0.07, k)) * (1 - 柴[o] / 60) * (1 - 森[o] / 60); 田[o] = 255 * clamp(v, 0, 1); if (v > 0.5) 田数++; }
  実.田 = 田; 実.当時の計 = { 林の前: +(前 / 森.length).toFixed(3), 林の後: +(後 / 森.length).toFixed(3), 草山: +(草 / 森.length).toFixed(3), 田: +(田数 / 森.length).toFixed(3) }; return 実; }

/* 田の印を、乙の透け（いっぱいで半分）に書く */
export function 田を描く(乙, 実, mk) { const g = 乙.getContext("2d", { willReadFrequently: true }), w = 乙.width, h = 乙.height, D = g.getImageData(0, 0, w, h), a = D.data, { gw, gh, s, 田 } = 実; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = clamp(i / mk / s, 0, gw - 1.001), y = clamp(j / mk / s, 0, gh - 1.001), p = x | 0, q = y | 0, u = x - p, v = y - q, o = q * gw + p; const k = (田[o] * (1 - u) + 田[o + 1] * u) * (1 - v) + (田[o + gw] * (1 - u) + 田[o + gw + 1] * u) * v; a[(j * w + i) * 4 + 3] = 255 - k * 0.5; } g.putImageData(D, 0, 0); }

/* 筆。田の色を足し、柴の地を明るめにする。季 … 「秋」は実った稲と刈り跡（関ヶ原。旧暦九月）、「夏」は苗を植えて間もない水の田（長篠。旧暦五月） */
const 田の季 = {
  夏: `vec3 苗=mix(vec3(.082,.128,.052),vec3(.128,.172,.064),r),c=mix(苗,vec3(.128,.165,.160),.12+.46*r2*r2);c=mix(c,vec3(.092,.112,.042),畦);`,
  秋: `float 刈=step(.58,r2);vec4 粒=textureLod(u_noise,p/23.,0.);vec3 穂=mix(vec3(.216,.176,.070),vec3(.274,.226,.098),r)*(.86+.28*粒.r),跡=mix(vec3(.178,.150,.090),vec3(.214,.184,.114),r)*(.80+.40*粒.g),c=mix(穂,跡,刈);c=mix(c,vec3(.108,.120,.050),畦);`,
};
export const 当時の筆を作る = (季) => { const 出 = { ...筆元.実の筆 }, 直す = (a, b) => { let n = 0; for (const k of Object.keys(出)) if (typeof 出[k] === "string" && 出[k].includes(a)) { 出[k] = 出[k].split(a).join(b); n++; } if (!n) throw new Error("筆の直す所が無い: " + a.slice(0, 60)); };
  直す(`0.,村`, `clamp((1.-m.a)*2.,0.,1.),村`);
  直す(`g=mix(g,g*vec3(.50,.62,.58)+vec3(.004,.010,.008),w.z);`, `g=田の色(p,g,w.z);`);
  /* 田。川筋に沿わない升目でも並びが揃いすぎないよう、広い斑で曲げた升に畦を引く。遠くから見る一枚では畦を太く薄くする */
  直す(`vec4 地の色(vec2 p,vec3 n,float 凹,`, `vec3 田の色(vec2 p,vec3 g,float k){if(k<.02)return g;vec2 z=textureLod(u_noise,p/2300.+.23,3.5).rg-.5,y=textureLod(u_noise,p/760.+.61,4.5).ba-.5;vec2 q=mat2(.978,.208,-.208,.978)*p+z*420.+y*70.;float 行=floor(q.y/15.),幅=24.+26.*fract(sin(行*311.7)*9631.3),x=q.x/幅+7.*fract(sin(行*127.1)*43758.5),列=floor(x);vec2 f=vec2(fract(x)*幅,fract(q.y/15.)*15.);float 縁=min(min(f.x,幅-f.x),min(f.y,15.-f.y)),r=fract(sin(dot(vec2(列,行),vec2(12.9898,78.233)))*43758.5453),r2=fract(r*17.31);
#ifdef TOOKU
float 畦=(1.-smoothstep(.6,3.2,縁))*.55;
#else
float 畦=(1.-smoothstep(.45,1.25,縁))*.85;
#endif
${田の季[季]}return mix(g,c,smoothstep(.30,.62,k)*.94);}
vec4 地の色(vec2 p,vec3 n,float 凹,`);
  直す(`clamp(k.z*1.02+k.w*.55,0.,.95)`, `clamp(k.z*1.02+k.w*.26,0.,.95)`); 直す(`clamp(k.z*.80+k.w*.50,0.,.88)`, `clamp(k.z*.80+k.w*.20,0.,.88)`);
  直す(`*.40,smoothstep(.25,.60,m.g`, `*.13,smoothstep(.25,.60,m.g`);
  return 出; };
