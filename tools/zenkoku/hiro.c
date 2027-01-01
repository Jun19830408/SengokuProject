/* 地図の升の上の計算。hiro <仕事> …
   郡 <幅> <高> <標高f32> <水u8> <種（x y 番 の並び i32）> <出す番i32>　… 村の点から、山を越えるほど遠いとみて広げ、升ごとの郡を決める
   川 <幅> <高> <標高f32> <水u8> <出す集まりf32> <出す先i32>　… 窪みを満たしながら、水の集まり（平方キロ）を量る
   道 <幅> <高> <標高f32> <水u8> <川f32> <道（x0 y0 x1 y1 種 の並び i32）> <出す文字>　… 坂と水を避ける道筋 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <float.h>
typedef struct { float k; int i; } 品; typedef struct { 品 *a; int n, m; } 山;
static void 積む(山 *h, float k, int i) { if (h->n == h->m) { h->m = h->m ? h->m * 2 : 1 << 20; h->a = realloc(h->a, sizeof(品) * h->m); } int c = h->n++; while (c) { int p = (c - 1) >> 1; if (h->a[p].k <= k) break; h->a[c] = h->a[p]; c = p; } h->a[c].k = k; h->a[c].i = i; }
static 品 取る(山 *h) { 品 r = h->a[0], x = h->a[--h->n]; int c = 0; for (;;) { int d = 2 * c + 1; if (d >= h->n) break; if (d + 1 < h->n && h->a[d + 1].k < h->a[d].k) d++; if (h->a[d].k >= x.k) break; h->a[c] = h->a[d]; c = d; } if (h->n) h->a[c] = x; return r; }
/* 二つの鍵（満ちた高さ、もとの高さ）の順に取り出す山。窪みの中では谷底を先に辿る */
typedef struct { float k, z; int i; } 品二; typedef struct { 品二 *a; int n, m; } 山二;
static int 先か(品二 p, 品二 q) { return p.k < q.k || (p.k == q.k && p.z < q.z); }
static void 積む二(山二 *h, float k, float z, int i) { if (h->n == h->m) { h->m = h->m ? h->m * 2 : 1 << 20; h->a = realloc(h->a, sizeof(品二) * h->m); } 品二 x = {k, z, i}; int c = h->n++; while (c) { int p = (c - 1) >> 1; if (!先か(x, h->a[p])) break; h->a[c] = h->a[p]; c = p; } h->a[c] = x; }
static 品二 取る二(山二 *h) { 品二 r = h->a[0], x = h->a[--h->n]; int c = 0; for (;;) { int d = 2 * c + 1; if (d >= h->n) break; if (d + 1 < h->n && 先か(h->a[d + 1], h->a[d])) d++; if (!先か(h->a[d], x)) break; h->a[c] = h->a[d]; c = d; } if (h->n) h->a[c] = x; return r; }
static void *読む(const char *p, size_t *n) { FILE *f = fopen(p, "rb"); if (!f) { perror(p); exit(1); } fseek(f, 0, SEEK_END); long s = ftell(f); rewind(f); void *b = malloc(s ? s : 1); if (fread(b, 1, s, f) != (size_t)s) exit(2); fclose(f); if (n) *n = s; return b; }
static void 書く(const char *p, const void *b, size_t n) { FILE *f = fopen(p, "wb"); fwrite(b, 1, n, f); fclose(f); }
static const int DX[8] = {1,-1,0,0,1,1,-1,-1}, DY[8] = {0,0,1,-1,1,-1,1,-1};
int main(int c, char **v) {
  int W = atoi(v[2]), H = atoi(v[3]); size_t N = (size_t)W * H; float *Z = 読む(v[4], 0); unsigned char *水 = 読む(v[5], 0); double 升 = 3700.0 / W;
  /* 一升の大きさ（キロ）。東西は緯度で縮む */
  float *KX = malloc(sizeof(float) * H); float KY = (float)(21.8 / H * 111.0); for (int y = 0; y < H; y++) KX[y] = (float)(22.0 / W * 111.32 * cos((45.8 - (y + .5) / H * 21.8) * M_PI / 180)); (void)升;
  if (!strcmp(v[1], "gun")) { size_t n; int *S = 読む(v[6], &n); n /= 12; float *d = malloc(4 * N); int *B = malloc(4 * N); for (size_t i = 0; i < N; i++) d[i] = FLT_MAX, B[i] = -1; 山 h = {0};
    for (size_t k = 0; k < n; k++) { int x = S[k * 3], y = S[k * 3 + 1]; if (x < 0 || y < 0 || x >= W || y >= H) continue; int i = y * W + x; if (d[i] > 0) { d[i] = 0; B[i] = S[k * 3 + 2]; 積む(&h, 0, i); } }
    while (h.n) { 品 q = 取る(&h); int i = q.i; if (q.k > d[i]) continue; int x = i % W, y = i / W; for (int k = 0; k < 8; k++) { int a = x + DX[k], b = y + DY[k]; if (a < 0 || b < 0 || a >= W || b >= H) continue; int j = b * W + a; float s = hypotf(DX[k] * KX[y], DY[k] * KY), z = fabsf(Z[j] - Z[i]) * .001f; float e = q.k + (水[j] ? s * 5 : s + z * 9); if (e > 60) continue; if (e < d[j]) { d[j] = e; B[j] = B[i]; 積む(&h, e, j); } } }
    書く(v[7], B, 4 * N); return 0; }
  if (!strcmp(v[1], "kawa")) { float *A = malloc(4 * N), *F = malloc(4 * N); int *先 = malloc(4 * N), *順 = malloc(4 * N), m = 0; unsigned char *済 = calloc(N, 1); 山二 h = {0}; for (size_t i = 0; i < N; i++) { A[i] = 0; 先[i] = -1; F[i] = Z[i]; }
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { int i = y * W + x; if (水[i] != 1) continue; int 縁 = 0; for (int k = 0; k < 8; k++) { int a = x + DX[k], b = y + DY[k]; if (a >= 0 && b >= 0 && a < W && b < H && 水[b * W + a] != 1) 縁 = 1; } 済[i] = 1; if (縁) 積む二(&h, 0, Z[i], i); }   /* 水=1 は海。海の縁から登る */
    while (h.n) { 品二 q = 取る二(&h); int i = q.i, x = i % W, y = i / W; if (水[i] != 1) 順[m++] = i; for (int k = 0; k < 8; k++) { int a = x + DX[k], b = y + DY[k]; if (a < 0 || b < 0 || a >= W || b >= H) continue; int j = b * W + a; if (済[j]) continue; 済[j] = 1; 先[j] = i; F[j] = fmaxf(Z[j], q.k); 積む二(&h, F[j], Z[j], j); } }
    for (int k = m - 1; k >= 0; k--) { int i = 順[k]; A[i] += KX[i / W] * KY; if (先[i] >= 0) A[先[i]] += A[i]; } 書く(v[6], A, 4 * N); 書く(v[7], 先, 4 * N); return 0; }
  if (!strcmp(v[1], "michi")) { float *川 = 読む(v[6], 0); size_t n; int *S = 読む(v[7], &n); n /= 20; FILE *o = fopen(v[8], "w"); float *d = malloc(4 * N); int *P = malloc(4 * N); float *慣 = malloc(4 * N); for (size_t i = 0; i < N; i++) 慣[i] = 1;
    if (c > 9) { FILE *f = fopen(v[9], "r"); int a, b; while (fscanf(f, "%d %d", &a, &b) == 2) 慣[b * W + a] = .55f; fclose(f); }      /* すでに引いてある道（残す道）。新しい道は、これに寄り添って引く */
    /* 避ける所（道の番 x y 半径キロ の並び）。端でない城のまわりは、道の番ごとに通りにくくする（よその城を通り抜けて見えないように） */
    float *避 = malloc(4 * N); for (size_t i = 0; i < N; i++) 避[i] = 1; float *Q = 0; int 避数 = 0; if (c > 10) { FILE *f = fopen(v[10], "r"); float t[4]; while (fscanf(f, "%f %f %f %f", t, t + 1, t + 2, t + 3) == 4) { Q = realloc(Q, 16 * (避数 + 1)); memcpy(Q + 4 * 避数++, t, 16); } fclose(f); }
    /* 遠回りの道の引き直し（e7f_tooma.py）：升ごとの城の番と、道ごとの見方（端の城の番二つ・坂の重み・寄り添いの割）。坂をゆるく見て遠回りをせず、端でない城の郡は通りにくくする */
    short *主 = 0; float *見 = 0; if (c > 12) { 主 = 読む(v[11], 0); 見 = malloc(16 * n); FILE *f = fopen(v[12], "r"); for (size_t k = 0; k < n * 4; k++) if (fscanf(f, "%f", 見 + k) != 1) return 4; fclose(f); }
    for (size_t k = 0; k < n; k++) { int *q = S + k * 5, 海 = q[4] == 3, 有 = 0; float 坂 = 見 ? 見[4 * k + 2] : 1;
      for (int u = 0; u < 避数; u++) if ((size_t)Q[4 * u] == k) { float r = Q[4 * u + 3]; int cx = (int)Q[4 * u + 1], cy = (int)Q[4 * u + 2], m = (int)(r / KX[cy]) + 2; 有 = 1; for (int y = cy - m; y <= cy + m; y++) for (int x = cx - m; x <= cx + m; x++) { if (x < 0 || y < 0 || x >= W || y >= H) continue; float e = hypotf((x - cx) * KX[cy], (y - cy) * KY) / r; if (e < 1) 避[y * W + x] = fmaxf(避[y * W + x], 1 + 10 * (1 - e)); } }
      int 余 = (int)(40.0 * W / 3700) + (abs(q[0] - q[2]) + abs(q[1] - q[3])) / (海 || 有 ? 2 : 4); int x0 = fmax(0, fmin(q[0], q[2]) - 余), x1 = fmin(W - 1, fmax(q[0], q[2]) + 余), y0 = fmax(0, fmin(q[1], q[3]) - 余), y1 = fmin(H - 1, fmax(q[1], q[3]) + 余);
      for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) d[y * W + x] = FLT_MAX; 山 h = {0}; int a0 = q[1] * W + q[0], b0 = q[3] * W + q[2]; d[a0] = 0; P[a0] = -1; 積む(&h, 0, a0);
      while (h.n) { 品 t = 取る(&h); int i = t.i; if (i == b0) break; if (t.k > d[i]) continue; int x = i % W, y = i / W; for (int e = 0; e < 8; e++) { int a = x + DX[e], b = y + DY[e]; if (a < x0 || b < y0 || a > x1 || b > y1) continue; int j = b * W + a; float s = hypotf(DX[e] * KX[y], DY[e] * KY), z = fabsf(Z[j] - Z[i]) * .001f, g = z / s, w;
          if (海) w = 水[j] == 1 ? s : s * 12; else { w = s * (1 + (60 * g * g + 6 * g) * 坂) * (水[j] ? 14 : 1); if (川[j] > 150 && 川[i] <= 150) w += .5f + fminf(3, 川[j] / 1500); w += s * fminf(.9f, fmaxf(0, Z[j] - 300) * .0006f) * 坂; if (見 && 主[j] >= 0 && 主[j] != 見[4 * k] && 主[j] != 見[4 * k + 1]) w *= 1.6f; w *= 避[j] > 1 ? 避[j] : 見 && 慣[j] < 1 ? 見[4 * k + 3] : 慣[j]; }
          float f = t.k + w; if (f < d[j]) { d[j] = f; P[j] = i; 積む(&h, f, j); } } }
      free(h.a); fprintf(o, "%zu", k); if (d[b0] < FLT_MAX) for (int i = b0; i >= 0; i = P[i]) { fprintf(o, " %d %d", i % W, i / W); if (!海) 慣[i] = .55f; } fprintf(o, "\n"); if (有) for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) 避[y * W + x] = 1; }
    fclose(o); return 0; }
  return 3; }
