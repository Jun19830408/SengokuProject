/* 地の印と柵。隊の枠・鼓舞の輪・戦の痕を地に貼り、柵を丸太の並びで立てる。遠近のある眺め（egaku.js）の中へ、兵より先に描く。

   線は二点を結ぶ細長い札で、太さは「歩の太さ」と「画面の点の下限」の大きいほうを取る。引いても細らず、寄れば丸太の太さになる。
   柵は敵味方の色の縁を回し、引いた眺めでは杭の間を広げ、丈も画面の点で下を限る（遊ぶ人の申し出：「柵ですが、まず非常に見にくい」）。
   奥の物に隠れるかは深さで決める。引いた眺めでは、林や起伏に隠れた印も薄く透かして見せる。値は仮 */
import { clamp, mix, sm } from "./gl.js";
import { 柵の一覧 } from "../saku.js";
import { 柵の内を決める } from "../tachimono.js";

const 線頂 = `layout(location=0) in vec2 k;layout(location=1) in vec3 A;layout(location=2) in vec3 B;layout(location=3) in vec2 w;layout(location=4) in vec4 c;layout(location=5) in vec4 t;
uniform mat4 u_vp;uniform vec2 u_s,u_ls;uniform vec3 u_cam;uniform float u_px,u_dpr;out vec4 C;out float V,H,N;
void main(){vec4 p=u_vp*vec4(mix(A,u_cam,t.y*.03),1.),q=u_vp*vec4(mix(B,u_cam,t.y*.03),1.);const float n=1.;
if(p.w<n&&q.w<n){gl_Position=vec4(2.,2.,2.,1.);return;}
if(p.w<n)p=mix(p,q,(n-p.w)/(q.w-p.w));else if(q.w<n)q=mix(q,p,(n-q.w)/(p.w-q.w));
vec2 a=p.xy/p.w*u_s,b=q.xy/q.w*u_s,d=b-a;float L=length(d);d=L>.01?d/L:vec2(0.,1.);vec2 m=vec2(-d.y,d.x);
bool e=k.x>0.;vec4 r=e?q:p;float h=max(w.x*.5*u_px/r.w,w.y*.5*u_dpr),g=h+1.;
gl_Position=vec4(((e?b:a)+m*k.y*g+d*k.x*h*t.z)/u_s*r.w,r.zw);C=c;V=k.y*g;H=h;N=t.x>.5?dot(m,u_ls):0.;}`;
const 線面 = `in vec4 C;in float V,H,N;out vec4 o;uniform float u_a;void main(){float a=clamp(H+.5-abs(V),0.,1.)*C.a*u_a;if(a<.02)discard;vec3 c=C.rgb;float v=clamp(V/max(H,.5),-1.,1.);if(N!=0.)c*=.90+.24*N*v-.12*v*v;o=vec4(min(c,vec3(1.))*a,a);}`;
const 面頂 = `layout(location=0) in vec3 a;layout(location=1) in vec4 c;layout(location=2) in vec2 u;uniform mat4 u_vp;uniform vec3 u_cam;uniform float u_b;out vec4 C;out vec2 U;void main(){C=c;U=u;gl_Position=u_vp*vec4(mix(a,u_cam,u_b),1.);}`;
const 面面 = `in vec4 C;in vec2 U;out vec4 o;uniform float u_a;void main(){float a=C.a*u_a*(1.-smoothstep(.35,1.,length(U)));if(a<.004)discard;o=vec4(C.rgb*a,a);}`;

const 色を = (s) => { const n = parseInt(s.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const 丸太 = [226, 196, 140], 丸太の陰 = [198, 160, 106], 折れ杭 = [176, 148, 102], 丸太の縁 = [58, 42, 24], 影の色 = [22, 20, 12];
const 柵の縁 = { P: 色を("#1C3E6C"), E: 色を("#7A2016") }, 柵の頭 = { P: 色を("#4A8CD4"), E: 色を("#DA4A3E") };
const 杭の間 = 6, 杭の丈 = 6.4, 杭の幅 = 1.15;

/* 伸びる束。一つ 幅 バイトの並びへ書き足し、一度に送る */
function 束を作る(gl, 幅, 数) { let buf = new ArrayBuffer(幅 * 数), f = new Float32Array(buf), u = new Uint8Array(buf), 限 = 数; const B = gl.createBuffer(); let 送った = 0;
  return { B, 数: 0, get f() { return f; }, get u() { return u; }, 足す() { if (this.数 >= 限) { 限 *= 2; const b2 = new ArrayBuffer(幅 * 限); new Uint8Array(b2).set(u); buf = b2; f = new Float32Array(b2); u = new Uint8Array(b2); 送った = 0; } return this.数++; },
    送る(種) { gl.bindBuffer(gl.ARRAY_BUFFER, B); if (送った !== 限) { gl.bufferData(gl.ARRAY_BUFFER, 幅 * 限, 種 || gl.DYNAMIC_DRAW); 送った = 限; } if (this.数) gl.bufferSubData(gl.ARRAY_BUFFER, 0, u, 0, 幅 * this.数); } }; }

export function 印の筆を作る(G, 盤, 日) {
  const { gl } = G, P線 = G.書(線頂, 線面), P面 = G.書(面頂, 面面), B角 = G.束(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1])), 丈 = 盤.立丈;
  /* 地の線（枠・輪・影）、柵の縁、柵の丸太、地の面（枠の塗り・土の帯）、戦の痕（増えるだけ） */
  const 地線 = 束を作る(gl, 40, 4096), 縁線 = 束を作る(gl, 40, 4096), 木線 = 束を作る(gl, 40, 4096), 地面 = 束を作る(gl, 20, 6144), 痕 = 束を作る(gl, 20, 6144);
  const 線 = (S, a, b, 世, 点, 色, 濃, 丸, 前, 伸) => { const n = S.足す(), i = n * 10, k = n * 40, f = S.f, u = S.u; f[i] = a[0]; f[i + 1] = a[1]; f[i + 2] = a[2]; f[i + 3] = b[0]; f[i + 4] = b[1]; f[i + 5] = b[2]; f[i + 6] = 世; f[i + 7] = 点; u[k + 32] = 色[0]; u[k + 33] = 色[1]; u[k + 34] = 色[2]; u[k + 35] = 濃 * 255; u[k + 36] = 丸 ? 255 : 0; u[k + 37] = 前 * 255; u[k + 38] = 伸 ? 255 : 0; u[k + 39] = 0; };
  const 点を = (S, x, z, y, 色, 濃, p = 0, q = 0) => { const n = S.足す(), i = n * 5, k = n * 20, f = S.f, u = S.u; f[i] = x; f[i + 1] = z; f[i + 2] = y; u[k + 12] = 色[0]; u[k + 13] = 色[1]; u[k + 14] = 色[2]; u[k + 15] = 濃 * 255; u[k + 16] = p < 0 ? 129 : p > 0 ? 127 : 0; u[k + 17] = q < 0 ? 129 : q > 0 ? 127 : 0; };
  const 地 = (x, y, 上 = 0.3) => [x, 丈(x, y) + 上, y];
  const 影向 = [-日[0] / Math.max(0.2, 日[1]), -日[2] / Math.max(0.2, 日[1])];

  /* 二点のあいだを、地に沿って引く。破 … 破線の [描く, 空ける]（歩） */
  const 地に引く = (x0, y0, x1, y1, 世, 点, 色, 濃, 刻 = 40, 破 = null) => { const L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.1) return; const ux = (x1 - x0) / L, uy = (y1 - y0) / L;
    if (破) { for (let t = 0; t < L; t += 破[0] + 破[1]) { const e = Math.min(L, t + 破[0]); 線(地線, 地(x0 + ux * t, y0 + uy * t), 地(x0 + ux * e, y0 + uy * e), 世, 点, 色, 濃, 0, 0.5, 0); } return; }
    const n = Math.max(1, Math.ceil(L / 刻)); let a = 地(x0, y0); for (let i = 1; i <= n; i++) { const b = 地(x0 + ux * L * i / n, y0 + uy * L * i / n); 線(地線, a, b, 世, 点, 色, 濃, 0, 0.5, 1); a = b; } };

  /* 隊の枠。隊の向きに揃えた四角。色 … "#RRGGBB"、選 … 選んでいるか、敵 … 斜線と破線にするか、尺 … その所の一歩が何点か、全濃 … 濃さの割 */
  const 枠 = (組ら, 向, 色字, 選, 敵, 尺, 全濃 = 1) => { const ux = Math.cos(向), uy = Math.sin(向), 色 = 色を(色字); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const q of 組ら) { const a = q.x * ux + q.y * uy, b = q.y * ux - q.x * uy; if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; } a0 -= 16; a1 += 12; b0 -= 15; b1 += 15;
    const 所 = (a, b) => [a * ux - b * uy, a * uy + b * ux], n = Math.max(1, Math.ceil((a1 - a0) / 36)), m = Math.max(1, Math.ceil((b1 - b0) / 36)), 濃 = (選 ? 0.30 : 敵 ? 0.16 : 0.20) * 全濃;
    let 前 = null; for (let i = 0; i <= n; i++) { const 列 = []; for (let j = 0; j <= m; j++) { const [x, y] = 所(a0 + (a1 - a0) * i / n, b0 + (b1 - b0) * j / m); 列.push([x, 丈(x, y) + 0.3, y]); } if (前) for (let j = 0; j < m; j++) for (const p of [前[j], 前[j + 1], 列[j + 1], 前[j], 列[j + 1], 列[j]]) 点を(地面, p[0], p[1], p[2], 色, 濃); 前 = 列; }
    const 角 = [[a0, b0], [a0, b1], [a1, b1], [a1, b0]].map(([a, b]) => 所(a, b)), 点 = 選 ? 3 : 敵 ? 2 : 1.6; for (let k = 0; k < 4; k++) { const p = 角[k], q = 角[(k + 1) % 4]; if (選) 地に引く(p[0], p[1], q[0], q[1], 0, 点 + 1.8, [255, 255, 255], 0.55); 地に引く(p[0], p[1], q[0], q[1], 0, 点, 色, 選 ? 1 : 0.85 * 全濃, 40, 敵 && !選 ? [7 / 尺, 5 / 尺] : null); }
    if (敵) { const 間 = Math.max(選 ? 12 : 17, 7 / 尺), 刻 = 48; for (let b = b0 + 間 / 2; b < b1; b += 間) { const p = 所(a0, b), q = 所(a1, b); 地に引く(p[0], p[1], q[0], q[1], 0, 選 ? 1.4 : 1.1, 色, 選 ? 0.5 : 0.4 * 全濃, 刻); } } };

  /* 物の日影。足もとの四角（向 の向きに、横 … 半分の幅、後・前）と、それを丈のぶん日影の向きへずらして 細 倍にした四角とを包む形を、地の起伏に沿わせて敷く。
     止 … そこから先へは敷かない所（塀や門） */
  const 物の影 = (x, y, 向, 横, 後, 前, 高, 濃, 細, 止) => { const fx = Math.cos(向), fy = Math.sin(向), L = Math.hypot(影向[0], 影向[1]) || 1, dx = 影向[0] / L, dy = 影向[1] / L, 角 = []; for (const [a, l] of [[前, 横], [前, -横], [後, -横], [後, 横]]) for (const [k, h] of [[1, 0], [細, 高]]) { const px = fx * a * k - fy * l * k + 影向[0] * h, py = fy * a * k + fx * l * k + 影向[1] * h; 角.push([px * dx + py * dy, py * dx - px * dy]); }
    角.sort((p, q) => p[0] - q[0]); const s0 = 角[0][0], s1 = 角[7][0], n = Math.max(2, Math.ceil((s1 - s0) / 5)), 幅を = (s) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < 8; i++) for (let j = i; j < 8; j++) { const p = 角[i], q = 角[j]; if (p[0] > s + 1e-6 || q[0] < s - 1e-6) continue; const t = q[0] - p[0] < 1e-6 ? p[1] : p[1] + (q[1] - p[1]) * clamp((s - p[0]) / (q[0] - p[0]), 0, 1); lo = Math.min(lo, t, q[0] - p[0] < 1e-6 ? q[1] : t); hi = Math.max(hi, t, q[0] - p[0] < 1e-6 ? q[1] : t); } return [lo, hi]; };
    let 前列 = null; for (let k = -1; k <= n + 1; k++) { const 端 = k < 0 || k > n, s = s0 + (s1 - s0) * clamp(k, 0, n) / n, [lo, hi] = 幅を(s), sx = s + (k < 0 ? -0.9 : k > n ? 0.9 : 0); if (止 && k > 0) { const m = (lo + hi) / 2; if (止(x + dx * sx - dy * m, y + dy * sx + dx * m)) break; }
      const 列 = [[lo - 0.9, 0], [lo, 端 ? 0 : 濃], [hi, 端 ? 0 : 濃], [hi + 0.9, 0]].map(([t, a]) => { const px = x + dx * sx - dy * t, py = y + dy * sx + dx * t; return [px, 丈(px, py) + 0.12, py, a]; });
      if (前列) for (let i = 0; i < 3; i++) for (const p of [前列[i], 前列[i + 1], 列[i + 1], 前列[i], 列[i + 1], 列[i]]) 点を(地面, p[0], p[1], p[2], 影の色, p[3]); 前列 = 列; } };

  /* 地の上の輪（計略「鼓舞」）。半 … 半径（歩） */
  const 輪 = (x, y, 半, 色, 濃, 点) => { const n = 28; let a = null; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, b = 地(x + Math.cos(t) * 半, y + Math.sin(t) * 半, 0.8); if (a) 線(地線, a, b, 0, 点, 色, 濃, 0, 0.6, 1); a = b; } };

  /* 地の面（水に入る所では水の面）に沿わせた円。背中越しの眺めの、足もとの輪と持ち場の円（hitori/senaka.js）。半 … 半径（歩）、上 … 面からの高さ（歩）、
     点 … 線の太さ（画面の点）、破 … 点線の [描く節, 空ける節]（無ければ続けて引く） */
  const 面の丈 = (x, y) => { const h = 丈(x, y), w = 盤.水位 ? 盤.水位(x, y) : -1e9; return w > h ? w : h; };
  const 地の円 = (x, y, 半, 上, 色, 濃, 点, n = 24, 破 = null) => { let a = null; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, px = x + Math.cos(t) * 半, py = y + Math.sin(t) * 半, b = [px, 面の丈(px, py) + 上, py]; if (a && !(破 && (i - 1) % (破[0] + 破[1]) >= 破[0])) 線(地線, a, b, 0, 点, 色, 濃, 0, 0.6, 1); a = b; } };

  /* 柵の一枚。目 … 眺める所、焦 … 焦（画面の点）、俯 … 見下ろす角の（正弦, 余弦） */
  const 柵の一枚 = (s, 目, 焦, 余弦) => { const L = s.長 || Math.hypot(s.x1 - s.x0, s.y1 - s.y0) || 1, ux = (s.x1 - s.x0) / L, uy = (s.y1 - s.y0) / L, mx = (s.x0 + s.x1) / 2, my = (s.y0 + s.y1) / 2, 尺 = 焦 / Math.max(6, Math.hypot(mx - 目[0], 丈(mx, my) - 目[1], my - 目[2]));
    const 寄 = sm(0.7, 1.5, 尺), 側 = s.side === "P" ? "P" : "E"; let 間 = 杭の間; { const vx = mx - 目[0], vy = my - 目[2], h = Math.hypot(vx, vy) || 1, 奥 = (vx * ux + vy * uy) / h, 見 = Math.hypot((vx * uy - vy * ux) / h, 奥 * Math.min(1, (目[1] - 丈(mx, my)) / Math.hypot(h, 目[1] - 丈(mx, my)))); while (間 * 尺 * Math.max(0.12, 見) < 5.6 && 間 < L) 間 *= 2; }      // 画に映る杭の間が五点より詰まらないように間引く（奥へ延びる柵が、一色の帯に潰れて見えるため）
     const n = Math.max(1, Math.round(L / 間)), H = Math.max(杭の丈, 8.5 / (尺 * Math.max(0.42, 余弦))), 縁色 = [0, 1, 2].map((i) => mix(柵の縁[側][i], 丸太の縁[i], 寄 * 0.75)), 縁点 = mix(1.7, 1.1, 寄), 芯 = (t) => [s.x0 + ux * L * t, s.y0 + uy * L * t];
    const 棒 = (a, b, 世, 点, 色) => { 線(縁線, a, b, 世 + 0.24, 点 + 縁点 * 2, 縁色, 1, 0, 0.15, 1); 線(木線, a, b, 世, 点, 色, 1, 1, 0.22, 0); };
    const 影を = (x, y, z, 濃, 世) => { const e = [x + 影向[0] * z, y + 影向[1] * z]; 線(地線, 地(x, y, 0.15), 地(e[0], e[1], 0.15), 世, 0, 影の色, 濃 * 寄, 0, 0.12, 0); };
    if (s.破れ) { for (let i = 0; i < n; i++) { if (i % 2) continue; const [x, y] = 芯((i + 0.5) / n), a = ((i * 7) % 5 - 2) * 0.32, h = H * (0.32 + ((i * 3) % 4) / 14), z = 丈(x, y); 棒([x, z, y], [x + ux * Math.sin(a) * h, z + Math.cos(a) * h, y + uy * Math.sin(a) * h], 杭の幅 * 0.85, 1.7, 折れ杭); 影を(x, y, h, 0.22, 0.9); } const [x, y] = 芯(0.5); 棒(地(x - ux * 7 - uy * 2, y - uy * 7 + ux * 2, 0.5), 地(x + ux * 6 + uy, y + uy * 6 - ux, 0.5), 0.8, 1.4, 折れ杭); return; }
    /* 足元の土 */
    if (寄 > 0.05) { const w = 3, k = Math.max(1, Math.ceil(L / 14)); let 前 = null; for (let i = 0; i <= k; i++) { const [x, y] = 芯(i / k), p = [[x - uy * w, y + ux * w], [x + uy * w, y - ux * w]].map(([a, b]) => [a, 丈(a, b) + 0.12, b]); if (前) for (const q of [前[0], 前[1], p[1], 前[0], p[1], p[0]]) 点を(地面, q[0], q[1], q[2], [150, 122, 82], 0.34 * 寄); 前 = p; } }
    /* 横木（二本） */
    const 節 = Math.max(1, Math.round(L / 24)); for (const h of [0.36, 0.74]) { let a = null; for (let i = 0; i <= 節; i++) { const [x, y] = 芯(i / 節), b = [x, 丈(x, y) + H * h, y]; if (a) { 棒(a, b, 杭の幅 * 0.62, 1.5, 丸太の陰); if (寄 > 0.05) 線(地線, 地(a[0] + 影向[0] * H * h, a[2] + 影向[1] * H * h, 0.15), 地(b[0] + 影向[0] * H * h, b[2] + 影向[1] * H * h, 0.15), 0.7, 0, 影の色, 0.22 * 寄, 0, 0.12, 0); } a = b; } }
    const 内 = s.内 || [0, 0]; for (let i = 0; i < n; i++) { const [x, y] = 芯((i + 0.5) / n), z = 丈(x, y); if (寄 > 0.4 && i % 2 === 0 && (内[0] || 内[1])) { const cx = x + 内[0] * 5, cy = y + 内[1] * 5; 棒([cx, 丈(cx, cy), cy], [x, z + H * 0.72, y], 杭の幅 * 0.7, 1.2, 丸太の陰); }
      棒([x, z, y], [x, z + H, y], 杭の幅, 2.2, 丸太); const 頭 = mix(0.66, 0.84, 寄); 線(木線, [x, z + H * 頭, y], [x, z + H, y], 杭の幅, 2.2, 柵の頭[側], 1, 1, 0.26, 0); if (寄 > 0.05) 影を(x, y, H, 0.30, 1.1); } };

  /* 布陣の帯。隊を置ける四角 z（盤の歩）の地を薄い青で覆い、野の側の境に破線を引く（battle/draw.js 自陣の帯を描く と同じ色）。面を組むのは、四角が変わったときだけ */
  const 帯面 = 束を作る(gl, 20, 6144); let 帯鍵 = "", 帯出 = false;
  const 布陣の帯 = (z, 尺) => { const 鍵 = [z.x, z.y, z.w, z.h].map(Math.round).join(); 帯出 = true;
    if (鍵 !== 帯鍵) { 帯鍵 = 鍵; 帯面.数 = 0; const n = Math.max(1, Math.ceil(z.w / 75)), m = Math.max(1, Math.ceil(z.h / 75)); let 前 = null; for (let j = 0; j <= m; j++) { const 列 = []; for (let i = 0; i <= n; i++) { const x = z.x + z.w * i / n, y = z.y + z.h * j / m; 列.push([x, 丈(x, y) + 0.6, y]); } if (前) for (let i = 0; i < n; i++) for (const p of [前[i], 前[i + 1], 列[i + 1], 前[i], 列[i + 1], 列[i]]) 点を(帯面, p[0], p[1], p[2], [47, 93, 140], 0.16); 前 = 列; } 帯面.送る(gl.STATIC_DRAW); }
    const [x0, y0, x1, y1] = z.vertical ? [z.x, z.bottom ? z.y : z.y + z.h, z.x + z.w, z.bottom ? z.y : z.y + z.h] : [z.bottom ? z.x : z.x + z.w, z.y, z.bottom ? z.x : z.x + z.w, z.y + z.h];
    地に引く(x0, y0, x1, y1, 0, 4, [246, 249, 255], 0.5, 40); 地に引く(x0, y0, x1, y1, 0, 2, [34, 72, 122], 0.95, 40, [Math.max(12, 9 / 尺), Math.max(8, 6 / 尺)]); };

  let 痕済 = 0, 痕元 = null;
  const 痕を足す = (b) => { const L = b.跡; if (!L) return; if (痕元 !== b) { 痕元 = b; 痕済 = 0; 痕.数 = 0; } const 前 = 痕.数; if (痕済 > L.length) { 痕済 = 0; 痕.数 = 0; }
    const 丸を = (x, y, r, 色, 濃) => { const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => [x + a * r, 丈(x + a * r, y + c * r) + 0.1, y + c * r, a, c]); for (const i of [0, 1, 2, 0, 2, 3]) 点を(痕, p[i][0], p[i][1], p[i][2], 色, 濃, p[i][3], p[i][4]); };
    for (; 痕済 < L.length && 痕.数 < 120000; 痕済++) { const m = L[痕済]; if (m.k === "踏") 丸を(m.x, m.y, m.r, [138, 124, 86], 0.17); else { 丸を(m.x, m.y, m.r, [98, 52, 38], 0.24); for (let k = 0; k < 3; k++) { const a = (m.x + m.y + k * 37) % 6.28; 丸を(m.x + Math.cos(a) * m.r * 0.5, m.y + Math.sin(a) * m.r * 0.5, 2.6, [46, 24, 18], 0.5); } } }
    if (痕.数 !== 前 || !痕送) { 痕.送る(); 痕送 = true; } }; let 痕送 = false;

  return {
    始める() { 地線.数 = 縁線.数 = 木線.数 = 地面.数 = 0; 帯出 = false; }, 枠, 輪, 地の円, 物の影, 地に引く, 布陣の帯,
    柵を立てる(b, 目線, 焦) { const L = 柵の一覧(); if (!L.length) return; 柵の内を決める(b); const 余弦 = Math.cos(目線.俯 * Math.PI / 180); for (const s of L) 柵の一枚(s, 目線.目, 焦, 余弦); },
    杭を立てる(x, y, 側, 尺, 余弦) { const z = 丈(x, y), H = Math.max(8, 18 / (尺 * Math.max(0.42, 余弦))); 線(縁線, [x, z, y], [x, z + H, y], 1.8, 5, 柵の縁[側], 1, 0, 0.15, 1); 線(木線, [x, z, y], [x, z + H * 0.8, y], 1.5, 3.4, 丸太, 1, 1, 0.22, 0); 線(木線, [x, z + H * 0.8, y], [x, z + H, y], 1.5, 3.4, 柵の頭[側], 1, 1, 0.24, 0); },
    木屑(x, y, 高, 長, 角, 濃) { const z = 丈(x, y) + Math.max(0.2, 高), c = Math.cos(角) * 長, s = Math.sin(角) * 長; 線(木線, [x - c, z - s * 0.5, y - s], [x + c, z + s * 0.5, y + s], 0.7, 1.2, [150, 116, 74], 濃, 0, 0.2, 0); },
    /* 光 … 描き手（egaku.js）の渡す値、透かす … 物に隠れた印を透かして見せる濃さ（引いた眺めで一。〇なら見せない） */
    描く(光, 目線, dpr, b, 透かす) { 痕を足す(b); 地線.送る(); 縁線.送る(); 木線.送る(); 地面.送る(); const L = [目線.R, 目線.U].map((v) => v[0] * 日[0] + v[1] * 日[1] + v[2] * 日[2]), l = Math.hypot(L[0], L[1]) || 1, 共 = { u_vp: 光.u_vp, u_cam: 光.u_cam };
      const 面を = (S, 寄, 濃) => { if (!S.数) return; G.使う(P面, { ...共, u_b: 寄, u_a: 濃 }); gl.bindBuffer(gl.ARRAY_BUFFER, S.B); G.頂([[0, 3, gl.FLOAT, false, 0, 20], [1, 4, gl.UNSIGNED_BYTE, true, 12, 20], [2, 2, gl.BYTE, true, 16, 20]]); gl.drawArrays(gl.TRIANGLES, 0, S.数); };
      const 線を = (S, 濃) => { if (!S.数) return; G.使う(P線, { ...共, u_s: [目線.W / 2, 目線.H / 2], u_ls: [L[0] / l, L[1] / l], u_px: 目線.焦, u_dpr: dpr, u_a: 濃 }); gl.bindBuffer(gl.ARRAY_BUFFER, B角); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.vertexAttribDivisor(0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, S.B); [[1, 3, gl.FLOAT, false, 0], [2, 3, gl.FLOAT, false, 12], [3, 2, gl.FLOAT, false, 24], [4, 4, gl.UNSIGNED_BYTE, true, 32], [5, 4, gl.UNSIGNED_BYTE, true, 36]].forEach(([i, n, 型, 正, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, 型, 正, 40, o); gl.vertexAttribDivisor(i, 1); }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, S.数); };
      G.頂([]); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      if (帯出) 面を(帯面, 0.012, 1); 面を(痕, 0.004, 1); 面を(地面, 0.012, 1); 線を(地線, 1); gl.depthMask(true); 線を(縁線, 1); 線を(木線, 1); gl.depthMask(false);
      if (透かす > 0.02) { gl.depthFunc(gl.GREATER); 面を(地面, 0.012, 0.6 * 透かす); 線を(地線, 0.55 * 透かす); 線を(縁線, 0.35 * 透かす); 線を(木線, 0.35 * 透かす); gl.depthFunc(gl.LEQUAL); }
      for (let i = 0; i < 6; i++) { gl.disableVertexAttribArray(i); gl.vertexAttribDivisor(i, 0); } G.頂([]); },
    計: () => ({ 地線: 地線.数, 縁線: 縁線.数, 木線: 木線.数, 地面: 地面.数, 痕: 痕.数 }),
  };
}
