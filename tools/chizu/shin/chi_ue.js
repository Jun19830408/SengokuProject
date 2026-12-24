/* ==========================================================================
   【試作】盤の地を GPU（WebGL）で毎コマ描く

   いまの地は、盤ぜんたいを一枚の画に一度だけ焼き、寄ればそれを引き伸ばす。だから寄るほど滲む。
   ここでは、色の下地（起伏の明暗・野の色むら・森の色）だけを焼いた画から取り、
     草・土・小石 … 端のつながる肌理を、画面の細かさで重ねる
     川・道       … 盤の理と同じ節と幅から帯の網を張る（縁は理の水際そのもの。寄っても滲まない）
     水面         … 流れに沿ってさざ波を動かし、空の照り返しと岸の影を付ける
     木立         … 一本ずつの板を奥から手前へ並べる
   を GPU に描かせる。盤の理（当たり・足場）には触れない。使えない端末では、いまの画のまま。
   ========================================================================== */
import { FIELD, ROADS, ROAD, MARSH, VILLAGES } from "./field.js";
import { 地の丈, 水面の丈, 縦の縮み, 斜め, 視, 今の向き } from "./naname.js";
import { 野の川筋, 野の場, 野を焼く, 城山の形 } from "./shinga.js";
import { 木の絵ら, 草の肌理, 土の肌理, 水の肌理, 石の肌理, 木幅, 木高, 木の種, 木の変 } from "./kie.js";
import { 木立を据える, 埋め木, 野の散木, 木の倍 } from "./mori.js";
import { 城の網を張る } from "./shiro_ue.js";

const 共 = `
uniform vec4 u_m; uniform vec2 u_t; uniform vec4 u_c; uniform vec3 u_w; uniform float u_bias;
vec4 utsusu(vec3 p, out vec2 gp) {
  float vx = u_m.x * p.x + u_m.y * p.y + u_t.x, vy = u_m.z * p.x + u_m.w * p.y + u_t.y;
  gp = vec2(vx, vy * u_c.w - p.z);
  vec2 s = (gp - u_c.xy) * u_c.z;
  return vec4(s.x * 2.0 / u_w.x, -s.y * 2.0 / u_w.y, -(vy * u_c.w - u_c.y + u_bias) / u_w.z, 1.0);
}`;
const 精 = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n";
const 地頂 = `attribute vec3 a_p; varying vec2 v_xy; varying vec2 v_g; ${共}
void main() { vec2 g; gl_Position = utsusu(a_p, g); v_xy = a_p.xy; v_g = g; }`;
const 地面頭 = `${精}
uniform sampler2D u_base, u_cls, u_grass, u_soil, u_wave; uniform vec2 u_f; uniform float u_px, u_time;
varying vec2 v_xy; varying vec2 v_g;
vec3 noiro(vec3 b, vec3 k) {
  vec3 g1 = texture2D(u_grass, v_g / 58.0).rgb, g2 = texture2D(u_grass, v_xy / 263.0 + 0.37).rgb, g3 = texture2D(u_grass, v_xy.yx / 911.0).rgb;
  vec3 so = texture2D(u_soil, v_xy / 34.0).rgb;
  float near = clamp((u_px - 0.7) / 1.8, 0.0, 1.0);
  /* 野の色むら。乾いた所は黄み、湿った所は青み */
  float dry = (g2.b - 0.5) * 0.9 + (g3.b - 0.5) * 0.8;
  b = mix(b, vec3(dot(b, vec3(0.30, 0.59, 0.11))), 0.16) * vec3(1.02, 0.97, 0.98);
  vec3 c = b * (1.0 + vec3(0.24, 0.06, -0.10) * dry) * (0.90 + 0.20 * g2.g) * (0.92 + 0.16 * g3.g);
  /* 近くの草。葉の明暗を掛け、明るい葉には黄みを足す */
  float leaf = (g1.r - 0.468);
  float open = 1.0 - clamp(k.r * 1.4, 0.0, 1.0);
  float tall = smoothstep(0.42, 0.62, g2.g);                                                      /* 丈の高い草の群れだけ葉を立たせる */
  vec3 cg = c * (1.0 + leaf * (0.42 + 0.62 * tall)) + vec3(0.050, 0.046, 0.012) * max(leaf, 0.0) * open * tall;
  /* 林の床。落ち葉と土の暗い地 */
  vec3 fl = mix(vec3(0.24, 0.27, 0.13), vec3(0.37, 0.33, 0.19), so.g) * (0.74 + 0.52 * so.r) * (0.80 + 0.5 * dot(b, vec3(0.6)));
  float fo = clamp(k.r * 1.25, 0.0, 1.0); cg = mix(cg, mix(cg * 0.92, fl, 0.55), fo); c = mix(c, c * 1.08, fo);
  /* 草の薄い所に土がのぞく */
  float bare = smoothstep(0.63, 0.78, g2.b * 0.62 + g1.g * 0.38 + (g3.b - 0.5) * 0.30) * open * 0.50;
  vec3 sd = mix(vec3(0.60, 0.52, 0.37), vec3(0.70, 0.62, 0.46), so.g) * (0.80 + 0.40 * so.r) * (0.55 + 0.75 * dot(b, vec3(0.34)));
  cg = mix(cg, sd, bare);
  c = mix(c, cg, 0.35 + 0.65 * near);
  /* 沼。低い所に水が溜まり、間に葦の株の立つ泥 */
  if (k.b > 0.02) {
    float h = g2.g * 0.40 + texture2D(u_grass, v_xy / 121.0 + 0.11).g * 0.38 + g1.g * 0.22;
    float hiki = smoothstep(1.7, 0.5, u_px), wet = smoothstep(0.03, 0.62, k.b + (g2.g - 0.5) * 0.55), e = h - (0.455 + 0.040 * hiki) * smoothstep(0.35, 0.95, wet);
    vec3 mud = mix(vec3(0.41, 0.42, 0.25), vec3(0.50, 0.51, 0.31), so.g) * (0.82 + 0.36 * so.r) * (1.0 + leaf * 1.2);
    c = mix(c, mix(mud, vec3(0.36, 0.42, 0.33), hiki * 0.6), wet * (0.62 + 0.22 * hiki));
    vec2 w = texture2D(u_wave, v_xy / 40.0 + vec2(u_time * 0.006, u_time * 0.004)).rg - 0.5;
    vec3 wa = mix(vec3(0.36, 0.41, 0.35), vec3(0.60, 0.67, 0.68), clamp(0.42 + w.y * 1.2 + w.x * 0.5 - e * 1.6, 0.0, 1.0)); wa = mix(wa, vec3(0.44, 0.58, 0.68), hiki * 0.7);
    c = mix(c, vec3(0.38, 0.36, 0.23), smoothstep(0.075, 0.0, e) * wet * 0.42);
    c = mix(c, wa, smoothstep(0.004, -0.016, e + (g1.r - 0.468) * 0.05) * 0.92);
  }
  return c;
}`;
const 地面 = `${地面頭}
uniform vec3 u_hole; uniform vec4 u_rec;
void main() {
  vec2 uv = v_xy / u_f; if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard;
  if (u_hole.z > 0.0 && (distance(v_xy, u_hole.xy) < u_hole.z || all(lessThan(abs(v_xy - u_rec.xy), u_rec.zw)))) discard;   /* 城の区は別の網で描く。堀の外の縁までは四隅も抜く */
  gl_FragColor = vec4(noiro(texture2D(u_base, uv).rgb, texture2D(u_cls, uv).rgb), 1.0);
}`;
/* 城の区の地。曲輪の砂・道・城下は区の画から、外の草は野と同じ色で */
const 城地面 = `${地面頭}
uniform sampler2D u_base2, u_cls2; uniform vec4 u_r, u_rec; uniform vec3 u_cir;
void main() {
  vec2 q = (v_xy - u_r.xy) / u_r.zw; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) discard;
  vec3 k2 = texture2D(u_cls2, q).rgb; float al = max(1.0 - smoothstep(0.86, 0.985, distance(v_xy, u_cir.xy) / u_cir.z), clamp(k2.b * 1.6, 0.0, 1.0)); { vec2 rd = abs(v_xy - u_rec.xy) - u_rec.zw; al = max(al, 1.0 - smoothstep(10.0, 70.0, max(max(rd.x, rd.y), 0.0))); } if (al < 0.01) discard;
  vec3 no = noiro(texture2D(u_base, v_xy / u_f).rgb, vec3(k2.r, 0.0, 0.0));
  vec3 b = texture2D(u_base2, q).rgb, so = texture2D(u_soil, v_xy / 34.0).rgb, s2 = texture2D(u_soil, v_xy.yx / 163.0).rgb, g1 = texture2D(u_grass, v_g / 58.0).rgb, g2 = texture2D(u_grass, v_xy / 211.0 + 0.2).rgb, s3 = texture2D(u_soil, vec2(v_xy.x * 0.8 + v_xy.y * 0.6, v_xy.y * 0.8 - v_xy.x * 0.6) / 43.0).rgb;
  /* 踏み固めた砂。粒と小石、掃き目のむら、日の当たらぬ隅の草 */
  vec3 s = mix(b, vec3(dot(b, vec3(0.32, 0.56, 0.12))) * vec3(1.10, 1.0, 0.84), 0.45) * (0.93 + 0.14 * s3.r) * (0.90 + 0.20 * s2.g) * (0.92 + 0.16 * g2.b);
  float ko = s3.b * step(0.52, g2.g + (g1.r - 0.468) * 0.6); if (ko > 0.5) s *= 1.0 + (ko - 0.5) * 0.26; else if (ko > 0.15) s *= 0.92;
  float kusa = smoothstep(0.60, 0.72, g2.g * 0.7 + g2.b * 0.3) * smoothstep(0.42, 0.60, g1.r) * k2.g; s = mix(s, vec3(0.42, 0.47, 0.22) * (0.7 + g1.r * 0.7), kusa * 0.75);
  vec3 c = mix(no, s, clamp(k2.b * 1.3 - 0.1 + (g1.r - 0.468) * 0.5, 0.0, 1.0));
  gl_FragColor = vec4(c * al, al);
}`;
/* 石垣と切岸。a_q：沿・根からの高さ・全高・種（〇 石垣　一 土）　a_s：隅まで・日当たり */
const 壁頂 = `attribute vec3 a_p; attribute vec4 a_q; attribute vec2 a_s; varying vec2 v_xy; varying vec4 v_q; varying vec2 v_s; ${共}
void main() { vec2 g; gl_Position = utsusu(a_p, g); v_xy = a_p.xy; v_q = a_q; v_s = a_s; }`;
const 壁面 = `${精}
uniform sampler2D u_stone, u_grass, u_soil; uniform float u_px; varying vec2 v_xy; varying vec4 v_q; varying vec2 v_s;
void main() {
  vec2 t = vec2(v_q.x / 72.0, -v_q.y / 36.0); vec3 g2 = texture2D(u_grass, vec2(v_q.x, v_q.y * 1.7) / 173.0).rgb, so = texture2D(u_soil, vec2(v_q.x, v_q.y) / 30.0).rgb, c;
  float h = v_q.y, H = max(v_q.z, 0.1);
  if (v_q.w < 0.5) {
    c = texture2D(u_stone, t).rgb;
    /* 隅は長い石と短い石を互い違いに積む（算木積み） */
    float dan = floor(h / 4.6), naga = mod(dan, 2.0) < 0.5 ? 10.5 : 5.8, dv = fract(h / 4.6);
    if (v_s.x < naga) { float e = min(min(dv, 1.0 - dv) * 4.6, min(naga - v_s.x, v_s.x + 0.6)); c = mix(vec3(0.24, 0.22, 0.18), vec3(0.72, 0.69, 0.61) * (0.80 + 0.30 * so.r) * (0.88 + 0.22 * dv), smoothstep(0.12, 0.62, e)); }
    c *= vec3(1.20, 1.17, 1.10) * (0.86 + 0.28 * g2.g);
    c = mix(c, vec3(0.36, 0.38, 0.26) * (0.55 + c.g), smoothstep(0.58, 0.82, g2.b + (1.0 - h / H) * 0.22) * 0.42);                /* 苔と湿り */
    c *= mix(0.62, 1.0, smoothstep(0.0, 6.0, h)); c *= 1.0 + 0.16 * smoothstep(1.6, 0.4, H - h);
  } else {
    c = mix(vec3(0.50, 0.42, 0.28), vec3(0.64, 0.55, 0.38), so.g) * (0.76 + 0.48 * so.r); c = mix(c, vec3(0.38, 0.44, 0.20), smoothstep(0.50, 0.66, g2.g + h / H * 0.12) * 0.75); c *= mix(0.70, 1.0, smoothstep(0.0, 8.0, h));
  }
  gl_FragColor = vec4(c * v_s.y, 1.0);
}`;
const 帯頂 = `attribute vec3 a_p; attribute vec4 a_q; varying vec2 v_xy; varying vec2 v_g; varying vec4 v_q; ${共}
void main() { vec2 g; gl_Position = utsusu(a_p, g); v_xy = a_p.xy; v_g = g; v_q = a_q; }`;
/* 道。a_q：沿 u・横 v・半幅・（空き） */
const 道面 = `${精}
uniform sampler2D u_base, u_grass, u_soil; uniform vec2 u_f; uniform float u_px;
varying vec2 v_xy; varying vec2 v_g; varying vec4 v_q;
void main() {
  vec3 so = texture2D(u_soil, v_xy / 34.0).rgb, s2 = texture2D(u_soil, v_xy / 143.0).rgb, g1 = texture2D(u_grass, v_g / 58.0).rgb;
  float n = texture2D(u_grass, v_xy / 97.0).g - 0.5, h = v_q.z, a = abs(v_q.y);
  float e = a - h - 1.2 + n * 10.0 + (g1.r - 0.468) * 9.0;
  float al = smoothstep(2.4, -3.4, e); if (al < 0.01) discard;
  float lit = 0.52 + 0.80 * dot(texture2D(u_base, v_xy / u_f).rgb, vec3(0.34));
  vec3 c = mix(vec3(0.66, 0.58, 0.44), vec3(0.83, 0.75, 0.60), so.g * 0.45 + s2.g * 0.55) * (0.84 + 0.32 * so.r);
  float rut = smoothstep(h * 0.15 + 1.0, 0.0, abs(a - h * 0.46 + n * 11.0)); c *= 1.0 - 0.075 * rut * (0.4 + s2.g);              /* 踏み固めた二筋 */
  float mid = smoothstep(0.62, 0.80, s2.g + (g1.r - 0.468) * 1.6) * smoothstep(h * 0.30, 0.0, a) ; c = mix(c, vec3(0.50, 0.52, 0.27) * (1.0 + (g1.r - 0.468) * 1.6), mid * 0.6);
  float st = so.b; if (st > 0.5) c *= 1.0 + (st - 0.5) * 0.42; else if (st > 0.15) c *= 0.86;
  c = mix(c, c * vec3(0.86, 0.90, 0.78), smoothstep(-5.0, 0.0, e));
  float far = smoothstep(1.3, 0.45, u_px); c = mix(c, vec3(0.90, 0.80, 0.66), far * 0.55); lit = mix(lit, 1.0, far * 0.5);
  gl_FragColor = vec4(c * lit * al, al);
}`;
/* 岸。a_q：沿・横・半幅・川の水際を向く日当たり */
const 岸面 = `${精}
uniform sampler2D u_base, u_grass, u_soil; uniform vec2 u_f; uniform float u_bank;
varying vec2 v_xy; varying vec2 v_g; varying vec4 v_q;
void main() {
  vec3 so = texture2D(u_soil, v_xy / 34.0).rgb, g1 = texture2D(u_grass, v_g / 58.0).rgb;
  float n = texture2D(u_grass, v_xy / 83.0).g - 0.5, e = abs(v_q.y) - v_q.z;
  float w = u_bank * (0.62 + n * 1.5);
  float al = smoothstep(w, w * 0.2, e + (g1.r - 0.468) * 9.0); if (al < 0.01) discard;
  vec3 dryc = mix(vec3(0.66, 0.60, 0.45), vec3(0.80, 0.75, 0.60), so.g), wetc = vec3(0.40, 0.36, 0.26);
  vec3 c = mix(wetc, dryc, smoothstep(-0.4, 2.2, e + n * 2.6)) * (0.82 + 0.36 * so.r);
  float st = so.b; if (st > 0.5) c = mix(c, vec3(0.72, 0.71, 0.66) * (0.7 + st * 0.45), 0.75); else if (st > 0.15) c *= 0.74;
  float lit = 0.62 + 0.66 * dot(texture2D(u_base, v_xy / u_f).rgb, vec3(0.34));
  c *= lit * (1.0 + v_q.w * 0.16);
  gl_FragColor = vec4(c * al, al);
}`;
/* 水。a_q：沿・横・半幅・浅さ（〇 淵 … 一 瀬） */
const 水面書 = `${精}
uniform sampler2D u_wave, u_soil, u_grass; uniform float u_time, u_px, u_flow; uniform vec2 u_sun;
varying vec2 v_xy; varying vec2 v_g; varying vec4 v_q;
void main() {
  float h = v_q.z, n = texture2D(u_grass, v_xy / 83.0).g - 0.5;
  float e = h - abs(v_q.y) + n * 1.2; if (e < 0.0) discard;                       /* e … 水際から内へ何歩 */
  float t = u_time * u_flow, sh = v_q.w;
  bool hori = sh < -0.5; vec2 f = vec2(v_q.x, v_q.y); if (hori) { sh = 0.0; f = v_xy; t = u_time * 0.10; }
  vec3 w1 = texture2D(u_wave, vec2((f.x - t * 9.0) / 74.0, f.y / 46.0)).rgb, w2 = texture2D(u_wave, vec2((f.x - t * 14.0) / 29.0, f.y / 19.0 + 0.3)).rgb, w3 = texture2D(u_wave, vec2((f.x - t * 11.0) / 211.0, f.y / 70.0 + 0.7)).rgb;
  vec2 nr = (w1.rg - 0.5) * 0.9 + (w2.rg - 0.5) * 0.8 + (w3.rg - 0.5) * 0.7;
  float dp = clamp(e / max(3.0, min(h, 34.0) * 0.72), 0.0, 1.0); dp = dp * dp * (3.0 - 2.0 * dp) * (1.0 - sh * 0.80) * clamp(0.20 + h / 46.0, 0.0, 1.0);
  vec2 bxy = v_xy + nr * 2.4;
  vec3 so = texture2D(u_soil, bxy / 34.0).rgb; vec3 bed = mix(vec3(0.40, 0.38, 0.27), vec3(0.57, 0.53, 0.40), so.g) * (0.78 + 0.44 * so.r); if (so.b > 0.5) bed = mix(bed, vec3(0.60, 0.60, 0.54), 0.6); else if (so.b > 0.15) bed *= 0.78;
  float big = texture2D(u_grass, v_xy / 640.0).g; vec3 deep = mix(vec3(0.17, 0.30, 0.31), vec3(0.24, 0.38, 0.41), w3.b * 0.5 + big * 0.5);
  if (hori) { deep = mix(vec3(0.17, 0.25, 0.21), vec3(0.24, 0.32, 0.25), big); dp = 0.85; }
  vec3 c = mix(bed * vec3(0.80, 0.90, 0.86), deep, 1.0 - exp(-dp * 3.4));
  float sky = clamp(0.24 + nr.y * 0.95 + nr.x * 0.35, 0.0, 0.85);
  c = mix(c, vec3(0.70, 0.79, 0.86), sky * (0.42 + 0.34 * dp));
  float gl = clamp(dot(nr, u_sun) * 2.0 - 0.62, 0.0, 1.0); c += gl * gl * vec3(0.9, 0.9, 0.82);                    /* 日のきらめき */
  vec3 fa = texture2D(u_wave, vec2(f.x - t * 5.0 + f.y * 0.37, f.y - f.x * 0.21) / 17.0).rgb, fb = texture2D(u_grass, vec2(v_xy.x + v_xy.y * 0.6, v_xy.y - v_xy.x * 0.4) / 71.0).rgb;
  float foam = smoothstep(0.56, 0.74, fa.b * 0.62 + fb.g * 0.42) * (sh * 0.62 + smoothstep(2.0, 0.0, e) * 0.30 + 0.03); c = mix(c, vec3(0.88, 0.92, 0.92), clamp(foam, 0.0, 0.75));
  float bankshade = smoothstep(5.5, 0.0, e) * step(0.0, -v_q.y * u_flow * 0.0 + 1.0); c *= 1.0 - 0.20 * bankshade;
  /* 引いた眺めでは、川筋が読めるよう空の色へ寄せる（細い流れほど強く） */
  float far = smoothstep(1.3, 0.45, u_px); c = mix(c, vec3(0.42, 0.57, 0.70), far * mix(0.72, 0.30, clamp(h / 60.0, 0.0, 1.0)));
  float al = max(smoothstep(0.0, 1.1, e), far) * mix(mix(0.72, 1.0, clamp(dp * 2.2 + 0.1, 0.0, 1.0)), 1.0, far);
  gl_FragColor = vec4(c * al, al);
}`;
/* 木と、足元の影 */
const 木頂 = `attribute vec3 a_p; attribute vec4 a_q; attribute vec2 a_s; varying vec2 v_uv; varying float v_k; ${共}
void main() { vec2 g; vec4 o = utsusu(a_p, g); vec2 d = a_q.xy * a_s * u_c.z; if (a_q.z < 0.0) { d = vec2(a_q.x * a_s.x + a_q.y * a_s.x * 0.34, a_q.y * a_s.x * 0.36) * u_c.z * vec2(1.0, -1.0); }
  o.x += d.x * 2.0 / u_w.x; o.y += d.y * 2.0 / u_w.y; gl_Position = o; v_k = a_q.z;
  v_uv = a_q.z < 0.0 ? a_q.xy * 2.0 : vec2((a_q.z + a_q.x + 0.5) / ${木の種 * 木の変}.0, 1.0 - a_q.y); }`;
const 木面 = `${精}
uniform sampler2D u_tree; uniform float u_a; varying vec2 v_uv; varying float v_k;
void main() { if (v_k < -0.5) { float d = 1.0 - dot(v_uv, v_uv); if (d <= 0.0) discard; gl_FragColor = vec4(0.07, 0.09, 0.03, 1.0) * vec4(vec3(1.0), 1.0) * (d * 0.46); return; }
  vec4 c = texture2D(u_tree, v_uv); if (c.a < 0.12) discard; gl_FragColor = c; }`;

let 状 = null, 試みた = false;
const 書 = (gl, v, f) => { const 作 = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, 作(gl.VERTEX_SHADER, v)); gl.attachShader(p, 作(gl.FRAGMENT_SHADER, f)); ["a_p", "a_q", "a_s"].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
const 貼 = (gl, 画, 繰, 仕) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!(仕 && 仕.前掛け)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, 画);
  const pot = (v) => (v & (v - 1)) === 0; if (pot(画.width) && pot(画.height)) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const w = 繰 ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); return t; };
function 据える() {
  if (試みた) return 状; 試みた = true;
  try { const cv = document.createElement("canvas"); const gl = cv.getContext("webgl", { preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: true, antialias: true, depth: true }); if (!gl) return null;
    const t0 = performance.now(); const 木絵 = 木の絵ら(); const 板 = document.createElement("canvas"); 板.width = 木幅 * 木の種 * 木の変; 板.height = 木高; { const q = 板.getContext("2d"); 木絵.forEach((s, i) => s.forEach((v, j) => q.drawImage(v[0], (i * 木の変 + j) * 木幅, 0))); }
    const 板2 = document.createElement("canvas"); 板2.width = 1024; 板2.height = 256; 板2.getContext("2d").drawImage(板, 0, 0, 1024, 256);
    状 = { cv, gl, 地: 書(gl, 地頂, 地面), 城地: 書(gl, 地頂, 城地面), 壁: 書(gl, 壁頂, 壁面), 石絵: 貼(gl, 石の肌理(), true), 道: 書(gl, 帯頂, 道面), 岸: 書(gl, 帯頂, 岸面), 水: 書(gl, 帯頂, 水面書), 木: 書(gl, 木頂, 木面), 草絵: 貼(gl, 草の肌理(), true), 土絵: 貼(gl, 土の肌理(), true), 波絵: 貼(gl, 水の肌理(), true), 木絵: 貼(gl, 板2, false, { 前掛け: true }), 支度: performance.now() - t0, 鍵: "" };
    return 状; } catch (e) { 状 = null; console.warn("地を GPU で描けない", e && e.message); return null; }
}
const 束 = (gl, a, 種) => { const b = gl.createBuffer(); gl.bindBuffer(種 || gl.ARRAY_BUFFER, b); gl.bufferData(種 || gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); return b; };
/* 節の並びから帯の網を作る。断 … [横の所, 高さの決め方(x,y,芯x,芯y)] */
function 帯の網(gl, 節, 半幅, 断ら, 刻, 四つ目) {
  const 点 = []; let 沿 = 0; for (let i = 0; i + 1 < 節.length; i++) { const [x0, y0] = 節[i], [x1, y1] = 節[i + 1], L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.01) continue; const n = Math.max(1, Math.ceil(L / 刻)); for (let j = 0; j < n; j++) 点.push([x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n, 沿 + L * j / n]); 沿 += L; }
  { const e = 節[節.length - 1]; 点.push([e[0], e[1], 沿]); }
  const m = 断ら.length, n = 点.length, v = new Float32Array(n * m * 7), idx = [];
  for (let i = 0; i < n; i++) { const [x, y, u] = 点[i], a = 点[Math.max(0, i - 1)], b = 点[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    for (let j = 0; j < m; j++) { const [w, 高, ] = 断ら[j], px = x + nx * w, py = y + ny * w, k = (i * m + j) * 7; v[k] = px; v[k + 1] = py; v[k + 2] = 高(px, py, x, y) * 斜め.持ち上げ; v[k + 3] = u; v[k + 4] = w; v[k + 5] = 半幅; v[k + 6] = 四つ目(px, py, nx * Math.sign(w), ny * Math.sign(w)); if (i && j) { const q = i * m + j; idx.push(q - m - 1, q - 1, q - m, q - m, q - 1, q); } } }
  return { v: 束(gl, v), i: 束(gl, new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER), 数: idx.length, 頂数: n * m };
}
export const 試しの計 = {}; if (typeof window !== "undefined") window.__試し計 = 試しの計;
function 網を張る(st, b, 地画) {
  const gl = st.gl, t0 = performance.now(), k = 地画.width / FIELD.w;
  /* 下地。道・川・木を描かない素の焼き（いまの焼き手をそのまま使う） */
  const c = document.createElement("canvas"); c.width = 地画.width; c.height = 地画.height; const it = 野を焼く(c.getContext("2d"), k, { 素: true, 城山: b.map && b.map.広い ? 城山の形(b.map) : null }); while (!it.next().done) { /* 一息 */ }
  const t1 = performance.now();
  const 冪 = (v) => { let p = 256; while (p < v && p < 2048) p *= 2; return p; }; const p2 = document.createElement("canvas"); p2.width = 冪(c.width); p2.height = 冪(c.height); { const q = p2.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(c, 0, 0, p2.width, p2.height); }
  st.下 = 貼(gl, p2, false);
  const M = 野の場, cw = 1024, ch = Math.min(1024, 冪(Math.round(1024 * FIELD.h / FIELD.w))), cl = document.createElement("canvas"); cl.width = cw; cl.height = ch; { const q = cl.getContext("2d"), im = q.createImageData(cw, ch), d = im.data;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const i = (y * cw + x) * 4, fx = Math.min(M.hw - 1, Math.floor((x + 0.5) / cw * M.hw)), fy = Math.min(M.hh - 1, Math.floor((y + 0.5) / ch * M.hh)), j = fy * M.hw + fx; d[i] = Math.min(255, M.林[j] * 255); d[i + 1] = Math.min(255, M.山度[j] * 255); let s = 0; const wx = (x + 0.5) / cw * FIELD.w, wy = (y + 0.5) / ch * FIELD.h; for (const o of MARSH) { const r = Math.hypot(wx - o.x, wy - o.y) / o.r; if (r < 1) s = Math.max(s, Math.min(1, (1 - r) * 2.4)); } d[i + 2] = s * 255; d[i + 3] = 255; }
    q.putImageData(im, 0, 0); } st.類 = 貼(gl, cl, false);
  /* 地の網。一枚を六万五千の頂まで、縦に割って張る */
  const 歩 = Math.max(6, Math.sqrt(FIELD.w * FIELD.h / 150000)), nx = Math.ceil(FIELD.w / 歩) + 1, ny = Math.ceil(FIELD.h / 歩) + 1, sx = FIELD.w / (nx - 1), sy = FIELD.h / (ny - 1); st.網ら = [];
  const 段 = Math.max(2, Math.floor(65000 / nx)); for (let y0 = 0; y0 < ny - 1; y0 += 段 - 1) { const m = Math.min(段, ny - y0), v = new Float32Array(nx * m * 3), idx = new Uint16Array((nx - 1) * (m - 1) * 6); let q = 0;
    for (let j = 0; j < m; j++) for (let i = 0; i < nx; i++) { const x = i * sx, y = (y0 + j) * sy, a = (j * nx + i) * 3; v[a] = x; v[a + 1] = y; v[a + 2] = 地の丈(x, y) * 斜め.持ち上げ; if (i && j) { const r = j * nx + i; idx[q++] = r - nx - 1; idx[q++] = r - 1; idx[q++] = r - nx; idx[q++] = r - nx; idx[q++] = r - 1; idx[q++] = r; } } st.網ら.push({ v: 束(gl, v), i: 束(gl, idx, gl.ELEMENT_ARRAY_BUFFER), 数: idx.length }); }
  const 川ら = 野の川筋(); st.岸幅ら = []; st.岸ら = []; st.水ら = []; st.道ら = [];
  for (const r of 川ら) { if (!r.節 || r.節.length < 2) continue; const H = r.幅 / 2, B = Math.max(7, Math.min(17, r.幅 * 0.42)), 刻 = Math.max(4, Math.min(14, r.幅 * 0.5));
    const 位 = (x, y, cx, cy) => { const w = 水面の丈(cx, cy); return w == null ? 地の丈(x, y) : w; }, 岸高 = (余) => (x, y, cx, cy) => Math.max(地の丈(x, y), 位(x, y, cx, cy) + 余);
    const 瀬 = (r.渡し || []).filter((w) => w.種 === "浅瀬"), 浅さ = (x, y) => { let s = 0; for (const w of 瀬) { const d = Math.hypot(x - w.x, y - w.y) / ((w.r || 40) * 1.15 + H * 0.3); if (d < 1) s = Math.max(s, Math.min(1, (1 - d) * 2.2)); } return s; }, 日 = (x, y, nx2, ny2) => -(nx2 * -0.62 + ny2 * -0.72);
    st.岸ら.push([帯の網(gl, r.節, H, [[-H - B, 地の丈], [-H - B * 0.45, 岸高(0.2)], [-H - 1.4, 岸高(0.3)], [-H + 1.5, 位]], 刻, 日), B], [帯の網(gl, r.節, H, [[H - 1.5, 位], [H + 1.4, 岸高(0.3)], [H + B * 0.45, 岸高(0.2)], [H + B, 地の丈]], 刻, 日), B]);
    st.水ら.push([帯の網(gl, r.節, H, [-1.04, -0.6, -0.25, 0.25, 0.6, 1.04].map((t) => [t * H, 位]), 刻, 浅さ), r.湖 ? 0.15 : 1]); }
  for (const r of (ROADS && ROADS.length ? ROADS : ROAD && ROAD.節 && ROAD.節.length > 1 ? [ROAD] : [])) { const 節 = (r.節 || []).map((p) => [p.x != null ? p.x : p[0], p.y != null ? p.y : p[1]]); if (節.length < 2 || !(r.幅 > 0)) continue; const H = r.幅 / 2; st.道ら.push(帯の網(gl, 節, H, [-H - 8, -H, -H * 0.5, 0, H * 0.5, H, H + 8].map((w) => [w, 地の丈]), Math.max(8, Math.min(20, H)), () => 0)); }
  /* 城の区 */
  st.城 = null; if (b.map && b.map.広い && b.map.区) { const t2 = performance.now(), 区 = b.map.区, q = 城の網を張る(b.map, 区, Math.min(1.1, Math.sqrt(3.2e6 / (区.w * 区.h)))); const p3 = document.createElement("canvas"); p3.width = p3.height = 2048; { const g3 = p3.getContext("2d"); g3.imageSmoothingQuality = "high"; g3.drawImage(q.画, 0, 0, 2048, 2048); }
    st.城 = { 区, 円: q.円, 外: q.外, 木: q.木, 下: 貼(gl, p3, false), 類: 貼(gl, q.類, false), 地: { v: 束(gl, q.地v), i: 束(gl, q.地i, gl.ELEMENT_ARRAY_BUFFER), 数: q.地i.length }, 壁: { v: 束(gl, q.壁v), i: 束(gl, q.壁i, gl.ELEMENT_ARRAY_BUFFER), 数: q.壁i.length }, 水: q.水i.length ? { v: 束(gl, q.水v), i: 束(gl, q.水i, gl.ELEMENT_ARRAY_BUFFER), 数: q.水i.length } : null }; 試しの計.城の支度 = Math.round(performance.now() - t2); 試しの計.城の頂 = q.頂.join("x"); 試しの計.壁の面 = q.壁i.length / 3; }
  /* 木。奥から手前へ並べて一束に（向きが変われば並べ直す） */
  const 木ら = [...木立を据える(), ...埋め木(), ...野の散木(), ...(st.城 ? st.城.木 : [])].map((t) => [視(t.x, t.y)[1], t]).sort((a, z) => a[0] - z[0]); st.木ら = [];
  for (let s = 0; s < 木ら.length; s += 8000) { const 片 = 木ら.slice(s, s + 8000), v = new Float32Array(片.length * 8 * 9), idx = new Uint16Array(片.length * 12); let a = 0, q = 0, n = 0; const 影 = [], 立 = [];
    片.forEach(([, t], i) => { const h = t.丈 * 木の倍, w = h * 0.5, z = 地の丈(t.x, t.y) * 斜め.持ち上げ, 変 = (Math.abs(Math.round(t.x * 13 + t.y * 7)) % 木の変), 駒 = t.種 * 木の変 + 変; for (const [cx, cy] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) { v.set([t.x, t.y, z, cx, cy, -1, 0, w * 0.95, h], a); a += 9; } for (const [cx, cy] of [[-0.5, -0.016], [0.5, -0.016], [-0.5, 0.984], [0.5, 0.984]]) { v.set([t.x, t.y, z, cx, cy + 0.0, 駒, 0, w, h], a); a += 9; } 影.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); 立.push(n + 4, n + 5, n + 6, n + 6, n + 5, n + 7); n += 8; });
    idx.set(影, 0); idx.set(立, 影.length); st.木ら.push({ v: 束(gl, v), i: 束(gl, idx, gl.ELEMENT_ARRAY_BUFFER), 影: 影.length, 立: 立.length }); }
  Object.assign(試しの計, { 支度: Math.round(st.支度), 素の焼き: Math.round(t1 - t0), 網: Math.round(performance.now() - t1), 木の数: 木ら.length, 地の頂: nx * ny, 下地: `${c.width}x${c.height}` });
}
/* 盤の地を描いた画布を返す（使えなければ null）。木も … 木立まで描くか */
export function 地を上から描く(b, 地画, 版, cam, W, H, dpr, 秒, 木も) {
  const st = 据える(); if (!st) return null; const gl = st.gl, 鍵 = `${版}:${今の向き()}:${FIELD.w}x${FIELD.h}:${地画.width}`;
  if (st.鍵 !== 鍵) { 網を張る(st, b, 地画); st.鍵 = 鍵; }
  /* 盤を動かしていない間は、前の絵を使い回す。水の流れだけ、寄った眺めで一秒に八度ほど描き直す */
  { const 控 = [鍵, cam.x, cam.y, cam.s, W, H, dpr, !!木も].join("|"), 間 = typeof window !== "undefined" && window.__試し毎 ? 0 : cam.s * dpr > 0.9 && !window.__試し水止 ? 0.12 : 1e9; if (st.控 === 控 && Math.abs(秒 - st.控秒) < 間) { 試しの計.使い回し = (試しの計.使い回し || 0) + 1; return st.cv; } st.控 = 控; st.控秒 = 秒; 試しの計.描いた = (試しの計.描いた || 0) + 1; }
  const t0 = performance.now(), pw = Math.round(W * dpr), ph = Math.round(H * dpr); if (st.cv.width !== pw || st.cv.height !== ph) { st.cv.width = pw; st.cv.height = ph; }
  const o = 視(0, 0), x1 = 視(1, 0), y1 = 視(0, 1), k = 縦の縮み(), c = 視(cam.x, cam.y);
  gl.viewport(0, 0, pw, ph); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const 使う = (P, 偏, 絵ら) => { gl.useProgram(P.p); const u = P.u; gl.uniform4f(u.u_m, x1[0] - o[0], y1[0] - o[0], x1[1] - o[1], y1[1] - o[1]); gl.uniform2f(u.u_t, o[0], o[1]); gl.uniform4f(u.u_c, c[0], c[1] * k, cam.s, k); gl.uniform3f(u.u_w, W, H, Math.hypot(FIELD.w, FIELD.h)); gl.uniform1f(u.u_bias, 偏);
    if (u.u_f) gl.uniform2f(u.u_f, FIELD.w, FIELD.h); if (u.u_px) gl.uniform1f(u.u_px, cam.s * dpr); if (u.u_time) gl.uniform1f(u.u_time, 秒 % 3600); if (u.u_sun) gl.uniform2f(u.u_sun, -0.62, -0.72);
    let i = 0; for (const [n, t] of 絵ら) { if (!u[n]) continue; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i++); } };
  const 描 = (m, 幅, 数, 始) => { gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 幅 * 4, 0); if (幅 > 3) { gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 幅 * 4, 12); } else gl.disableVertexAttribArray(1); if (幅 > 7) { gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 幅 * 4, 28); } else gl.disableVertexAttribArray(2); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.drawElements(gl.TRIANGLES, 数 == null ? m.数 : 数, gl.UNSIGNED_SHORT, (始 || 0) * 2); };
  const 絵 = [["u_base", st.下], ["u_cls", st.類], ["u_grass", st.草絵], ["u_soil", st.土絵], ["u_wave", st.波絵]];
  gl.disable(gl.BLEND); gl.depthMask(true); 使う(st.地, 0, 絵); { const e = st.城 && st.城.円; gl.uniform3f(st.地.u.u_hole, e ? e[0] : 0, e ? e[1] : 0, e ? e[2] * 0.85 : 0); const f = st.城 && st.城.外; gl.uniform4f(st.地.u.u_rec, f ? f[0] : 0, f ? f[1] : 0, f ? f[2] : 0, f ? f[3] : 0); } for (const m of st.網ら) 描(m, 3);
  if (st.城) { const q = st.城, 区 = q.区; gl.enable(gl.BLEND); 使う(st.城地, 1.5, [...絵, ["u_base2", q.下], ["u_cls2", q.類]]); gl.uniform4f(st.城地.u.u_r, 区.x0, 区.y0, 区.w, 区.h); gl.uniform3f(st.城地.u.u_cir, q.円[0], q.円[1], q.円[2]); gl.uniform4f(st.城地.u.u_rec, ...q.外); 描(q.地, 3); }
  gl.enable(gl.BLEND); gl.depthMask(false); 使う(st.道, 8, 絵); for (const m of st.道ら) 描(m, 7);
  使う(st.岸, 14, 絵); for (const [m, B] of st.岸ら) { gl.uniform1f(st.岸.u.u_bank, B); 描(m, 7); }
  使う(st.水, 16, 絵); for (const [m, f] of st.水ら) { gl.uniform1f(st.水.u.u_flow, f); 描(m, 7); }
  if (st.城) { const q = st.城; gl.disable(gl.BLEND); gl.depthMask(true); 使う(st.壁, 4, [["u_stone", st.石絵], ["u_grass", st.草絵], ["u_soil", st.土絵]]); 描(q.壁, 9); gl.enable(gl.BLEND); gl.depthMask(false); if (q.水) { 使う(st.水, 3, 絵); gl.uniform1f(st.水.u.u_flow, 0); 描(q.水, 7); } }
  if (木も) { 使う(st.木, 3, [["u_tree", st.木絵]]); for (const m of st.木ら) 描(m, 9, m.影, 0); for (const m of st.木ら) 描(m, 9, m.立, m.影); }
  gl.depthMask(true); 試しの計.一コマの下知 = +(performance.now() - t0).toFixed(2); 試しの計.画 = `${pw}x${ph}`; return st.cv;
}

export { 書, 貼, 束, 精, 木頂, 木面 };
