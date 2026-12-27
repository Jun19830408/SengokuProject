/* ==========================================================================
   背中越しの地（WebGL で描く）

   遊ぶ人の申し出：「一人称視点のときの見え方で、川に入っているときの様子が変ですね。ちゃんとリンクさせて
   欲しいのと、川や山、森、林、集落などのオブジェクトもちゃんと一人称で反映してください」。
   背中越しの地は、もとは平らな地（色の帯）に、川と街道を薄い色の帯で重ねただけであった。川には水面も深さも
   無く、兵は川の上に立って見えた。丘や山の高さも無かった。

   ここでは、盤が焼いた地（battle/shinga.js 野を焼く）をそのまま使う。
     地の膚 … 盤の地の画（草・街道・川・森の地・集落の地・湿地。盤で見るのと同じ色）を貼る
     高さ   … 盤の高さの図（battle/naname.js 地の丈。丘・山・川の谷と川床・浅瀬・橋の床）で地を起こす
     水面   … 盤の水面の図（naname.js 水面の丈。川ごとの水位）の高さに、透ける水を張る。地が水面より低い所だけ
   盤と同じ地なので、盤で浅瀬の所は一人視点でも浅瀬（膝ほどの水）で、淵は深い。
   網は二つ：近い網（二m ごと・芯のまわり百六十m 四方。写しが十六m 動けば張り直す）と、遠い網（野の全体と
   その外の六百m。野ごとに一度張る）。遠い網は、近い網の内側を抜いて描く（重ならないように）。
   写しの式は hitori/senaka.js の P と同じ（写しの所・向き・俯き・F）。地を描いた画を、背中越しの画布の
   地のところに重ねる（空は背中越しの画布が先に描く）。
   WebGL が使えない所（試験の場など）では使わない（地のGLで描く が null を返し、背中越しはこれまでどおり
   平らな地を描く）。
   実際の土地の盤（合戦モードの関ヶ原・長篠）は、同じ筆の仕組みで、別の網と別の書き付けで描く（下の 実の地を描く）。
   ========================================================================== */
import { FIELD, FORESTS, WOODS } from "../battle/field.js";
import { 地の丈, 水面の丈, 高さ図があるか, 地の手 } from "../battle/naname.js";
import { 木立を据える } from "../battle/mori.js";
import { 城の筆を作る, 具の筆を作る, 城の網を量る, 堀の板, 城を据える, 城を捨てる, 城を描く, 道具を描く } from "./chi_shiro.js";

const 尺 = 0.46;
const 近の間 = 2, 近の半 = 160, 近の張り直し = 16;          // 近い網：二m ごと、芯から百六十m 四方。芯が十六m 動けば張り直す
const 遠の余白 = 600;                                         // 遠い網：野の外へも六百m 張る（野の縁が地の果てに見えないように）
/* 遠くの木。盤の木立（battle/mori.js 木立を据える）のうち、写しから 木の近 m より遠いものを、ここで縦に立つ板（木の絵）として
   描く（近い木は hitori/senaka.js が兵と前後を比べて描く）。写しのまわり 木の遠 m の木を束ね、写しが 木の張り直し m 動けば束ね直す */
export const 木の近 = 110;
const 木の遠 = 900, 木の張り直し = 220;

/* 影の書き付け（GLSL）。GLSL は英数字の名しか受け付けないので、ここだけは英字で書く。
   頂：世界の所（m）を、hitori/senaka.js の P と同じ式で写す（写しの所 u_cam・前と右 u_dir・俯きの cos と sin u_pc・
   2F/W と 2F/H u_k）。地の膚の所（u_fd：野の寸法 m）・霞までの隔たり・明るさ（法線と日の向き u_L）・近い網の穴の芯（u_hole）
   からの所・水の深さ（a_p.y − a_g。水の網だけ）を渡す */
const 頂の書 = `
attribute vec3 a_p; attribute vec3 a_n; attribute float a_g;
uniform vec3 u_cam; uniform vec4 u_dir; uniform vec2 u_pc; uniform vec2 u_k; uniform vec2 u_nf; uniform vec2 u_fd;
uniform vec2 u_hole; uniform vec3 u_L;
varying vec2 v_uv; varying float v_d; varying float v_sh; varying vec2 v_h; varying float v_dep;
void main() {
  float dx = a_p.x - u_cam.x, dz = a_p.z - u_cam.z, ry = a_p.y - u_cam.y;
  float rx = dx * u_dir.z + dz * u_dir.w;
  float rz = dx * u_dir.x + dz * u_dir.y;
  float yc = ry * u_pc.x + rz * u_pc.y;
  float zc = -ry * u_pc.y + rz * u_pc.x;
  float n = u_nf.x, f = u_nf.y;
  gl_Position = vec4(u_k.x * rx, u_k.y * yc, (f + n) / (f - n) * zc - 2.0 * f * n / (f - n), zc);
  v_uv = vec2(a_p.x / u_fd.x, -a_p.z / u_fd.y);
  v_d = sqrt(dx * dx + dz * dz);
  v_sh = 0.84 + 0.26 * max(dot(normalize(a_n), u_L), 0.0);
  v_h = vec2(a_p.x - u_hole.x, a_p.z - u_hole.y);
  v_dep = a_p.y - a_g;
}`;
const 精 = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
const 地の書 = `${精}
uniform sampler2D u_tex; uniform vec3 u_haze; uniform float u_hz; uniform float u_holeHalf;
varying vec2 v_uv; varying float v_d; varying float v_sh; varying vec2 v_h; varying float v_dep;
void main() {
  if (u_holeHalf > 0.0 && abs(v_h.x) < u_holeHalf && abs(v_h.y) < u_holeHalf) discard;
  vec3 c = texture2D(u_tex, clamp(v_uv, 0.0, 1.0)).rgb;
  c = mix(c, vec3(dot(c, vec3(0.30, 0.59, 0.11))), 0.22) * 0.9 * v_sh;
  float t = 1.0 - exp(-max(0.0, v_d - 8.0) / u_hz);
  gl_FragColor = vec4(mix(c, u_haze, t), 1.0);
}`;
const 水の書 = `${精}
uniform vec3 u_haze; uniform float u_hz; uniform float u_holeHalf;
varying vec2 v_uv; varying float v_d; varying float v_sh; varying vec2 v_h; varying float v_dep;
void main() {
  if (u_holeHalf > 0.0 && abs(v_h.x) < u_holeHalf && abs(v_h.y) < u_holeHalf) discard;
  if (v_dep < 0.03) discard;
  float deep = clamp(v_dep / 1.3, 0.0, 1.0);
  vec3 c = mix(vec3(0.52, 0.62, 0.62), vec3(0.25, 0.37, 0.45), deep);
  float far = clamp(v_d / 160.0, 0.0, 1.0);
  c = mix(c, vec3(0.70, 0.76, 0.78), far * 0.45);
  float a = mix(0.42, 0.86, deep) * mix(1.0, 0.92, far);
  float t = 1.0 - exp(-max(0.0, v_d - 8.0) / u_hz);
  c = mix(c, u_haze, t);
  gl_FragColor = vec4(c * a, a);
}`;

function 影を組む(gl, 頂, 面) {
  const 作 = (種, 書) => { const s = gl.createShader(種); gl.shaderSource(s, 書); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const e = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(e || "影の書き損じ"); } return s; };
  const p = gl.createProgram();
  gl.attachShader(p, 作(gl.VERTEX_SHADER, 頂)); gl.attachShader(p, 作(gl.FRAGMENT_SHADER, 面));
  gl.bindAttribLocation(p, 0, "a_p"); gl.bindAttribLocation(p, 1, "a_n"); gl.bindAttribLocation(p, 2, "a_g");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "影の結び損じ");
  const u = {};
  for (const n of ["u_cam", "u_dir", "u_pc", "u_k", "u_nf", "u_fd", "u_hole", "u_L", "u_tex", "u_haze", "u_hz", "u_holeHalf", "u_off", "u_tex2", "u_r2", "u_two"]) u[n] = gl.getUniformLocation(p, n);
  return { p, u };
}

/* 木の板の書き付け。板は写しの右へ広がり（u_right）、真上へ立つ。木の絵は三つの種（〇 杉・一 松・二 広葉）を横に並べた一枚 */
const 木の頂 = `
attribute vec3 a_b; attribute vec2 a_c; attribute vec2 a_s; attribute float a_t;
uniform vec3 u_cam; uniform vec4 u_dir; uniform vec2 u_pc; uniform vec2 u_k; uniform vec2 u_nf;
varying vec2 v_uv; varying float v_d;
void main() {
  vec3 p = a_b + vec3(u_dir.z * a_c.x * a_s.x, a_c.y * a_s.y, u_dir.w * a_c.x * a_s.x);
  float dx = p.x - u_cam.x, dz = p.z - u_cam.z, ry = p.y - u_cam.y;
  float rx = dx * u_dir.z + dz * u_dir.w;
  float rz = dx * u_dir.x + dz * u_dir.y;
  float yc = ry * u_pc.x + rz * u_pc.y;
  float zc = -ry * u_pc.y + rz * u_pc.x;
  float n = u_nf.x, f = u_nf.y;
  gl_Position = vec4(u_k.x * rx, u_k.y * yc, (f + n) / (f - n) * zc - 2.0 * f * n / (f - n), zc);
  v_uv = vec2((a_t + a_c.x + 0.5) / 3.0, 1.0 - a_c.y);
  v_d = length(vec2(a_b.x - u_cam.x, a_b.z - u_cam.z));
}`;
const 木の面 = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_tex; uniform vec3 u_haze; uniform float u_hz; uniform float u_near;
varying vec2 v_uv; varying float v_d;
void main() {
  if (v_d < u_near) discard;
  vec4 c = texture2D(u_tex, v_uv);
  if (c.a < 0.5) discard;
  float t = 1.0 - exp(-max(0.0, v_d - 8.0) / u_hz);
  gl_FragColor = vec4(mix(c.rgb, u_haze, t), 1.0);
}`;
function 木の影を組む(gl, 頂 = 木の頂, 面 = 木の面) {
  const 作 = (種, 書) => { const s = gl.createShader(種); gl.shaderSource(s, 書); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const e = gl.getShaderInfoLog(s); throw new Error(e || "木の影の書き損じ"); } return s; };
  const p = gl.createProgram();
  gl.attachShader(p, 作(gl.VERTEX_SHADER, 頂)); gl.attachShader(p, 作(gl.FRAGMENT_SHADER, 面));
  gl.bindAttribLocation(p, 0, "a_b"); gl.bindAttribLocation(p, 1, "a_c"); gl.bindAttribLocation(p, 2, "a_s"); gl.bindAttribLocation(p, 3, "a_t");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "木の影の結び損じ");
  const u = {};
  for (const n of ["u_cam", "u_dir", "u_pc", "u_k", "u_nf", "u_tex", "u_haze", "u_hz", "u_near"]) u[n] = gl.getUniformLocation(p, n);
  return { p, u };
}
/* 木の絵（三つの種を横に並べた一枚）。背中越しの近い木（hitori/senaka.js 木を描く）と同じ形と色 */
function 木の絵を作る(gl, 種数 = 3) {
  const c = document.createElement("canvas"); c.width = 64 * 種数; c.height = 128;
  const g = c.getContext("2d");
  const 幹 = (cx, h) => { g.fillStyle = "#463A2C"; g.fillRect(cx - 2, 128 - h, 4, h); };
  // 〇 杉
  幹(32, 46);
  for (let k = 0; k < 5; k++) { const y0 = 128 - (0.22 + k * 0.155) * 128, ww = (1.7 - k * 0.27) / 13 * 128 * 0.9;
    g.fillStyle = k % 2 ? "#3C583E" : "#2C4432"; g.beginPath(); g.moveTo(32 - ww, y0); g.lineTo(32, y0 - 0.3 * 128); g.lineTo(32 + ww, y0); g.closePath(); g.fill(); }
  // 一 松
  幹(96, 100);
  for (let k = 0; k < 3; k++) { const y0 = 128 - (0.5 + k * 0.17) * 128, ww = (2.1 - k * 0.45) / 10 * 128 * 0.95;
    g.fillStyle = k % 2 ? "#3E5C38" : "#34502F"; g.beginPath(); g.ellipse(96 + (k - 1) * 4, y0, Math.min(30, ww), 9, 0, 0, 7); g.fill(); }
  // 二 広葉
  幹(160, 54);
  for (const [ox, oy, r, col] of [[0, 0.6, 0.3, "#4A7038"], [-0.2, 0.5, 0.24, "#426634"], [0.22, 0.52, 0.24, "#466A36"], [0.04, 0.78, 0.22, "#588044"]]) {
    g.fillStyle = col; g.beginPath(); g.arc(160 + ox * 100, 128 - oy * 128, Math.min(31, r * 100), 0, 7); g.fill(); }
  // 三 若木と藪（実際の土地の盤だけ。下の 実の地を描く）
  if (種数 > 3) for (const [ox, w, h, col] of [[-12, 15, 74, "#4C6A38"], [11, 16, 86, "#56763E"], [-1, 18, 108, "#4A6A36"], [4, 11, 60, "#66864A"]]) { g.fillStyle = col; g.beginPath(); g.ellipse(224 + ox, 128 - h * 0.44, w, h * 0.5, 0, 0, 7); g.fill(); }
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
/* 写しのまわりの木を束ねる（一束一万六千本まで。頂は一本に四つ） */
function 木を束ねる(gl, cx, cz) {
  const 木ら = 木立を据える(), 束ら = [];
  let 頂 = [], 角 = [], 寸 = [], 種 = [];
  const 締める = () => {
    if (!頂.length) return;
    const n = 頂.length / 3, idx = new Uint16Array((n / 4) * 6);
    for (let i = 0, q = 0; i < n; i += 4) { idx[q++] = i; idx[q++] = i + 1; idx[q++] = i + 2; idx[q++] = i + 2; idx[q++] = i + 1; idx[q++] = i + 3; }
    const 束 = (arr) => { const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); return bf; };
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    束ら.push({ 頂: 束(頂), 角: 束(角), 寸: 束(寸), 種: 束(種), ib, 数: idx.length });
    頂 = []; 角 = []; 寸 = []; 種 = [];
  };
  for (const t of 木ら) {
    const x = t.x * 尺, z = -t.y * 尺;
    if (Math.abs(x - cx) > 木の遠 || Math.abs(z - cz) > 木の遠) continue;
    const y = 地の丈(t.x, t.y) * 尺, h = Math.max(4, (t.丈 || 12) * 0.8), w = h * (t.種 === 2 ? 0.62 : t.種 === 1 ? 0.6 : 0.42), k = t.種 | 0;
    for (const [ax, ay] of [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]]) { 頂.push(x, y - 0.2, z); 角.push(ax, ay); 寸.push(w, h); 種.push(k); }
    if (頂.length / 3 >= 64000) 締める();
  }
  締める();
  return { 束ら, cx, cz, 元: 木ら };
}
function 木を捨てる(gl, w) { if (!w) return; for (const b of w.束ら) { gl.deleteBuffer(b.頂); gl.deleteBuffer(b.角); gl.deleteBuffer(b.寸); gl.deleteBuffer(b.種); gl.deleteBuffer(b.ib); } }

let 状 = null, 試みた = false;
function 据える() {
  if (試みた) return 状;
  試みた = true;
  try {
    if (typeof document === "undefined" || typeof WebGLRenderingContext === "undefined") return null;
    const cv = document.createElement("canvas");
    const gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: false })
      || cv.getContext("experimental-webgl");
    if (!gl || !(gl instanceof WebGLRenderingContext)) return null;
    const 地 = 影を組む(gl, 頂の書, 地の書), 水 = 影を組む(gl, 頂の書, 水の書), 木 = 木の影を組む(gl), 木の絵 = 木の絵を作る(gl);
    const 斜 = gl.getExtension("EXT_texture_filter_anisotropic") || gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
    cv.addEventListener && cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (状) 状.失 = true; });
    状 = { cv, gl, 地, 水, 木, 木の絵, 木束: null, 斜, 膚: null, 膚の元: null, 膚の版: -1, 遠: null, 遠の鍵: "", 近: null, 失: false, 膚の色: null };
    return 状;
  } catch (e) { 状 = null; if (typeof console !== "undefined") console.warn("背中越しの地（WebGL）を据えられなかった", e && e.message); return null; }
}

/* 網を張る：x0, z0 から nx×nz の頂を間 s で。地（高さ）・法線・水面（無ければ地の一m 下）を量る */
function 網を張る(gl, x0, z0, nx, nz, s) {
  const n = nx * nz, 地 = new Float32Array(n * 7), 水 = new Float32Array(n * 7);
  /* 高さは頂ごとに一度だけ引き、法線は隣の頂の高さから求める（張り直しを軽くする） */
  const 高ら = new Float32Array(n);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) 高ら[j * nx + i] = 地の丈((x0 + i * s) / 尺, -(z0 + j * s) / 尺) * 尺;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * s, z = z0 + j * s, k = (j * nx + i) * 7;
    const h = 高ら[j * nx + i];
    const hx = 高ら[j * nx + Math.min(nx - 1, i + 1)] - 高ら[j * nx + Math.max(0, i - 1)];
    const hz = 高ら[Math.min(nz - 1, j + 1) * nx + i] - 高ら[Math.max(0, j - 1) * nx + i];
    let ax = -hx, ay = 2 * s, az = -hz; const L = Math.hypot(ax, ay, az) || 1; ax /= L; ay /= L; az /= L;
    地[k] = x; 地[k + 1] = h; 地[k + 2] = z; 地[k + 3] = ax; 地[k + 4] = ay; 地[k + 5] = az; 地[k + 6] = h;
    const w = 水面の丈(x / 尺, -z / 尺);
    水[k] = x; 水[k + 1] = w == null ? h - 1 : w * 尺; 水[k + 2] = z; 水[k + 3] = 0; 水[k + 4] = 1; 水[k + 5] = 0; 水[k + 6] = h;
  }
  const idx = new Uint16Array((nx - 1) * (nz - 1) * 6);
  let q = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
  }
  const 束 = (arr) => { const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); return bf; };
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  return { 地: 束(地), 水: 束(水), ib, 数: idx.length };
}
function 網を捨てる(gl, m) { if (!m) return; gl.deleteBuffer(m.地); gl.deleteBuffer(m.水); gl.deleteBuffer(m.ib); }

/* 地の膚：盤の地の画を、二の冪の寸法に写して貼る（遠くまで滑らかにするため mipmap を作る）。
   同じ画から、粗い写し（色を引くための小さな画素の並び）も控える（地の色：草を生やすか決めるのに使う） */
function 膚を貼る(st, 画, 斜め = 8) {
  const gl = st.gl;
  const 冪 = (v) => { let p = 256; while (p < v && p < 2048) p *= 2; return p; };
  const tw = 冪(画.width), th = 冪(画.height);
  const c = document.createElement("canvas"); c.width = tw; c.height = th;
  const g = c.getContext("2d"); g.imageSmoothingEnabled = true; if ("imageSmoothingQuality" in g) g.imageSmoothingQuality = "high";
  g.drawImage(画, 0, 0, tw, th);
  if (!st.膚) st.膚 = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, st.膚);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (st.斜) gl.texParameterf(gl.TEXTURE_2D, st.斜.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(斜め, gl.getParameter(st.斜.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1));
  /* 色を引くための粗い写し（一画素およそ三m） */
  const sw = Math.max(16, Math.min(1024, Math.round(FIELD.w * 尺 / 3))), sh = Math.max(16, Math.min(1024, Math.round(FIELD.h * 尺 / 3)));
  const s = document.createElement("canvas"); s.width = sw; s.height = sh;
  const sg = s.getContext("2d"); sg.drawImage(画, 0, 0, sw, sh);
  try { st.膚の色 = { 画素: sg.getImageData(0, 0, sw, sh).data, w: sw, h: sh }; } catch (e) { st.膚の色 = null; }
}

/* 地の色（盤の地の画から）。x, z は世界の所（m）。[r, g, b] か null */
export function 地の色(x, z) {
  const c = 状 && 状.膚の色; if (!c) return null;
  const i = Math.max(0, Math.min(c.w - 1, Math.floor(x / 尺 / FIELD.w * c.w))), j = Math.max(0, Math.min(c.h - 1, Math.floor(-z / 尺 / FIELD.h * c.h)));
  const k = (j * c.w + i) * 4, d = c.画素;
  return [d[k], d[k + 1], d[k + 2]];
}

/* 地を描く。写し（C：senaka.js 写しを据える の C）と画布の寸法で、地と水を描いた画布を返す。使えなければ null。
   画 … 盤の地の画（BattleScreen の terrainRef）。版 … 盤の地の画を貼り直した数（変われば膚を貼り直す） */
export function 地のGLで描く(C, W, H, F, dpr, 画, 版) {
  if (!高さ図があるか() || !画 || !(画.width > 0)) return null;
  const st = 据える(); if (!st || st.失) return null;
  const gl = st.gl;
  try {
    const 手 = 地の手(); if (手) return 実の地を描く(st, 手, C, W, H, F, dpr, 画, 版);
    /* 地の画は細かすぎなくてよい（兵は背中越しの画布が細かく描く）。画素の倍は一.五まで、画素の数は二百五十万まで */
    let 倍 = Math.min(dpr, 1.5); if (W * H * 倍 * 倍 > 2.5e6) 倍 = Math.sqrt(2.5e6 / (W * H));
    const pw = Math.max(1, Math.round(W * 倍)), ph = Math.max(1, Math.round(H * 倍));
    if (st.cv.width !== pw || st.cv.height !== ph) { st.cv.width = pw; st.cv.height = ph; }
    if (st.膚の元 !== 画 || st.膚の版 !== 版) { 膚を貼る(st, 画); st.膚の元 = 画; st.膚の版 = 版; 網を捨てる(gl, st.遠); st.遠 = null; 網を捨てる(gl, st.近); st.近 = null; 木を捨てる(gl, st.木束); st.木束 = null; }
    /* 遠い網（野ごとに一度） */
    const Wm = FIELD.w * 尺, Hm = FIELD.h * 尺;
    const 遠鍵 = `${Math.round(Wm)}:${Math.round(Hm)}:${版}`;
    if (!st.遠 || st.遠の鍵 !== 遠鍵) {
      網を捨てる(gl, st.遠);
      const 幅 = Wm + 遠の余白 * 2, 奥 = Hm + 遠の余白 * 2;
      let s = 16; while ((Math.ceil(幅 / s) + 1) * (Math.ceil(奥 / s) + 1) > 65000) s += 4;
      const x0 = Math.floor(-遠の余白 / s) * s, z0 = Math.floor((-Hm - 遠の余白) / s) * s;
      st.遠 = 網を張る(gl, x0, z0, Math.ceil(幅 / s) + 2, Math.ceil(奥 / s) + 2, s);
      st.遠の鍵 = 遠鍵;
    }
    /* 近い網：写しの前四十m を芯に。芯は 近の間 の目に揃える（頂が地に据わったまま、網だけが入れ替わる） */
    const 芯x = Math.round((C.x + C.fx * 40) / 近の間) * 近の間, 芯z = Math.round((C.z + C.fz * 40) / 近の間) * 近の間;
    if (!st.近 || Math.hypot(芯x - st.近.cx, 芯z - st.近.cz) > 近の張り直し) {
      網を捨てる(gl, st.近);
      const n = Math.round(近の半 * 2 / 近の間) + 1;
      st.近 = { ...網を張る(gl, 芯x - 近の半, 芯z - 近の半, n, n, 近の間), cx: 芯x, cz: 芯z };
    }
    gl.viewport(0, 0, pw, ph);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    const 霞 = [198 / 255, 202 / 255, 200 / 255];
    /* 霞の尺（m）。地に立てば二百六十m で六割ほど霞む。盤から降りてくる途中の高い写しでは、高さに応じて薄める
       （高いところから見下ろすと、地はどこも遠いので、地べたの尺のままでは一面が白く霞んだ） */
    const 霞尺 = 260 + Math.max(0, C.h - 6) * 6;
    const L = [-0.42, 0.78, 0.46]; { const l = Math.hypot(...L); L[0] /= l; L[1] /= l; L[2] /= l; }
    const 共 = (P) => {
      gl.useProgram(P.p);
      gl.uniform3f(P.u.u_cam, C.x, C.h, C.z);
      gl.uniform4f(P.u.u_dir, C.fx, C.fz, C.rx, C.rz);
      gl.uniform2f(P.u.u_pc, C.cs, C.sn);
      gl.uniform2f(P.u.u_k, 2 * F / W, 2 * F / H);
      gl.uniform2f(P.u.u_nf, 0.3, 9000);
      gl.uniform2f(P.u.u_fd, Wm, Hm);
      gl.uniform3f(P.u.u_L, L[0], L[1], L[2]);
      gl.uniform3f(P.u.u_haze, 霞[0], 霞[1], 霞[2]);
      gl.uniform1f(P.u.u_hz, 霞尺);
    };
    const 網を描く = (P, m, 水か, 穴) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, 水か ? m.水 : m.地);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
      gl.uniform2f(P.u.u_hole, st.近.cx, st.近.cz);
      gl.uniform1f(P.u.u_holeHalf, 穴 ? 近の半 - 近の間 : 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
      gl.drawElements(gl.TRIANGLES, m.数, gl.UNSIGNED_SHORT, 0);
    };
    /* 地 */
    共(st.地);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st.膚); gl.uniform1i(st.地.u.u_tex, 0);
    gl.disable(gl.BLEND); gl.depthMask(true);
    網を描く(st.地, st.遠, false, true);
    網を描く(st.地, st.近, false, false);
    /* 遠くの木（木の近 m より遠いもの。近いものは背中越しの側が描く） */
    if (FORESTS.length || WOODS.length) {
      if (!st.木束 || st.木束.元 !== 木立を据える() || Math.hypot(C.x - st.木束.cx, C.z - st.木束.cz) > 木の張り直し) { 木を捨てる(gl, st.木束); st.木束 = 木を束ねる(gl, C.x, C.z); }
      const T = st.木; gl.useProgram(T.p);
      gl.uniform3f(T.u.u_cam, C.x, C.h, C.z); gl.uniform4f(T.u.u_dir, C.fx, C.fz, C.rx, C.rz); gl.uniform2f(T.u.u_pc, C.cs, C.sn);
      gl.uniform2f(T.u.u_k, 2 * F / W, 2 * F / H); gl.uniform2f(T.u.u_nf, 0.3, 9000);
      gl.uniform3f(T.u.u_haze, 霞[0], 霞[1], 霞[2]); gl.uniform1f(T.u.u_hz, 霞尺); gl.uniform1f(T.u.u_near, 木の近);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st.木の絵); gl.uniform1i(T.u.u_tex, 0);
      gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
      for (const B of st.木束.束ら) {
        gl.bindBuffer(gl.ARRAY_BUFFER, B.頂); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, B.角); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, B.寸); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, B.種); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.ib);
        gl.drawElements(gl.TRIANGLES, B.数, gl.UNSIGNED_SHORT, 0);
      }
      gl.disableVertexAttribArray(3);
    }
    /* 水（透かして重ねる。地の深さは書かない） */
    共(st.水);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    網を描く(st.水, st.遠, true, true);
    網を描く(st.水, st.近, true, false);
    gl.depthMask(true); gl.disable(gl.BLEND);
    return st.cv;
  } catch (e) {
    st.失 = true;
    if (typeof console !== "undefined") console.warn("背中越しの地（WebGL）を描けなかった", e && e.message);
    return null;
  }
}
/* ---------- 実際の土地の盤（合戦モードの関ヶ原・長篠） ----------
   遊ぶ人の申し出：「関ヶ原と長篠の作り替え、試しページの草木もいずれもお願いします。」
   高さ・水・橋・木・まわりの細かい地の画は、battle/jitsu/ashimoto.js の手から受ける。上の描き方との違いは、
     網   … 遠い網（盤の内。粗い高さ）・近い網（二m ごと）・足もとの網（一m ごと、五十m 四方。細い小川の岸が崩れないように）・盤の外の山の網
     膚   … 盤の地図の上に、まわり二百m あまりの細かい画（u_tex2）を、縁をぼかして重ねる
     水   … 近い網だけに張る（遠くの川は、盤の地図の色のまま）
     橋   … 橋桁・橋板・杭を組んで立てる
     霞   … 遠くの山が霞に溶けきらず、うすい影で残るようにする
     城   … 城攻めの盤だけ。曲輪の縁に目をそろえた地の網と、石垣・塀・門・櫓・御殿（hitori/chi_shiro.js）
   網と木は、写しが動いたぶんだけ、少しずつ作り替える */
const 実の霞 = "float t = 1.0 - (0.26 * exp(-v_d / 3500.0) + 0.74 * exp(-max(0.0, v_d - 8.0) / u_hz));";
const 替 = (s, ...対) => { for (const [a, b] of 対) { if (!s.includes(a)) throw new Error("書き付けに無い筋：" + a); s = s.replace(a, b); } return s; };
const 霞の筋 = "float t = 1.0 - exp(-max(0.0, v_d - 8.0) / u_hz);";
const 網の区を = (s) => Math.max(6, Math.min(24, Math.round(150 / s))), 木の区 = 420;      // 網の区（升。およそ百五十m 四方まで）・木の区（歩）。画面に入らない区は描かない
const 斜めの写り = 4;                                     // 地を斜めから見たときの写りを整える強さ。二枚重ねて読むので、ほかの盤（八）より弱くして軽くする
const 足の間 = 1, 足の半 = 50, 足の張り直し = 8, 木の濃い所 = 330, 木の残し = 0.3;
function 実を据える(st) {
  const gl = st.gl, 頂2 = 替(頂の書, ["uniform vec2 u_hole;", "uniform vec2 u_hole; uniform vec2 u_off;"], ["v_uv = vec2(a_p.x / u_fd.x, -a_p.z / u_fd.y);", "v_uv = vec2((a_p.x + u_off.x) / u_fd.x, (u_off.y - a_p.z) / u_fd.y);"]);
  const 地2 = 替(地の書, ["uniform sampler2D u_tex;", "uniform sampler2D u_tex; uniform sampler2D u_tex2; uniform vec4 u_r2; uniform float u_two;"], [霞の筋, 実の霞],
    ["  c = mix(c, vec3(dot(c", "  vec2 q = (v_uv - u_r2.xy) / u_r2.zw, e = min(q, 1.0 - q); vec3 near = texture2D(u_tex2, clamp(q, 0.0, 1.0)).rgb;\n  c = mix(c, near, u_two * smoothstep(0.0, 0.1, min(e.x, e.y)));\n  c = mix(c, vec3(dot(c"]);
  const 橋2 = `${精}
uniform vec3 u_haze; uniform float u_hz; varying float v_d; varying float v_sh; varying float v_dep;
void main() { vec3 c = mix(vec3(0.25, 0.20, 0.15), vec3(0.66, 0.56, 0.42), v_dep) * v_sh; ${実の霞} gl_FragColor = vec4(mix(c, u_haze, t), 1.0); }`;
  st.実 = { 地: 影を組む(gl, 頂2, 地2), 遠地: 影を組む(gl, 頂2, 替(地の書, [霞の筋, 実の霞])), 水: 影を組む(gl, 頂2, 替(水の書, [霞の筋, 実の霞])), 橋: 影を組む(gl, 頂2, 橋2),
    木: 木の影を組む(gl, 替(木の頂, ["/ 3.0", "/ 4.0"]), 替(木の面, [霞の筋, 実の霞])), 木の絵: 木の絵を作る(gl, 4), 手: null, 網: {}, 橋網: null, 外膚: null, 細膚: null, 細の版: -1, 細の窓: null, 木束: null, 木の手: null, 城筆: null, 城: null };
  return st.実;
}
const 絵を貼る = (st, t, 画, 冪か) => { const gl = st.gl, r = t || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, r); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, 画); if (冪か) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, 冪か ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (冪か && st.斜) gl.texParameterf(gl.TEXTURE_2D, st.斜.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(斜めの写り, gl.getParameter(st.斜.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1)); return r; };
/* 頂（所・法線・値の七つ組）と番の並びを束ねる */
const 束にする = (gl, v, i) => { const 地 = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, 地); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW); return { 地, 水: null, ib, 数: i.length }; };
/* 網。芯の升から nx×nz、間 s（m）。丈（歩→歩）で高さを引く。水 … 水面も張るか、抜く … 張らない升（盤の外の網では盤の内、遠い網では城のところ）、
   向き丈 … 面の向きを、別の高さから量るとき（城の曲輪の段の崖を、陰りに出さない） */
function 実の網(gl, x0, z0, nx, nz, s, 丈, 水 = null, 抜く = null, 向き丈 = null) {
  const n = nx * nz, 高ら = new Float32Array((nx + 2) * (nz + 2)), 向ら = 向き丈 ? new Float32Array(高ら.length) : 高ら, w2 = nx + 2, 地v = new Float32Array(n * 7), 水v = 水 ? new Float32Array(n * 7) : null; let 有 = false;
  for (let j = -1; j <= nz; j++) for (let i = -1; i <= nx; i++) 高ら[(j + 1) * w2 + i + 1] = 丈((x0 + i * s) / 尺, -(z0 + j * s) / 尺) * 尺;
  if (向き丈) for (let j = -1; j <= nz; j++) for (let i = -1; i <= nx; i++) 向ら[(j + 1) * w2 + i + 1] = 向き丈((x0 + i * s) / 尺, -(z0 + j * s) / 尺) * 尺;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const o = (j + 1) * w2 + i + 1, h = 高ら[o], ax = 向ら[o - 1] - 向ら[o + 1], az = 向ら[o - w2] - 向ら[o + w2], L = Math.hypot(ax, 2 * s, az), k = (j * nx + i) * 7, x = x0 + i * s, z = z0 + j * s;
    地v[k] = x; 地v[k + 1] = h; 地v[k + 2] = z; 地v[k + 3] = ax / L; 地v[k + 4] = 2 * s / L; 地v[k + 5] = az / L; 地v[k + 6] = h;
    if (水v) { const w = 水(x / 尺, -z / 尺); if (w != null) 有 = true; 水v[k] = x; 水v[k + 1] = w == null ? h - 1 : w * 尺; 水v[k + 2] = z; 水v[k + 4] = 1; 水v[k + 6] = h; }
  }
  const 網の区 = 網の区を(s);
  /* 番の並びは区（縦横 網の区 升）ごとにまとめ、区を囲む球を控える。描くときに、画面に入らない区を飛ばす */
  const idx = new Uint16Array((nx - 1) * (nz - 1) * 6), 区 = []; let q = 0;
  for (let J = 0; J < nz - 1; J += 網の区) for (let I = 0; I < nx - 1; I += 網の区) {
    const 始 = q, J2 = Math.min(nz - 1, J + 網の区), I2 = Math.min(nx - 1, I + 網の区); let 低 = Infinity, 上 = -Infinity;
    for (let j = J; j < J2; j++) for (let i = I; i < I2; i++) { if (抜く && 抜く(x0 + i * s, z0 + j * s, x0 + (i + 1) * s, z0 + (j + 1) * s)) continue; const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    if (q === 始) continue; for (let j = J; j <= J2; j++) for (let i = I; i <= I2; i++) { const h = 地v[(j * nx + i) * 7 + 1]; if (h < 低) 低 = h; if (h > 上) 上 = h; }
    区.push([x0 + (I + I2) / 2 * s, (低 + 上) / 2, z0 + (J + J2) / 2 * s, Math.hypot((I2 - I) * s, (J2 - J) * s, 上 - 低) / 2 + 1, 始, q - 始]);
  }
  const m = 束にする(gl, 地v, idx.subarray(0, q)); m.区 = 区; if (有) { m.水 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.水); gl.bufferData(gl.ARRAY_BUFFER, 水v, gl.STATIC_DRAW); } return m;
}
/* 橋。橋板（一枚ごとに色を変える）・両縁の地覆・橋桁・杭 */
function 橋を組む(gl, 手) {
  const v = [], idx = [];
  for (const b of 手.橋ら) {
    const 所 = (a, c, h) => [(b.cx + b.nx * a + b.ux * c) * 尺, h * 尺, -(b.cy + b.ny * a + b.uy * c) * 尺], 半 = b.半 + 4, 幅 = b.長 + 0.4;
    const 箱 = (a0, a1, c0, c1, h0, h1, 色) => { const 角 = [[a0, c0], [a1, c0], [a1, c1], [a0, c1]]; const 面 = (点ら, n) => { const k = v.length / 7; for (const p of 点ら) v.push(...p, ...n, p[1] - 色); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      面(角.map(([a, c]) => 所(a, c, h1)), [0, 1, 0]); for (let i = 0; i < 4; i++) { const [p, q] = [角[i], 角[(i + 1) % 4]], m = [(p[0] + q[0]) / 2 - (a0 + a1) / 2, (p[1] + q[1]) / 2 - (c0 + c1) / 2], l = Math.hypot(...m) || 1, w = [(b.nx * m[0] + b.ux * m[1]) / l, 0, -(b.ny * m[0] + b.uy * m[1]) / l]; 面([所(p[0], p[1], h0), 所(q[0], q[1], h0), 所(q[0], q[1], h1), 所(p[0], p[1], h1)], w); } };
    const 枚 = Math.round(半 * 2 / 0.75); for (let i = 0; i < 枚; i++) { const a0 = -半 + i * 半 * 2 / 枚, a1 = -半 + (i + 0.93) * 半 * 2 / 枚; 箱(a0, a1, -幅, 幅, b.床 - 0.16, b.床, 0.72 + ((i * 7) % 5) * 0.055); }
    for (const c of [-幅, 幅 - 0.45]) 箱(-半, 半, c, c + 0.45, b.床, b.床 + 0.42, 0.62);
    for (const c of [-幅 * 0.72, 0, 幅 * 0.72]) 箱(-半, 半, c - 0.3, c + 0.3, b.床 - 0.75, b.床 - 0.16, 0.3);
    const 組 = Math.max(1, Math.round(b.半 * 2 / 9)); for (let i = 0; i <= 組; i++) { const a = -b.半 * 0.8 + i * b.半 * 1.6 / 組; for (const c of [-幅 * 0.78, 幅 * 0.78]) 箱(a - 0.3, a + 0.3, c - 0.3, c + 0.3, b.床 - 7, b.床 - 0.7, 0.24); 箱(a - 0.26, a + 0.26, -幅, 幅, b.床 - 1.2, b.床 - 0.75, 0.28); }
  }
  return idx.length ? 束にする(gl, new Float32Array(v), new Uint16Array(idx)) : null;
}
/* 遠くの木の束。四千本ずつに区切って進める。近く（木の濃い所 m の内）は残らず、その先は間引いて少し大きく */
function* 実の木を束ねる(gl, 手, cx, cz) {
  const X = cx / 尺, Y = -cz / 尺, R = 木の濃い所 / 尺, 木ら = 手.木を(X, Y, R); yield; for (const t of 手.木を(X, Y, 木の遠 / 尺, 木の残し)) if (t.種 !== 3 && (Math.abs(t.x - X) > R || Math.abs(t.y - Y) > R)) { t.遠 = true; 木ら.push(t); } yield;
  const 束ら = [], 角 = [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]], 区ら = new Map();
  for (let i = 0; i < 木ら.length; i++) { const t = 木ら[i], k = Math.floor(t.x / 木の区) * 1024 + Math.floor(t.y / 木の区); let l = 区ら.get(k); if (!l) 区ら.set(k, l = []); l.push(t); if (i % 12000 === 11999) yield; } yield;
  let 描いた = 0;
  for (const 木ら of 区ら.values()) for (let s = 0; s < 木ら.length; s += 4000) { const n = Math.min(4000, 木ら.length - s), v = new Float32Array(n * 32), idx = new Uint16Array(n * 6), 囲 = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < n; i++) { const t = 木ら[s + i], h = t.高 * 尺 * (t.遠 ? 1.18 : 1), w = h * [0.42, 0.6, 0.62, 1.25][t.種] * (t.遠 ? 1.25 : 1), x = t.x * 尺, z = -t.y * 尺, y = 手.高(t.x, t.y) * 尺 - 0.2; for (let k = 0; k < 4; k++) v.set([x, y, z, 角[k][0], 角[k][1], w, h, t.種], (i * 4 + k) * 8); const o = i * 4; idx.set([o, o + 1, o + 2, o + 2, o + 1, o + 3], i * 6); 囲[0] = Math.min(囲[0], x - w); 囲[1] = Math.min(囲[1], y); 囲[2] = Math.min(囲[2], z - w); 囲[3] = Math.max(囲[3], x + w); 囲[4] = Math.max(囲[4], y + h); 囲[5] = Math.max(囲[5], z + w); }
    const m = 束にする(gl, v, idx); m.球 = [(囲[0] + 囲[3]) / 2, (囲[1] + 囲[4]) / 2, (囲[2] + 囲[5]) / 2, Math.hypot(囲[3] - 囲[0], 囲[4] - 囲[1], 囲[5] - 囲[2]) / 2]; 束ら.push(m); 描いた += n; if (描いた > 3000) { 描いた = 0; yield; } }
  return { 束ら, cx, cz };
}
const 木束を捨てる = (gl, T) => { if (T) for (const m of T.束ら) { gl.deleteBuffer(m.地); gl.deleteBuffer(m.ib); } };
function 実の地を描く(st, 手, C, W, H, F, dpr, 画, 版) {
  const gl = st.gl, 実 = st.実 || 実を据える(st), 網 = 実.網, 刻む = (x, s) => Math.round(x / s) * s, 今ms = () => performance.now();
  let 倍 = Math.min(dpr, 1.5); if (W * H * 倍 * 倍 > 2.5e6) 倍 = Math.sqrt(2.5e6 / (W * H)); const pw = Math.max(1, Math.round(W * 倍)), ph = Math.max(1, Math.round(H * 倍)); if (st.cv.width !== pw || st.cv.height !== ph) { st.cv.width = pw; st.cv.height = ph; }
  if (st.膚の元 !== 画 || st.膚の版 !== 版) { 膚を貼る(st, 画, 斜めの写り); st.膚の元 = 画; st.膚の版 = 版; }
  const Wm = 手.FW * 尺, Hm = 手.FH * 尺, 城か = !!手.場.実.城;
  if (実.手 !== 手) {
    for (const k of Object.keys(網)) { 網を捨てる(gl, 網[k]); delete 網[k]; } 網を捨てる(gl, 実.橋網); 城を捨てる(gl, 実.城); 実.城 = null; 木束を捨てる(gl, 実.木束); 実.木束 = 実.木の手 = null; 実.細の版 = -1; 実.細の窓 = null; 実.手 = 手;
    let s = 18; while ((Math.ceil(Wm / s) + 1) * (Math.ceil(Hm / s) + 1) > 65000) s++;
    /* 城攻めの盤：城のところは、曲輪の縁に目をそろえた網に替え、立つものを据える */
    let 窓 = null; if (城か) { if (!実.城筆) { 実.城筆 = 城の筆を作る(gl, 実の霞); 実.具筆 = 具の筆を作る(gl, 実の霞); } const A = 城の網を量る(手, s), B = 堀の板(手); 窓 = A.窓; 網.城 = 束にする(gl, A.v, A.idx); 網.城.区 = A.区; if (B) 網.堀 = 束にする(gl, B.v, B.idx); 実.城 = 城を据える(gl, 手); }
    網.遠 = 実の網(gl, 0, -Math.ceil(Hm / s) * s, Math.ceil(Wm / s) + 1, Math.ceil(Hm / s) + 1, s, 手.粗い高, null, 窓 && ((a, b, c, d) => a > 窓[0] - 1 && c < 窓[1] + 1 && b > 窓[2] - 1 && d < 窓[3] + 1));
    const 外 = 手.外の画(), 外x = 外.余 * 尺; let t = 60; while ((Math.ceil((Wm + 外x * 2) / t) + 1) * (Math.ceil((Hm + 外x * 2) / t) + 1) > 65000) t += 2;
    網.外 = 実の網(gl, -外x, -Hm - 外x, Math.ceil((Wm + 外x * 2) / t) + 1, Math.ceil((Hm + 外x * 2) / t) + 1, t, (x, y) => 手.粗い高(x, y) - (x > 0 && y > 0 && x < 手.FW && y < 手.FH ? 7 : 0), null, (a, b, c, d) => a > 0 && c < Wm && d < 0 && b > -Hm);
    実.外膚 = 絵を貼る(st, 実.外膚, 外.cv, false); 実.外 = { off: [外x, 外x], fd: [外.幅 * 尺, 外.丈 * 尺] }; 実.橋網 = 橋を組む(gl, 手);
  }
  const mx = C.x + C.fx * 40, mz = C.z + C.fz * 40, 張る = (名, 間, 半, 直, x, z) => { const cx = 刻む(x, 間), cz = 刻む(z, 間), m = 網[名]; if (m && Math.hypot(cx - m.cx, cz - m.cz) <= 直) return; 網を捨てる(gl, m); const n = Math.round(半 * 2 / 間) + 1; 網[名] = { ...実の網(gl, cx - 半, cz - 半, n, n, 間, 城か ? 手.描く高 : 手.高, 手.水, null, 城か ? 手.向きの高 : null), cx, cz }; };
  張る("近", 近の間, 近の半, 近の張り直し, mx, mz); 張る("足", 足の間, 足の半, 足の張り直し, C.x + C.fx * 22, C.z + C.fz * 22);
  /* まわりの細かい画と、遠くの木。画の無い所へ来たときは長めに、あとは一コマに少しずつ */
  const 芯X = (C.芯x ?? C.x) / 尺, 芯Y = -(C.芯z ?? C.z) / 尺, 前窓 = 実.細の窓, 画の内 = !!前窓 && 芯X > 前窓.x0 + 60 && 芯Y > 前窓.y0 + 60 && 芯X < 前窓.x0 + 前窓.w - 60 && 芯Y < 前窓.y0 + 前窓.h - 60;
  const 細 = 手.画を進める(芯X, 芯Y, 画の内 ? 3 : 12); if (細 && 実.細の版 !== 細.版) { 実.細膚 = 絵を貼る(st, 実.細膚, 細.cv, true); 実.細の版 = 細.版; 実.細の窓 = 細.窓; }
  if (!実.木の手 && (!実.木束 || Math.hypot(C.x - 実.木束.cx, C.z - 実.木束.cz) > 木の張り直し)) 実.木の手 = 実の木を束ねる(gl, 手, C.x, C.z);
  if (実.木の手) { const t0 = 今ms(), 限 = 実.木束 ? 3 : 60; do { const r = 実.木の手.next(); if (r.done) { 木束を捨てる(gl, 実.木束); 実.木束 = r.value; 実.木の手 = null; break; } } while (今ms() - t0 < 限); }

  gl.viewport(0, 0, pw, ph); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  const 霞 = [198 / 255, 202 / 255, 200 / 255], 目の丈 = C.h - 手.高(C.x / 尺, -C.z / 尺) * 尺, 霞尺 = 260 + Math.max(0, 目の丈 - 6) * 6, L = [-0.42, 0.78, 0.46].map((v) => v / Math.hypot(-0.42, 0.78, 0.46));
  const 共 = (P) => { gl.useProgram(P.p); gl.uniform3f(P.u.u_cam, C.x, C.h, C.z); gl.uniform4f(P.u.u_dir, C.fx, C.fz, C.rx, C.rz); gl.uniform2f(P.u.u_pc, C.cs, C.sn); gl.uniform2f(P.u.u_k, 2 * F / W, 2 * F / H); gl.uniform2f(P.u.u_nf, 0.3, 14000); gl.uniform2f(P.u.u_fd, Wm, Hm); gl.uniform2f(P.u.u_off, 0, 0); gl.uniform3f(P.u.u_L, ...L); gl.uniform3f(P.u.u_haze, ...霞); gl.uniform1f(P.u.u_hz, 霞尺); gl.uniform1f(P.u.u_holeHalf, 0); };
  /* 球（芯と径）が画面に入るか。頂の書き付けの射影と同じ式で、左右・上下・手前の五つの面から測る */
  const 横 = 2 * F / W, 縦 = 2 * F / H, 横割 = Math.hypot(1, 横), 縦割 = Math.hypot(1, 縦), 入る = (x, y, z, r) => { const dx = x - C.x, dz = z - C.z, dy = y - C.h, 前 = dx * C.fx + dz * C.fz, 奥 = 前 * C.cs - dy * C.sn; return 奥 > -r && 横 * Math.abs(dx * C.rx + dz * C.rz) - 奥 < r * 横割 && 縦 * Math.abs(dy * C.cs + 前 * C.sn) - 奥 < r * 縦割; };
  const 網を描く = (P, m, 束, 穴, 選 = null) => { gl.bindBuffer(gl.ARRAY_BUFFER, 束); for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 1, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, o); } gl.uniform2f(P.u.u_hole, 穴 ? 穴[0].cx : 0, 穴 ? 穴[0].cz : 0); gl.uniform1f(P.u.u_holeHalf, 穴 ? 穴[1] : 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
    if (!m.区) { gl.drawElements(gl.TRIANGLES, m.数, gl.UNSIGNED_SHORT, 0); return; }
    let 始 = 0, 数 = 0; const 出す = () => { if (数) gl.drawElements(gl.TRIANGLES, 数, gl.UNSIGNED_SHORT, 始 * 2); 数 = 0; };
    for (const k of m.区) if ((!選 || 選(k)) && 入る(k[0], k[1], k[2], k[3])) { if (数 && 始 + 数 === k[4]) 数 += k[5]; else { 出す(); 始 = k[4]; 数 = k[5]; } } 出す(); };
  /* 手前（足もと・近い網）から遠くへ描く。先に描いた所の奥は、色を引かずに済む。細かい画（窓）がすっかり覆う区は細かい画だけ、
     窓の縁に掛かる区は二枚を重ね（縁の一割でぼかす。地2 の 0.1）、ほかは盤の画だけで塗る */
  const 近の穴 = [網.近, 近の半 - 近の間], 足の穴 = [網.足, 足の半 - 足の間], 三つ = [[網.足, null], [網.近, 足の穴], ...(網.城 ? [[網.城, 近の穴]] : []), [網.遠, 近の穴]], Z = 実.遠地, 窓 = 実.細の窓;
  const 窓に = (k, 縮) => { const a = 窓.x0 * 尺, b = 窓.y0 * 尺, w = 窓.w * 尺, h = 窓.h * 尺, mx = w * 0.1 + k[3], my = h * 0.1 + k[3], x = k[0], y = -k[2]; return 縮 ? x > a + mx && x < a + w - mx && y > b + my && y < b + h - my : x + k[3] > a && x - k[3] < a + w && y + k[3] > b && y - k[3] < b + h; };
  const 内 = (k) => 窓に(k, true), 縁 = (k) => 窓に(k, false) && !窓に(k, true), 外 = (k) => !窓 || !窓に(k, false);
  共(Z); gl.uniform1i(Z.u.u_tex, 0); gl.activeTexture(gl.TEXTURE0);
  if (窓) { gl.bindTexture(gl.TEXTURE_2D, 実.細膚); gl.uniform2f(Z.u.u_fd, 窓.w * 尺, 窓.h * 尺); gl.uniform2f(Z.u.u_off, -窓.x0 * 尺, -窓.y0 * 尺); for (const [m, 穴] of 三つ) 網を描く(Z, m, m.地, 穴, 内);
    const Q = 実.地; 共(Q); gl.uniform1i(Q.u.u_tex, 0); gl.uniform1i(Q.u.u_tex2, 1); gl.uniform4f(Q.u.u_r2, 窓.x0 / 手.FW, 窓.y0 / 手.FH, 窓.w / 手.FW, 窓.h / 手.FH); gl.uniform1f(Q.u.u_two, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, 実.細膚); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st.膚); for (const [m, 穴] of 三つ) 網を描く(Q, m, m.地, 穴, 縁);
    gl.useProgram(Z.p); gl.uniform2f(Z.u.u_fd, Wm, Hm); gl.uniform2f(Z.u.u_off, 0, 0); }
  gl.bindTexture(gl.TEXTURE_2D, st.膚); for (const [m, 穴] of 三つ) 網を描く(Z, m, m.地, 穴, 外);
  gl.bindTexture(gl.TEXTURE_2D, 実.外膚); gl.uniform2f(Z.u.u_fd, ...実.外.fd); gl.uniform2f(Z.u.u_off, ...実.外.off); 網を描く(Z, 網.外, 網.外.地, null);
  if (実.橋網) { 共(実.橋); 網を描く(実.橋, 実.橋網, 実.橋網.地, null); }
  if (実.城) { const 眺 = { C, W, H, F, 倍, 縦: ph, 霞, 霞尺, L }; 城を描く(gl, 実.城筆, 実.城, 眺); 道具を描く(gl, 実.具筆, 実.城筆.絵, 実.城, 眺); }
  if (実.木束) { const T = 実.木; gl.useProgram(T.p); gl.uniform3f(T.u.u_cam, C.x, C.h, C.z); gl.uniform4f(T.u.u_dir, C.fx, C.fz, C.rx, C.rz); gl.uniform2f(T.u.u_pc, C.cs, C.sn); gl.uniform2f(T.u.u_k, 2 * F / W, 2 * F / H); gl.uniform2f(T.u.u_nf, 0.3, 14000); gl.uniform3f(T.u.u_haze, ...霞); gl.uniform1f(T.u.u_hz, 霞尺); gl.uniform1f(T.u.u_near, 木の近); gl.bindTexture(gl.TEXTURE_2D, 実.木の絵); gl.uniform1i(T.u.u_tex, 0);
    for (const m of 実.木束.束ら) { if (!入る(...m.球)) continue; gl.bindBuffer(gl.ARRAY_BUFFER, m.地); for (const [i, n, o] of [[0, 3, 0], [1, 2, 12], [2, 2, 20], [3, 1, 28]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.drawElements(gl.TRIANGLES, m.数, gl.UNSIGNED_SHORT, 0); } gl.disableVertexAttribArray(3); }
  共(実.水); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); if (網.近.水) 網を描く(実.水, 網.近, 網.近.水, 足の穴); if (網.足.水) 網を描く(実.水, 網.足, 網.足.水, null); if (網.堀) 網を描く(実.水, 網.堀, 網.堀.地, 近の穴); gl.depthMask(true); gl.disable(gl.BLEND);
  return st.cv;
}

/* WebGL の地を使えるか（はじめて呼ばれたときに画布を作って確かめる） */
export function 地のGLが使えるか() { const st = 据える(); return !!(st && !st.失); }
/* 試し・撮る道具の覗き口：WebGL の地を使っているか */
export const 地のGLの様子 = () => (状 ? { 使える: !状.失, 近: !!状.近, 遠: !!状.遠, 膚: !!状.膚 } : null);
