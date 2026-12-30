/* ==========================================================================
   背中越しの城（実際の土地の盤の城攻め。WebGL で描く）

   遊ぶ人の申し出：「城攻めのマップは今までと変わりがありません。こちらも合戦モード同様、リアルに作り変えていきたいです。」
   遠近のある眺め（battle/jitsu/egaku.js）が立てる城と同じ頂（battle/jitsu/shiroe.js。石垣・土塁・塀・門・枡形・矢倉・御殿・天守・出城・付城）を、
   背中越しの地（hitori/chi_gl.js 実の地を描く）にも立てる。ここに置くのは、
     城の地の網 … 曲輪の縁・堀の際・門の坂の角に目をそろえた、城のところだけの地の網（荒い遠い網では、段が塀の外へはみ出すため）
     城の頂     … 遠近のある眺めの頂を、背中越しの縮みに直したもの。門が開く・破れるなど、有り様が変わったときだけ積み直す
     扉と道具   … 傷み、破れて倒れる城門の扉、崩れていく枡形の塀、攻城の道具（破城槌・竹束・井楼）。形と動きの式は、遠近のある眺めと同じ
                  （battle/jitsu/dougu.js）。有り様は battle/kougu.js が決める
     壁の陰     … 兵・木・草は地の絵のあとに画布で重ねるので、塀や櫓の向こうの者を隠すために、画の横の筋ごとに控える、壁の隔たりと頭の仰ぎ
     写しの腕   … 写しと自分のあいだに曲輪の段や塀が入るとき、写しを自分のほうへ寄せる割
   丈は、遠近のある眺めと同じく「人と城の釣り合い」が合うように縮める（battle/jitsu/ashimoto.js 城の丈の割）。所と幅は盤の規則のまま
   ========================================================================== */
import { clamp, mix, 揺らぎの画 } from "../battle/jitsu/gl.js";
import { 乱 } from "../battle/jitsu/sozai.js";
import { 城の静かなものを組む, 城の動くものを組む, 城の門ら, 水堀の面 } from "../battle/jitsu/shiroe.js";
import { 並び, 道具の型ら, 扉を並べる, 道具を並べる, 楼の足, 束の横, 崩れの型, 残る線, 割れの式, 道具の材, 動きの式 } from "../battle/jitsu/dougu.js";
import { 背の割, 槌の寄せ, 崩れの間, 楼の寸, 束の寸 } from "../battle/kougu.js";
import { 動時 } from "../battle/rittai_fuda.js";
import { 城の材 } from "../battle/jitsu/toji.js";
import { 城の丈の割 } from "../battle/jitsu/ashimoto.js";

const 尺 = 0.46, 絵の歩 = 3.2;                               // 絵の歩 … 遠近のある眺めの、一メートルの歩数（石垣の石・窓・瓦の寸法は、これに合わせてある）

/* 城の立つもの。手（ashimoto.js 足もとを作る）に一度だけ添える。
   頂 … 動かないもの、建 … 通り抜けられない建物の四角（盤の歩。元 … 崩れれば通れるもの）、線 … 向こうを隠す線の並び、覆 … 下をくぐれるものの塊（八つの角の、世界の m）。見る() … 動くもののいまの頂と線（版が進めば積み直す）
   門ら … 扉を描くための門の並び、攻 … 打たれる門と攻城の道具の有り様（battle/kougu.js。hitori/senaka.js が一コマごとに 攻めを据える で渡す）、具線・具覆 … 道具が隠すもの */
export function 城の手(手) {
  if (!手 || !手.場.実.城) return null; if (手.城の手) return 手.城の手;
  const { 場 } = 手, 実 = 場.実, 控 = { 遮: [], 建: [] }, 頂 = 城の静かなものを組む(実, 控), 動 = (場.量った盤 && 場.量った盤.動建) || 城の動くものを組む(実, (x, y) => 場.引く(実.内, x, y));
  /* 隠す線を、世界の m で六つ組に並べる：x0, z0, x1, z1, 頭の高さ0, 頭の高さ1 */
  const 線に = (L) => { const o = new Float32Array(L.length * 6); L.forEach(([x0, y0, x1, y1, a, b], i) => o.set([x0 * 尺, -y0 * 尺, x1 * 尺, -y1 * 尺, 手.城の丈(x0, y0, a) * 尺, 手.城の丈(x1, y1, b) * 尺], i * 6)); return o; };
  /* 丈を縮めない線と天井。俯瞰と同じ描き手で描くとき（hitori/senaka.js 遠い絵で描く）に、写しの腕を量るのに使う */
  const 素の線に = (L) => { const o = new Float32Array(L.length * 6); L.forEach(([x0, y0, x1, y1, a, b], i) => o.set([x0 * 尺, -y0 * 尺, x1 * 尺, -y1 * 尺, a * 尺, b * 尺], i * 6)); return o; }, 素 = { 線: [素の線に(控.遮), new Float32Array(0)], 天: [] };
  const 塊に = ([x, y, ux, uy, a, b, y0, y1, a2, b2]) => { const o = new Float32Array(24); [[a, b, y0], [a2, b2, y1]].forEach(([p, q, h], k) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([s, t], i) => { const X = x + ux * p * s - uy * q * t, Y = y + uy * p * s + ux * q * t; o.set([X * 尺, 手.城の丈(X, Y, h) * 尺, -Y * 尺], (k * 4 + i) * 3); })); return o; };
  const 線 = [線に(控.遮), new Float32Array(0)]; let 版 = -1, 動頂 = null;
  for (const f of 実.城.形.m.fac || []) if (f.kind === "矢倉") 控.建.push({ x: f.x, y: f.y, hw: f.r * 0.8 + 1, hh: f.r * 0.8 + 1, 元: f, 向: f.向 || 0 });
  /* 道具の塊。芯（盤の歩）と足の高さから、型の中の四角（横の半幅 a・b は前後の端、高さ h0〜h1、上の横の半幅 a2）を、縮めて置く */
  const 立 = (x, y) => 手.橋床(x, y) ?? 手.高(x, y), 具の塊 = (o, fx, fy, 基, x0, x1, z0, z1, h0, h1, 細 = 1) => { const q = new Float32Array(24); [[h0, 1], [h1, 細]].forEach(([h, k], n) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(([a, z], i) => { const X = o.x + (fx * z + fy * a * k) * 背の割, Y = o.y + (fy * z - fx * a * k) * 背の割; q.set([X * 尺, (基 + h * 背の割) * 尺, -Y * 尺], (n * 4 + i) * 3); })); return q; };
  return (手.城の手 = { 頂, 建: 控.建, 線, 覆: [], 天: [], 素, 立, 門ら: 動.門ら || 城の門ら(実), 攻: null, 具線: [], 具覆: [],
    /* 近く（世界の所 cx・cz から百三十 m）の道具が隠すものを量る。竹束は線、槌と井楼は塊。槌は長いので、前後を四つに分ける（脇に立つ兵を隠さないため）。
       破れたばかりの門では、倒れきるまでの塀と扉も隠す（倍の遠さまで） */
    攻めを据える(S, cx, cz) { this.攻 = S; const 覆 = this.具覆 = [], L = []; this.具線 = []; if (!S) return; const 近い = (o, 倍 = 1) => Math.abs(o.x * 尺 - cx) < 覆う遠さ * 倍 && Math.abs(-o.y * 尺 - cz) < 覆う遠さ * 倍;
      for (const 門 of this.門ら) if (門.元.broken && 近い({ x: 門.C[0], y: 門.C[1] }, 2)) { const 様 = S.門ら.find((q) => q.g === 門.元); if (様 && 様.破刻 != null && 動時.刻 - 様.破刻 < 崩れの間) this.具線.push(線に(残る線(門, 様, (門.崩れ || (門.崩れ = 崩れの型(門))).節ら))); }
      for (const u of S.束ら) if (u.倒 < 0.5 && 近い(u)) { const s = Math.sin(u.向), c = Math.cos(u.向), a = 束の寸.幅 / 2 * 束の横(背の割), h = (立(u.x, u.y) + 6.2 * 背の割) * 尺; L.push((u.x + s * a) * 尺, -(u.y - c * a) * 尺, (u.x - s * a) * 尺, -(u.y + c * a) * 尺, h, h); } this.具線.push(new Float32Array(L));
      for (const o of S.槌ら) if (近い(o)) { const fx = Math.cos(o.向), fy = Math.sin(o.向), 寄 = 槌の寄せ(背の割), 芯 = { x: o.x + fx * 寄, y: o.y + fy * 寄 }, 基 = 立(芯.x, 芯.y); for (let i = 0; i < 4; i++) { const z0 = -8.4 + i * 4.1, z1 = z0 + 4.1; 覆.push(具の塊(芯, fx, fy, 基, -4.7, 4.7, z0, z1, 0, 6.3), 具の塊(芯, fx, fy, 基, -5.1, 5.1, z0, z1, 6.1, 10, 0.06)); } 覆.push(具の塊(芯, fx, fy, 基, -1.4, 1.4, 8, 10.9 + o.突, 3.6, 6.4)); }
      for (const o of S.楼ら) if (近い(o) && !(o.高 < 1)) { const fx = Math.cos(o.向), fy = Math.sin(o.向), 基 = 楼の足(o, 立, 背の割), 台 = 楼の寸.台; 覆.push(具の塊(o, fx, fy, 基, -4.8, 4.8, -4.8, 4.8, 台 - 0.5, 台 + 3.4)); for (const a of [-1, 1]) for (const b of [-1, 1]) { 覆.push(具の塊(o, fx, fy, 基, a * 4.6 - 0.6, a * 4.6 + 0.6, b * 4.6 - 0.6, b * 4.6 + 0.6, 0.9, 11)); const x = a * 4.95; 覆.push(具の塊(o, fx, fy, 基, x - 0.5, x + 0.5, b * 3.9 - 1.5, b * 3.9 + 1.5, 0, 3.3)); } } },
    見る() { const r = 動.見る(); if (r.版 !== 版) { 版 = r.版; 動頂 = r.頂; 線[1] = 線に(r.遮); this.覆 = r.覆.map(塊に); this.天 = r.天.map(([x, y, ux, uy, a, b, h]) => [x * 尺, -y * 尺, ux, -uy, a * 尺, b * 尺, 手.城の丈(x, y, h) * 尺]); 素.線[1] = 素の線に(r.遮); 素.天 = r.天.map(([x, y, ux, uy, a, b, h]) => [x * 尺, -y * 尺, ux, -uy, a * 尺, b * 尺, h * 尺]); } return { 版, 頂: 動頂 }; } });
}

/* ---- 頂 ---- */
/* 十の数の頂（所3・面の向き3・色3・材1）を、二十八バイトに詰める：所（世界の m）3・もとの高さ・材・面の向き（一バイトずつ）・色（平方根で一バイトずつ） */
function 頂を詰める(手, V) {
  const n = V.length / 10, B = new ArrayBuffer(n * 28), f = new Float32Array(B), s = new Int8Array(B), u = new Uint8Array(B);
  for (let i = 0, o = 0, p = 0; i < n; i++, o += 10, p += 7) {
    const x = V[o], h = V[o + 1], y = V[o + 2], a = V[o + 3], b = V[o + 4] / 城の丈の割, c = V[o + 5], L = 127 / (Math.hypot(a, b, c) || 1), q = p * 4;
    f[p] = x * 尺; f[p + 1] = 手.城の丈(x, y, h) * 尺; f[p + 2] = -y * 尺; f[p + 3] = h; f[p + 4] = V[o + 9];
    s[q + 20] = a * L; s[q + 21] = b * L; s[q + 22] = -c * L; for (let k = 0; k < 3; k++) u[q + 24 + k] = Math.sqrt(clamp(V[o + 6 + k], 0, 1)) * 255 + 0.5;
  }
  return B;
}
/* 書き付け。写しの式は chi_gl.js 頂の書 と同じ。面の絵柄は、遠近のある眺めと同じ書き付け（toji.js 城の材・fude.js 建面）を、絵の歩に直した所で引く。
   u_ana … 写しと自分のあいだに残った壁に開ける穴（画の所 x・y、半径、これより手前だけに開ける奥行き）。u_asi … 自分の足もとより少し上の高さ（これより低い土手や土の高まりには開けない） */
const 頂の書 = `
attribute vec3 a_p; attribute vec2 a_k; attribute vec3 a_n; attribute vec3 a_c;
uniform vec3 u_cam; uniform vec4 u_dir; uniform vec2 u_pc; uniform vec2 u_k; uniform vec2 u_nf;
varying vec3 v_v; varying vec3 v_n; varying vec4 v_c; varying vec3 v_d;
void main() {
  float dx = a_p.x - u_cam.x, dz = a_p.z - u_cam.z, ry = a_p.y - u_cam.y;
  float rx = dx * u_dir.z + dz * u_dir.w;
  float rz = dx * u_dir.x + dz * u_dir.y;
  float yc = ry * u_pc.x + rz * u_pc.y;
  float zc = -ry * u_pc.y + rz * u_pc.x;
  float n = u_nf.x, f = u_nf.y;
  gl_Position = vec4(u_k.x * rx, u_k.y * yc, (f + n) / (f - n) * zc - 2.0 * f * n / (f - n), zc);
  v_v = vec3(a_p.x * ${絵の歩.toFixed(1)}, a_k.x, -a_p.z * ${絵の歩.toFixed(1)}); v_n = vec3(a_n.x, a_n.y, -a_n.z);
  v_c = vec4(a_c * a_c, a_k.y); v_d = vec3(sqrt(dx * dx + dz * dz), zc, a_p.y);
}`;
const 英名 = (s) => s.replace(/[^\x00-\x7f]/g, (c) => "z" + c.codePointAt(0).toString(16));
/* 具 … 扉と道具の面（型の中の座標で絵柄を引き、扉には傷みの割れを開ける） */
const 面の書 = (霞の筋, 具 = false) => `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_noise; uniform vec3 u_haze; uniform float u_hz; uniform vec3 u_L; uniform vec4 u_ana; uniform float u_asi;
varying vec3 v_v; varying vec3 v_n; varying vec4 v_c; varying vec3 v_d;${具 ? " varying vec3 v_g; uniform vec4 u_w; uniform float u_gen;" : ""}
${英名((城の材 + (具 ? 割れの式 + 道具の材 : "")).replace(/texture\(/g, "texture2D("))}
void main() {${具 ? "\n  if (v_v.y > u_gen) discard;" : ""}
  if (v_d.y < u_ana.w && v_d.z > u_asi) { vec2 r = (gl_FragCoord.xy - u_ana.xy) / vec2(u_ana.z, u_ana.z * 1.35); float q = dot(r, r);
    if (q < 0.55 + 0.45 * fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453)) discard; }
  vec3 m = normalize(${具 ? "v_g" : "v_n"}), v = v_v, c = v_c.rgb; float k = v_c.a;${具 ? " bool to = k > 10.9 && k < 12.0; if (!to) v += vec3(u_w.y * 37.0, 0.0, u_w.y * 91.0);" : ""} float D = v_d.x * ${絵の歩.toFixed(1)}, up = step(0.9, abs(m.y));
  vec2 q = vec2(v.x * abs(m.z) + v.z * abs(m.x) + up * v.x, v.y + up * v.z);
  vec4 a = texture2D(u_noise, q / 11.0), b = texture2D(u_noise, q / vec2(3.1, 23.0)), e = texture2D(u_noise, q / 47.0);
  if (k < 0.5) c *= 0.80 + 0.42 * a.b + 0.10 * e.r;
  else if (k < 1.5) { c *= 0.62 + 0.55 * b.b + 0.30 * (a.a - 0.5); c = mix(c, vec3(0.17, 0.19, 0.08), smoothstep(0.58, 0.80, e.g) * 0.5); }
  else if (k < 2.5) c *= (0.62 + 0.62 * (0.5 + 0.5 * sin(q.x * 3.6))) * (0.82 + 0.36 * a.r);
  else if (k < 3.5) c *= (smoothstep(0.0, 0.07, abs(fract(q.x * 0.55) - 0.5)) * 0.35 + 0.70) * (0.70 + 0.6 * b.b);
  else if (k < 4.5) c *= 0.90 + 0.2 * e.b;${具 ? 英名("\n  else if (k >= 13.0) c = 道具の色(c, k, v_v, m, 1.0 - smoothstep(90.0, 360.0, D), b.b);") : ""}
  else c = ${英名("城の色")}(c, k, v, m, a, b, e, D);${具 ? 英名(`
  if (to && u_w.x > 0.004) { vec4 z = 扉の割れ(vec2(abs(v_v.x), v_v.y), u_w); if (z.x > 0.5) discard; c = mix(c, vec3(0.66, 0.475, 0.265) * (0.50 + 0.80 * b.b), clamp(z.y * 0.82 + z.z * 0.55, 0.0, 0.85)) * (1.0 - 0.78 * z.w); }
  m = normalize(v_n);`) : ""}
  vec3 l = vec3(1.42, 1.28, 1.02) * max(dot(m, vec3(u_L.x, u_L.y, -u_L.z)), 0.0) + mix(vec3(0.22, 0.20, 0.15), vec3(0.46, 0.52, 0.60), 0.5 + 0.5 * m.y);
  c = pow(clamp(c * l, 0.0, 1.0), vec3(1.0 / 2.2));
  float v_d1 = v_d.x; ${霞の筋.replace(/v_d\b/g, "v_d1")}
  gl_FragColor = vec4(mix(c, u_haze, t), 1.0);
}`;
/* 城の筆と絵を据える。霞の筋 … chi_gl.js 実の霞 */
export function 城の筆を作る(gl, 霞の筋) {
  const 作 = (種, 書) => { const s = gl.createShader(種); gl.shaderSource(s, 書); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "城の書き損じ"); return s; };
  const p = gl.createProgram(); gl.attachShader(p, 作(gl.VERTEX_SHADER, 頂の書)); gl.attachShader(p, 作(gl.FRAGMENT_SHADER, 面の書(霞の筋))); ["a_p", "a_k", "a_n", "a_c"].forEach((n, i) => gl.bindAttribLocation(p, i, n));
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "城の結び損じ");
  const u = {}; for (const n of ["u_cam", "u_dir", "u_pc", "u_k", "u_nf", "u_noise", "u_haze", "u_hz", "u_L", "u_ana", "u_asi"]) u[n] = gl.getUniformLocation(p, n);
  const 絵 = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, 絵); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, 揺らぎの画(乱)); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return { p, u, 絵 };
}

/* 扉と道具の筆。型（一つにつき十三の数の頂）は遠近のある眺めと同じものを、一つずつ並びの数を渡して描く（近くに出るのは、多くても百ほど） */
const 具の頂書 = 英名(`
attribute vec3 a_p; attribute vec3 a_n; attribute vec4 a_c; attribute vec3 a_d;
uniform vec4 u_i[3]; uniform float u_aka; uniform vec3 u_cam; uniform vec4 u_dir; uniform vec2 u_pc; uniform vec2 u_k; uniform vec2 u_nf;
varying vec3 v_v; varying vec3 v_n; varying vec4 v_c; varying vec3 v_d; varying vec3 v_g;
${動きの式}
void main() {
  vec3 P, p; 据える(a_p, a_n, a_d, u_i[0], u_i[1], u_i[2], P, v_n, p, v_g); P = vec3(P.x, P.y, -P.z) * ${尺.toFixed(2)};
  float dx = P.x - u_cam.x, dz = P.z - u_cam.z, ry = P.y - u_cam.y, rx = dx * u_dir.z + dz * u_dir.w, rz = dx * u_dir.x + dz * u_dir.y, yc = ry * u_pc.x + rz * u_pc.y, zc = -ry * u_pc.y + rz * u_pc.x, n = u_nf.x, f = u_nf.y;
  gl_Position = vec4(u_k.x * rx, u_k.y * yc, (f + n) / (f - n) * zc - 2.0 * f * n / (f - n), zc);
  v_v = p * ${(尺 * 絵の歩).toFixed(4)}; v_c = vec4(a_c.rgb * u_aka, a_c.a); v_d = vec3(sqrt(dx * dx + dz * dz), zc, P.y);
}`);
export function 具の筆を作る(gl, 霞の筋) {
  const 作 = (種, 書) => { const s = gl.createShader(種); gl.shaderSource(s, 書); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "道具の書き損じ"); return s; };
  const p = gl.createProgram(); gl.attachShader(p, 作(gl.VERTEX_SHADER, 具の頂書)); gl.attachShader(p, 作(gl.FRAGMENT_SHADER, 面の書(霞の筋, true))); ["a_p", "a_n", "a_c", "a_d"].forEach((n, i) => gl.bindAttribLocation(p, i, n));
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "道具の結び損じ");
  const u = {}; for (const n of ["u_i", "u_aka", "u_w", "u_gen", "u_cam", "u_dir", "u_pc", "u_k", "u_nf", "u_noise", "u_haze", "u_hz", "u_L", "u_ana", "u_asi"]) u[n] = gl.getUniformLocation(p, n);
  const 型 = {}, 積 = {}; for (const [k, v] of Object.entries(道具の型ら())) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); 型[k] = { b, 数: v.length / 13 }; 積[k] = 並び(); }
  return { p, u, 型, 積, 塀積: 並び() };
}

/* ---- 城の地の網 ---- */
/* 網の目（盤の歩）と、遠い網を抜く窓（世界の m。遠い網の間 s にそろえる） */
export function 城の筋(形, s) {
  const { x: cx, y: cy, t, 内, 外, 層, 出城, 折 } = 形, 余 = 30, 下 = Math.max(外[1], 出城 ? 出城.y + 出城.hh + t + 出城.堀 : 0), X = [], Y = [];
  const 窓 = [Math.floor((cx - 外[0] - 余) * 尺 / s) * s, Math.ceil((cx + 外[0] + 余) * 尺 / s) * s, Math.floor(-(cy + 下 + 余) * 尺 / s) * s, Math.ceil(-(cy - 外[1] - 余) * 尺 / s) * s];
  const 縁 = (L, c, 半) => { for (const q of [-1, 1]) for (const e of [-4, -1.4, 1.4, 4]) L.push(c + q * (半 + e)); }, 堀 = (L, c, a, b) => { for (const q of [-1, 1]) for (const v of [a, a + 3.5, a + 7, b - 7, b - 3.5, b]) L.push(c + q * v); }, 両 = (L, c, w) => { for (const q of [-1, 1]) for (const e of [-0.5, 0.5]) L.push(c + q * (w + e)); };
  /* 折れ線の縄張りの城は、塀が斜めに走るので、目を縁にそろえず、細かな目をいちように引く（段の崖は、石垣と土塁の絵の裏に収まる。nawagata.js 折の段） */
  if (!折) { 堀(X, cx, 内[0], 外[0]); 堀(Y, cy, 内[1], 外[1]); }
  if (!折) for (const l of 層) { 縁(X, cx + l.x, l.hw); 縁(Y, cy + l.y, l.hh);
    for (const g of l.門) { const 横 = g.face === "S" || g.face === "N", s2 = g.face === "S" || g.face === "E" ? 1 : -1, U = 横 ? X : Y, V = 横 ? Y : X, u = (横 ? cx + l.x : cy + l.y), v = (横 ? cy + l.y : cx + l.x), 半 = 横 ? l.hh : l.hw;
      両(U, u + g.off, g.w / 2 + 9); for (let k = 0; k <= 8; k++) V.push(v + s2 * mix(半 - 28, 半 + t * 2 + g.masu, k / 8)); if (!l.i) for (const q of [-1, 1]) for (const w of [g.w * 0.8, g.w * 0.8 - 7]) U.push(u + g.開 + q * w); } }
  if (出城) { const x = cx + 出城.x, y = cy + 出城.y; 縁(X, x, 出城.hw); 縁(Y, y, 出城.hh); 堀(X, x, 出城.hw + t, 出城.hw + t + 出城.堀); 堀(Y, y, 出城.hh + t, 出城.hh + t + 出城.堀); for (const g of 出城.門) { 両(X, x + g.off, g.w / 2 + 4); 両(X, x + g.off, g.w * 0.8); } 両(X, x + 出城.口.off, 出城.口.w / 2 + 3); 両(X, x + 出城.口.off, 出城.口.w * 0.8); for (let k = 0; k <= 5; k++) { const v = mix(出城.hh - 24, 出城.hh + t, k / 5); Y.push(y + v, y - v); } }
  /* 窓から九歩外まで広げて、遠い網と重ねる。端の目は二重にし、外の目は地の下へ垂らす（遠い網との境に隙間を見せない） */
  const 詰める = (L, a, b, 間) => { const S = [a, ...L.filter((v) => v > a + 0.5 && v < b - 0.5).sort((p, q) => p - q), b], 出 = [a, a]; for (let i = 1; i < S.length; i++) { const 前 = 出[出.length - 1], d = S[i] - 前; if (d < 0.45 && i < S.length - 1) continue; const n = Math.ceil(d / 間); for (let k = 1; k <= n; k++) 出.push(前 + d * k / n); } 出.push(出[出.length - 1]); return 出; };
  let 間 = 折 ? 5 : 18, xs, ys; do { xs = 詰める(X, 窓[0] / 尺 - 9, 窓[1] / 尺 + 9, 間); ys = 詰める(Y, -窓[3] / 尺 - 9, -窓[2] / 尺 + 9, 間); 間 *= 折 ? 1.08 : 1.25; } while (xs.length * ys.length > 65000);
  return { xs, ys, 窓 };
}
/* 頂は chi_gl.js の網と同じ七つ組（所・面の向き・地の高さ）。面の向きは、曲輪の段を除いた高さから量る（段の崖は、石垣と土塁の絵が覆う） */
export function 城の網を量る(手, s) {
  const { xs, ys, 窓 } = 城の筋(手.場.実.城.形, s), nx = xs.length, ny = ys.length, v = new Float32Array(nx * ny * 7), idx = new Uint16Array((nx - 1) * (ny - 1) * 6), 区 = [], 組 = 22; let q = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = xs[i], y = ys[j], 端 = !i || !j || i === nx - 1 || j === ny - 1, h = (手.描く高(x, y) - (端 ? 14 : 0)) * 尺, dx = 手.向きの高(x + 3, y) - 手.向きの高(x - 3, y), dy = 手.向きの高(x, y + 3) - 手.向きの高(x, y - 3), L = Math.hypot(dx, 6, dy), k = (j * nx + i) * 7;
    v[k] = x * 尺; v[k + 1] = h; v[k + 2] = -y * 尺; v[k + 3] = -dx / L; v[k + 4] = 6 / L; v[k + 5] = dy / L; v[k + 6] = h; }
  for (let J = 0; J < ny - 1; J += 組) for (let I = 0; I < nx - 1; I += 組) { const 始 = q, J2 = Math.min(ny - 1, J + 組), I2 = Math.min(nx - 1, I + 組); let 低 = Infinity, 上 = -Infinity;
    for (let j = J; j < J2; j++) for (let i = I; i < I2; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    for (let j = J; j <= J2; j++) for (let i = I; i <= I2; i++) { const h = v[(j * nx + i) * 7 + 1]; if (h < 低) 低 = h; if (h > 上) 上 = h; }
    const x0 = xs[I] * 尺, x1 = xs[I2] * 尺, z0 = -ys[J2] * 尺, z1 = -ys[J] * 尺; 区.push([(x0 + x1) / 2, (低 + 上) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0, 上 - 低) / 2 + 1, 始, q - 始]); }
  return { v, idx, 区, 窓 };
}
/* 水堀の水面。四つの板。値は七つ組（底までの深さで色が決まる） */
export function 堀の板(手) { const 面 = 水堀の面(手.場.実), v = new Float32Array(面.length * 28), idx = new Uint16Array(面.length * 6); 面.forEach(([x0, x1, y0, y1, h], i) => { const y = (h - 手.低) * 尺; [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(([a, b], k) => v.set([a * 尺, y, -b * 尺, 0, 1, 0, y - 2.2], (i * 4 + k) * 7)); idx.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6); }); return 面.length ? { v, idx } : null; }

/* ---- 描く ---- */
/* 城の頂の束を据える（盤が替わったとき） */
export function 城を据える(gl, 手) { const 城 = 城の手(手), 静 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, 静); gl.bufferData(gl.ARRAY_BUFFER, 頂を詰める(手, 城.頂), gl.STATIC_DRAW); return { 手, 城, 静, 静数: 城.頂.length / 10, 動: gl.createBuffer(), 動数: 0, 版: -1 }; }
export function 城を捨てる(gl, 城) { if (城) { gl.deleteBuffer(城.静); gl.deleteBuffer(城.動); for (const e of (城.塀 || new Map()).values()) gl.deleteBuffer(e.b); } }
/* 眺 … { C, W, H, F, 倍, 縦（画布の画素の丈）, 霞, 霞尺, L } */
export function 城を描く(gl, 筆, 城, 眺) {
  const { u } = 筆, 今 = 城.城.見る(); if (今.版 !== 城.版) { 城.版 = 今.版; gl.bindBuffer(gl.ARRAY_BUFFER, 城.動); gl.bufferData(gl.ARRAY_BUFFER, 頂を詰める(城.手, 今.頂), gl.DYNAMIC_DRAW); 城.動数 = 今.頂.length / 10; }
  写しを渡す(gl, 筆, 筆.絵, 眺);
  for (const [束, 数] of [[城.静, 城.静数], [城.動, 城.動数]]) { if (!数) continue; gl.bindBuffer(gl.ARRAY_BUFFER, 束); for (const [i, n, 型, 正, 始] of [[0, 3, gl.FLOAT, false, 0], [1, 2, gl.FLOAT, false, 12], [2, 3, gl.BYTE, true, 20], [3, 3, gl.UNSIGNED_BYTE, true, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, 型, 正, 28, 始); } gl.drawArrays(gl.TRIANGLES, 0, 数); }
  gl.disableVertexAttribArray(3);
}
const 写しを渡す = (gl, { p, u }, 絵, { C, W, H, F, 倍, 縦, 霞, 霞尺, L }) => {
  gl.useProgram(p); gl.uniform3f(u.u_cam, C.x, C.h, C.z); gl.uniform4f(u.u_dir, C.fx, C.fz, C.rx, C.rz); gl.uniform2f(u.u_pc, C.cs, C.sn); gl.uniform2f(u.u_k, 2 * F / W, 2 * F / H); gl.uniform2f(u.u_nf, 0.3, 14000); gl.uniform3f(u.u_haze, ...霞); gl.uniform1f(u.u_hz, 霞尺); gl.uniform3f(u.u_L, ...L);
  const 穴 = C.穴; if (穴) gl.uniform4f(u.u_ana, 穴.x * 倍, 縦 - 穴.y * 倍, 穴.r * 倍, 穴.奥); else gl.uniform4f(u.u_ana, 0, 0, 1, -1e6); gl.uniform1f(u.u_asi, 穴 ? 穴.足 : 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, 絵); gl.uniform1i(u.u_noise, 0);
};
/* 門の扉・崩れていく枡形の塀・攻城の道具・飛ぶ木っ端を描く。写しから 具の遠さ m（扉は 扉の遠さ m）より遠いものと、画に掛からないものは描かない */
const 具の遠さ = 320, 扉の遠さ = 1000;
export function 道具を描く(gl, 筆, 絵, 城, 眺) {
  const { C, W, F } = 眺, { u, 型, 積, 塀積 } = 筆, { 手 } = 城, { 門ら, 攻: S, 立 } = 城.城, 横割 = W / 2 / F, 刻 = 動時.刻; let 回 = 0;
  const 映る = (x, y, 余, 遠 = 具の遠さ) => { const dx = x * 尺 - C.x, dz = -y * 尺 - C.z, f = dx * C.fx + dz * C.fz, r = 余 * 尺 + 1; return f > -r && f < 遠 && Math.abs(dx * C.rx + dz * C.rz) < Math.max(0, f) * 横割 + r * 1.6; };
  for (const k in 積) 積[k].空ける(); const 背 = { 割: 背の割, 丈: 手.城の丈, 立 }; for (const 門 of 門ら) if (映る(門.C[0], 門.C[1], 門.W, 扉の遠さ)) 扉を並べる(積.扉, 門, S && S.門ら.find((q) => q.g === 門.元), 背); if (S) 道具を並べる(積, S, 立, 映る, 背の割);
  写しを渡す(gl, 筆, 絵, 眺);
  const 描く = (束, 数, 積ん) => { if (!積ん.数) return; gl.bindBuffer(gl.ARRAY_BUFFER, 束); [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 3, 40]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 52, o); }); const V = 積ん.見る(), r = 尺 * 絵の歩; for (let i = 0; i < V.length; i += 16) { gl.uniform4fv(u.u_i, V.subarray(i, i + 12)); gl.uniform1f(u.u_aka, V[i + 13]); gl.uniform4f(u.u_w, V[i + 11], V[i + 12], Math.abs(V[i + 4]) * r, V[i + 5] * r); gl.uniform1f(u.u_gen, V[i + 14]); gl.drawArrays(gl.TRIANGLES, 0, 数); 回++; } };
  for (const k in 積) 描く(型[k].b, 型[k].数, 積[k]);
  /* 崩れていく枡形の塀。形は門が破れたときに一度だけ組み、高さを背中越しの縮みに直す */
  if (S) for (const 門 of 門ら) { const 様 = S.門ら.find((q) => q.g === 門.元), 経 = 様 && 様.破刻 != null ? 刻 - 様.破刻 : 1e9, 塀 = 城.塀 || (城.塀 = new Map()); let e = 塀.get(門); if (経 > 崩れの間 || !門.元.broken) { 門.崩れ = null; if (e) { gl.deleteBuffer(e.b); 塀.delete(門); } continue; } if (!映る(門.C[0], 門.C[1], 門.W * 2.2)) continue;
    if (!e) { const v = (門.崩れ || 崩れの型(門)).slice(); for (let o = 0; o < v.length; o += 13) { const x = v[o], y = v[o + 2]; v[o + 1] = 手.城の丈(x, y, v[o + 1]); v[o + 4] /= 背の割; v[o + 11] = 手.城の丈(x, y, v[o + 11]); } const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); 塀.set(門, e = { b, 数: v.length / 13 }); }
    if (e.数) { 塀積.空ける(); 塀積.足す(0, 0, 0, Math.PI / 2, 1, 1, 1, 0, 0, 経, 0, 0, 0, 1, 1e9); 描く(e.b, e.数, 塀積); } }
  gl.disableVertexAttribArray(3); return 回;
}

/* ---- 壁の陰 ----
   画の横を 筋数 に分け（写しの前向きに対する横の割 −幅〜幅）、筋ごとに、当たる壁の奥行きと頭の仰ぎ（正接）を、奥行きの順に控える。手前の壁より低く見える壁は、効かないので控えない */
const 筋数 = 144, 幅 = 1.08, 深 = 24, 距 = new Float32Array(筋数 * 深), 仰 = new Float32Array(筋数 * 深), 数 = new Uint8Array(筋数);
export function 壁を量る(城, C) {
  城.見る(); 数.fill(0); const 穴 = C.穴;
  for (const 線 of [...城.線, ...城.具線]) for (let i = 0; i < 線.length; i += 6) {
    const ax = 線[i] - C.x, az = 線[i + 1] - C.z, bx = 線[i + 2] - C.x, bz = 線[i + 3] - C.z; let f0 = ax * C.fx + az * C.fz, f1 = bx * C.fx + bz * C.fz; if ((f0 < 0.3 && f1 < 0.3) || (f0 > 700 && f1 > 700)) continue;
    let r0 = ax * C.rx + az * C.rz, r1 = bx * C.rx + bz * C.rz, h0 = 線[i + 4] - C.h, h1 = 線[i + 5] - C.h;
    if (f0 < 0.3) { const k = (0.3 - f0) / (f1 - f0); r0 += (r1 - r0) * k; h0 += (h1 - h0) * k; f0 = 0.3; } else if (f1 < 0.3) { const k = (0.3 - f1) / (f0 - f1); r1 += (r0 - r1) * k; h1 += (h0 - h1) * k; f1 = 0.3; }
    const t0 = r0 / f0, t1 = r1 / f1, c0 = Math.max(0, Math.ceil((Math.min(t0, t1) / 幅 + 1) / 2 * 筋数 - 0.5)), c1 = Math.min(筋数 - 1, Math.floor((Math.max(t0, t1) / 幅 + 1) / 2 * 筋数 - 0.5)), dr = r1 - r0, df = f1 - f0;
    for (let c = c0; c <= c1; c++) { const t = ((c + 0.5) / 筋数 * 2 - 1) * 幅, q = dr - t * df; if (Math.abs(q) < 1e-9) continue; const k = clamp((t * f0 - r0) / q, 0, 1), f = f0 + df * k, e = (h0 + (h1 - h0) * k) / f; if (穴 && f < 穴.前 && Math.abs(t - 穴.横) < 穴.幅) continue;
      const o = c * 深; let n = 数[c], p = n; while (p > 0 && 距[o + p - 1] > f) p--; if (p > 0 && 仰[o + p - 1] >= e) continue; let m = p; while (m < n && 仰[o + m] <= e) m++;      // p … 入れる所、m … 残す先の始まり（あいだの低い壁は捨てる）
      if (m === p) { if (n >= 深) continue; for (let j = n; j > p; j--) { 距[o + j] = 距[o + j - 1]; 仰[o + j] = 仰[o + j - 1]; } n++; } else if (m > p + 1) { for (let j = m; j < n; j++) { 距[o + p + 1 + j - m] = 距[o + j]; 仰[o + p + 1 + j - m] = 仰[o + j]; } n -= m - p - 1; } 距[o + p] = f; 仰[o + p] = e; 数[c] = n; } }
}
/* 横の割 t・奥行き f の所の者の、手前にある壁のうちいちばん高い仰ぎ。無ければ −1e9 */
export function 壁の仰(t, f) { const c = clamp(Math.floor((t / 幅 + 1) / 2 * 筋数), 0, 筋数 - 1), o = c * 深; for (let j = 数[c] - 1; j >= 0; j--) if (距[o + j] < f - 0.3) return 仰[o + j]; return -1e9; }

/* ---- 下をくぐれるもの ----
   開いた門・破れた門は、向こうが見える。上の 壁の陰 は「その線から下をすべて隠す」ので使えず、奥の兵や木が梁と柱の上に重なって見えた。
   塊ごとに、画に映る形（出っ張りの無い多角形）と奥行きを出しておき、奥の物を描いたあとに、そこだけ地と城の絵を出し直す（hitori/senaka.js 物を描く） */
const 辺ら = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]], 覆う遠さ = 130, 際 = 0.35;
export function 覆いを量る(城, C, W, H, F) {
  const 出 = []; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, 近い = Infinity;
  for (const 組 of [城.覆, 城.具覆]) for (const o of 組) {
    if (Math.abs(o[0] - C.x) > 覆う遠さ || Math.abs(o[2] - C.z) > 覆う遠さ) continue;
    const 角 = [], 点 = []; let d = Infinity; for (let i = 0; i < 24; i += 3) { const dx = o[i] - C.x, dz = o[i + 2] - C.z, ry = o[i + 1] - C.h, f = dx * C.fx + dz * C.fz; if (f < d) d = f; 角.push([dx * C.rx + dz * C.rz, ry * C.cs + f * C.sn, -ry * C.sn + f * C.cs]); }
    for (const p of 角) if (p[2] > 際) 点.push([W / 2 + F * p[0] / p[2], H / 2 - F * p[1] / p[2]]); if (点.length < 8) { if (!点.length) continue; for (const [i, j] of 辺ら) { const p = 角[i], q = 角[j]; if (p[2] > 際 === q[2] > 際) continue; const k = (際 - p[2]) / (q[2] - p[2]); 点.push([W / 2 + F * (p[0] + (q[0] - p[0]) * k) / 際, H / 2 - F * (p[1] + (q[1] - p[1]) * k) / 際]); } }
    /* 出っ張りの無い囲み（左から右へ並べ、下の縁と上の縁を順にたどる） */
    点.sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (点[点.length - 1][0] < 0 || 点[0][0] > W) continue; const 形 = [], 積む = (L, 底) => { for (const p of L) { while (形.length >= 底 + 2) { const a = 形[形.length - 2], b = 形[形.length - 1]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; 形.pop(); } 形.push(p); } 形.pop(); }; 積む(点, 0); 積む(点.reverse(), 形.length);
    if (形.length < 3) continue; 出.push({ d, 形 }); for (const [x, y] of 形) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (d < 近い) 近い = d;
  }
  return 出.length ? { ら: 出, x0, x1, y0, y1, 近い } : null;
}
/* 画の所（x, y）・奥行き d の点が、手前の塊に隠れるか */
export const 覆いの内か = (覆, x, y, d) => d > 覆.近い && x > 覆.x0 && x < 覆.x1 && y > 覆.y0 && y < 覆.y1 && 覆.ら.some(({ d: e, 形 }) => { if (e >= d) return false; for (let i = 0, j = 形.length - 1; i < 形.length; j = i++) if ((形[i][0] - 形[j][0]) * (y - 形[j][1]) - (形[i][1] - 形[j][1]) * (x - 形[j][0]) < 0) return false; return true; });

/* 写しを置いてよい高さの限り。門の下では梁より下、門へ近づくにつれてなだらかに下げる（写しが二階の床へ入り込まないように） */
export const 天井 = (城, x, z) => 城.天.reduce((限, [cx, cz, ux, uz, a, b, h]) => { const dx = x - cx, dz = z - cz, 外 = Math.hypot(Math.max(0, Math.abs(dx * ux + dz * uz) - a), Math.max(0, Math.abs(dz * ux - dx * uz) - b)); return 外 < 4 ? Math.min(限, h - 0.35 + 外 * 0.6) : 限; }, Infinity);

/* ---- 写しの腕 ----
   芯（自分の胸の上）から目への筋が、地の段か壁に当たる手前までの割。寄せすぎると自分の背で画が埋まるので、写しを寄せるのは 腕の限り まで
   （そのとき残る壁には、上の u_ana で穴を開ける。hitori/senaka.js） */
export const 腕の限り = 0.34;
export function 腕の割(城, 芯, 目, 地の面) {
  const dx = 目[0] - 芯[0], dy = 目[1] - 芯[1], dz = 目[2] - 芯[2], L = Math.hypot(dx, dz) || 1, n = Math.ceil(L / 0.3); let 割 = 1; for (let i = 2; i <= n; i++) { const k = i / n; if (地の面(芯[0] + dx * k, 芯[2] + dz * k) + 0.25 > 芯[1] + dy * k) { 割 = (i - 1) / n; break; } }
  for (const 線 of 城.線) for (let i = 0; i < 線.length; i += 6) { const px = 線[i] - 芯[0], pz = 線[i + 1] - 芯[2], ex = 線[i + 2] - 線[i], ez = 線[i + 3] - 線[i + 1], D = dx * ez - dz * ex; if (Math.abs(D) < 1e-9) continue; const k = (px * ez - pz * ex) / D, w = (px * dz - pz * dx) / D; if (k <= 0.03 || k > 割 + 0.5 / L || w < 0 || w > 1) continue; if (芯[1] + dy * k < 線[i + 4] + (線[i + 5] - 線[i + 4]) * w + 0.1) 割 = Math.min(割, k - 0.4 / L); }
  return clamp(割, 0, 1);
}
