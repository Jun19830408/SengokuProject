/* 今の森から、合戦の頃の草木を推しはかって置き換える。
   里に近い山 … 草と低い柴に、まばらな松。沢筋と里の社のまわりに林を残す。里から遠い山 … 今の森のまま。川沿いの低い平地 … 田。
   割合と境の値はすべて仮で、その土地の記録によるものではない */
import { clamp, mix, sm } from "./gl.js";
import { 揺らぎ } from "./buhin.js";
import * as 筆元 from "./fude_jitsu.js";
import { 草木を置く } from "./hirano.js";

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
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const o = j * gw + i, x = i * s, y = j * s; let f = 森[o] / 255; 前 += f; if (f > 0) { const k = 引く(近さ, x, y), r = 残る(x, y), v = f * mix(1, r, k), b = f - v; 柴[o] = 255 * clamp(b * (0.16 + 0.84 * sm(-0.08, 0.34, n2(x / 150 + 7, y / 150) * 0.8 + n3(x / 52, y / 52 + 3) * 0.75)), 0, 1); f = v; } for (const [a, b, q] of 社) { if (Math.abs(x - a) > q + 14 || Math.abs(y - b) > q + 14) continue; const d = Math.hypot(x - a, y - b); if (d < q + 14) f = Math.max(f, 1 - sm(q - 8, q + 10, d + n3(x / 18, y / 18) * 16)); } 後 += f; if (柴[o] > 8) 草++; 森[o] = 255 * f; }
  for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) { const o = j * ow + i, x = i * g - 外余, y = j * g - 外余; if (!森外[o]) continue; 森外[o] *= mix(1, mix(0.10, 1, 残る(x, y)), 近さ[o]); }
  実.柴 = 柴; if (実.野) 草木を置く(実);

  /* 田。川の水の位から六歩ほどまでの高さで、傾きのごく緩い所 */
  const 水 = new Uint8Array(N), 位 = new Float32Array(N); for (const r of 実.川) r.節.forEach(([x, y], n) => { const i = Math.round((x + 外余) / g), j = Math.round((y + 外余) / g); if (i >= 0 && j >= 0 && i < ow && j < oh) { 水[j * ow + i] = 1; 位[j * ow + i] = r.位[n]; } });
  if (実.水外) for (let o = 0; o < N; o++) if (実.水外[o] > 127) { 水[o] = 1; 位[o] = 実.水位外[o]; }      // 海と湖の岸辺も、水の位から田を量る
  const W = 隔て(水, ow, oh, g), 田 = new Uint8Array(gw * gh), 細 = (i, j) => 内[clamp(j, 0, gh - 1) * gw + clamp(i, 0, gw - 1)]; let 田数 = 0;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const o = j * gw + i, x = i * s, y = j * s, q = clamp(Math.round((y + 外余) / g), 0, oh - 1) * ow + clamp(Math.round((x + 外余) / g), 0, ow - 1); if (森[o] > 60 || 柴[o] > 60 || (実.水 && 実.水[o] > 76)) continue; const 野耕 = 実.耕 ? 実.耕[o] / 255 : 0; if (W.番[q] < 0 && !野耕) continue; const d = W.番[q] < 0 ? 1e9 : 引く(W.d, x, y); if (d > 545) { if (野耕) { 田[o] = 255 * clamp(野耕 * (1 - 柴[o] / 60) * (1 - 森[o] / 60), 0, 1); if (田[o] > 127) 田数++; } continue; }
    const h = 内[o] - 位[W.番[q]], k = Math.hypot(細(i + 4, j) - 細(i - 4, j), 細(i, j + 4) - 細(i, j - 4)) / (8 * s), v = (1 - sm(260, 420, d + n1(x / 260, y / 260) * 240)) * (1 - sm(6.5, 11, h)) * (1 - sm(0.035, 0.07, k)) * (1 - 柴[o] / 60) * (1 - 森[o] / 60), v2 = 実.野 ? Math.max(v * (1 - 0.95 * (実.野.平[o] / 255) * sm(0.3, 0.7, 実.野.高[o] / 255)), 野耕 * (1 - 柴[o] / 60) * (1 - 森[o] / 60)) : v; 田[o] = 255 * clamp(v2, 0, 1); if (v2 > 0.5) 田数++; }
  実.田 = 田; 実.当時の計 = { 林の前: +(前 / 森.length).toFixed(3), 林の後: +(後 / 森.length).toFixed(3), 草山: +(草 / 森.length).toFixed(3), 田: +(田数 / 森.length).toFixed(3) }; return 実; }

/* 深田。田のうち、いちばん近い流れか湖の水の位から、高さが一歩（一m）に届かない、水の抜けにくい低い所。人も馬も足を取られ、街道の脇にあれば
   隊は道の上を縦に進むほかない（battle/juretsu.js）。沖田畷のような「田の中の一本道」を出すためのもので、どの田が深田だったかの記録に
   よるものではない（仮）。街道ごとの戦場だけ（michiba.js の 設.深田） */
const 深田の高さ = 1, 深田の隔 = 700;
export function 深田を量る(実) {
  const { gw, gh, s, 内, 田, 川位, 水 } = 実; if (!田) return null;
  const N = gw * gh, D = new Float32Array(N).fill(1e9), W = new Float32Array(N), 斜 = s * Math.SQRT2; let 有 = false;
  for (let o = 0; o < N; o++) { const w = 川位 ? 川位[o] : NaN; if (w === w) { D[o] = 0; W[o] = w; 有 = true; } else if (水 && 水[o] > 127) { D[o] = 0; W[o] = 内[o] + 1; 有 = true; } }
  if (!有) return null;
  const 見る = (o, p, k) => { if (D[p] + k < D[o]) { D[o] = D[p] + k; W[o] = W[p]; } };
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const o = j * gw + i; if (i) 見る(o, o - 1, s); if (j) { 見る(o, o - gw, s); if (i) 見る(o, o - gw - 1, 斜); if (i < gw - 1) 見る(o, o - gw + 1, 斜); } }
  for (let j = gh - 1; j >= 0; j--) for (let i = gw - 1; i >= 0; i--) { const o = j * gw + i; if (i < gw - 1) 見る(o, o + 1, s); if (j < gh - 1) { 見る(o, o + gw, s); if (i < gw - 1) 見る(o, o + gw + 1, 斜); if (i) 見る(o, o + gw - 1, 斜); } }
  const 粗 = new Float32Array(N), 深 = new Uint8Array(N); for (let o = 0; o < N; o++) if (田[o] > 60 && D[o] < 深田の隔) 粗[o] = 255 * (1 - sm(深田の高さ - 0.25, 深田の高さ + 0.25, 内[o] - W[o])) * (1 - sm(深田の隔 - 120, 深田の隔, D[o]));
  /* 細かな起伏で縁が千切れないように、まわり三升で均す */
  for (let j = 1; j < gh - 1; j++) for (let i = 1; i < gw - 1; i++) { const o = j * gw + i; if (田[o] <= 60) continue; let 和 = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) 和 += 粗[o + b * gw + a]; 深[o] = 和 / 9; }
  return 実.深田 = 深;
}

/* 田の印を、乙の透け（いっぱいで半分）に書く。深田は、その下の半分（四半まで）に書く */
export function 田を描く(乙, 実, mk) { const g = 乙.getContext("2d", { willReadFrequently: true }), w = 乙.width, h = 乙.height, D = g.getImageData(0, 0, w, h), a = D.data, { gw, gh, s, 田 } = 実; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = clamp(i / mk / s, 0, gw - 1.001), y = clamp(j / mk / s, 0, gh - 1.001), p = x | 0, q = y | 0, u = x - p, v = y - q, o = q * gw + p; const k = (田[o] * (1 - u) + 田[o + 1] * u) * (1 - v) + (田[o + gw] * (1 - u) + 田[o + gw + 1] * u) * v; let 深 = 0; if (実.深田 && k > 127) { const F = 実.深田; 深 = ((F[o] * (1 - u) + F[o + 1] * u) * (1 - v) + (F[o + gw] * (1 - u) + F[o + gw + 1] * u) * v) * sm(127, 200, k); } a[(j * w + i) * 4 + 3] = 255 - k * 0.5 - 深 * 0.25; } g.putImageData(D, 0, 0); }

/* 筆。田の色を足し、柴の地を明るめにする。季 … 「秋」は実った稲と刈り跡（関ヶ原。旧暦九月）、「夏」は苗を植えて間もない水の田（長篠。旧暦五月） */
const 田の季 = {
  夏: `vec3 苗=mix(vec3(.082,.128,.052),vec3(.128,.172,.064),r),c=mix(苗,vec3(.128,.165,.160),.12+.46*r2*r2);c=mix(c,vec3(.092,.112,.042),畦);`,
  秋: `float 刈=step(.58,r2);vec4 粒=textureLod(u_noise,p/23.,0.);vec3 穂=mix(vec3(.216,.176,.070),vec3(.274,.226,.098),r)*(.86+.28*粒.r),跡=mix(vec3(.178,.150,.090),vec3(.214,.184,.114),r)*(.80+.40*粒.g),c=mix(穂,跡,刈);c=mix(c,vec3(.108,.120,.050),畦);`,
};
/* 平野の田と畑（街道ごとの戦場だけ。hirano.js）。田は、九十六歩（およそ一町）四方の区切りごとに向きと割り方を変え、作柄は広い斑でまとめる。
   畑は、うねの筋のある小さな区画。どちらの形も見映えのための仮のもの */
/* 盤の外の道と川の線（chikei_jitsu.js 外線を描く）。引いた眺めでは、画素およそ二つぶんの幅を持たせる（盤の内の 地面 と同じ） */
const 外の線筆 = `#ifdef SEN
uniform float u_px;vec4 線値;
/* x … 道の土、y … 水、z … 河原、w … 線の縁からの隔たり（歩。太らせたあと） */
vec4 外の線(vec2 p){vec3 d=24.-textureLod(u_wl,(p-u_wq.xy)/u_wq.zw,0.).rgb*32.;float 歩=distance(vec3(p.x,0.,p.y),u_cam)/u_px,広=clamp(歩*.62-1.4,0.,9.),境=max(2.,歩*.6);float 切=smoothstep(0.,14.,length(max(vec2(0.),max(-p,p-u_f))));vec3 q=1.-smoothstep(vec3(-境),vec3(境),d-vec3(広,広,広*.6)-vec3(1.5,0.,2.));return vec4(q*切,min(min(d.x,d.y),d.z)-広);}
#endif
`;
const 里の田畑 = `float 田縁=0.,田籤=1.,田水=0.;
float 乱数(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
vec3 田の色(vec2 p,vec3 g,float k){if(k<.02)return g;vec2 z=textureLod(u_noise,p/2300.+.23,3.5).rg-.5,y=textureLod(u_noise,p/700.+.61,4.5).ba-.5;vec2 q=mat2(.978,.208,-.208,.978)*p+z*210.+y*34.;vec2 B=floor(q/96.),b=q-B*96.;float h1=乱数(B),h2=fract(h1*37.7),h3=fract(h1*91.3);vec2 e=min(b,96.-b);float 外縁=min(e.x,e.y);if(h1<.5)b=b.yx;
float 段=h2<.45?5.:h2<.8?6.:4.,h=96./段,行=floor(b.y/h),割=乱数(B+vec2(行,3.7)),列数=割<.34?1.:割<.80?2.:3.,幅=96./列数,列=floor(b.x/幅);vec2 f=vec2(b.x-列*幅,b.y-行*h);float 縁=min(min(f.x,幅-f.x),min(f.y,h-f.y)),r=乱数(B*7.+vec2(列,行)*3.1+.5),r2=fract(r*17.31);田縁=min(縁,外縁-1.2);田籤=fract(r*53.77);
vec4 広=textureLod(u_noise,p/520.+.17,1.5),粒=textureLod(u_noise,p/23.,0.);float 刈=smoothstep(-.06,.06,(広.r-.5)*1.5+(r2-.5)*.62+(h3-.5)*.42);
vec3 穂=mix(vec3(.205,.176,.068),vec3(.262,.222,.092),r)*(.88+.24*粒.r),跡=mix(vec3(.176,.158,.086),vec3(.214,.190,.106),r)*(.86+.28*粒.g),蘖=mix(vec3(.128,.150,.056),vec3(.160,.174,.070),r);跡=mix(跡,蘖,smoothstep(.40,.72,広.g+(r-.5)*.3));vec3 c=mix(穂,跡,刈),草地=vec3(.112,.132,.050);
#ifdef TOOKU
float 畦=(1.-smoothstep(.4,2.6,縁))*.42,路=(1.-smoothstep(.8,3.6,外縁))*.62;
#else
float 畦=(1.-smoothstep(.40,1.15,縁))*.80,路=(1.-smoothstep(1.2,2.3,外縁))*.92;
#endif
c=mix(c,草地,畦);c=mix(c,mix(草地,vec3(.205,.180,.110),step(.62,h3)),路);return mix(g,c,smoothstep(.34,.60,k)*.95);}
/* 深田。水の抜けない低い田。暗い泥の色にし、およそ半分の田は、畦のあいだに水を張る（田縁・田籤 … 田の色 が決めた、畦までの隔たりと一枚ごとの籤）。
   田水 … 水面の度。細かな草や土の絵を重ねず、低い眺めほど空を映す（下の 地面） */
vec3 深田の色(vec2 p,vec3 g,float k){vec4 a=textureLod(u_noise,p/211.+.37,0.),b=textureLod(u_noise,p/47.+.11,0.);float 度=smoothstep(.20,.75,k),張=smoothstep(-.02,.05,.34+(a.g-.5)*1.1+.22*smoothstep(.5,1.,k)-田籤),水=張*smoothstep(.5,1.9,田縁+(b.r-.5)*3.)*(1.-.55*smoothstep(.60,.72,b.b)*smoothstep(.45,.6,a.b));
vec3 泥=g*vec3(.60,.64,.60)+vec3(.004,.007,.008),鏡=vec3(.092,.118,.122)*(.86+.28*b.g);田水=水*度;return mix(g,mix(泥,鏡,水),度);}
vec3 畑の色(vec2 p,vec3 g,float k){if(k<.02)return g;vec2 z=textureLod(u_noise,p/1700.+.41,3.5).rg-.5;vec2 q=mat2(.891,-.454,.454,.891)*p+z*240.;float 行=floor(q.y/29.),幅=26.+36.*fract(sin(行*217.3)*7531.7),x=q.x/幅+5.*fract(sin(行*91.7)*31337.1),列=floor(x);vec2 f=vec2(fract(x)*幅,fract(q.y/29.)*29.);float 縁=min(min(f.x,幅-f.x),min(f.y,29.-f.y)),r=乱数(vec2(列,行)*1.7+.3),r2=fract(r*23.17),r3=fract(r*7.93);
vec3 土=mix(vec3(.146,.120,.070),vec3(.204,.170,.098),r2),菜=mix(vec3(.094,.126,.048),vec3(.150,.170,.070),r2),枯=vec3(.224,.200,.108),c=r<.42?土:r<.74?菜:枯;
#ifdef TOOKU
c*=.90;float 境=(1.-smoothstep(.4,2.8,縁))*.5;
#else
float 畝=.5+.5*sin((r3<.5?f.x:f.y)*1.9);c=mix(c*.79,c*1.05,畝);float 境=(1.-smoothstep(.5,1.7,縁))*.85;
#endif
c=mix(c,vec3(.108,.128,.050),境);return mix(g,c,smoothstep(.34,.60,k)*.92);}
`;
/* 城の材（城攻めの盤だけ。shiroe.js）。五 石垣、六 土塁の草、七 板葺き・柿葺き、八 塀（白壁に腰の板と狭間）、九 櫓の壁（白壁・腰の板・格子窓）、十 板塀、十一 門の扉、十二 瓦。
   k の小数は、足（〇）から頭（一）までの割。目地や窓の細かな線は、遠くではちらつくので、隔たりで薄める */
export const 城の材 = `float 鳴(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
vec3 城の色(vec3 c,float k,vec3 v,vec3 m,vec4 a,vec4 b,vec4 e,float D){float f=clamp((fract(k)-.01)/.98,0.,1.),細=1.-smoothstep(150.,650.,D),u=abs(m.x)>abs(m.z)?v.z:v.x;
if(k<6.){vec2 q=vec2(u/4.9,v.y/3.6)+vec2(a.b-.5,a.r-.5)*.5,I=floor(q),F=q-I;float A=9.,B=9.,z=0.,t=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),o=I+g,r=g+vec2(鳴(o),鳴(o+17.3))*.72+.14-F;float d=max(abs(r.x),abs(r.y)*1.08)*.55+length(r)*.45;if(d<A){B=A;A=d;z=鳴(o+5.7);t=r.y;}else B=min(B,d);}
vec3 s=c*mix(vec3(.62,.64,.68),vec3(1.38,1.28,1.10),z)*(.92-.34*t)*(.84+.32*a.g);s*=mix(1.,.22+.78*smoothstep(.015,.15,B-A),細);s=mix(c*(.80+.3*e.r)*(.88+.24*a.g),s,.35+.65*細);s*=.80+.24*f;return mix(s,s*vec3(.58,.70,.42),smoothstep(.48,.82,e.g)*.5*(1.-f*.6));}
if(k<7.){vec2 q=vec2(u+v.x*.23,v.y*1.15+u*.06);vec4 A=texture(u_noise,q/41.),B=texture(u_noise,q.yx/vec2(97.,173.)+.37),C=texture(u_noise,q/13.+.11);vec3 草=mix(vec3(.150,.172,.062),vec3(.060,.088,.030),clamp(A.g*1.2-.10,0.,1.))*(.66+.68*C.b)*(.80+.40*B.r),土=vec3(.235,.185,.118)*(.70+.60*C.r);return c*mix(草,土,smoothstep(.56,.74,A.b*.42+B.g*.40+C.g*.18+(1.-f)*.07)*.75);}
if(k<8.){float g=fract(v.y*1.55+(a.r-.5)*.35);c*=mix(.90,.66+.44*smoothstep(0.,.35,g),細)*(.76+.48*b.b)*(.90+.2*e.b);return mix(c,vec3(.115,.130,.055),smoothstep(.58,.84,e.g)*.40);}
vec3 黒=vec3(.080,.064,.050)*(.65+.7*b.b)*mix(1.,.55+.45*smoothstep(0.,.10,abs(fract(u*.42)-.5)),細),白=c*(.90+.16*e.b);
if(k<9.){vec3 s=mix(黒,白*mix(.84,1.,smoothstep(.40,.56,f)),smoothstep(.385,.405,f));float n=floor(u/8.),x=abs(fract(u/8.)-.5)*8.,丈=mod(n,2.)<.5?.10:.055;s=mix(s,vec3(.025),step(x,.42)*step(abs(f-.58),丈)*細);return s*mix(1.,.56,smoothstep(.90,.99,f));}
if(k<10.){vec3 s=mix(黒,白,smoothstep(.47,.49,f));float x=abs(fract(u/7.6)-.5)*7.6,窓=step(x,1.75)*step(abs(f-.70),.12),格=step(.5,fract(u*1.15));s=mix(s,mix(vec3(.022),vec3(.17,.125,.08),格*細*.8),窓*mix(.55,1.,細));return s*mix(1.,.55,smoothstep(.88,.99,f));}
if(k<11.){float n=floor(u/1.55),g=abs(fract(u/1.55)-.5);c*=(.70+.55*鳴(vec2(n,3.7)))*(.72+.5*b.b)*mix(1.,.40+.60*smoothstep(.5,.40,g),細);return c*(1.-.28*細*step(abs(abs(f-.5)-.28),.035));}
if(k>=12.){float x=fract(u/2.15),山=smoothstep(.50,.06,abs(x-.5)),段=fract(f*9.+.2),p=fract(v.y*.9);c*=mix(.93,.50+.78*山,細)*mix(1.,.80+.24*smoothstep(0.,.25,p),細)*(.82+.36*b.b)*(.86+.28*e.b);return c*mix(1.,.72,smoothstep(.10,.0,f));}
float g=abs(fract(u/2.1)-.5),帯=min(1.,step(abs(f-.18),.035)+step(abs(f-.50),.035)+step(abs(f-.82),.035));c*=(.74+.5*b.b)*mix(1.,.45+.55*smoothstep(.5,.42,g),細);c=mix(c,vec3(.050,.052,.056),帯*.8);return mix(c,vec3(.34,.33,.30),帯*step(abs(fract(u/1.5)-.5),.16)*細*.7);}
`;
export const 当時の筆を作る = (季, 里 = false, 城 = false) => { const 出 = { ...筆元.実の筆 }, 直す = (a, b) => { let n = 0; for (const k of Object.keys(出)) if (typeof 出[k] === "string" && 出[k].includes(a)) { 出[k] = 出[k].split(a).join(b); n++; } if (!n) throw new Error("筆の直す所が無い: " + a.slice(0, 60)); };
  if (城) { 直す(`uniform sampler2D u_noise;void main(){vec3 m=normalize(n);vec2 q=vec2(v.x*abs(m.z)`, `uniform sampler2D u_noise;` + 城の材 + `void main(){vec3 m=normalize(n);vec2 q=vec2(v.x*abs(m.z)`); 直す(`}else c*=.90+.2*e.b;`, `}else if(k.a<4.5)c*=.90+.2*e.b;else c=城の色(c,k.a,v,m,a,b,e,D);`); }
  if (城) 直す(`vec3 庭=so*vec3(.86,.88,.90);`, `vec3 庭=so*vec3(.64,.655,.67);`);      // 城の中の土は、踏み固めて少し暗い
  直す(`0.,村`, 里 ? `clamp((1.-m.a)*2.,0.,1.)+clamp((.49-m.a)*4.2,0.,1.),村` : `clamp((1.-m.a)*2.,0.,1.),村`);      // 一を越えた分は、深田の度
  /* 街道ごとの戦場（里）は、畑も塗り、盤の外の田と畑は、外の印（u_wt。赤と緑。hirano.js 盤の外の草木）から塗る。青は、海と湖の印（chikei_jitsu.js） */
  直す(`g=mix(g,g*vec3(.50,.62,.58)+vec3(.004,.010,.008),w.z);`, 里 ? `{vec2 of=max(vec2(0.),max(-p,p-u_f));float 内=1.-smoothstep(0.,30.,length(of)),深k=clamp(w.z-1.,0.,1.)*内,田k=min(w.z,1.),畑k=clamp((1.-textureLod(u_m1,p/u_f,0.).a)*2.,0.,1.);
#ifdef SOTO
vec4 外田=textureLod(u_wt,(p-u_wr.xy)/u_wr.zw,0.);田k=mix(外田.r,田k,内);畑k=mix(外田.g,畑k,内);
#endif
g=田の色(p,g,田k);if(深k>.02)g=深田の色(p,g,深k);g=畑の色(p,g,畑k);}` : `if(w.z>.02){float 外れ=length(max(vec2(0.),max(-p,p-u_f)));g=田の色(p,g,w.z*(1.-smoothstep(20.,230.,外れ+(textureLod(u_noise,p/310.,0.).r-.5)*min(外れ,160.))));}`);      // 関ヶ原と長篠は、縁の田の色が帯になって外へ延びないように、縁の先で切れ切れに消す
  /* 田。川筋に沿わない升目でも並びが揃いすぎないよう、広い斑で曲げた升に畦を引く。遠くから見る一枚では畦を太く薄くする */
  /* 里の街道と小道は、草に埋もれて途切れないように、道の土をはっきり出す（幅の狭い小道も、芯の土は必ず残す） */
  if (里) 直す(`float e=d+(a.r-.5)*6.+(b.g-.5)*5.;float 土=1.-smoothstep(-8.,6.,e);`, `float e=d+(a.r-.5)*5.+(b.g-.5)*4.;float 土=max(1.-smoothstep(-6.5,7.,e),(1.-smoothstep(.4,3.0,d+(a.r-.5)*3.4))*.70);`);
  /* 盤の外の道と川。盤の内の道の絵は、縁から先へ真っすぐ延びてしまうので、縁ですぐ消す */
  出.外面 = 出.外面.replace(`uniform vec4 u_wr;`, `uniform vec4 u_wr;uniform sampler2D u_wt,u_wl;uniform vec4 u_wq;`); 直す(`vec4 地の色(vec2 p,vec3 n,float 凹,`, 外の線筆 + `vec4 地の色(vec2 p,vec3 n,float 凹,`);
  /* 深田の水面。焼いた絵の透けを、草〇〜土〇.八・水一と読む */
  if (里) { 直す(`return vec4(c,max(t,max(w.w*.82,w.x*.9)));}`, `return vec4(c,mix(max(t,max(w.w*.82,w.x*.9))*.8,1.,田水*(1.-t)*(1.-w.x)*(1.-w.w)));}`);
    直す(`mix(vec3(1.),texture(u_soil,p/13.).rgb/u_ms,.75),c.a);o=vec4(調(霞(c.rgb/.55*g,v)),1.);`, `mix(vec3(1.),texture(u_soil,p/13.).rgb/u_ms,.75),min(c.a*1.25,1.));float 水=smoothstep(.86,.97,c.a);vec3 色=c.rgb/.55*mix(g,vec3(1.),水);if(水>.004){vec3 d=normalize(v-u_cam);色=mix(色,空色(vec3(d.x,abs(d.y),d.z))*.62,水*(.03+.80*pow(1.-max(-d.y,0.),4.)));}o=vec4(調(霞(色,v)),1.);`); }
  直す(`float q=1.-smoothstep(-10.,200.,ol);`, `float q=1.-smoothstep(0.,16.,ol);`);
  直す(`vec4 k=度(p),w=岸(p);mat2 r1`, `vec4 k=度(p),w=岸(p);
#ifdef SEN
{vec4 線=線値=外の線(p);k.x=max(k.x,線.x*.68);w.y=max(w.y,線.y);w.x=max(w.x,線.z*(1.-w.y)*.9);}
#endif
mat2 r1`);
  直す(`林=smoothstep(.25,.75,k.z);`, `林=smoothstep(.25,.75,k.z);
#ifdef SEN
林*=smoothstep(1.,9.,線値.w);
#endif
`);
  if (里) { 直す(`vec4 地の色(vec2 p,vec3 n,float 凹,`, 里の田畑 + `vec4 地の色(vec2 p,vec3 n,float 凹,`);
    /* 平地の微高地の縁（二、三歩の高さの短い斜面）は、引いた眺めでは黒い輪の筋に、中ほどの眺めでは黒いしみに見えるので、緩い傾きの陰りだけを弱める（盤ぜんぶの一枚では強く、近くの一枚では軽く）。山の斜面は元のまま */
    直す(`void main(){vec4 f=面(p);vec3 n=normalize(f.xyz*2.-1.);`, `void main(){vec4 f=面(p);vec3 n=normalize(f.xyz*2.-1.);
#ifdef TOOKU
{float k=smoothstep(.030,.080,1.-n.y);n=normalize(vec3(n.x*mix(.30,1.,k),n.y,n.z*mix(.30,1.,k)));f.w=mix(.5+(f.w-.5)*.4,f.w,k);}
#else
{float k=smoothstep(.035,.090,1.-n.y);n=normalize(vec3(n.x*mix(.58,1.,k),n.y,n.z*mix(.58,1.,k)));f.w=mix(.5+(f.w-.5)*.65,f.w,k);}
#endif
`);
    /* 盤の外の林は、近くから見ると梢の模様が大きすぎるので、近くでは暗い地だけにして、木を立てて見せる（hirano.js 盤の外の草木） */
    直す(`林=smoothstep(.25,.75,k.z);`, `林=smoothstep(.25,.75,k.z)*smoothstep(500.,1500.,D);`);
    直す(`o=vec4(調(霞(g,v)),1.);`, `
#ifdef UMI
g=mix(g,vec3(.123,.175,.132),smoothstep(.40,.54,textureLod(u_wt,(p-u_wr.xy)/u_wr.zw,0.).b));
#endif
o=vec4(調(霞(g,v)),1.);`);
    直す(`
mat2 r1`, `
#ifdef SOTO
{float 海=textureLod(u_wt,(p-u_wr.xy)/u_wr.zw,0.).b*smoothstep(0.,14.,length(max(vec2(0.),max(-p,p-u_f))));w.y=max(w.y,smoothstep(.46,.54,海));w.x=max(w.x,smoothstep(.16,.40,海)*(1.-w.y)*.9);}
#endif
mat2 r1`); }
  else 直す(`vec4 地の色(vec2 p,vec3 n,float 凹,`, `vec3 田の色(vec2 p,vec3 g,float k){if(k<.02)return g;vec2 z=textureLod(u_noise,p/2300.+.23,3.5).rg-.5,y=textureLod(u_noise,p/760.+.61,4.5).ba-.5;vec2 q=mat2(.978,.208,-.208,.978)*p+z*420.+y*70.;float 行=floor(q.y/15.),幅=24.+26.*fract(sin(行*311.7)*9631.3),x=q.x/幅+7.*fract(sin(行*127.1)*43758.5),列=floor(x);vec2 f=vec2(fract(x)*幅,fract(q.y/15.)*15.);float 縁=min(min(f.x,幅-f.x),min(f.y,15.-f.y)),r=fract(sin(dot(vec2(列,行),vec2(12.9898,78.233)))*43758.5453),r2=fract(r*17.31);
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
