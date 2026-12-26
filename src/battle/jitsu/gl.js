/* 描く道具（WebGL2）。行列と、筆・絵・束の作り方だけを置く */
export const TAU = Math.PI * 2, rad = Math.PI / 180;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const 掛 = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const 眺 = (e, R, U, B) => new Float32Array([R[0], U[0], B[0], 0, R[1], U[1], B[1], 0, R[2], U[2], B[2], 0, -dot(R, e), -dot(U, e), -dot(B, e), 1]);
export const 透 = (fy, as, n, f) => { const t = 1 / Math.tan(fy / 2); return new Float32Array([t / as, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
export const 平 = (l, r, b, t, n, f) => new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]);
export const 画布 = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

/* gl の上に、よく使う手をまとめる。計 … 絵の量（バイト）の控え */
export function 道具(gl) {
  const EA = gl.getExtension("EXT_texture_filter_anisotropic"), 計 = { 絵の量: 0 };
  /* 筆。日本語の名は GLSL で使えないので、番号の名へ直す */
  const 書 = (v, f, 印 = "") => { const p = gl.createProgram();
    for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(k), 全 = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;precision highp sampler2DArray;\n" + 印 + s.replace(/[^\x00-\x7f]/g, (c) => "z" + c.codePointAt(0).toString(16));
      gl.shaderSource(o, 全); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) { const g = gl.getShaderInfoLog(o) || "", n = +(/0:(\d+)/.exec(g) || [])[1]; throw new Error("筆: " + g.slice(0, 400) + " || " + (全.split("\n")[n - 1] || "").slice(0, 500)); } gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error("筆の継ぎ: " + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace("[0]", "")] = { 所: gl.getUniformLocation(p, a.name), 型: a.type }; } return { p, u }; };
  /* 絵。o … 線形（色でない数の絵）・繰（端をつなぐ）・斜（斜めの読み）・段（縮めた段を作らないなら false）・乗（濃さを掛けておく） */
  const 貼 = (src, o = {}) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.乗); const f = o.線形 ? gl.RGBA8 : gl.SRGB8_ALPHA8;
    if (o.生) gl.texImage2D(gl.TEXTURE_2D, 0, f, o.w, o.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, f, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const w = o.w || src.width, h = o.h || src.height, 端 = o.繰 ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, 端); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, 端); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (o.段 === false) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); else { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (EA && o.斜) gl.texParameterf(gl.TEXTURE_2D, EA.TEXTURE_MAX_ANISOTROPY_EXT, o.斜); }
    計.絵の量 += w * h * 4 * (o.段 === false ? 1 : 4 / 3); return t; };
  /* 数の絵（一点に一つの小数）。高さに使う */
  const 数の絵 = (a, w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, w, h, 0, gl.RED, gl.FLOAT, a); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); 計.絵の量 += w * h * 4; return t; };
  const 束 = (a, 種, 使い) => { const b = gl.createBuffer(); gl.bindBuffer(種 || gl.ARRAY_BUFFER, b); gl.bufferData(種 || gl.ARRAY_BUFFER, a, 使い || gl.STATIC_DRAW); return b; };
  const 使う = (P, 値) => { gl.useProgram(P.p); let n = 0; for (const k in 値) { const u = P.u[k]; if (!u) continue; const v = 値[k];
    if (v && v.絵) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(v.型 || gl.TEXTURE_2D, v.絵); gl.uniform1i(u.所, n++); }
    else if (typeof v === "number") { if (u.型 === gl.INT) gl.uniform1i(u.所, v); else gl.uniform1f(u.所, v); }
    else if (u.型 === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.所, false, v); else if (u.型 === gl.FLOAT) gl.uniform1fv(u.所, v); else if (u.型 === gl.FLOAT_VEC2) gl.uniform2fv(u.所, v); else if (u.型 === gl.FLOAT_VEC3) gl.uniform3fv(u.所, v); else if (u.型 === gl.FLOAT_VEC4) gl.uniform4fv(u.所, v); } };
  /* 頂の割り当て。並 … [番, 数, 型, 正規化, 始まり, 幅, 割り]。使わぬ番は閉じる */
  let 開 = 0; const 頂 = (並) => { let 今 = 0; for (const [i, n, 型, 正, 始, 幅, 割 = 0] of 並) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, 型 || gl.FLOAT, !!正, 幅, 始); gl.vertexAttribDivisor(i, 割); 今 |= 1 << i; } for (let i = 0; i < 8; i++) if ((開 & (1 << i)) && !(今 & (1 << i))) { gl.disableVertexAttribArray(i); gl.vertexAttribDivisor(i, 0); } 開 = 今; };
  /* 影の深さを量る絵 */
  const 深さの絵 = (n) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, n, n); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); 計.絵の量 += n * n * 2; return { t, f, n }; };
  /* 描き込む絵（色）。段 … 縮めた段の数 */
  const 焼く絵 = (w, h, 型, 段, 斜) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const 数 = 段 ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1; gl.texStorage2D(gl.TEXTURE_2D, 数, 型, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, 段 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (斜 && EA) gl.texParameterf(gl.TEXTURE_2D, EA.TEXTURE_MAX_ANISOTROPY_EXT, 斜);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); 計.絵の量 += w * h * 4 * (段 ? 4 / 3 : 1); return { t, f, w, h }; };
  return { gl, 計, 書, 貼, 数の絵, 束, 使う, 頂, 深さの絵, 焼く絵 };
}
/* 画の平均の色（明るさは光の量で均す） */
export const 平均 = (c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 16) { r += Math.pow(d[i] / 255, 2.2); g += Math.pow(d[i + 1] / 255, 2.2); b += Math.pow(d[i + 2] / 255, 2.2); n++; } return [r / n, g / n, b / n]; };
/* 端のつながる揺らぎの画（二百五十六四方、四つの層） */
export function 揺らぎの画(乱) { const n = 256, R = 乱(5), im = new Uint8Array(n * n * 4), 層 = (元, 段, 減) => { const o = new Float32Array(n * n); let a = 1; for (let k = 0; k < 段; k++) { const m = 元 << k, g = new Float32Array(m * m).map(() => R()); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = x / n * m, fy = y / n * m, i = fx | 0, j = fy | 0, s = (t) => t * t * (3 - 2 * t), u = s(fx - i), v = s(fy - j), q = (p, r) => g[(r % m) * m + (p % m)]; o[y * n + x] += a * mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), v); } a *= 減; } let lo = 9, hi = -9; for (const v of o) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return o.map((v) => (v - lo) / (hi - lo)); };
  const L = [層(4, 5, 0.55), 層(3, 4, 0.6), 層(16, 3, 0.6), 層(6, 5, 0.75)]; for (let i = 0; i < n * n; i++) for (let k = 0; k < 4; k++) im[i * 4 + k] = L[k][i] * 255; return im; }
