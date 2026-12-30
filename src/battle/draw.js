import { axisOf, fromUV, gateOpenU, gatePos, 門の輪, 出城の塀, 付城の柵, 枡形の切れ目 } from "./castleMap.js";
import { KOMA, rot, 任の名 } from "./corps.js";
import { ARM_STATS, BASE, FIELD, FORESTS, HILLS, MARSH, MOUNTAINS, RIVER, RIVERS, ROAD, ROADS, WOODS, hasRiver, riverShift, 実の場, 水際まで, 地形の代, 節までの隔たり } from "./field.js";
import { px, py } from "../data/geo.js";
import { VILLAGES, fieldScale } from "./field.js";
import { clamp } from "../core/util.js";
import { 縦の縮み, 画の縦, 画の横, 視, 揚げ, 画の揚げ, 斜め, 向きの角, 今の向き, 盤の筆を回す, 視の筆へ, 地の札, 札を控える, 札を控え止める, 地の字, 隠れの際 } from "./naname.js";
import { 一人ずつ描く隊, 野の川筋, 組の見た目 } from "./shinga.js";
import { 城を立てて描く, 天守の置き場, 城を預ける, 預けた城を立てる, 柵を立てて描く, 柵の眺めを決める, 柵の足元を描く } from "./tachimono.js";
import { 柵の一覧 } from "./saku.js";
import { 川の流れを描く, 立木を描く } from "./mori.js";
import { 里を描く } from "./sato.js";
import { 新絵か, 新絵の兵描き, 新絵の城の地, 新絵の画布上限, 個人で描くか, 近景の肌理, 本陣の所, 川辺の茂り } from "./shinga.js";
import { 立体を休める } from "./rittai_fuda.js";
import { 最寄り } from "./kuruwa.js";

/* ------------------------------------------------ 敵味方の色（GDD 8.10）

   家の色をそのまま使うと、戦場でどちらが自軍か咄嗟に判らない。
   織田は藍、織田大和守も藍、というように、隣り合う家ほど色が似ているためである。

   そこで味方は藍に、敵は朱に寄せ、そのうえで家の色をわずかに混ぜて家の別も残す。
   十人駒だけでなく、隊の輪郭も、馬印も、足元の印も、伏兵の輪も、すべてこの色で描く。
   一つでも家の色のままだと、そこで敵味方が紛れる。 */
const MY_HUE = "#2F5D8C", FOE_HUE = "#B0483C";

/* 濃淡をつける。#rrggbb を受けて #rrggbb を返す。

   core/util.js の shade は rgb(…) 形の字を返す。あれは canvas に一度渡すだけなら
   よいが、二度目を通すと読めずに真っ黒になる。実際、十人駒はその黒で塗られていた。
   （shade(side) で bright を作り、その bright をもう一度 shade に通していた。）
   隊の輪郭では色の後ろに "22" のような透けの二桁を継ぎ足すので、
   ここは十六進の形のまま持ち回らねばならない。 */
function shadeHex(hex, k) {
  if (typeof hex !== "string" || hex[0] !== "#" || hex.length < 7) return hex;
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  if (v.some((x) => Number.isNaN(x))) return hex;
  const f = (x) => Math.max(0, Math.min(255, Math.round(k < 0 ? x * (1 + k) : x + (255 - x) * k)));
  return "#" + v.map((x) => f(x).toString(16).padStart(2, "0")).join("");
}

function toward(hex, tgt, w) {
  if (typeof hex !== "string" || hex.length < 7) return hex;
  const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(tgt.slice(i, i + 2), 16));
  if (a.some((v) => Number.isNaN(v))) return hex;
  return "#" + a.map((v, i) => Math.round(v * (1 - w) + b[i] * w)
    .toString(16).padStart(2, "0")).join("");
}
/* 家の色を、自軍なら藍へ、敵軍なら朱へ寄せる。盤の駒も、上部の目印も同じ色にする。

   家の色みを二割八分も残していたころは、藍の家が敵にまわると #8c4e52 という
   濁った小豆色になり、朱に見えなかった。隣り合う家ほど色が似ているので、
   これでは敵味方を色で判ずるという狙いが立たない。

   いまは色みをほぼ藍と朱に決め、家の別は「明るさ」だけで残す。
   同じ側に二家並んでも濃淡で見分けられるし、藍と朱の別は濁らない。 */
export const sideHue = (color, mine) => {
  const base = toward(color, mine ? MY_HUE : FOE_HUE, 0.9);
  if (typeof color !== "string" || color.length < 7) return base;
  const v = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  if (v.some((x) => Number.isNaN(x))) return base;
  const 明るさ = (v[0] * 0.30 + v[1] * 0.59 + v[2] * 0.11) / 255;   // 0〜1
  return shadeHex(base, (明るさ - 0.45) * 0.36);                     // ±一割五分ほど
};
/* 去就の定まらぬ隊は黄で描く（GDD 8.9）。青でも赤でもない、という一色。 */
export const 日和見の色 = "#D9A62A";
export const sideColor = (c) => (c.日和見 ? 日和見の色 : sideHue(c.color, c.side === "P"));

/* ------------------------------------------------------------ 家紋
   図案は輪郭で描く。城の丸の中に収まる大きさで、勢力の色で塗る。 */
/* ==========================================================================
   家紋（GDD 13.1）

   はじめは十六の型を百十三家で分け合っていた。三十五家が「三つ盛」、二十家が
   「鶴」、伊達と島津が同じ「丸に十」、尼子が武田菱を掲げていた。
   紋は家の顔である。分かるものは正しく描く。

   ここに置いた型は、史料に残る家紋を写したものである。
   ただし小さな家のいくつかは伝わりが定かでない。それらには家格に見合う
   ありふれた型（引両・巴など）を当てた。確かめのつかぬものを、
   さも確かなように描くわけにもいかない。
   ========================================================================== */
const 描ける = new Set(["木瓜", "横木瓜", "三つ盛木瓜", "一つ引両", "二つ引両", "三つ引両", "四つ目結", "平四つ目結", "三つ巴", "二つ巴", "一文字三星", "三つ星", "月星", "七曜", "九曜", "四つ割菱", "割り菱", "大内菱", "三階菱", "葵", "酢漿草", "下がり藤", "梅鉢", "撫子", "桐", "沢瀉", "桔梗", "柏", "唐花", "赤鳥", "三つ鱗", "丸に十", "扇", "檜扇", "折敷に三文字", "日足", "杏葉", "二頭立波", "竹に雀", "繋ぎ馬", "州浜", "亀甲", "鷹の羽", "輪宝", "八咫烏"]);

/* 紋の名は修飾を伴う（GDD 13.1）。

   「丸に三つ柏」も「三つ柏」も「柏」も、図柄の核は柏である。ところが名を
   そのまま照らしていたので、核が同じでも名が違えば既定の丸になった。
   増補で立てた家の紋が十五も描けず、みな同じ丸に見えていた。城を攻め取っても
   紋が変わらぬように見えたのは、これである（本山「丸に三つ柏」も、
   奪った長宗我部「酢漿草」も、片方が丸のまま）。

   核だけを取り出して照らす。まず名そのもの、次に「丸に」を外したもの、
   次に数の修飾（一つ・三つ・七つ・五七・違い）を外したもの、最後に
   図柄の近い紋へ寄せる。それでも知らぬものだけが既定の丸になる。 */
const 紋の寄せ = {
  楢の葉: "柏", 梶の葉: "柏", 橘: "唐花", 松皮菱: "三階菱", 立ち葵: "葵",
};
export function 紋の核(kind) {
  if (!kind) return "";
  const 試 = [kind];
  const 丸 = kind.replace(/^丸に/, "");
  if (丸 !== kind) 試.push(丸);
  const 数 = 丸.replace(/^(一つ|二つ|三つ|四つ|五つ|六つ|七つ|八つ|九つ|五七|違い)+/, "");
  if (数 && 数 !== 丸) 試.push(数);
  const 違 = 数.replace(/^違い/, "");
  if (違 && 違 !== 数) 試.push(違);
  for (const k of [...試]) if (紋の寄せ[k]) 試.push(紋の寄せ[k]);
  return [...new Set(試)];
}

export function drawMon(ctx, kind, x, y, r, col, sub) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = col;
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(0.8, r * 0.13);
  const 白 = sub || "#fff";
  const circle = (cx, cy, rr, fill) => {
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 7);
    if (fill) ctx.fill(); else ctx.stroke();
  };
  /* 名を核へ解く。描ける紋に当たったところで、その名を使う。
     「丸に」で始まる紋には、外を囲む輪を添える（circle を使うので、
     その定義より後ろに置く）。 */
  const 丸に = /^丸に/.test(kind || "");
  for (const k of 紋の核(kind)) if (描ける.has(k)) { kind = k; break; }
  if (丸に) {
    const 太 = ctx.lineWidth;
    ctx.lineWidth = Math.max(0.7, r * 0.09); circle(0, 0, r * 0.86, false);
    ctx.lineWidth = 太;
  }
  const petal = (ang, rr, w) => {
    ctx.save(); ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -rr);
    ctx.quadraticCurveTo(w, -rr * 0.42, 0, 0);
    ctx.quadraticCurveTo(-w, -rr * 0.42, 0, -rr);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  // 菱形ひとつ
  const 菱 = (cx, cy, w, h, fill) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - h); ctx.lineTo(cx + w, cy);
    ctx.lineTo(cx, cy + h); ctx.lineTo(cx - w, cy);
    ctx.closePath();
    if (fill === false) ctx.stroke(); else ctx.fill();
  };
  // 引両（横一文字の帯）。本数で家が分かれる
  const 引両 = (n) => {
    circle(0, 0, r * 0.9, false);
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, 7); ctx.clip();
    const 幅 = r * (n === 1 ? 0.34 : n === 2 ? 0.24 : 0.18);
    const 間 = r * (n === 1 ? 0 : n === 2 ? 0.42 : 0.5);
    for (let i = 0; i < n; i++) {
      const cy = (i - (n - 1) / 2) * 間;
      ctx.fillRect(-r, cy - 幅 / 2, r * 2, 幅);
    }
    ctx.restore();
  };
  // 目結（四角い升）。四つ目結・平四つ目結
  const 目結 = (平) => {
    const w = r * 0.36, d = 平 ? r * 0.44 : r * 0.42;
    for (const [dx, dy] of 平 ? [[-1, 0], [1, 0], [0, -1], [0, 1]] : [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.save(); ctx.translate(dx * d, dy * d); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-w / 2, -w / 2, w, w);
      ctx.fillStyle = 白; ctx.fillRect(-w * 0.22, -w * 0.22, w * 0.44, w * 0.44);
      ctx.fillStyle = col;
      ctx.restore();
    }
  };
  /* 巴（勾玉が渦を巻く）。三十四家がこれを掲げるので、いちばん形が大事である。
     頭は丸く、尾は細く、中心へ巻き込む。はじめは丸と三角を継いで描いたが、
     勾玉に見えず、団子に棒が刺さったような形になった。一筆で描く。 */
  const 巴 = (n) => {
    for (let i = 0; i < n; i++) {
      ctx.save(); ctx.rotate((i * Math.PI * 2) / n);
      ctx.beginPath();
      // 頭（外側の丸）から
      ctx.arc(0, -r * 0.44, r * 0.31, -Math.PI * 0.5, Math.PI * 0.72);
      // 尾。外を回りながら細くなり、中心へ吸い込まれる
      ctx.bezierCurveTo(r * 0.34, r * 0.16, r * 0.2, r * 0.36, 0, r * 0.3);
      ctx.bezierCurveTo(-r * 0.05, r * 0.2, r * 0.02, r * 0.06, -r * 0.02, -r * 0.06);
      ctx.bezierCurveTo(-r * 0.16, -r * 0.16, -r * 0.29, -r * 0.28, -r * 0.29, -r * 0.44);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  };
  // 星（丸）を並べる
  const 星 = (pts, rr) => { for (const [cx, cy] of pts) circle(cx * r, cy * r, rr * r, true); };

  switch (kind) {
    /* ── 織田・その庶流 */
    case "木瓜":                                   // 織田木瓜
      for (let i = 0; i < 5; i++) petal((i * Math.PI * 2) / 5, r * 0.92, r * 0.42);
      ctx.fillStyle = 白; circle(0, 0, r * 0.26, true);
      break;
    case "横木瓜":                                 // 波多野・由良
      ctx.save(); ctx.scale(1.18, 0.86);
      for (let i = 0; i < 5; i++) petal((i * Math.PI * 2) / 5, r * 0.86, r * 0.4);
      ctx.restore();
      ctx.fillStyle = 白; circle(0, 0, r * 0.24, true);
      break;
    case "三つ盛木瓜":                             // 朝倉
      for (const [dx, dy] of [[0, -0.42], [-0.4, 0.32], [0.4, 0.32]]) {
        ctx.save(); ctx.translate(dx * r, dy * r);
        for (let i = 0; i < 4; i++) petal((i * Math.PI * 2) / 4, r * 0.34, r * 0.17);
        ctx.restore();
      }
      break;

    /* ── 引両。足利とその一門、そして守護の家に多い */
    case "一つ引両": 引両(1); break;
    case "二つ引両": 引両(2); break;              // 足利将軍家・一色・赤松・最上・里見
    case "三つ引両": 引両(3); break;              // 蘆名・成田・吉川

    /* ── 目結。佐々木一門 */
    case "四つ目結": 目結(false); break;          // 六角・京極
    case "平四つ目結": 目結(true); break;         // 尼子・宗

    /* ── 巴 */
    case "三つ巴": 巴(3); break;                  // 宇都宮・小早川・佐野・結城
    case "二つ巴": 巴(2); break;

    /* ── 星と曜 */
    case "一文字三星":                             // 毛利
      星([[0, 0.42], [-0.46, 0.42], [0.46, 0.42]], 0.2);
      ctx.fillRect(-r * 0.62, -r * 0.62, r * 1.24, r * 0.22);
      break;
    case "三つ星": 星([[0, -0.42], [-0.44, 0.34], [0.44, 0.34]], 0.24); break;   // 松浦
    case "月星":                                   // 千葉
      ctx.beginPath();
      ctx.arc(0, r * 0.12, r * 0.62, Math.PI * 0.15, Math.PI * 0.85, true);
      ctx.arc(r * 0.16, r * 0.02, r * 0.5, Math.PI * 0.85, Math.PI * 0.15);
      ctx.closePath(); ctx.fill();
      circle(0, -r * 0.52, r * 0.22, true);
      break;
    case "七曜":                                   // 九鬼
      circle(0, 0, r * 0.28, true);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6 - Math.PI / 2;
        circle(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.2, true);
      }
      break;
    case "九曜":                                   // 細川・長尾
      circle(0, 0, r * 0.3, true);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8;
        circle(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66, r * 0.17, true);
      }
      break;

    /* ── 菱 */
    case "四つ割菱":                               // 武田
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) 菱(dx * r * 0.46, dy * r * 0.46, r * 0.26, r * 0.4);
      break;
    case "割り菱":                                 // 北畠
      菱(0, 0, r * 0.86, r * 0.9, false);
      菱(0, -r * 0.44, r * 0.24, r * 0.34); 菱(0, r * 0.44, r * 0.24, r * 0.34);
      菱(-r * 0.44, 0, r * 0.24, r * 0.34); 菱(r * 0.44, 0, r * 0.24, r * 0.34);
      break;
    case "大内菱":                                 // 大内
      菱(0, 0, r * 0.9, r * 0.92);
      ctx.fillStyle = 白; 菱(0, 0, r * 0.5, r * 0.52);
      ctx.fillStyle = col; 菱(0, 0, r * 0.24, r * 0.26);
      break;
    case "三階菱":                                 // 三好
      菱(0, -r * 0.5, r * 0.3, r * 0.28);
      菱(0, 0, r * 0.5, r * 0.28);
      菱(0, r * 0.5, r * 0.7, r * 0.28);
      break;

    /* ── 草花 */
    case "葵":                                     // 松平（三つ葉葵）
      for (let i = 0; i < 3; i++) {
        ctx.save(); ctx.rotate((i * Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.22);
        ctx.bezierCurveTo(r * 0.55, -r * 0.9, r * 0.62, -r * 0.2, 0, -r * 0.22);
        ctx.bezierCurveTo(-r * 0.62, -r * 0.2, -r * 0.55, -r * 0.9, 0, -r * 0.22);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      break;
    case "酢漿草":                                 // 長宗我部（七つ酢漿草）
      for (let i = 0; i < 7; i++) {
        const a = (i * Math.PI * 2) / 7;
        ctx.save(); ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.52, r * 0.22, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.restore();
      }
      circle(0, 0, r * 0.16, true);
      break;
    case "下がり藤":                               // 本願寺
      ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.78); ctx.lineTo(r * 0.6, -r * 0.78); ctx.stroke();
      for (const sgn of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const cx = sgn * (r * 0.2 + i * r * 0.16), cy = -r * 0.5 + i * r * 0.3;
          ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.15, r * 0.24, sgn * 0.4, 0, Math.PI * 2); ctx.fill();
        }
      }
      break;
    case "梅鉢":                                   // 筒井・相良
      circle(0, 0, r * 0.26, true);
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        circle(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, r * 0.26, true);
      }
      break;
    case "撫子":                                   // 秋月（三つ撫子）
      for (let i = 0; i < 5; i++) {
        ctx.save(); ctx.rotate((i * Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.9);
        ctx.lineTo(r * 0.16, -r * 0.5); ctx.lineTo(0, -r * 0.62); ctx.lineTo(-r * 0.16, -r * 0.5);
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
      circle(0, 0, r * 0.2, true);
      break;
    case "桐":                                     // 山名（五七桐）
      for (const [dx, n, h] of [[-0.44, 3, 0.5], [0, 5, 0.72], [0.44, 3, 0.5]]) {
        for (let i = 0; i < n; i++) {
          const cx = dx * r + (i - (n - 1) / 2) * r * 0.12;
          ctx.beginPath();
          ctx.ellipse(cx, -r * (0.2 + h * 0.5), r * 0.05, r * h * 0.34, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.ellipse(dx * r, r * 0.34, r * 0.24, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case "沢瀉":                                   // 水野
      petal(0, r * 0.9, r * 0.34);
      petal(Math.PI * 0.72, r * 0.66, r * 0.26);
      petal(-Math.PI * 0.72, r * 0.66, r * 0.26);
      break;
    case "桔梗":                                   // 太田
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - 0.34) * r * 0.9, Math.sin(a - 0.34) * r * 0.9);
        ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
        ctx.lineTo(Math.cos(a + 0.34) * r * 0.9, Math.sin(a + 0.34) * r * 0.9);
        ctx.closePath(); ctx.fill();
      }
      break;
    case "柏":                                     // 葛西（三つ柏）
      for (let i = 0; i < 3; i++) {
        ctx.save(); ctx.rotate((i * Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.2);
        ctx.bezierCurveTo(r * 0.4, -r * 0.5, r * 0.36, -r * 0.95, 0, -r * 0.88);
        ctx.bezierCurveTo(-r * 0.36, -r * 0.95, -r * 0.4, -r * 0.5, 0, -r * 0.2);
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
      break;
    case "唐花":                                   // 有馬（五瓜に唐花）
      for (let i = 0; i < 5; i++) petal((i * Math.PI * 2) / 5, r * 0.92, r * 0.44);
      ctx.fillStyle = 白; circle(0, 0, r * 0.34, true);
      ctx.fillStyle = col;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI * 2) / 4;
        circle(Math.cos(a) * r * 0.17, Math.sin(a) * r * 0.17, r * 0.11, true);
      }
      break;

    /* ── 器物・鳥獣 */
    case "赤鳥":                                   // 今川
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, r * 0.5); ctx.lineTo(0, -r * 0.85); ctx.lineTo(r * 0.7, r * 0.5);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 白;
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, r * 0.28); ctx.lineTo(0, -r * 0.3); ctx.lineTo(r * 0.3, r * 0.28);
      ctx.closePath(); ctx.fill();
      break;
    case "三つ鱗":                                 // 北条
      for (const [dx, dy] of [[0, -0.42], [-0.42, 0.36], [0.42, 0.36]]) {
        ctx.beginPath();
        ctx.moveTo(dx * r, dy * r - r * 0.34);
        ctx.lineTo(dx * r + r * 0.36, dy * r + r * 0.3);
        ctx.lineTo(dx * r - r * 0.36, dy * r + r * 0.3);
        ctx.closePath(); ctx.fill();
      }
      break;
    case "丸に十":                                 // 島津
      circle(0, 0, r * 0.86, false);
      ctx.lineWidth = Math.max(1, r * 0.2);
      ctx.beginPath(); ctx.moveTo(0, -r * 0.52); ctx.lineTo(0, r * 0.52);
      ctx.moveTo(-r * 0.52, 0); ctx.lineTo(r * 0.52, 0); ctx.stroke();
      break;
    case "扇":                                     // 佐竹（五本骨扇に月丸）
      ctx.beginPath();
      ctx.moveTo(0, r * 0.72);
      ctx.arc(0, r * 0.72, r * 1.4, -Math.PI * 0.78, -Math.PI * 0.22);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 白; ctx.lineWidth = Math.max(0.8, r * 0.1);
      for (let i = 0; i < 4; i++) {
        const a = -Math.PI * 0.78 + (i + 1) * (Math.PI * 0.56 / 5);
        ctx.beginPath(); ctx.moveTo(0, r * 0.72);
        ctx.lineTo(Math.cos(a) * r * 1.4, r * 0.72 + Math.sin(a) * r * 1.4); ctx.stroke();
      }
      ctx.fillStyle = 白; circle(0, -r * 0.24, r * 0.2, true);
      break;
    case "檜扇":                                   // 長野・安東
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI * 0.72 + i * (Math.PI * 0.44 / 5);
        ctx.save(); ctx.translate(0, r * 0.6); ctx.rotate(a + Math.PI / 2);
        ctx.fillRect(-r * 0.07, -r * 1.3, r * 0.14, r * 1.3);
        ctx.restore();
      }
      circle(0, r * 0.6, r * 0.14, true);
      break;
    case "折敷に三文字":                           // 河野
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, -r * 0.7); ctx.lineTo(r * 0.82, -r * 0.7);
      ctx.lineTo(r * 0.62, r * 0.78); ctx.lineTo(-r * 0.62, r * 0.78);
      ctx.closePath(); ctx.stroke();
      for (let i = 0; i < 3; i++) ctx.fillRect(-r * 0.4, -r * 0.42 + i * r * 0.38, r * 0.8, r * 0.15);
      break;
    case "日足":                                   // 龍造寺（十二日足）
      circle(0, 0, r * 0.3, true);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
        ctx.lineTo(Math.cos(a - 0.13) * r * 0.95, Math.sin(a - 0.13) * r * 0.95);
        ctx.lineTo(Math.cos(a + 0.13) * r * 0.95, Math.sin(a + 0.13) * r * 0.95);
        ctx.closePath(); ctx.fill();
      }
      break;
    case "杏葉":                                   // 大友（抱き杏葉）
      for (const sgn of [-1, 1]) {
        ctx.save(); ctx.scale(sgn, 1);
        ctx.beginPath();
        ctx.moveTo(r * 0.1, r * 0.72);
        ctx.bezierCurveTo(r * 0.85, r * 0.2, r * 0.7, -r * 0.8, r * 0.06, -r * 0.5);
        ctx.bezierCurveTo(r * 0.34, -r * 0.2, r * 0.3, r * 0.3, r * 0.1, r * 0.72);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      break;
    case "二頭立波":                               // 斎藤（道三）
      for (const dy of [-0.34, 0.3]) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.9, r * (dy + 0.3));
        ctx.bezierCurveTo(-r * 0.4, r * (dy - 0.5), r * 0.4, r * (dy + 0.5), r * 0.9, r * (dy - 0.3));
        ctx.lineTo(r * 0.9, r * (dy + 0.1));
        ctx.bezierCurveTo(r * 0.4, r * (dy + 0.7), -r * 0.4, r * (dy - 0.3), -r * 0.9, r * (dy + 0.5));
        ctx.closePath(); ctx.fill();
      }
      break;
    case "竹に雀":                                 // 伊達・上杉
      circle(0, 0, r * 0.9, false);
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, 7); ctx.clip();
      for (const sgn of [-1, 1]) {
        ctx.lineWidth = Math.max(0.9, r * 0.12);
        ctx.beginPath();
        ctx.moveTo(sgn * r * 0.62, r * 0.9);
        ctx.quadraticCurveTo(sgn * r * 0.5, -r * 0.2, sgn * r * 0.16, -r * 0.86);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(0, r * 0.12, r * 0.3, r * 0.22, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.26, r * 0.06); ctx.lineTo(-r * 0.56, -r * 0.16); ctx.lineTo(-r * 0.24, -r * 0.14);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      break;
    case "繋ぎ馬":                                 // 相馬
      /* 馬。胴・首・頭・四肢・尾を分けて描く。
         はじめは胴に三角を継いだだけで、鳥のように見えた。 */
      ctx.beginPath();                             // 胴
      ctx.ellipse(-r * 0.08, r * 0.06, r * 0.46, r * 0.26, -0.06, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();                             // 首
      ctx.moveTo(r * 0.2, -r * 0.06);
      ctx.quadraticCurveTo(r * 0.56, -r * 0.28, r * 0.6, -r * 0.66);
      ctx.lineTo(r * 0.78, -r * 0.6);
      ctx.quadraticCurveTo(r * 0.74, -r * 0.16, r * 0.36, r * 0.16);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();                             // 頭
      ctx.ellipse(r * 0.72, -r * 0.72, r * 0.2, r * 0.12, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = Math.max(1, r * 0.11);       // 四肢
      for (const [dx, sw] of [[-0.42, -0.08], [-0.24, 0.04], [0.1, -0.06], [0.28, 0.06]]) {
        ctx.beginPath(); ctx.moveTo(dx * r, r * 0.24);
        ctx.lineTo((dx + sw) * r, r * 0.82); ctx.stroke();
      }
      ctx.beginPath();                             // 尾
      ctx.moveTo(-r * 0.5, -r * 0.08);
      ctx.quadraticCurveTo(-r * 0.86, r * 0.06, -r * 0.8, r * 0.5);
      ctx.quadraticCurveTo(-r * 0.66, r * 0.16, -r * 0.44, r * 0.14);
      ctx.closePath(); ctx.fill();
      break;
    case "州浜":                                   // 小田
      for (const [dx, dy, rr] of [[0, -0.3, 0.42], [-0.46, 0.3, 0.36], [0.46, 0.3, 0.36]]) {
        circle(dx * r, dy * r, rr * r, true);
      }
      break;
    case "亀甲":                                   // 神戸・二階堂
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6 - Math.PI / 2;
        const px2 = Math.cos(a) * r * 0.88, py2 = Math.sin(a) * r * 0.88;
        if (i === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
      }
      ctx.closePath(); ctx.stroke();
      菱(0, 0, r * 0.3, r * 0.34);
      break;
    case "鷹の羽":                                 // 菊池ほか（並び鷹の羽）
      for (const sgn of [-1, 1]) {
        ctx.save(); ctx.translate(sgn * r * 0.28, 0); ctx.rotate(sgn * 0.16);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.9);
        ctx.quadraticCurveTo(r * 0.26, -r * 0.1, r * 0.06, r * 0.86);
        ctx.quadraticCurveTo(-r * 0.2, -r * 0.1, 0, -r * 0.9);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      break;
    case "輪宝":                                   // 一向衆・寺社
      circle(0, 0, r * 0.78, false);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
        ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
        ctx.stroke();
      }
      circle(0, 0, r * 0.24, true);
      break;
    case "八咫烏":                                 // 雑賀衆
      ctx.beginPath();
      ctx.ellipse(-r * 0.1, r * 0.1, r * 0.46, r * 0.32, -0.3, 0, Math.PI * 2); ctx.fill();
      circle(r * 0.36, -r * 0.3, r * 0.24, true);
      ctx.beginPath();
      ctx.moveTo(r * 0.56, -r * 0.34); ctx.lineTo(r * 0.92, -r * 0.24); ctx.lineTo(r * 0.56, -r * 0.14);
      ctx.closePath(); ctx.fill();
      ctx.lineWidth = Math.max(0.9, r * 0.1);
      for (const dx of [-0.34, -0.06]) {
        ctx.beginPath(); ctx.moveTo(dx * r, r * 0.34); ctx.lineTo(dx * r - r * 0.04, r * 0.86); ctx.stroke();
      }
      break;
    default:                                       // 伝わりの定かでない家
      circle(0, 0, r * 0.72, false);
      circle(0, 0, r * 0.3, true);
      break;
  }
  ctx.restore();
}


// 10人駒。兵科は色ではなく形で示し、先端で向きが分かるようにする（GDD 8.1）
/* 兵科ごとの駒の形（GDD 8.10）
   槍は矢羽根、弓は細身の三日月、鉄砲は前が広い台形、
   騎馬は後ろが二股に割れた菱形、船は舟形。
   いずれも前が尖り、向きが判るようにしてある。
   濃さの序列は 騎馬＞鉄砲＞槍＞弓。遠目に騎馬の重みが出る。 */
/* 駒の細み（GDD 8.2）。

   十人ひとつの駒を、横幅だけ細める。長さはそのままである。

   組がずらりと並んだとき、太い駒は互いに触れ合って一枚の塊に見えた。
   五十人の組が一つの染みになり、隊が何組でできているのかも、どちらを
   向いているのかも読み取れない。細めれば、駒と駒のあいだに地が見える。
   並んだ列が列として見え、向きも分かる。

   細めるのは陸の四兵科だけである。船は細めない――船は本当に太い。 */
export const 駒の細み = 0.66;
const 細く = (pts) => pts.map(([a, b]) => [a, +(b * 駒の細み).toFixed(2)]);
export const KOMA_SHAPE = {
  yari:  細く([[9, 0], [-2, 2.6], [-5, 0], [-2, -2.6]]),
  yumi:  細く([[6.4, 0], [-1.6, 2.3], [-4.2, 1.6], [-1, 0], [-4.2, -1.6], [-1.6, -2.3]]),
  teppo: 細く([[6, 3.0], [6, -3.0], [-4, -2.0], [-4, 2.0]]),
  kiba:  細く([[12, 0], [1, 4.2], [-4, 2.0], [-8, 3.4], [-5, 0], [-8, -3.4], [-4, -2.0], [1, -4.2]]),
  fune:  [[11, 0], [5, 4.4], [-7, 4.0], [-8.5, 0], [-7, -4.0], [5, -4.4]],
};

/* 斜めの眺めでは、駒の形は縮めを半ばだけ戻して描く（置き場所は斜めに写す）。
   縮めたまま描くと、駒が横に寝た細い線になって読めなかった。かといって縮めを
   すっかり戻すと、手前や奥を向いた駒が縦に長い棘になって立った（山の動画で
   毛利隊が棘の林に見えた）。駒は地に置いた札であるから、半ばだけ寝かせる。 */
function 駒を立てて描く(ctx, x, y, f, type, fill, stroke, k, 縮) {
  const 角 = 向きの角();
  if (縮 >= 1 && !角) { drawKoma(ctx, x, y, f, type, fill, stroke, k); return; }
  // 回した眺めでは、筆の回しを戻してから、向きに回しの角を足して描く
  ctx.save(); ctx.translate(x, y); if (角) ctx.rotate(-角); ctx.scale(1, 1 / Math.sqrt(縮));
  drawKoma(ctx, 0, 0, f + 角, type, fill, stroke, k);
  ctx.restore();
}
export function drawKoma(ctx, x, y, f, type, fill, stroke, k) {
  const m = (k || 1) * 0.46;                 // 従来の大きさに合わせる
  const pts = KOMA_SHAPE[type] || KOMA_SHAPE.yari;
  const cs = Math.cos(f), sn = Math.sin(f);
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const px = x + (pts[i][0] * cs - pts[i][1] * sn) * m;
    const py = y + (pts[i][0] * sn + pts[i][1] * cs) * m;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 0.7; ctx.stroke();
}


// 地形の輪郭を少しだけ崩す。判定の円より内側にしか出ないので、見た目と当たりはずれない。
export function blobPath(ctx, o, tight) {
  const n = 14;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const w = 0.86 + 0.14 * Math.sin(a * 3 + o.x * 0.03) * Math.cos(a * 2 + o.y * 0.02);
    const r = o.r * (tight ? w * 0.97 : w);
    const x = o.x + Math.cos(a) * r, y = o.y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/* ==========================================================================
   野の地形（GDD 8.1）

   これまでは、丘も森も「輪郭を塗って、真ん中に『丘』『森』と字を置く」だけ
   だった。地形の効きは前からあったのに（森に入れば視界が九十五歩に狭まり、
   丘に拠れば戦う力が一割五分増す）、盤の上でそれが読み取れない。
   森が森に見えないので、敵が消えたのが伏兵なのか森なのか分からない。

   本物の三次元にはしない。地形は毎瞬描くものではなく、戦のはじめに一度だけ
   別の帳に焼いて、あとはそれを貼るだけである。だから描き込みをいくら増やしても
   合戦そのものは重くならない。逆に、駒や陣形の見分けやすさは俯瞰の図であって
   こそ保たれる。斜めから光を当て、影を落とし、段を積む――紙に描いた合戦図に
   奥行きを持たせる、という筋で組む。

   光は左上から差す。影は右下へ落とす。この二つを野じゅうで揃える。
   ========================================================================== */

const 光 = { x: -0.62, y: -0.78 };                  // 左上から差す
const 影 = { x: 7, y: 9 };                          // 影の落ちる向き

/* 名札の倍。野が広がれば字も大きくする。
   広い野で十五pxの「森」は、全体を映したときに読めない。
   ただし際限なく大きくはしない。地物より札が目立っては本末転倒である。 */
const 札の倍 = () => clamp(FIELD.w / 1080, 1, 5);

// 野ごとに同じ絵になるよう、地物ごとの種から乱数を作る
function 種乱数(seed) {
  let t = (seed >>> 0) + 0x6D2B79F5;
  return () => {
    t = (t + 0x6D2B79F5) | 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// 揺らぎのある輪郭。同じ地物なら毎度同じ形になる。
function ゆらぎ形(ctx, o, k = 1, 振れ = 0.14) {
  const rnd = 種乱数((o.seed || 1) * 7919);
  const n = 14, 節 = [];
  for (let i = 0; i < n; i++) 節.push(1 - 振れ / 2 + rnd() * 振れ);
  ctx.beginPath();
  for (let i = 0; i <= n * 3; i++) {
    const a = (i / (n * 3)) * Math.PI * 2;
    const f = i / 3, i0 = Math.floor(f) % n, t = f - Math.floor(f);
    const e = 節[i0] * (1 - t) + 節[(i0 + 1) % n] * t;
    const r = o.r * k * e;
    const x = o.x + Math.cos(a) * r, y = o.y + Math.sin(a) * r * 0.86;   // 俯瞰なので縦を潰す
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

const 混 = (a, b, t) => {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const [r1, g1, b1] = p(a), [r2, g2, b2] = p(b);
  return `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`;
};

/* ------------------------------------------------------------------ 丘

   段を積んで等高線に見せる、という手を先に試したが、輪が均等に並ぶので
   玉ねぎの断面のようになった。高さではなく模様に見える。

   丘が丘に見えるのは、光の当たる側と陰になる側があるからである。
   左上から差す光を面に当て、右下へ影を落とす。等高線はその補いとして、
   数を絞って薄く置く。 */
/* 山を描く（GDD 8.1）。

   丘と同じ筋で組むが、三つ変える。
     一、稜線を幾重にも重ねる。丘は一つの盛り上がりだが、山は尾根と谷を持つ。
     二、等高線を細かく入れる。数が多いほど斜面が急に見える。
     三、頂の近くに岩と針葉樹を置く。草叢の丘とは、生えているものが違う。 */
function 山を描く(ctx, m) {
  const 高 = m.rise || Math.round(m.r * 0.34);
  const rnd = 種乱数((m.seed || 7) * 131 + 11);

  ctx.fillStyle = "rgba(74,88,58,0.30)";                      // 落ちる影。丘より濃い
  ゆらぎ形(ctx, { ...m, x: m.x + 影.x * 2.4, y: m.y + 影.y * 1.8 }, 1.03);
  ctx.fill();

  /* 山体。裾から頂へ、四重の稜線を重ねる。重ねるたびに少しずつ光の側へ寄せる。 */
  const 段 = 5;
  for (let i = 0; i < 段; i++) {
    const t = i / (段 - 1);
    const k = 1 - t * 0.58;
    const dx = 光.x * m.r * 0.16 * t, dy = 光.y * m.r * 0.14 * t - 高 * t * 0.42;
    const g = ctx.createRadialGradient(
      m.x + dx + 光.x * m.r * k * 0.3, m.y + dy + 光.y * m.r * k * 0.28, m.r * k * 0.05,
      m.x + dx, m.y + dy, m.r * k * 1.04);
    g.addColorStop(0.00, 混("#BFCE94", "#8FA771", t));
    g.addColorStop(0.55, 混("#9DB278", "#748C5C", t));
    g.addColorStop(1.00, 混("#6F8657", "#55704A", t));
    ctx.fillStyle = g;
    ゆらぎ形(ctx, { ...m, x: m.x + dx, y: m.y + dy, seed: (m.seed || 7) + i * 97 }, k, 0.20);
    ctx.fill();
  }

  ctx.save(); ゆらぎ形(ctx, m, 1.0, 0.20); ctx.clip();
  // 谷筋。頂から裾へ落ちる筋を何本か引くと、山体が平らに見えない
  ctx.strokeStyle = "rgba(68,84,52,0.30)"; ctx.lineWidth = Math.max(2, m.r * 0.022);
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2;
    const tx = m.x + 光.x * m.r * 0.16, ty = m.y + 光.y * m.r * 0.14 - 高 * 0.42;
    ctx.beginPath(); ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(a) * m.r * 0.5, ty + Math.sin(a) * m.r * 0.44,
      m.x + Math.cos(a) * m.r * 0.96, m.y + Math.sin(a) * m.r * 0.84);
    ctx.stroke();
  }
  // 等高線。丘は三本、山は七本
  ctx.lineWidth = 1.2;
  for (let i = 1; i <= 7; i++) {
    const k = i / 8;
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ゆらぎ形(ctx, { ...m, y: m.y - 高 * (1 - k) * 0.8 }, 1 - k * 0.72, 0.20); ctx.stroke();
    ctx.strokeStyle = "rgba(96,112,72,0.20)";
    ゆらぎ形(ctx, { ...m, y: m.y - 高 * (1 - k) * 0.8 + 2 }, 1 - k * 0.72, 0.20); ctx.stroke();
  }
  ctx.restore();

  // 岩と針葉樹。山には山のものが生えている
  for (let i = 0; i < 34; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * m.r * 0.9;
    const x = m.x + Math.cos(a) * d, y = m.y + Math.sin(a) * d * 0.84 - 高 * 0.3 * (1 - d / m.r);
    if (rnd() < 0.42) {
      ctx.fillStyle = `rgba(${146 + rnd() * 22 | 0},${142 + rnd() * 18 | 0},${124 + rnd() * 18 | 0},0.72)`;
      ctx.beginPath(); ctx.ellipse(x, y, m.r * (0.012 + rnd() * 0.018), m.r * (0.008 + rnd() * 0.012), rnd() * 3, 0, 7); ctx.fill();
    } else {
      const h2 = m.r * (0.030 + rnd() * 0.026);
      ctx.fillStyle = "rgba(56,80,48,0.62)";
      ctx.beginPath(); ctx.moveTo(x, y - h2); ctx.lineTo(x - h2 * 0.5, y + h2 * 0.5); ctx.lineTo(x + h2 * 0.5, y + h2 * 0.5);
      ctx.closePath(); ctx.fill();
    }
  }
  // 名札。筋書きの山は幾つかの円を重ねて形を作るので、札を持つ円にだけ名を出す
  if (m.名 && !m.札) return;
  const 字 = Math.round(17 * 札の倍());
  ctx.font = `${字}px 'Hiragino Mincho ProN',serif`;
  const 名 = m.名 || "山";
  const 幅 = ctx.measureText(名).width;
  const ty = m.y - 高 * 0.9 + 字 * 0.4;
  ctx.strokeStyle = "rgba(250,252,236,0.92)"; ctx.lineWidth = 字 * 0.24;
  ctx.strokeText(名, m.x - 幅 / 2, ty);
  ctx.fillStyle = "rgba(44,62,34,0.96)"; ctx.fillText(名, m.x - 幅 / 2, ty);
}

function 丘を描く(ctx, h) {
  const 高 = h.rise || Math.round(h.r * 0.24);

  ctx.fillStyle = "rgba(92,106,70,0.26)";                     // 落ちる影
  ゆらぎ形(ctx, { ...h, x: h.x + 影.x * 1.5, y: h.y + 影.y * 1.1 }, 1.02);
  ctx.fill();

  // 光の当たる側から陰の側へ。頂は光の側へ寄せる
  const 頂x = h.x + 光.x * h.r * 0.34, 頂y = h.y + 光.y * h.r * 0.30 - 高 * 0.5;
  const g = ctx.createRadialGradient(頂x, 頂y, h.r * 0.06, h.x, h.y, h.r * 1.06);
  g.addColorStop(0.00, "#D3DEA3");                            // 陽の当たる頂
  g.addColorStop(0.30, "#BCCD8C");
  g.addColorStop(0.66, "#A2B675");
  g.addColorStop(1.00, "#7E9560");                            // 陰になる裾
  ctx.fillStyle = g;
  ゆらぎ形(ctx, h, 1.0);
  ctx.fill();

  // 稜。陰の側の縁を締めると、盛り上がりがはっきりする
  ctx.save(); ゆらぎ形(ctx, h, 1.0); ctx.clip();
  ctx.strokeStyle = "rgba(84,100,62,0.52)"; ctx.lineWidth = 5;
  ゆらぎ形(ctx, { ...h, x: h.x - 3, y: h.y - 5 }, 1.0); ctx.stroke();
  // 等高線は三本だけ。上へずらして重ねると、斜面の向きが読める
  ctx.lineWidth = 1.1;
  for (const k of [0.72, 0.48, 0.26]) {
    ctx.strokeStyle = "rgba(255,255,255,0.30)";
    ゆらぎ形(ctx, { ...h, y: h.y - 高 * (1 - k) * 0.85 }, k); ctx.stroke();
    ctx.strokeStyle = "rgba(110,126,80,0.22)";
    ゆらぎ形(ctx, { ...h, y: h.y - 高 * (1 - k) * 0.85 + 2 }, k); ctx.stroke();
  }
  ctx.restore();

  // 頂の草叢
  const rnd = 種乱数((h.seed || 3) * 31 + 5);
  ctx.strokeStyle = "rgba(122,140,88,0.55)"; ctx.lineWidth = 1.2;
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2, r = h.r * 0.3 * Math.sqrt(rnd());
    const tx = h.x + Math.cos(a) * r, ty = h.y - 高 * 0.7 + Math.sin(a) * r * 0.7;
    ctx.beginPath(); ctx.moveTo(tx, ty + 4); ctx.lineTo(tx + (rnd() - 0.5) * 5, ty - 5); ctx.stroke();
  }
  /* 名札も野の広さに合わせる。広い野で十五pxでは、遠目にただの緑になる。
     名のある丘（笹尾山など）は、その名を出す。 */
  if (h.名 && !h.札) return;
  const 字 = Math.round(15 * 札の倍());
  ctx.font = `${字}px 'Hiragino Mincho ProN',serif`;
  const 名 = h.名 || "丘";
  const 幅 = ctx.measureText(名).width;
  ctx.strokeStyle = "rgba(250,252,236,0.9)"; ctx.lineWidth = 字 * 0.23;
  ctx.strokeText(名, h.x - 幅 / 2, h.y - 高 * 0.7 + 字 * 0.4);
  ctx.fillStyle = "rgba(60,78,44,0.95)"; ctx.fillText(名, h.x - 幅 / 2, h.y - 高 * 0.7 + 字 * 0.4);
}

/* ------------------------------------------------------------------ 森・林

   一本ずつ立てる。木ごとに影を落とし、梢の左上を明るくする。
   奥（上）の木から手前（下）の木へ順に描くので、手前の木が奥に重なる。

   縁の木は輪郭からわざとはみ出させる。丸く塗った塊のままでは、
   どこまで木立が続いているのか読めないからである。 */
function 木立を描く(ctx, f, 濃, n, label) {
  const 丈 = Math.max(7, f.r * (濃 ? 0.17 : 0.15));
  const 地 = 濃 ? "#6F9155" : "#8CAC69";
  const 梢 = 濃 ? "#537A44" : "#6E9553";
  const 明 = 濃 ? "#79A15C" : "#93B76E";

  ctx.fillStyle = "rgba(64,84,50,0.24)";                      // 木立ごとの落ちる影
  ゆらぎ形(ctx, { ...f, x: f.x + 影.x, y: f.y + 影.y * 0.8 }, 0.99, 0.18);
  ctx.fill();
  ctx.fillStyle = 地; ゆらぎ形(ctx, f, 0.96, 0.18); ctx.fill();

  const rnd = 種乱数((f.seed || 7) * 104729);
  const 木 = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + rnd() * 0.6;
    // 平方根で並べると内が詰まる。縁まで木を回し、はみ出させる
    const r = f.r * Math.pow((i + 0.6) / n, 0.42) * (0.92 + rnd() * 0.20);
    木.push({ x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r * 0.84,
      s: 丈 * (0.80 + rnd() * 0.46) });
  }
  木.sort((a, b) => a.y - b.y);
  for (const t of 木) {
    ctx.fillStyle = "rgba(48,64,40,0.30)";
    ctx.beginPath();
    ctx.ellipse(t.x + t.s * 0.5, t.y + t.s * 0.34, t.s * 0.68, t.s * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#6A5940"; ctx.lineWidth = Math.max(1.2, t.s * 0.17);
    ctx.beginPath(); ctx.moveTo(t.x, t.y + t.s * 0.20); ctx.lineTo(t.x, t.y - t.s * 0.34); ctx.stroke();
    ctx.fillStyle = 梢;                                       // 陰の側の梢
    for (const [dx, dy, k] of [[0.30, -0.28, 0.56], [0.06, -0.20, 0.60], [-0.34, -0.30, 0.52]]) {
      ctx.beginPath();
      ctx.ellipse(t.x + t.s * dx, t.y + t.s * dy, t.s * k, t.s * k * 0.90, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 明;                                       // 光の当たる側の梢
    for (const [dx, dy, k] of [[-0.22, -0.56, 0.46], [0.10, -0.62, 0.40]]) {
      ctx.beginPath();
      ctx.ellipse(t.x + t.s * dx, t.y + t.s * dy, t.s * k, t.s * k * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(226,240,196,0.34)";                 // 梢の照り
    ctx.beginPath();
    ctx.ellipse(t.x - t.s * 0.24, t.y - t.s * 0.72, t.s * 0.26, t.s * 0.20, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const 字 = Math.round(15 * 札の倍());
  ctx.font = `${字}px 'Hiragino Mincho ProN',serif`;
  ctx.strokeStyle = "rgba(255,255,255,0.82)"; ctx.lineWidth = 字 * 0.23;
  ctx.strokeText(label, f.x - label.length * 字 * 0.5, f.y + 字 * 0.4);
  ctx.fillStyle = "rgba(38,58,34,0.95)";
  ctx.fillText(label, f.x - label.length * 字 * 0.5, f.y + 字 * 0.4);
}

/* 木立の梢だけを、もう一度描く。
   地も幹も描かない。駒の上に被せて、木の下に入った隊を葉に紛れさせるのに使う。
   木立を描くときと同じ種から起こすので、下に敷いた木とぴたりと重なる。 */
/* 梢の並びは森ごとに覚えておく（毎コマ水際を量らぬよう。地を組み直したら量り直す） */
const 梢の控え = new WeakMap();
export function 木の梢だけ(ctx, f, 濃, n) {
  const 丈 = Math.max(7, f.r * (濃 ? 0.17 : 0.15));
  const 梢 = 濃 ? "#537A44" : "#6E9553";
  const 明 = 濃 ? "#79A15C" : "#93B76E";
  let 控 = 梢の控え.get(f);
  if (!控 || 控.代 !== 地形の代() || 控.n !== n) {
    const rnd = 種乱数((f.seed || 7) * 104729);
    const 並 = [];
    for (let i = 0; i < n; i++) {
      const a = i * 2.399 + rnd() * 0.6;
      const r = f.r * Math.pow((i + 0.6) / n, 0.42) * (0.92 + rnd() * 0.20);
      const t = { x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r * 0.84, s: 丈 * (0.80 + rnd() * 0.46) };
      /* 川の上と岸の河原には梢を被せない。森の円のまま被せていたので、真上の眺めで
         川の水の上に木の梢が浮いていた。地の焼きの梢と同じ縁（川辺の茂り）で間引く。
         森を抜ける街道の上にも被せない（地の焼きも木立も、道の上は切り開いてある） */
      const e = 水際まで(t.x, t.y, 70) - t.s;
      if (e < 3 || (e < 70 && 川辺の茂り(t.x, t.y, e) < 0.5)) continue;
      if (ROADS.some((rd) => rd.幅 > 0 && 節までの隔たり(rd.節, t.x, t.y) < rd.幅 / 2 + t.s * 0.6)) continue;
      並.push(t);
    }
    並.sort((a, b) => a.y - b.y);
    控 = { 代: 地形の代(), n, 並 };
    梢の控え.set(f, 控);
  }
  for (const t of 控.並) {
    ctx.fillStyle = 梢;
    for (const [dx, dy, k] of [[0.30, -0.28, 0.56], [0.06, -0.20, 0.60], [-0.34, -0.30, 0.52]]) {
      ctx.beginPath();
      ctx.ellipse(t.x + t.s * dx, t.y + t.s * dy, t.s * k, t.s * k * 0.90, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 明;
    for (const [dx, dy, k] of [[-0.22, -0.56, 0.46], [0.10, -0.62, 0.40]]) {
      ctx.beginPath();
      ctx.ellipse(t.x + t.s * dx, t.y + t.s * dy, t.s * k, t.s * k * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/* ------------------------------------------------------------------ 湿地 */
function 湿地を描く(ctx, m) {
  ctx.fillStyle = "#9FB9A2"; ゆらぎ形(ctx, m, 1.0, 0.20); ctx.fill();
  const rnd = 種乱数((m.seed || 11) * 65537);
  // 水溜まり
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2, r = m.r * 0.72 * Math.sqrt(rnd());
    const wx = m.x + Math.cos(a) * r, wy = m.y + Math.sin(a) * r * 0.86;
    const ww = m.r * (0.12 + rnd() * 0.16);
    ctx.fillStyle = "rgba(126,164,172,0.55)";
    ctx.beginPath(); ctx.ellipse(wx, wy, ww, ww * 0.42, rnd() * 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(wx, wy - 1, ww * 0.8, ww * 0.3, 0, Math.PI, Math.PI * 2); ctx.stroke();
  }
  // 葦
  ctx.strokeStyle = "rgba(96,130,110,0.8)"; ctx.lineWidth = 1.2;
  for (let i = 0; i < 40; i++) {
    const a = i * 2.399, r = m.r * Math.sqrt((i + 0.5) / 40) * 0.92;
    const tx = m.x + Math.cos(a) * r, ty = m.y + Math.sin(a) * r * 0.86;
    const 丈 = 6 + rnd() * 5;
    ctx.beginPath(); ctx.moveTo(tx, ty + 3); ctx.quadraticCurveTo(tx + 2, ty - 丈 * 0.5, tx + (rnd() - 0.5) * 5, ty - 丈); ctx.stroke();
  }
  const 字 = Math.round(14 * 札の倍());
  ctx.font = `${字}px 'Hiragino Mincho ProN',serif`;
  ctx.strokeStyle = "rgba(48,78,74,0.75)"; ctx.lineWidth = 字 * 0.22;
  ctx.strokeText("湿地", m.x - 字, m.y + 字 * 0.36);
  ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillText("湿地", m.x - 字, m.y + 字 * 0.36);
}

/* ------------------------------------------------------------------ 集落

   屋根に光を当て、影を落とす。見た目だけのもので、地形としての効きはない。 */
function 集落を描く(ctx, v) {
  /* 城下・宿場の町の区と寺の境内（battle/kata.js 町）は、長方形の地だけを塗る（家並みは新しい絵で立てる） */
  if (v.町割 || v.寺) {
    const m = v.町割 || { x0: v.x - v.r * 2, y0: v.y - v.r * 2, x1: v.x + v.r * 2, y1: v.y + v.r * 2 };
    ctx.fillStyle = v.寺 ? "rgba(214,204,178,0.7)" : "rgba(184,166,128,0.55)";
    ctx.fillRect(m.x0, m.y0, m.x1 - m.x0, m.y1 - m.y0);
    return;
  }
  const rnd = 種乱数((v.seed || 13) * 2654435761);
  const 家 = [];
  const n = 6 + Math.floor(rnd() * 5);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, r = v.r * 0.72 * Math.sqrt(rnd());
    家.push({ x: v.x + Math.cos(a) * r, y: v.y + Math.sin(a) * r * 0.8,
      w: 26 + rnd() * 15, h: 18 + rnd() * 9 });
  }
  // 村の地。踏み固められて土が出ている
  ctx.fillStyle = "rgba(196,184,146,0.40)";
  ゆらぎ形(ctx, { ...v, seed: (v.seed || 13) + 3 }, 1.05, 0.22); ctx.fill();
  // 畑の畝
  ctx.strokeStyle = "rgba(150,146,98,0.26)"; ctx.lineWidth = 1.4;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(v.x - v.r, v.y + i * 10 + v.r * 0.2);
    ctx.lineTo(v.x + v.r, v.y + i * 10 + v.r * 0.2 - v.r * 0.12);
    ctx.stroke();
  }
  // 里へ通じる道
  ctx.strokeStyle = "rgba(190,178,140,0.42)"; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(v.x - v.r * 1.7, v.y + v.r * 0.42);
  ctx.quadraticCurveTo(v.x, v.y + v.r * 0.14, v.x + v.r * 1.7, v.y + v.r * 0.5); ctx.stroke();
  家.sort((a, b) => a.y - b.y);
  for (const h of 家) {
    ctx.fillStyle = "rgba(90,90,70,0.28)";                    // 影
    ctx.beginPath();
    ctx.ellipse(h.x + 影.x * 0.5, h.y + h.h * 0.5 + 2, h.w * 0.62, h.h * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#B9A98C";                                // 壁
    ctx.fillRect(h.x - h.w / 2, h.y - h.h * 0.1, h.w, h.h * 0.6);
    ctx.fillStyle = "#8A7A5E";                                // 茅葺きの屋根（陰の側）
    ctx.beginPath();
    ctx.moveTo(h.x - h.w * 0.62, h.y); ctx.lineTo(h.x, h.y - h.h);
    ctx.lineTo(h.x + h.w * 0.62, h.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#A6957A";                                // 光の当たる側
    ctx.beginPath();
    ctx.moveTo(h.x - h.w * 0.62, h.y); ctx.lineTo(h.x, h.y - h.h);
    ctx.lineTo(h.x, h.y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(64,54,40,0.55)"; ctx.lineWidth = 1.1;   // 棟
    ctx.beginPath(); ctx.moveTo(h.x, h.y - h.h); ctx.lineTo(h.x, h.y); ctx.stroke();
    ctx.strokeStyle = "rgba(64,54,40,0.42)"; ctx.lineWidth = 1;      // 軒
    ctx.beginPath(); ctx.moveTo(h.x - h.w * 0.62, h.y); ctx.lineTo(h.x + h.w * 0.62, h.y); ctx.stroke();
  }
}

/* ------------------------------------------------------------------ 川

   深みは濃く、岸へ寄るほど淡く。岸には砂の縁を置く。
   浅瀬には石が覗き、橋は板を渡して水面へ影を落とす。 */
/* 街道を描く（GDD 8.1）。

   踏み固められた土の帯。轍が二本、縁は草に紛れる。この野は二つの城を結ぶ街道の
   途中なのだから、道が一本通っているだけで、野は人の住む土地に見える。 */
function 道を描く(ctx) {
  /* 街道は一本とは限らない（GDD 8.1）。筋書きの野には中山道・北国街道・
     伊勢街道・美濃路が交わっている。束のぶんだけ引く。 */
  for (const r of (ROADS.length ? ROADS : [ROAD])) 一本の道を描く(ctx, r.節, r.幅);
}

function 一本の道を描く(ctx, 節, 幅0) {
  if (!節 || 節.length < 2 || !幅0) return;
  const ROAD = { 節, 幅: 幅0 };
  const 引く = (幅, 色, 破 = null) => {
    ctx.save();
    ctx.strokeStyle = 色; ctx.lineWidth = 幅; ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (破) ctx.setLineDash(破);
    ctx.beginPath();
    ctx.moveTo(節[0].x, 節[0].y);
    for (let i = 1; i < 節.length; i++) {
      const a = 節[i - 1], b = 節[i];
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      ctx.quadraticCurveTo(a.x, a.y, cx, cy);
    }
    ctx.lineTo(節[節.length - 1].x, 節[節.length - 1].y);
    ctx.stroke();
    ctx.restore();
  };
  引く(ROAD.幅 + 8, "rgba(150,146,112,0.30)");        // 草に紛れる縁
  引く(ROAD.幅, "#C8B48C");                            // 踏み固められた土
  引く(ROAD.幅 * 0.72, "rgba(214,198,164,0.55)");      // 中ほどは明るい
  // 轍。二本の細い筋を、道の中心から左右へ寄せて引く
  ctx.save();
  ctx.globalAlpha = 0.30;
  for (const 寄 of [-ROAD.幅 * 0.2, ROAD.幅 * 0.2]) {
    ctx.strokeStyle = "#A08F6A"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 節.length; i++) {
      const a = 節[i], 前 = 節[i - 1] || 節[i + 1];
      const ang = Math.atan2(a.y - 前.y, a.x - 前.x) + Math.PI / 2;
      const x = a.x + Math.cos(ang) * 寄, y = a.y + Math.sin(ang) * 寄;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/* 折れ線の川を描く（GDD 8.1）。

   街道ごとの野の川は盤を横切る一本の帯なので、上下の岸を引けば済んだ。
   筋書きの野の川は曲がりくねっているので、芯線を太い筆で引き、
   その上に細い明るい筋を重ねて流れを出す。渡し場（橋・浅瀬）はその上に置く。 */
/* だけ … "岸" か "水" を渡せば、それだけを塗る（湖と海の帯。下の 野の地物を描く） */
function 川筋を描く(ctx, r, だけ) {
  const 節 = r.節;
  if (!節 || 節.length < 2) return;
  const 筆 = (幅, 色) => {
    ctx.save();
    ctx.strokeStyle = 色; ctx.lineWidth = 幅; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(節[0].x, 節[0].y);
    for (let i = 1; i < 節.length - 1; i++) {
      const a = 節[i], b = 節[i + 1];
      ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
    ctx.lineTo(節[節.length - 1].x, 節[節.length - 1].y);
    ctx.stroke(); ctx.restore();
  };
  if (だけ === "岸") { 筆(r.幅 + 16, "rgba(196,186,152,0.55)"); return; }
  if (だけ === "水") { 筆(r.幅, "#6E9BBE"); return; }
  筆(r.幅 + 16, "rgba(196,186,152,0.55)");        // 河原の砂利
  筆(r.幅, "#6E9BBE");                            // 水面
  筆(r.幅 * 0.42, "rgba(186,214,232,0.55)");      // 流れの明るいところ
  for (const w of r.渡し || []) {
    if (w.種 === "落橋") continue;                 // 落ちた橋は 川を描く が描く
    const 橋 = w.種 === "橋";
    ctx.save();
    ctx.fillStyle = 橋 ? "#A8804E" : "rgba(180,212,228,0.85)";
    ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, 7); ctx.fill();
    if (橋) {
      ctx.strokeStyle = "rgba(96,68,38,0.65)"; ctx.lineWidth = 2.2;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath(); ctx.moveTo(w.x - w.r * 0.8, w.y + k * w.r * 0.3);
        ctx.lineTo(w.x + w.r * 0.8, w.y + k * w.r * 0.3); ctx.stroke();
      }
    }
    const 字 = Math.round(13 * 札の倍());
    ctx.font = `${字}px 'Hiragino Mincho ProN',serif`;
    const t = 橋 ? "橋" : "浅瀬";
    const 幅 = ctx.measureText(t).width;
    ctx.strokeStyle = "rgba(250,252,236,0.9)"; ctx.lineWidth = 字 * 0.24;
    ctx.strokeText(t, w.x - 幅 / 2, w.y + 字 * 0.36);
    ctx.fillStyle = "rgba(38,62,84,0.95)"; ctx.fillText(t, w.x - 幅 / 2, w.y + 字 * 0.36);
    ctx.restore();
  }
  if (r.名) {
    const 字 = Math.round(15 * 札の倍());
    const i = Math.floor(節.length / 2), a = 節[i];
    ctx.save(); ctx.font = `${字}px 'Hiragino Mincho ProN',serif`;
    const 幅 = ctx.measureText(r.名).width;
    ctx.strokeStyle = "rgba(250,252,236,0.9)"; ctx.lineWidth = 字 * 0.24;
    ctx.strokeText(r.名, a.x - 幅 / 2, a.y - r.幅 * 0.7);
    ctx.fillStyle = "rgba(38,62,84,0.95)"; ctx.fillText(r.名, a.x - 幅 / 2, a.y - r.幅 * 0.7);
    ctx.restore();
  }
}

function 川を描く(ctx) {
  const band = (x) => [RIVER.top + riverShift(x), RIVER.bot + riverShift(x)];
  const 帯 = (x0, x1, 上ずれ, 下ずれ, 色) => {
    ctx.fillStyle = 色;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 5) { const [t] = band(x); if (x === x0) ctx.moveTo(x, t + 上ずれ); else ctx.lineTo(x, t + 上ずれ); }
    for (let x = x1; x >= x0; x -= 5) { const [, bt] = band(x); ctx.lineTo(x, bt + 下ずれ); }
    ctx.closePath(); ctx.fill();
  };
  const 幅 = RIVER.bot - RIVER.top;
  帯(0, FIELD.w, -5, 5, "#C9C3A4");                            // 砂の岸
  帯(0, FIELD.w, 0, 0, "#9FC0CE");                             // 浅い縁
  帯(0, FIELD.w, 幅 * 0.22, -幅 * 0.22, "#7FA9BE");             // 中ほど
  帯(0, FIELD.w, 幅 * 0.40, -幅 * 0.40, "#6B97AF");             // いちばん深いところ

  // 流れの筋
  ctx.strokeStyle = "rgba(255,255,255,0.30)"; ctx.lineWidth = 1.1;
  for (const k of [0.28, 0.52, 0.74]) {
    ctx.beginPath();
    for (let x = 0; x <= FIELD.w; x += 6) {
      const [t] = band(x);
      const y = t + 幅 * k + Math.sin(x * 0.05 + k * 9) * 1.8;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 浅瀬。淡く、石が覗く
  if (RIVER.ford[1] > RIVER.ford[0]) {
    帯(RIVER.ford[0], RIVER.ford[1], 1, -1, "#B6D0DA");
    const rnd = 種乱数(4242);
    for (let i = 0; i < 26; i++) {
      const x = RIVER.ford[0] + rnd() * (RIVER.ford[1] - RIVER.ford[0]);
      const [t] = band(x);
      const y = t + 3 + rnd() * (幅 - 6);
      const r = 1.6 + rnd() * 2.2;
      ctx.fillStyle = "rgba(120,120,105,0.55)";
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.beginPath(); ctx.ellipse(x - r * 0.25, y - r * 0.22, r * 0.45, r * 0.26, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 橋。水面へ影を落とし、欄干を立てる
  if (RIVER.bridge[1] > RIVER.bridge[0]) {
    const [bt0, bb0] = band((RIVER.bridge[0] + RIVER.bridge[1]) / 2);
    const x0 = RIVER.bridge[0], x1 = RIVER.bridge[1], 上 = bt0 - 7, 下 = bb0 + 7;
    ctx.fillStyle = "rgba(40,60,70,0.30)";
    ctx.fillRect(x0 + 影.x * 0.5, 上 + 影.y * 0.4, x1 - x0, 下 - 上);
    ctx.fillStyle = "#C2A177"; ctx.fillRect(x0, 上, x1 - x0, 下 - 上);
    ctx.fillStyle = "rgba(120,90,60,0.45)";                    // 板の目
    for (let x = x0; x < x1; x += 12) ctx.fillRect(x, 上, 2, 下 - 上);
    ctx.fillStyle = "#D8BC94";                                 // 欄干（光の側）
    ctx.fillRect(x0, 上 - 3, x1 - x0, 3.5);
    ctx.fillStyle = "#9A7C57";                                 // 欄干（影の側）
    ctx.fillRect(x0, 下 - 0.5, x1 - x0, 3.5);
    ctx.fillStyle = "#8A6B48";                                 // 橋脚
    for (const bx of [x0 + (x1 - x0) * 0.34, x0 + (x1 - x0) * 0.66]) ctx.fillRect(bx - 2, 上, 4, 下 - 上);
  }

  // 落ちた橋（field.js 橋を落とす）。折れた橋脚が水面に覗く
  if (RIVER.落ちた橋) {
    const [bt0, bb0] = band((RIVER.落ちた橋[0] + RIVER.落ちた橋[1]) / 2);
    const x0 = RIVER.落ちた橋[0], x1 = RIVER.落ちた橋[1];
    ctx.fillStyle = "#4E3A24";
    for (const bx of [x0 + (x1 - x0) * 0.2, (x0 + x1) / 2, x0 + (x1 - x0) * 0.8]) {
      for (const t of [0.22, 0.5, 0.78]) ctx.fillRect(bx - 2, bt0 + (bb0 - bt0) * t - 3, 4, 6);
    }
  }
  // 字は輪郭を付けて、水の上でも読めるようにする
  const 字 = Math.round(14 * 札の倍());
  const 札 = (t, x, y) => {
    ctx.font = `${字}px 'Hiragino Mincho ProN',serif`;
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 字 * 0.22;
    ctx.strokeText(t, x, y);
    ctx.fillStyle = "rgba(46,66,80,0.95)"; ctx.fillText(t, x, y);
  };
  if (RIVER.bridge[1] > RIVER.bridge[0]) {
    const [bt0] = band((RIVER.bridge[0] + RIVER.bridge[1]) / 2);
    札(RIVER.仮橋 ? "仮橋" : "橋", (RIVER.bridge[0] + RIVER.bridge[1]) / 2 - 字 * (RIVER.仮橋 ? 1 : 0.5), bt0 - 字);
  }
  if (RIVER.落ちた橋) {
    const [bt0] = band((RIVER.落ちた橋[0] + RIVER.落ちた橋[1]) / 2);
    札("落ちた橋", (RIVER.落ちた橋[0] + RIVER.落ちた橋[1]) / 2 - 字 * 2, bt0 - 字);
  }
  if (RIVER.ford[1] > RIVER.ford[0]) {
    const [ft0] = band((RIVER.ford[0] + RIVER.ford[1]) / 2);
    札("浅瀬", (RIVER.ford[0] + RIVER.ford[1]) / 2 - 字, ft0 - 字 * 0.9);
  }
  const [dt0] = band(64);
  札("深い川", 64, dt0 - 字 * 0.9);
}

export function drawFieldTerrain(ctx) {
  // 野の地。畦で区切られた田畑が広がる
  ctx.fillStyle = "#CBD8AC"; ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  /* 田畑。畦で区切られた区画が広がる。
     はじめは濃く置いたが、四角がそのまま浮いて見えて、地形ではなく
     画面の部品のようになった。淡く、数を絞る。地の彩りにとどめる。 */
  const rnd = 種乱数(20260818);
  for (let i = 0; i < Math.round((FIELD.w * FIELD.h) / 46000); i++) {
    const x = rnd() * FIELD.w, y = rnd() * FIELD.h;
    const w = 52 + rnd() * 86, h = 34 + rnd() * 52;
    ctx.save();
    ctx.translate(x, y); ctx.rotate((rnd() - 0.5) * 0.5);
    ctx.fillStyle = `rgba(${196 + rnd() * 18 | 0},${210 + rnd() * 14 | 0},${158 + rnd() * 20 | 0},0.20)`;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = "rgba(150,156,116,0.14)"; ctx.lineWidth = 1;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    /* 畦の筋も引いてみたが、罫線の入った紙のようになって地形より目立った。
       区画の縁だけにとどめる。 */
    ctx.restore();
  }

  道を描く(ctx);                       // 街道は地の上、地物の下
  /* 地の手触りを一段（GDD 8.1）。

     草の房、土の覗き、河原の石。地の絵は戦の初めに一度焼くだけで、測ると五ミリ秒。
     十倍描き込んでも一度きり五十ミリ秒であるから、毎こまの重さには響かない。
     （解像度は上げない――地の画布は既に十九MB、城攻めなら四十六MBある。） */
  {
    const r2 = 種乱数(19960217);
    const 房 = Math.round((FIELD.w * FIELD.h) / 5200);
    for (let i = 0; i < 房; i++) {
      const x = r2() * FIELD.w, y = r2() * FIELD.h;
      const h = 2.4 + r2() * 3.4;
      ctx.strokeStyle = `rgba(${132 + r2() * 26 | 0},${150 + r2() * 24 | 0},${96 + r2() * 24 | 0},0.5)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + (r2() - 0.5) * 2.4, y - h);
      ctx.moveTo(x + 1.6, y); ctx.lineTo(x + 1.6 + (r2() - 0.5) * 2.4, y - h * 0.8);
      ctx.stroke();
    }
    // 土の覗き。踏み荒らされる前から、野には土の見えるところがある
    for (let i = 0; i < Math.round(房 / 22); i++) {
      const x = r2() * FIELD.w, y = r2() * FIELD.h;
      ctx.fillStyle = `rgba(178,164,128,${(0.10 + r2() * 0.10).toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(x, y, 6 + r2() * 14, 4 + r2() * 8, r2() * 3, 0, 7); ctx.fill();
    }
    // 石ころ。川の岸に多い
    for (let i = 0; i < Math.round(房 / 26); i++) {
      const x = r2() * FIELD.w;
      const y = hasRiver() && r2() < 0.6
        ? (r2() < 0.5 ? RIVER.top + riverShift(x) - 6 - r2() * 26 : RIVER.bot + riverShift(x) + 6 + r2() * 26)
        : r2() * FIELD.h;
      ctx.fillStyle = `rgba(${150 + r2() * 26 | 0},${146 + r2() * 20 | 0},${128 + r2() * 20 | 0},0.55)`;
      ctx.beginPath(); ctx.ellipse(x, y, 1.4 + r2() * 1.8, 1 + r2() * 1.2, r2() * 3, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(96,92,78,0.22)";
      ctx.beginPath(); ctx.ellipse(x + 1, y + 1, 1.4 + r2() * 1.2, 0.9, 0, 0, 7); ctx.fill();
    }
  }
  for (const v of VILLAGES) 集落を描く(ctx, v);
  for (const m of MARSH) 湿地を描く(ctx, m);
  for (const m of MOUNTAINS) 山を描く(ctx, m);
  for (const h of HILLS) 丘を描く(ctx, h);
  for (const f of WOODS) 木立を描く(ctx, f, false, 22, "林");
  for (const f of FORESTS) 木立を描く(ctx, f, true, 48, "森");
  if (hasRiver()) 川を描く(ctx);
  /* 湖と海（戦場の型の広い水。battle/kata.js）は帯を重ねて表す。帯ごとに岸と水を塗ると、
     後の帯の岸が先の帯の水の上に砂の筋として出るので、岸を皆塗ってから水を塗る。
     流れの明るみは引かない（湖も海も流れない） */
  const 広い水 = RIVERS.filter((r) => r.湖);
  for (const r of 広い水) 川筋を描く(ctx, r, "岸");
  for (const r of 広い水) 川筋を描く(ctx, r, "水");
  for (const r of RIVERS) if (!r.湖) 川筋を描く(ctx, r);
}


/* ==========================================================================
   城郭図（GDD 9.3）

   これまでは、石垣も櫓も一色の四角だった。破れかけの門と堅い門の見分けは
   下に引いた細い帯だけで、どこを衝いているのかが読み取りにくい。

   野の地形と同じ筋で組む。本物の三次元にはせず、光を左上から当て、影を右下へ
   落とし、面ごとに濃淡を分ける。城郭図も戦のはじめに一度だけ焼く帳なので、
   描き込みを増やしても合戦は重くならない。

   当たり判定に使う形（castleMap の l.hw・l.hh・t・gates）には一切触れない。
   見えるものと当たるものが食い違ってはならない。 */

/* 城の中の普請を描く（GDD 9.3）。

   御殿は入母屋の大屋根、蔵は白壁に置屋根、馬屋は低く長い板葺き、井戸は屋形をかけた
   小さな丸。いずれも左上からの光で、右下へ影を落とす（野と城で光を揃える）。 */
function 普請を描く(ctx, f) {
  const { x, y, w, h, kind } = f;
  // 寸法の取れぬ普請は描かない（古い記録の図など）
  if (!Number.isFinite(x) || !Number.isFinite(y) || !(w > 2) || !(h > 2)) return;
  /* 屋根は、棟を境に二つの面で見せる。左上から光が差し、手前の面が明るい。
     瓦の筋を入れると、真上から見ても「屋根」と読める。 */
  const 屋根 = (ox, oy, ow, oh, 色, 影色) => {
    ctx.fillStyle = "rgba(74,72,62,0.24)";
    ctx.fillRect(ox - ow / 2 + 影.x * 0.5, oy - oh / 2 + 影.y * 0.5, ow, oh);
    const 上 = ctx.createLinearGradient(0, oy - oh / 2, 0, oy);
    上.addColorStop(0, 影色); 上.addColorStop(1, 色);
    ctx.fillStyle = 上;
    ctx.fillRect(ox - ow / 2, oy - oh / 2, ow, oh / 2);
    const 下 = ctx.createLinearGradient(0, oy, 0, oy + oh / 2);
    下.addColorStop(0, 色); 下.addColorStop(1, 影色);
    ctx.fillStyle = 下;
    ctx.fillRect(ox - ow / 2, oy, ow, oh / 2);
    // 棟
    ctx.fillStyle = "rgba(238,238,232,0.35)";
    ctx.fillRect(ox - ow / 2 + 1, oy - 1.4, ow - 2, 2.8);
    // 瓦の筋
    ctx.strokeStyle = "rgba(34,36,40,0.22)"; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = ow * 0.1; i < ow; i += Math.max(6, ow / 14)) {
      ctx.moveTo(ox - ow / 2 + i, oy - oh / 2 + 1); ctx.lineTo(ox - ow / 2 + i, oy + oh / 2 - 1);
    }
    ctx.stroke();
    ctx.strokeStyle = "rgba(40,42,48,0.55)"; ctx.lineWidth = 1;
    ctx.strokeRect(ox - ow / 2 + 0.5, oy - oh / 2 + 0.5, ow - 1, oh - 1);
  };
  if (kind === "井戸") {
    ctx.fillStyle = "rgba(74,72,62,0.26)";
    ctx.beginPath(); ctx.arc(x + 影.x * 0.4, y + 影.y * 0.4, w * 0.5, 0, 7); ctx.fill();
    ctx.fillStyle = "#9A9280";
    ctx.beginPath(); ctx.arc(x, y, w * 0.5, 0, 7); ctx.fill();
    ctx.fillStyle = "#2C3038";
    ctx.beginPath(); ctx.arc(x, y, w * 0.28, 0, 7); ctx.fill();
    ctx.strokeStyle = "#6B5334"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - w * 0.5, y - w * 0.5); ctx.lineTo(x + w * 0.5, y - w * 0.5); ctx.stroke();
    return;
  }
  if (kind === "御殿") {
    屋根(x, y, w, h, "#7C838F", "#525A66");
    // 大棟と、正面の向拝
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(x - w / 2 + 2, y - h / 2 + 2, w - 4, 3);
    ctx.fillStyle = "rgba(38,40,46,0.55)";
    ctx.fillRect(x - w / 2 + 4, y - 2, w - 8, 3);
    屋根(x, y + h * 0.52, w * 0.34, h * 0.3, "#868E9A", "#5B6370");
    return;
  }
  if (kind === "蔵") {
    // 白壁の上に置屋根。蔵は白く見えるのが常である
    ctx.fillStyle = "rgba(74,72,62,0.24)";
    ctx.fillRect(x - w / 2 + 影.x * 0.4, y - h / 2 + 影.y * 0.4, w, h);
    ctx.fillStyle = "#E4DFCF"; ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = "#CFC8B4"; ctx.fillRect(x - w / 2, y + h * 0.18, w, h * 0.32);
    屋根(x, y - h * 0.28, w * 1.1, h * 0.5, "#6E7783", "#4B525C");
    return;
  }
  // 馬屋。低く長い板葺き
  屋根(x, y, w, h, "#9C8560", "#6B5940");
  ctx.strokeStyle = "rgba(60,48,32,0.45)"; ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const ix = x - w / 2 + (w / 5) * i;
    ctx.beginPath(); ctx.moveTo(ix, y - h / 2); ctx.lineTo(ix, y + h / 2); ctx.stroke();
  }
}

// 石垣。天端を明るく、根元を暗く。石の目地を刻み、影を落とす。
function 石垣を描く(ctx, x, y, w, h, t) {
  if (w <= 0 || h <= 0) return;
  const 横 = w >= h;
  ctx.fillStyle = "rgba(74,72,62,0.30)";                      // 落ちる影
  ctx.fillRect(x + 影.x * 0.55, y + 影.y * 0.55, w, h);
  const g = 横
    ? ctx.createLinearGradient(0, y, 0, y + h)
    : ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0.00, "#C6BFA9");                            // 天端（光の側）
  g.addColorStop(0.42, "#ADA593");
  g.addColorStop(1.00, "#8B8474");                            // 根元（陰の側）
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);

  // 石の目地。横に段を刻み、段ごとに縦目地をずらす
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = "rgba(96,92,80,0.34)"; ctx.lineWidth = 0.8;
  /* 石の割り。はじめは細かく刻んだが、城壁は厚みが十歩ほどしかないので、
     縦目地が詰まって梯子のように見えた。石は長手に寝かせ、目地は粗く取る。 */
  const 段 = (横 ? h : w) < 9 ? 2 : 3;
  const 石 = Math.max(11, t * 2.4);
  for (let k = 1; k < 段; k++) {
    const p = (横 ? h : w) * (k / 段);
    ctx.beginPath();
    if (横) { ctx.moveTo(x, y + p); ctx.lineTo(x + w, y + p); }
    else { ctx.moveTo(x + p, y); ctx.lineTo(x + p, y + h); }
    ctx.stroke();
  }
  for (let k = 0; k < 段; k++) {
    const ずれ = (k % 2) * 石 * 0.5;
    for (let u = ずれ; u < (横 ? w : h); u += 石) {
      const p0 = (横 ? h : w) * (k / 段), p1 = (横 ? h : w) * ((k + 1) / 段);
      ctx.beginPath();
      if (横) { ctx.moveTo(x + u, y + p0); ctx.lineTo(x + u, y + p1); }
      else { ctx.moveTo(x + p0, y + u); ctx.lineTo(x + p1, y + u); }
      ctx.stroke();
    }
  }
  ctx.restore();
  // 天端の照り
  ctx.fillStyle = "rgba(255,255,255,0.30)";
  if (横) ctx.fillRect(x, y, w, 1.6); else ctx.fillRect(x, y, 1.6, h);
  ctx.strokeStyle = "rgba(72,68,58,0.5)"; ctx.lineWidth = 0.9;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  /* 狭間。矢と鉄砲を撃つ穴。
     壁が薄いうちは点が並ぶだけで、かえって煩い。厚みのある壁にだけ開ける。 */
  if (t >= 9) {
    ctx.fillStyle = "rgba(48,46,40,0.58)";
    const 間 = t * 3.4;
    if (横) { for (let u = 間 * 0.5; u < w - 4; u += 間) ctx.fillRect(x + u, y + h * 0.30, 1.8, h * 0.28); }
    else { for (let u = 間 * 0.5; u < h - 4; u += 間) ctx.fillRect(x + w * 0.30, y + u, w * 0.28, 1.8); }
  }
}

/* 門。二枚の扉に板と乳金物を打ち、上に門櫓の屋根を載せる。
   壊れ具合は扉そのものの色に出す。細い帯を読むより早い。 */
function 門を描く(ctx, gp, 横, w, t, 割) {
  const 厚 = t + 4;
  const x = gp.x - (横 ? w / 2 : 厚 / 2), y = gp.y - (横 ? 厚 / 2 : w / 2);
  const bw = 横 ? w : 厚, bh = 横 ? 厚 : w;
  ctx.fillStyle = "rgba(60,50,38,0.34)";
  ctx.fillRect(x + 影.x * 0.5, y + 影.y * 0.5, bw, bh);
  // 傷むほど黒ずむ
  ctx.fillStyle = 混("#4A3524", "#8C6A45", Math.max(0, Math.min(1, 割)));
  ctx.fillRect(x, y, bw, bh);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, bw, bh); ctx.clip();
  // 板目
  ctx.strokeStyle = "rgba(38,28,18,0.45)"; ctx.lineWidth = 1;
  for (let u = 6; u < (横 ? bw : bh); u += 6) {
    ctx.beginPath();
    if (横) { ctx.moveTo(x + u, y); ctx.lineTo(x + u, y + bh); }
    else { ctx.moveTo(x, y + u); ctx.lineTo(x + bw, y + u); }
    ctx.stroke();
  }
  // 乳金物
  ctx.fillStyle = "rgba(226,214,182,0.55)";
  for (let u = 8; u < (横 ? bw : bh); u += 13) {
    for (const v of [0.32, 0.68]) {
      const px2 = 横 ? x + u : x + bw * v, py2 = 横 ? y + bh * v : y + u;
      ctx.beginPath(); ctx.arc(px2, py2, 1.3, 0, 7); ctx.fill();
    }
  }
  // 中央の合わせ目（二枚扉）
  ctx.strokeStyle = "rgba(24,18,12,0.7)"; ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (横) { ctx.moveTo(gp.x, y); ctx.lineTo(gp.x, y + bh); }
  else { ctx.moveTo(x, gp.y); ctx.lineTo(x + bw, gp.y); }
  ctx.stroke();
  ctx.restore();
  // 冠木（門の上に渡す横木）
  ctx.fillStyle = "#6B5136";
  if (横) ctx.fillRect(x - 3, y - 2.5, bw + 6, 2.8); else ctx.fillRect(x - 2.5, y - 3, 2.8, bh + 6);
  ctx.strokeStyle = "rgba(40,30,20,0.6)"; ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
}

/* 櫓。石垣の上に建つ。土台と白壁と屋根を、少しずつ上へずらして重ねる。
   ずらすことで、平らな四角が「建っているもの」に見える。 */
function 櫓を描く(ctx, f) {
  const r = f.r, 高 = r * 0.55;
  ctx.fillStyle = "rgba(70,66,56,0.34)";                      // 落ちる影
  ctx.fillRect(f.x - r + 影.x * 0.8, f.y - r + 影.y * 0.8, r * 2, r * 2);
  // 石の土台
  ctx.fillStyle = "#9C9483";
  ctx.fillRect(f.x - r, f.y - r, r * 2, r * 2);
  ctx.strokeStyle = "rgba(66,62,54,0.6)"; ctx.lineWidth = 1;
  ctx.strokeRect(f.x - r, f.y - r, r * 2, r * 2);
  // 白漆喰の壁。土台より一回り小さく、上へずらす
  const w2 = r * 1.5;
  ctx.fillStyle = "rgba(60,56,48,0.28)";
  ctx.fillRect(f.x - w2 / 2 + 2, f.y - 高 - w2 / 2 + 2, w2, w2);
  const g = ctx.createLinearGradient(f.x - w2 / 2, 0, f.x + w2 / 2, 0);
  g.addColorStop(0, "#EDE7D8"); g.addColorStop(1, "#C3BBA8");
  ctx.fillStyle = g;
  ctx.fillRect(f.x - w2 / 2, f.y - 高 - w2 / 2, w2, w2);
  // 窓（矢狭間）
  ctx.fillStyle = "rgba(46,42,36,0.75)";
  const n = Math.max(2, Math.round(w2 / 7));
  for (let k = 0; k < n; k++) {
    ctx.fillRect(f.x - w2 / 2 + 3 + k * (w2 - 6) / n, f.y - 高 - w2 * 0.16, 2.2, w2 * 0.26);
  }
  // 屋根。四方へ流れる寄棟。稜線を入れて立体に見せる
  const rw = r * 1.9;
  ctx.fillStyle = "#6E6A5E";
  ctx.beginPath();
  ctx.moveTo(f.x - rw / 2, f.y - 高 - w2 / 2 + 1);
  ctx.lineTo(f.x + rw / 2, f.y - 高 - w2 / 2 + 1);
  ctx.lineTo(f.x + rw * 0.22, f.y - 高 - w2 / 2 - rw * 0.30);
  ctx.lineTo(f.x - rw * 0.22, f.y - 高 - w2 / 2 - rw * 0.30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#87826F";                                  // 光の当たる流れ
  ctx.beginPath();
  ctx.moveTo(f.x - rw / 2, f.y - 高 - w2 / 2 + 1);
  ctx.lineTo(f.x - rw * 0.22, f.y - 高 - w2 / 2 - rw * 0.30);
  ctx.lineTo(f.x, f.y - 高 - w2 / 2 - rw * 0.30);
  ctx.lineTo(f.x, f.y - 高 - w2 / 2 + 1);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(48,44,38,0.65)"; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(f.x - rw * 0.22, f.y - 高 - w2 / 2 - rw * 0.30);
  ctx.lineTo(f.x + rw * 0.22, f.y - 高 - w2 / 2 - rw * 0.30);
  ctx.stroke();
}

export function drawCastleTerrain(ctx, m, 画k) {
  const t = m.t, cx = m.cx, cy = m.cy;
  const k = 画k || 1;
  /* 地を新しい筆で焼く（GDD 8.11）。

     焼くのは地だけである。石垣・門・櫓・天守は戦の間に破れたり燃えたりする
     ので、これまでどおり下に続く描きに任せる。新しい地は曲輪の段と堀を
     高さの場として持つから、石垣の根に落ちる影がそのまま段差の影になる。 */
  const 新 = 新絵か({ map: m });
  if (新) {
    /* 地は二百二十万画素で焼いて引き伸ばす。画素ごとに塗る筆は、
       画布を大きくしたぶんだけ時を食う（九百万画素なら五秒）。
       地の細かさは引き伸ばしても分からぬが、石垣や天守の線は分かる。
       だから地だけ小さく焼き、立つものはこの画布の寸法で描く。 */
    const 地k = Math.min(k, Math.sqrt(新絵の画布上限 / Math.max(1, FIELD.w * FIELD.h)));
    const W = Math.max(1, Math.round(FIELD.w * k)), H2 = Math.max(1, Math.round(FIELD.h * k));
    if (地k < k * 0.98 && typeof document !== "undefined") {
      const n = document.createElement("canvas");
      n.width = Math.max(1, Math.round(FIELD.w * 地k)); n.height = Math.max(1, Math.round(FIELD.h * 地k));
      新絵の城の地(n.getContext("2d"), m, 地k);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = true;
      if ("imageSmoothingQuality" in ctx) ctx.imageSmoothingQuality = "high";
      ctx.drawImage(n, 0, 0, W, H2);
    } else 新絵の城の地(ctx, m, k);
    ctx.setTransform(k, 0, 0, k, 0, 0);
  } else { ctx.setTransform(k, 0, 0, k, 0, 0); 旧の城の地(ctx, m, t, cx, cy); }
  城の立つものを描く(ctx, m, t, cx, cy, 新);
}

/* 今までの城の地。棚に sengoku:旧絵 を置いたときのための控えである。 */
function 旧の城の地(ctx, m, t, cx, cy) {
  ctx.fillStyle = "#CBD8AC"; ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  // 城の外は田畑。野の図と同じ地にする
  const rnd0 = 種乱数(777 + Math.round(FIELD.w));
  for (let i = 0; i < Math.round((FIELD.w * FIELD.h) / 46000); i++) {
    const x = rnd0() * FIELD.w, y = rnd0() * FIELD.h;
    const w = 52 + rnd0() * 86, h = 34 + rnd0() * 52;
    ctx.save(); ctx.translate(x, y); ctx.rotate((rnd0() - 0.5) * 0.5);
    ctx.fillStyle = `rgba(${196 + rnd0() * 18 | 0},${210 + rnd0() * 14 | 0},${158 + rnd0() * 20 | 0},0.18)`;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = "rgba(150,156,116,0.12)"; ctx.lineWidth = 1;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }

  const o = m.layers[0], band = m.moat.band;
  const tone4 = ["#C6D2A8", "#C0CDA0", "#BACA98", "#B4C592"];

  /* 堀。野の川と同じ手で深さを出す。岸の砂、浅い縁、深いところ。 */
  const ob = o.masu + t + 8;
  const 堀外 = { x: cx - o.hw - t - ob - band, y: cy - o.hh - t - ob - band,
    w: (o.hw + t + ob + band) * 2, h: (o.hh + t + ob + band) * 2 };
  const 堀内 = { x: cx - o.hw - t - ob, y: cy - o.hh - t - ob,
    w: (o.hw + t + ob) * 2, h: (o.hh + t + ob) * 2 };
  /* 峰の坂（GDD 9.3）。山城の外は斜面である。等高線を回して、登ることを示す。
     平城には坂がない。城下がそのまま門の前まで続く。 */
  if (m.坂 > 0) {
    const 段 = m.坂 >= 1 ? 6 : 3;
    for (let i = 段; i >= 1; i--) {
      const e = i * (m.坂 >= 1 ? 108 : 74);
      ctx.fillStyle = m.坂 >= 1
        ? `rgba(150,166,110,${0.10 + (段 - i) * 0.05})`
        : `rgba(160,174,120,${0.07 + (段 - i) * 0.035})`;
      ctx.fillRect(堀外.x - band - e, 堀外.y - band - e,
        堀外.w + (band + e) * 2, 堀外.h + (band + e) * 2);
      ctx.strokeStyle = "rgba(110,126,80,0.26)"; ctx.lineWidth = 1.2;
      ctx.strokeRect(堀外.x - band - e, 堀外.y - band - e,
        堀外.w + (band + e) * 2, 堀外.h + (band + e) * 2);
    }
    ctx.font = "14px 'Hiragino Mincho ProN',serif";
    ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 3;
    const 名 = m.坂 >= 1 ? "峰の坂" : "緩い坂";
    ctx.strokeText(名, 堀外.x - band - 60, 堀外.y - band - 20);
    ctx.fillStyle = "rgba(74,92,56,0.95)";
    ctx.fillText(名, 堀外.x - band - 60, 堀外.y - band - 20);
  }
  if (m.moat.空堀) {
    /* 空堀。水は無く、切岸を掘り下げただけの溝である。
       山城の堀はたいていこれで、水を張る術がない。 */
    ctx.fillStyle = "#B7A98A";
    ctx.fillRect(堀外.x, 堀外.y, 堀外.w, 堀外.h);
    ctx.fillStyle = "#9A8C6E";
    ctx.fillRect(堀外.x + band * 0.3, 堀外.y + band * 0.3, 堀外.w - band * 0.6, 堀外.h - band * 0.6);
    ctx.strokeStyle = "rgba(90,80,58,0.5)"; ctx.lineWidth = 1;
    ctx.strokeRect(堀外.x + 0.5, 堀外.y + 0.5, 堀外.w - 1, 堀外.h - 1);
  } else {
    ctx.fillStyle = "#C9C3A4";                                 // 岸の砂
    ctx.fillRect(堀外.x - 5, 堀外.y - 5, 堀外.w + 10, 堀外.h + 10);
    ctx.fillStyle = "#9FC0CE"; ctx.fillRect(堀外.x, 堀外.y, 堀外.w, 堀外.h);
    ctx.fillStyle = "#7FA9BE";
    ctx.fillRect(堀外.x + band * 0.24, 堀外.y + band * 0.24, 堀外.w - band * 0.48, 堀外.h - band * 0.48);
    ctx.fillStyle = "#6B97AF";
    ctx.fillRect(堀外.x + band * 0.42, 堀外.y + band * 0.42, 堀外.w - band * 0.84, 堀外.h - band * 0.84);
    // 水面の照り
    ctx.strokeStyle = "rgba(255,255,255,0.24)"; ctx.lineWidth = 1;
    for (const k of [0.32, 0.62]) {
      ctx.strokeRect(堀外.x + band * k, 堀外.y + band * k, 堀外.w - band * k * 2, 堀外.h - band * k * 2);
    }
  }
  ctx.fillStyle = "#CBD8AC"; ctx.fillRect(堀内.x, 堀内.y, 堀内.w, 堀内.h);
}

/* 門と施設の傷み帯。毎刻変わるので、焼いた画布には入れず、その場で描く。 */
function 門の傷みを一つ描く(ctx, m, g, 揚) {
  const l = 門の輪(m, g);
  if (!l) return;
  const a = axisOf(l, g);
  const along = a.along === "x";
  const bp = fromUV(m, a, g.off, a.half + m.t + 11);
  if (揚) { ctx.save(); ctx.translate(...揚(bp.x, bp.y)); 門の傷みを一つ描く(ctx, m, g, null); ctx.restore(); return; }
  if (a.斜) {                                          // 折れ線の縄張りの門。塀の向きに合わせて回す
    const r = g.hp / g.max, 向 = Math.atan2(a.uy, a.ux);
    ctx.save(); ctx.translate(bp.x, bp.y); ctx.rotate(向 - Math.round(向 / Math.PI) * Math.PI);
    ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.fillRect(-g.w / 2, -2, g.w, 4);
    ctx.fillStyle = r > 0.5 ? "#5C8C4A" : r > 0.22 ? "#C89A3A" : "#B0483C"; ctx.fillRect(-g.w / 2, -2, g.w * r, 4);
    ctx.restore(); return;
  }
  const r = g.hp / g.max;
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  if (along) ctx.fillRect(bp.x - g.w / 2, bp.y - 2, g.w, 4); else ctx.fillRect(bp.x - 2, bp.y - g.w / 2, 4, g.w);
  ctx.fillStyle = r > 0.5 ? "#5C8C4A" : r > 0.22 ? "#C89A3A" : "#B0483C";
  if (along) ctx.fillRect(bp.x - g.w / 2, bp.y - 2, g.w * r, 4); else ctx.fillRect(bp.x - 2, bp.y - g.w / 2, 4, g.w * r);
}
function 施設の傷みを一つ描く(ctx, f, 揚) {
  if (揚) { ctx.save(); ctx.translate(...揚(f.x, f.y)); 施設の傷みを一つ描く(ctx, f, null); ctx.restore(); return; }
  ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillRect(f.x - f.r, f.y + f.r + 2, f.r * 2, 3);
  ctx.fillStyle = f.hp / f.max > 0.5 ? "#5C8C4A" : f.hp / f.max > 0.25 ? "#C89A3A" : "#B0483C";
  ctx.fillRect(f.x - f.r, f.y + f.r + 2, f.r * 2 * (f.hp / f.max), 3);
}
/* 斜めの城の押し合いの帯。門の札の下と施設の足元に、画面の点で短く付ける。
   画面で(x, y, fn) … 盤の所を持ち上げて、画面に向けて立てた筆で fn を呼ぶ */
function 城の帯を描く(m, 画面で, ctx) {
  const 帯 = (w, r) => {
    ctx.fillStyle = "rgba(20,18,14,0.55)"; ctx.fillRect(-w / 2 - 1, -1, w + 2, 6);
    ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillRect(-w / 2, 0, w, 4);
    ctx.fillStyle = r > 0.5 ? "#5C8C4A" : r > 0.22 ? "#C89A3A" : "#B0483C";
    ctx.fillRect(-w / 2, 0, w * r, 4);
  };
  for (const l of [...m.layers, ...(m.出城 && !m.出城.落ちた ? [m.出城] : [])]) for (const g of l.gates) {
    if (g.broken) continue;
    const a = axisOf(l, g), lp = fromUV(m, a, g.off, a.half + m.t + g.masu + (l.出城 ? l.堀 : 0) + 18);
    画面で(lp.x, lp.y + 4, () => { ctx.translate(0, 7); 帯(40, Math.max(0, g.hp / g.max)); });
  }
  for (const f of m.fac) if (f.hp > 0 && f.max) 画面で(f.x, f.y + f.r, () => { ctx.translate(0, 4); 帯(26, f.hp / f.max); });
}
/* 城の傷みを、焼いた画布の上に重ねる。これだけは毎コマ描く（十数回の塗りで済む）。 */
// 揚 … 斜めの眺めで、地の高さぶん持ち上げるずれ（naname.js 揚げ）
export function 城の傷みを描く(ctx, m, 揚) {
  for (const l of m.layers) for (const g of l.gates) { if (!g.broken) 門の傷みを一つ描く(ctx, m, g, 揚); }
  if (m.出城 && !m.出城.落ちた) for (const g of m.出城.gates) { if (!g.broken) 門の傷みを一つ描く(ctx, m, g, 揚); }
  for (const f of m.fac) { if (f.hp > 0 && f.max) 施設の傷みを一つ描く(ctx, f, 揚); }
}

/* 城に立つものだけを、透けた画布へ描く（GDD 8.11）。

   これを分けたのは重さのためである。門の傷みが変わるたびに城の絵を
   描き直していたが、そこには画素ごとに塗る地まで含まれていたので、
   攻めている間じゅう一.五秒の焼きが繰り返されていた――遊ぶ側には
   「城攻めになると固まる」としか見えない。
   地は一度焼けば動かぬもの、立つものは戦のあいだ変わるもの。別の画布に住まわせる。 */
/* 立体 … 斜めの眺めのとき。門・櫓・普請は tachimono.js が立てて描くので、ここでは描かない */
/* 区 … 広い盤のとき、画布は城山を囲む矩形だけ（castleMap.js の m.区）。原点をずらして描く */
export function drawCastleBuildings(ctx, m, 画k, 立体0, 区) {
  const k = 画k || 1, 立体 = 立体0 && !m.折;           // 折れ線の縄張りの城は、斜めの眺めでも塀と門を平らに描く（tachimono.js 城の物を集める は立てない）
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, Math.ceil((区 ? 区.w : FIELD.w) * k) + 2, Math.ceil((区 ? 区.h : FIELD.h) * k) + 2);
  ctx.setTransform(k, 0, 0, k, 区 ? -区.x0 * k : 0, 区 ? -区.y0 * k : 0);
  札を控える(地の札.城);                       // 曲輪・門・堀の名は焼かずに控え、描くたびに立てる
  try { 城の立つものを描く(ctx, m, m.t, m.cx, m.cy, true, 立体); } finally { 札を控え止める(); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/* 付城（castleMap.js 付城を据える）。真上の眺めで毎コマ描く（城の画布は城山の区だけ
   なので、城山の外の付城はそこに焼けない）。柵の杭を並べ、井楼を立て、陣幕を張る */
export function 付城を描く(ctx, m) {
  if (!m || !m.付城) return;
  for (const f of m.付城) {
    ctx.fillStyle = "rgba(186,170,128,0.35)";                        // 踏み固めた陣の地
    ctx.fillRect(f.x - f.hw, f.y - f.hh, f.hw * 2, f.hh * 2);
    for (const { r: [a0, b0, a1, b1] } of 付城の柵(f)) {
      if (a1 - a0 < 1 || b1 - b0 < 1) continue;
      ctx.fillStyle = "rgba(60,48,30,0.3)"; ctx.fillRect(a0 + 2, b0 + 3, a1 - a0, b1 - b0);
      ctx.fillStyle = "#6A5236";
      const 横 = a1 - a0 >= b1 - b0, L = 横 ? a1 - a0 : b1 - b0;
      for (let u = 1; u < L; u += 4.2) {
        if (横) ctx.fillRect(a0 + u, b0, 2, b1 - b0); else ctx.fillRect(a0, b0 + u, a1 - a0, 2);
      }
    }
    // 陣幕。白地に一筋、陣の奥に張る
    ctx.fillStyle = "rgba(236,232,220,0.9)"; ctx.fillRect(f.x - f.hw * 0.6, f.y + f.hh * 0.45, f.hw * 1.2, 4);
    ctx.fillStyle = "rgba(48,44,40,0.8)"; ctx.fillRect(f.x - f.hw * 0.6, f.y + f.hh * 0.45 + 1.5, f.hw * 1.2, 1);
    // 井楼。丸太を組んだ物見の櫓
    const ix = f.x + f.hw * 0.55, iy = f.y - f.hh * 0.45, ir = 9;
    ctx.fillStyle = "rgba(60,48,30,0.35)"; ctx.fillRect(ix - ir + 影.x * 0.8, iy - ir + 影.y * 0.8, ir * 2, ir * 2);
    ctx.fillStyle = "#8A6C46"; ctx.fillRect(ix - ir, iy - ir, ir * 2, ir * 2);
    ctx.strokeStyle = "rgba(58,40,22,0.85)"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(ix - ir, iy - ir); ctx.lineTo(ix + ir, iy + ir); ctx.moveTo(ix + ir, iy - ir); ctx.lineTo(ix - ir, iy + ir); ctx.stroke();
    ctx.strokeRect(ix - ir, iy - ir, ir * 2, ir * 2);
  }
}

/* 出城（castleMap.js 出城を組む）。土塁の天端に板塀を回し、前に門を構える。
   真上の眺めでは、土の帯に杭を並べて塀とする。斜めの眺めでは塀と門は立てて描く
   （tachimono.js）ので、ここでは名札と、破れた門の瓦礫と、焼け跡だけを置く */
function 出城を描く(ctx, m, t, 新, 立体) {
  const 出 = m.出城;
  if (!出) return;
  const X = m.cx + 出.ox, Y = m.cy + 出.oy, 門 = 出.gates[0];
  if (!新) {                                       // 新しい地は台と空堀を画素で焼いてある
    ctx.fillStyle = "rgba(150,132,96,0.55)";
    ctx.fillRect(X - 出.hw - t - 出.堀, Y - 出.hh - t - 出.堀, (出.hw + t + 出.堀) * 2, (出.hh + t + 出.堀) * 2);
    ctx.fillStyle = "#C9BE98"; ctx.fillRect(X - 出.hw - t, Y - 出.hh - t, (出.hw + t) * 2, (出.hh + t) * 2);
  }
  if (!立体) {
    for (const { r: [a0, b0, a1, b1] } of 出城の塀(m)) {
      ctx.fillStyle = "rgba(60,48,30,0.32)"; ctx.fillRect(a0 + 影.x * 0.35, b0 + 影.y * 0.35, a1 - a0, b1 - b0);
      ctx.fillStyle = "#A28E66"; ctx.fillRect(a0, b0, a1 - a0, b1 - b0);          // 土塁の天端
      ctx.fillStyle = "#5C4832";                                                    // 板塀の杭
      const 横 = a1 - a0 >= b1 - b0, L = 横 ? a1 - a0 : b1 - b0;
      for (let u = 1.5; u < L - 1; u += 3.6) {
        if (横) ctx.fillRect(a0 + u, (b0 + b1) / 2 - 1.4, 1.5, 2.8);
        else ctx.fillRect((a0 + a1) / 2 - 1.4, b0 + u, 2.8, 1.5);
      }
    }
    if (!門.broken) 門を描く(ctx, gatePos(m, 出, 門), true, 門.w, t, 門.hp / 門.max);
  }
  if (門.broken) {
    const a = axisOf(出, 門);
    for (let k = 0; k < 10; k++) {
      const q = fromUV(m, a, 門.off + ((k * 17) % 27) - 13, a.half + t * 0.5 + Math.floor(k / 3) * 5);
      ctx.fillStyle = k % 4 === 0 ? "rgba(70,58,46,0.55)" : "rgba(130,108,80,0.62)";
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(k * 1.1); ctx.fillRect(-3.5, -2.5, 7, 5); ctx.restore();
    }
  }
  if (出.落ちた && !出.捨てた) {                     // 落ちた出城は焼かれる。焦げ跡を残す
    ctx.fillStyle = "rgba(48,38,30,0.22)";
    ctx.fillRect(X - 出.hw, Y - 出.hh, 出.hw * 2, 出.hh * 2);
  }
  if (!新 && !門.broken) 門の傷みを一つ描く(ctx, m, 門);
  ctx.font = "15px 'Hiragino Mincho ProN',serif";
  ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 3;
  ctx.fillStyle = "rgba(62,64,50,0.9)";
  地の字(ctx, 出.name, X - 出.hw + 10, Y - 出.hh + 22, true);
}

/* 城に立つもの ── 石垣・門・櫓・天守と、堀を渡る土橋。
   戦の間に破れたり燃えたりして形が変わるので、地とは分けて描く。 */
/* 折れ線の縄張りの城（battle/nawabari.js）の、塀と門と枡形。四角の城と同じ筆を、塀は輪郭の辺に、門は門の軸に合わせて回して使う。
   堀と土橋は地の絵（jitsu/hira.js）の側にある。支度の数秒と、遠近のある眺めを描けない機器だけで使う絵 */
const 回して描く = (ctx, x, y, 向, fn) => { ctx.save(); ctx.translate(x, y); ctx.rotate(向); fn(); ctx.restore(); };
function 折れ線の囲いを描く(ctx, m, t) {
  for (const l of m.layers) {
    const 門ら = l.gates.map((g) => { const a = axisOf(l, g), p = fromUV(m, a, g.off, a.half); return { g, a, x: p.x - m.cx, y: p.y - m.cy }; });
    for (const e of l.形.辺) 回して描く(ctx, m.cx + e.ax, m.cy + e.ay, Math.atan2(e.uy, e.ux), () => {
      const 口ら = 門ら.map(({ g, a, x, y }) => ({ s: (x - e.ax) * e.ux + (y - e.ay) * e.uy, 外れ: Math.abs((x - e.ax) * e.nx + (y - e.ay) * e.ny), 合: e.nx * a.vx + e.ny * a.vy, 半: g.w / 2 + (g.broken ? 10 : 0) })).filter((q) => q.外れ < 3 && q.合 > 0.9 && q.s > 0 && q.s < e.L).sort((p, q) => p.s - q.s);
      let 今 = -t * 0.4; const 塀 = (a, b) => { if (b - a > 1) 石垣を描く(ctx, a, -t, b - a, t, t); };      // 端を少し伸ばして、角の隙間を埋める
      for (const q of 口ら) { 塀(今, q.s - q.半); 今 = q.s + q.半; } 塀(今, e.L + t * 0.4);
    });
    for (const { g, a } of 門ら) {
      if (g.broken) { for (let k = 0; k < 14; k++) { const q = fromUV(m, a, g.off + ((k * 17) % 27) - 13, a.half + t + 4 + Math.floor(k / 3) * (g.masu / 3.2)); ctx.fillStyle = k % 4 === 0 ? "rgba(70,58,46,0.55)" : "rgba(154,145,126,0.62)"; 回して描く(ctx, q.x, q.y, k * 1.1, () => ctx.fillRect(-3.5, -2.5, 7, 5)); } continue; }
      const p = gatePos(m, l, g), 向 = Math.atan2(a.uy, a.ux), 返 = Math.abs(向) > Math.PI / 2 ? Math.PI : 0;      // 門の絵の上下を、画面の上下に合わせる
      回して描く(ctx, p.x, p.y, 向 + 返, () => 門を描く(ctx, { x: 0, y: 0 }, true, g.w, t, g.hp / g.max));
      ctx.save(); ctx.transform(a.ux, a.uy, a.vx, a.vy, m.cx + a.ox, m.cy + a.oy);                                // u（塀に沿う）が横、v（外へ）が縦の筆
      const 袖 = (u) => 石垣を描く(ctx, u - t / 2, a.half + t, t, g.masu, t); 袖(g.off - g.w / 2); 袖(g.off + g.w / 2);
      const [c0, c1] = 枡形の切れ目(g), 正 = (u0, u1) => { if (u1 > u0) 石垣を描く(ctx, u0, a.half + t + g.masu, u1 - u0, t, t); }; 正(g.off - g.w * 1.05, c0); 正(c1, g.off + g.w * 1.05);
      ctx.restore();
      const 札 = fromUV(m, a, g.off, a.half + t + g.masu + 18);
      ctx.font = `${Math.round(11 * (FIELD.w / BASE.w))}px sans-serif`; ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 3; ctx.fillStyle = "rgba(58,54,46,0.95)";
      ctx.save(); ctx.textAlign = "center"; 地の字(ctx, g.name, 札.x, 札.y + 4, true); ctx.restore();
    }
    ctx.font = "15px 'Hiragino Mincho ProN',serif"; ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 3; ctx.fillStyle = "rgba(62,64,50,0.9)";
    const 名所 = l.札 || { x: l.ox || 0, y: l.oy || 0 }; 地の字(ctx, l.name, m.cx + 名所.x, m.cy + 名所.y, true);
  }
}
function 城の立つものを描く(ctx, m, t, cx, cy, 新, 立体) {
  const o = m.layers[0], band = m.moat.band;
  const ob = o.masu + t + 8;
  const tone4 = ["#C6D2A8", "#C0CDA0", "#BACA98", "#B4C592"];

  // 各門の土橋。堀を埋め残した土の道で、水面へ影を落とす
  if (m.折) 折れ線の囲いを描く(ctx, m, t);
  for (const g of m.折 ? [] : o.gates) {
    const a = axisOf(o, g);
    const u0 = gateOpenU(g) - g.w * 0.8, v0 = (a.along === "x" ? o.hh : o.hw) + t + ob;
    const rect = a.along === "x"
      ? { x: cx + u0, y: a.sgn > 0 ? cy + v0 : cy - v0 - band, w: g.w * 1.6, h: band }
      : { x: a.sgn > 0 ? cx + v0 : cx - v0 - band, y: cy + u0, w: band, h: g.w * 1.6 };
    /* 土橋。板を渡した橋ではなく、堀を埋め残した土の道である（GDD 9.3）。
       両の縁を石で固め、水際へ影を落とす。板の目を刻んでいたころは、
       水に浮いた筏に見えた。 */
    ctx.fillStyle = "rgba(26,42,52,0.40)";
    ctx.fillRect(rect.x + 影.x * 0.45, rect.y + 影.y * 0.45, rect.w, rect.h);
    ctx.fillStyle = "#BCA782"; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.fillStyle = "rgba(150,132,100,0.5)";                   // 踏み締められた筋
    if (a.along === "x") ctx.fillRect(rect.x + rect.w * 0.30, rect.y, rect.w * 0.40, rect.h);
    else ctx.fillRect(rect.x, rect.y + rect.h * 0.30, rect.w, rect.h * 0.40);
    {                                                          // 土と砂利の粒。のっぺりした板に見えぬように
      const r2 = 種乱数(97 + Math.round(rect.x + rect.y));
      const 粒 = Math.max(40, Math.min(600, Math.round(rect.w * rect.h / 70)));
      for (let i = 0; i < 粒; i++) {
        const px2 = rect.x + r2() * rect.w, py2 = rect.y + r2() * rect.h;
        ctx.fillStyle = r2() < 0.5 ? "rgba(132,116,88,0.34)" : "rgba(224,212,186,0.30)";
        ctx.fillRect(px2, py2, 1 + (r2() < 0.3 ? 1 : 0), 1);
      }
    }
    ctx.fillStyle = "#A39B8C";                                 // 縁の石積み
    if (a.along === "x") {
      ctx.fillRect(rect.x - 1.5, rect.y, 3, rect.h);
      ctx.fillRect(rect.x + rect.w - 1.5, rect.y, 3, rect.h);
    } else {
      ctx.fillRect(rect.x, rect.y - 1.5, rect.w, 3);
      ctx.fillRect(rect.x, rect.y + rect.h - 1.5, rect.w, 3);
    }
  }

  (m.折 ? [] : m.layers).forEach((l, i) => {
    /* 曲輪ごとに寄せ（縄張り）がある。連郭式なら一列に、梯郭式なら一隅に寄る。
       描くほうも、その層の中心を見て描かねばならない。 */
    const lx = cx + (l.ox || 0), ly = cy + (l.oy || 0);
    if (!新) {
      /* 新しい地は曲輪の砂まで画素で塗ってあるので、一色で潰してはならない */
      ctx.fillStyle = tone4[Math.min(3, Math.round((i / Math.max(1, m.layers.length - 1)) * 3))];
      ctx.fillRect(lx - l.hw, ly - l.hh, l.hw * 2, l.hh * 2);
    }
    // 城壁（門の分を抜く）。一色の四角ではなく、石垣として積む
    /* 斜めの眺めでは、石垣の面は地の焼き（段の手前の面）が描き、天端には塀が立つ
       （tachimono.js）。ここで天端に石の帯を敷くと、塀の脇に太い灰色の帯が残った */
    const x0 = lx - l.hw - t, x1 = lx + l.hw + t, y0 = ly - l.hh - t, y1 = ly + l.hh + t;
    if (!立体) for (const face of ["S", "N", "E", "W"]) {
      const gs = l.gates.filter((g) => g.face === face).sort((p1, p2) => p1.off - p2.off);
      const horiz = face === "S" || face === "N";
      const fixed = face === "S" ? y1 - t : face === "N" ? y0 : face === "E" ? x1 - t : x0;
      let cur = horiz ? x0 : y0;
      const end = horiz ? x1 : y1;
      for (const g of gs) {
        const wid = g.w + (g.broken ? 20 : 0);
        const c0 = (horiz ? lx : ly) + g.off - wid / 2;
        if (horiz) 石垣を描く(ctx, cur, fixed, Math.max(0, c0 - cur), t, t);
        else 石垣を描く(ctx, fixed, cur, t, Math.max(0, c0 - cur), t);
        cur = c0 + wid;
      }
      if (horiz) 石垣を描く(ctx, cur, fixed, Math.max(0, end - cur), t, t);
      else 石垣を描く(ctx, fixed, cur, t, Math.max(0, end - cur), t);
    }
    // 門と虎口
    for (const g of l.gates) {
      const a = axisOf(l, g);
      const gp = gatePos(m, l, g);
      const along = a.along === "x";
      if (g.broken) {
        // 破れた門は虎口ごと崩れ、瓦礫だけが残る。焦げも残す
        for (let k = 0; k < 14; k++) {
          const q = fromUV(m, a, g.off + ((k * 17) % 27) - 13, a.half + t + 4 + Math.floor(k / 3) * (g.masu / 3.2));
          ctx.fillStyle = k % 4 === 0 ? "rgba(70,58,46,0.55)" : "rgba(154,145,126,0.62)";
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(k * 1.1);
          ctx.fillRect(-3.5, -2.5, 7, 5);
          ctx.restore();
        }
        continue;
      }
      if (!立体) 門を描く(ctx, gp, along, g.w, t, g.hp / g.max);
      /* 傷み具合の帯は、新しい絵では焼かない（毎刻変わるものだからである）。
         石垣や門を焼いた画布は、門が破れるまで動かない。帯だけ上から描く。 */
      if (!新) 門の傷みを一つ描く(ctx, m, g);
      // 虎口の袖壁と正面壁も石垣で積む
      const put = (u, v, wu, wv) => {
        const q = fromUV(m, a, u, v);
        if (along) 石垣を描く(ctx, q.x - wu / 2, a.sgn > 0 ? q.y : q.y - wv, wu, wv, t);
        else 石垣を描く(ctx, a.sgn > 0 ? q.x : q.x - wv, q.y - wu / 2, wv, wu, t);
      };
      if (!立体) {                                        // 斜めの眺めでは石塁として立てる（tachimono.js 枡形）
        put(g.off - g.w / 2, a.half + t, t, g.masu);
        put(g.off + g.w / 2, a.half + t, t, g.masu);
        const [c0, c1] = 枡形の切れ目(g);                 // 正面の塀の切れ目（castleMap.js 枡形の切れ目）
        const seg = (u0, u1) => { if (u1 > u0) put((u0 + u1) / 2, a.half + t + g.masu, u1 - u0, t); };
        seg(g.off - g.w * 1.05, c0); seg(c1, g.off + g.w * 1.05);
      }
      const lp = fromUV(m, a, g.off, a.half + t + g.masu + 18);
      ctx.font = `${Math.round(11 * (FIELD.w / BASE.w))}px sans-serif`;
      ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 3;
      ctx.fillStyle = "rgba(58,54,46,0.95)";
      ctx.save(); ctx.textAlign = "center";             // 札は画面の点の大きさで立てて描くので、真ん中で揃える
      地の字(ctx, g.name, lp.x, lp.y + 4, true);
      ctx.restore();
    }
    ctx.font = "15px 'Hiragino Mincho ProN',serif";
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 3;
    ctx.fillStyle = "rgba(62,64,50,0.9)";
    地の字(ctx, l.name, lx - l.hw + 10, ly - l.hh + 22, true);
  });

  /* 城の中の普請（GDD 9.3）。御殿・蔵・井戸・馬屋。絵だけのもので、当たりには関わらない。
     石垣や櫓と同じ光（左上）で描き、瓦は青鈍、白壁は漆喰の色で置く。 */
  for (const f of m.普請 || []) if (!立体 || f.kind === "井戸") { if (f.向) 回して描く(ctx, f.x, f.y, f.向, () => 普請を描く(ctx, { ...f, x: 0, y: 0 })); else 普請を描く(ctx, f); }
  /* 天守（data/tenshu.js）。真上からは、重ごとに一回り小さな屋根を重ねて見せる */
  { const 所 = 天守の置き場(m), p = 所 && 所.向 ? { ...所, x: 0, y: 0 } : 所;
    if (p && !立体) {
      ctx.save(); if (p !== 所) { ctx.translate(所.x, 所.y); ctx.rotate(所.向); }
      ctx.fillStyle = "rgba(74,72,62,0.3)";
      ctx.fillRect(p.x - p.半 + 影.x * 0.9, p.y - p.半 + 影.y * 0.9, p.半 * 2, p.半 * 2);
      ctx.fillStyle = "#A39C8C"; ctx.fillRect(p.x - p.半, p.y - p.半, p.半 * 2, p.半 * 2);
      let r = p.半 * 1.02;
      for (let i = 0; i < p.重; i++) {
        ctx.fillStyle = i % 2 ? "#6E7783" : "#5D6470";
        ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
        ctx.fillStyle = "#ECE6D6"; ctx.fillRect(p.x - r * 0.72, p.y - r * 0.72, r * 1.44, r * 1.44);
        r *= 0.76;
      }
      ctx.fillStyle = "#525A66"; ctx.fillRect(p.x - r * 1.1, p.y - r * 0.5, r * 2.2, r);
      ctx.strokeStyle = "rgba(40,42,48,0.55)"; ctx.lineWidth = 1;
      ctx.strokeRect(p.x - p.半, p.y - p.半, p.半 * 2, p.半 * 2);
      ctx.restore();
    } }

  出城を描く(ctx, m, t, 新, 立体);
  // 施設。崩れたものは瓦礫にする
  for (const f of m.fac) {
    if (f.hp <= 0) {
      for (let k = 0; k < 10; k++) {
        const ang = k * 2.4, r = f.r * 0.9 * (((k % 3) + 1) / 3);
        ctx.fillStyle = k % 4 === 0 ? "rgba(70,58,46,0.5)" : "rgba(152,143,124,0.55)";
        ctx.save(); ctx.translate(f.x + Math.cos(ang) * r, f.y + Math.sin(ang) * r); ctx.rotate(k);
        ctx.fillRect(-3.5, -2.5, 7, 5); ctx.restore();
      }
      continue;
    }
    if (立体) { /* 斜めの眺めでは立てて描く（tachimono.js） */ }
    else if (f.kind === "矢倉") 櫓を描く(ctx, f);
    else {
      // 鐘楼。柱を立てて屋根を載せる
      ctx.fillStyle = "rgba(70,66,56,0.30)";
      ctx.fillRect(f.x - f.r + 影.x * 0.7, f.y - f.r + 影.y * 0.7, f.r * 2, f.r * 2);
      ctx.fillStyle = "#B08A5A"; ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
      ctx.fillStyle = "#6E6A5E";
      ctx.beginPath();
      ctx.moveTo(f.x - f.r * 1.15, f.y - f.r * 0.5);
      ctx.lineTo(f.x + f.r * 1.15, f.y - f.r * 0.5);
      ctx.lineTo(f.x, f.y - f.r * 1.5);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(66,62,54,0.6)"; ctx.lineWidth = 1;
      ctx.strokeRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
    // 傷み具合の帯（新しい絵では生の層で描く）
    if (!新) 施設の傷みを一つ描く(ctx, f);
  }
  ctx.font = "14px 'Hiragino Mincho ProN',serif";
  ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 3;
  ctx.fillStyle = m.moat.空堀 ? "rgba(84,72,50,0.95)" : "rgba(46,66,80,0.95)";
  if (m.折) {                                          // 折れ線の城では、いちばん外の堀の、左の岸に名を置く
    if (o.堀 && o.堀.種 !== "切岸") { const p = 最寄り(o.堀.形 || o.形, -9999, 0), d = (o.堀.内 || 0) + o.堀.幅 / 2; 地の字(ctx, m.moat.空堀 ? "空堀" : "堀", cx + p.x + p.nx * d, cy + p.y + p.ny * d, true); }
    return;
  }
  地の字(ctx, m.moat.空堀 ? "空堀" : "堀", cx - o.hw - t - o.masu - band / 2 - (m.moat.空堀 ? 14 : 7), cy, true);
}


/* 布陣できる自陣の範囲。寄せ手は遠い側、守り手は近い側から入る。 */
export function ownZone(b) {
  /* 城攻めの広い盤。寄せ手は南の端の帯に陣を敷き、城方は城山の内に籠る */
  if (b.map && b.map.広い) {
    /* 付城があれば、寄せ手は付城から寄せる（castleMap.js 付城を据える）。城山の縁の外から
       盤の南の端までを寄せ手の陣とする */
    if (b.attacker === "P" && b.map.付城 && b.map.付城.length) {
      const y0 = Math.min(FIELD.h * 0.8, b.map.域.y + b.map.域.r + 30);
      return { x: 0, y: y0, w: FIELD.w, h: FIELD.h - y0, vertical: true, bottom: true };
    }
    if (b.attacker === "P") return { x: 0, y: FIELD.h * 0.8, w: FIELD.w, h: FIELD.h * 0.2, vertical: true, bottom: true };
    /* 数日がかりの城攻めの朝の布陣（BattleScreen 朝の布陣）。城方は城の内にも外にも
       置ける（城の外に出て野で戦う）。寄せ手の陣の帯の手前、三百歩の間を置いた所まで */
    if (b.朝の布陣) {
      const 寄せの上 = b.map.付城 && b.map.付城.length ? Math.min(FIELD.h * 0.8, b.map.域.y + b.map.域.r + 30) : FIELD.h * 0.8;
      return { x: 0, y: 0, w: FIELD.w, h: Math.max(FIELD.h * 0.3, 寄せの上 - 300 * fieldScale()), vertical: true, bottom: false };
    }
    const 区 = b.map.区;
    return { x: 区.x0, y: 区.y0, w: 区.w, h: 区.h, vertical: true, bottom: false };
  }
  const face = b.face || "S", far = !!b.myFar;
  const vertical = face === "N" || face === "S";
  if (vertical) {
    const bottom = face === "S" ? far : !far;
    return bottom
      ? { x: 0, y: FIELD.h * 0.6, w: FIELD.w, h: FIELD.h * 0.4, vertical: true, bottom: true }
      : { x: 0, y: 0, w: FIELD.w, h: FIELD.h * 0.4, vertical: true, bottom: false };
  }
  const right = face === "E" ? far : !far;
  return right
    ? { x: FIELD.w * 0.6, y: 0, w: FIELD.w * 0.4, h: FIELD.h, vertical: false, bottom: true }
    : { x: 0, y: 0, w: FIELD.w * 0.4, h: FIELD.h, vertical: false, bottom: false };
}

export const inOwnZone = (b, x, y) => {
  const z = ownZone(b);
  return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
};

/* 自陣の帯（布陣の段。GDD 8.2）。

   布陣の間は、隊を置ける自陣を「青い帯」で示す（布陣の手引きの文言）。ところが帯は
   濃さ七分の青を盤に薄く掛けただけで、境の点線も盤の歩で一.五歩の太さに引いていた。
   引いた眺め（倍〇.二）では画面の〇.三点にしかならず、点線の刻みも潰れる。東西に
   陣取る戦では、野の六割の所（那古野城下の野なら x がおよそ三千百九十）を細い暗い筋が
   一本、縦に貫くだけになり、その向こうの地がわずかに青みを帯びる。帯とは読めず、地の
   絵の継ぎ目に見えた（遊ぶ側からは「縦の継ぎ目」として直すよう求められた）。斜めの
   眺めでは、帯を持ち上げない平らな板として掛けていたので、丘や山の上で境が地から
   浮き、向こう斜面に隠れる所にも引かれた。

   境の線は画面の点で太さと刻みを決め（白い下地に二点の点線）、地の高さに沿わせて
   引き、丘や山に隠れる所では筆を上げる。帯の青も少し濃くし、外周を地の高さに沿わせて
   塗る。戦が始まれば帯は消える（布陣の段だけのもの）。
   S … 盤の所から画面の点へ写す（回しと持ち上げを含む）。s … 画面の倍 */
function 自陣の帯を描く(ctx, z, S, s, dpr) {
  const 刻 = Math.max(4, Math.min(60, 6 / s));                  // 歩。画面でおよそ六点ごとに辿る
  // 斜めの眺めでは、丘や山の向こう斜面に隠れる所の境を引かない（川の流れの筋と同じ見方）
  const 隠れを見る = 縦の縮み() < 1 && 斜め.入;
  const 辺 = (x0, y0, x1, y1, 点, 隠れも) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 刻));
    for (let i = 点.length ? 1 : 0; i <= n; i++) {
      const wx = x0 + (x1 - x0) * i / n, wy = y0 + (y1 - y0) * i / n;
      const p = S(wx, wy);
      if (隠れも) p.隠 = 隠れを見る && 隠れの際(wx, wy) < 画の縦(wx, wy) - 1.5;
      点.push(p);
    }
    return 点;
  };
  const x0 = z.x, y0 = z.y, x1 = z.x + z.w, y1 = z.y + z.h;
  const 外周 = [];
  辺(x0, y0, x1, y0, 外周); 辺(x1, y0, x1, y1, 外周); 辺(x1, y1, x0, y1, 外周); 辺(x0, y1, x0, y0, 外周);
  const 境 = z.vertical
    ? (z.bottom ? 辺(0, y0, FIELD.w, y0, [], true) : 辺(0, y1, FIELD.w, y1, [], true))
    : (z.bottom ? 辺(x0, 0, x0, FIELD.h, [], true) : 辺(x1, 0, x1, FIELD.h, [], true));
  const 辿る = (点) => {
    ctx.beginPath();
    let 筆 = false;
    for (const p of 点) {
      if (p.隠) { 筆 = false; continue; }
      if (筆) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
      筆 = true;
    }
  };
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "rgba(47,93,140,0.11)";
  辿る(外周); ctx.closePath(); ctx.fill();
  ctx.lineJoin = "round";
  辿る(境);
  ctx.strokeStyle = "rgba(246,249,255,0.5)"; ctx.lineWidth = 4; ctx.stroke();
  ctx.setLineDash([9, 6]); ctx.strokeStyle = "rgba(34,72,122,0.92)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

/* 戦の痕を焼き足す（GDD 8.1）。

   踏み荒らされた土と、倒れた者の跡。戦が進むにつれて野が荒れていく。

   毎こま描き直しては重いので、地の絵と同じく画布へ焼き足す。新しく増えた印だけを
   足せばよいので、費えは印の数にしか掛からない。画布は地の半分の寸法で足りる――
   跡はどれも滲んだ形であるから、粗くても目に立たない。 */
export function 跡を焼き足す(跡ctx, b, 尺 = 0.5) {
  if (!跡ctx || !b || !b.跡 || !b.跡.length) return;
  let i = b.跡焼済 || 0;
  if (i >= b.跡.length) return;
  跡ctx.save();
  跡ctx.scale(尺, 尺);
  for (; i < b.跡.length; i++) {
    const m = b.跡[i];
    if (m.k === "踏") {
      const g = 跡ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
      g.addColorStop(0, "rgba(150,138,104,0.17)");
      g.addColorStop(0.7, "rgba(150,138,104,0.09)");
      g.addColorStop(1, "rgba(150,138,104,0)");
      跡ctx.fillStyle = g;
      跡ctx.beginPath(); 跡ctx.arc(m.x, m.y, m.r, 0, 7); 跡ctx.fill();
    } else {
      const g = 跡ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
      g.addColorStop(0, "rgba(104,52,40,0.30)");
      g.addColorStop(0.6, "rgba(104,52,40,0.15)");
      g.addColorStop(1, "rgba(104,52,40,0)");
      跡ctx.fillStyle = g;
      跡ctx.beginPath(); 跡ctx.arc(m.x, m.y, m.r, 0, 7); 跡ctx.fill();
      // 倒れた者の影。滲みの中に、いくつか濃い点を落とす
      跡ctx.fillStyle = "rgba(74,38,30,0.30)";
      for (let k = 0; k < 3; k++) {
        const a = (m.x + m.y + k * 37) % 6.28;
        跡ctx.beginPath();
        跡ctx.ellipse(m.x + Math.cos(a) * m.r * 0.5, m.y + Math.sin(a) * m.r * 0.5, 2.6, 1.6, a, 0, 7);
        跡ctx.fill();
      }
    }
  }
  跡ctx.restore();
  b.跡焼済 = i;
}

/* 空模様と日暮れ（GDD 8.1）。

   盤は天候を持っていて、視界・足の速さ・鉄砲の不発に効かせている。ところが画面には
   文字で「雨」と出るだけで、絵は終始晴れた昼のままであった。理屈が効いているのに
   目に見えないのでは、遊ぶ側はその重みを測れない。

   地の絵は戦の初めに一度焼くだけなので、空模様は上から一枚被せる。被せ物は
   画面いっぱいの塗りと、雨脚か雪片だけ――毎こまの費えはほとんど増えない。

   日暮れも同じに扱う。戦が長引くほど日は傾き、影は伸び、やがて藍が差す。
   日没で戦が終わるという掟が、絵のほうからも読めるようになる。 */
export function 空模様を被せる(ctx, b, W, H) {
  if (!b) return;
  /* 数日がかりの城攻めでは、日の傾きはその日の夜明け（b.日の始め）から量る。夜の段は
     夜の藍に沈める（engine.js 夜を明かす） */
  const 始 = b.日の始め || 0;
  const 刻 = b.phase === "night" ? 1 : b.dusk ? Math.min(1, Math.max(0, (b.t - 始) / Math.max(1, b.dusk - 始))) : 0;
  ctx.save();
  if (b.phase === "night") { ctx.fillStyle = "rgba(14,20,46,0.42)"; ctx.fillRect(0, 0, W, H); }
  // 一、日の傾き。半ばを過ぎたら茜、終わりに近づけば藍
  if (刻 > 0.45) {
    const u = (刻 - 0.45) / 0.55;
    ctx.fillStyle = `rgba(198,128,64,${(0.16 * Math.min(1, u * 1.6)).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    if (u > 0.55) {
      const v = (u - 0.55) / 0.45;
      ctx.fillStyle = `rgba(38,48,86,${(0.26 * v).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
  // 二、空模様
  const w = b.weather || "晴";
  if (w === "曇") {
    ctx.fillStyle = "rgba(70,72,78,0.10)"; ctx.fillRect(0, 0, W, H);
  } else if (w === "雨") {
    ctx.fillStyle = "rgba(42,54,68,0.20)"; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(226,236,246,0.30)"; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 150; i++) {
      const s = (i * 9301 + 49297) % 233280 / 233280;
      const s2 = (i * 4093 + 7919) % 199 / 199;
      const x = ((s * W + b.t * 60) % (W + 60)) - 30;
      const y = ((s2 * H + b.t * 620) % (H + 40)) - 20;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();
  } else if (w === "雪") {
    ctx.fillStyle = "rgba(226,234,244,0.22)"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    for (let i = 0; i < 110; i++) {
      const s = (i * 9301 + 49297) % 233280 / 233280;
      const s2 = (i * 4093 + 7919) % 199 / 199;
      const x = ((s * W + Math.sin(b.t * 0.6 + i) * 22) % W + W) % W;
      const y = ((s2 * H + b.t * 90) % (H + 20)) - 10;
      const r = 1 + (i % 3) * 0.7;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

/* ------------------------------------------- 盤の外（GDD 8.11）

   遊ぶ側の申し出は「マップの範囲外が空白になっていて不自然。範囲外の余白も何となく
   マップが続いた状態で（そんなに作り込まなくてよい）範囲線だけ描き、撤退した部隊が
   この線を越えたら完全撤退となるように」であった。

   盤の外を、盤の縁の色を拾った草地の肌で塗り、盤の端に届いている川と道はそのまま外へ
   真っすぐ延ばす。外は薄く霞ませて盤の内と見分け、盤の縁に境の線を引く（境の線を引く）。
   理の上でも、退く隊はこの線を越えたところで盤を去る（engine.js 戦場の外へ）。
   肌の型は、試験の作り物の筆のように型を作れない筆では無地で塗る。 */
const 外の広さ = () => Math.max(FIELD.w, FIELD.h) * 3;
let 縁の色の控え = null;                         // { 鍵, 色 }（野を焼き直すまで使い回す）
function 縁の色(地) {
  const 既定 = "#9CB46C";
  if (!地 || !地.width || typeof document === "undefined") return 既定;
  const 鍵 = `${地形の代()}:${地.width}x${地.height}`;
  if (縁の色の控え && 縁の色の控え.鍵 === 鍵) return 縁の色の控え.色;
  let 色 = 既定;
  try {
    const n = 16, cv = document.createElement("canvas");
    cv.width = n; cv.height = n;
    const g = cv.getContext("2d");
    g.drawImage(地, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data;
    let r = 0, gg = 0, bb = 0, k = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (x > 0 && y > 0 && x < n - 1 && y < n - 1) continue;      // 縁の升だけ
      const i = (y * n + x) * 4;
      if (d[i + 3] < 200) continue;
      /* 水（青みの強い升）は除く。川の出口が縁にあると、野の色が青く濁る */
      if (d[i + 2] > d[i + 1] + 8) continue;
      r += d[i]; gg += d[i + 1]; bb += d[i + 2]; k++;
    }
    if (k) 色 = `rgb(${Math.round(r / k)},${Math.round(gg / k)},${Math.round(bb / k)})`;
  } catch (e) { /* 読めない画布（汚れた画布）なら既定の色 */ }
  縁の色の控え = { 鍵, 色 };
  return 色;
}
let 外の肌 = null;                               // { 色, 画 }
function 外の肌の画(色) {
  if (外の肌 && 外の肌.色 === 色) return 外の肌.画;
  if (typeof document === "undefined") return null;
  /* 斑の型。草地の濃淡を、柔らかな斑として焼く（盤の地の焼きほど細かくはしない） */
  const n = 96, cv = document.createElement("canvas");
  cv.width = n; cv.height = n;
  const g = cv.getContext("2d");
  if (!g) return null;
  g.fillStyle = 色; g.fillRect(0, 0, n, n);
  let sd = 7;
  const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let i = 0; i < 46; i++) {
    const x = rnd() * n, y = rnd() * n, r = 4 + rnd() * 14, 濃 = rnd() < 0.5;
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {      // 継ぎ目が見えぬよう、四方へ写して巻く
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      gr.addColorStop(0, 濃 ? "rgba(40,60,20,0.16)" : "rgba(255,255,230,0.13)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  外の肌 = { 色, 画: cv };
  return cv;
}
/* 盤の外を塗る。筆は盤の所（回して傾けた筆）のまま渡される */
function 盤の外を塗る(ctx, 地) {
  const L = 外の広さ(), w = FIELD.w, h = FIELD.h;
  const 色 = 縁の色(地);
  ctx.save();
  ctx.fillStyle = 色;
  ctx.fillRect(-L, -L, w + 2 * L, h + 2 * L);
  const 画 = 外の肌の画(色);
  const 型 = 画 && ctx.createPattern ? ctx.createPattern(画, "repeat") : null;
  if (型) {
    if (型.setTransform && typeof DOMMatrix === "function") 型.setTransform(new DOMMatrix([14, 0, 0, 14, 0, 0]));
    ctx.fillStyle = 型; ctx.fillRect(-L, -L, w + 2 * L, h + 2 * L);
  }
  /* 盤の端に届いている川と道を、そのまま外へ延ばす（端の区間の向きのまま）。
     向きは、端の節から十歩より離れた最初の節で取る。川筋の終わりには同じ所に節が
     二つ重なっていることがあり（shinga.js 野の川筋 の盤の右の端）、隣の節で向きを
     取ると長さが零になって、川が盤の縁で途切れて見えた */
  const 延ばす = (節, 幅, 筆色) => {
    if (!節 || 節.length < 2) return;
    const 端か = (p) => p[0] <= 1 || p[1] <= 1 || p[0] >= w - 1 || p[1] >= h - 1;
    for (const 列 of [節, [...節].reverse()]) {
      const a = 列[0];
      if (!端か(a)) continue;
      const z = 列.find((p) => Math.hypot(p[0] - a[0], p[1] - a[1]) > 10);
      if (!z) continue;
      const dx = a[0] - z[0], dy = a[1] - z[1], d = Math.hypot(dx, dy);
      ctx.strokeStyle = 筆色; ctx.lineWidth = 幅; ctx.lineCap = "butt";
      /* 描き始めは盤の内。端の節は盤の外へ十歩余り出ていることがあり、節から描き始めると、盤の縁と節のあいだで
         道が抜けて見えた（内へ入ったぶんは、上に貼る盤の地に隠れる） */
      const 出 = Math.max(0, -a[0], -a[1], a[0] - w, a[1] - h), 戻 = Math.min(d, 出 * 3 + 40);
      ctx.beginPath(); ctx.moveTo(a[0] - dx / d * 戻, a[1] - dy / d * 戻); ctx.lineTo(a[0] + dx / d * L, a[1] + dy / d * L); ctx.stroke();
    }
  };
  const 点ら = (r) => (r.節 || []).map((p) => [p.x != null ? p.x : p[0], p.y != null ? p.y : p[1]]);
  /* 湖と海（戦場の型の広い水。battle/kata.js）は、盤の外でも形のまま水を塗る。端から
     延ばしたのでは、水の帯の幅のまま真っすぐな板が外へ伸びた。岸を先に、水を後に塗る */
  const 広い水 = 野の川筋().filter((r) => r.湖);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const [足, 筆色] of [[14, "#A9A37F"], [0, "#6E97AD"]]) {
    for (const r of 広い水) {
      ctx.strokeStyle = 筆色; ctx.lineWidth = (r.幅 || 50) + 足;
      ctx.beginPath(); r.節.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
  }
  for (const r of (ROADS && ROADS.length ? ROADS : (ROAD && ROAD.節 && ROAD.節.length ? [ROAD] : []))) {
    延ばす(点ら(r), Math.max(20, r.幅 || 30), "#C4B08A");
  }
  for (const r of 野の川筋()) {
    if (r.湖) continue;                                              // 上で形のまま塗った
    延ばす(r.節, (r.幅 || 50) + 14, "#A9A37F");                       // 岸
    延ばす(r.節, r.幅 || 50, "#6E97AD");                              // 水
  }
  /* 外を薄く霞ませる。盤の内は霞ませない（盤の四方の帯だけを塗る） */
  ctx.fillStyle = "rgba(238,240,228,0.20)";
  ctx.fillRect(-L, -L, w + 2 * L, L);
  ctx.fillRect(-L, h, w + 2 * L, L);
  ctx.fillRect(-L, 0, L, h);
  ctx.fillRect(w, 0, L, h);
  ctx.restore();
}
/* 境の線を引く。地の高さぶん持ち上げた盤の縁を、画面の点で引く（S は盤の所 → 画面の点） */
function 境の線を引く(ctx, S, dpr, cam) {
  const w = FIELD.w, h = FIELD.h, 刻 = Math.max(40, Math.min(w, h) / 60);
  const 点 = [];
  const 辺 = (x0, y0, x1, y1) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 刻));
    for (let i = 0; i < n; i++) 点.push(S(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n));
  };
  辺(0, 0, w, 0); 辺(w, 0, w, h); 辺(w, h, 0, h); 辺(0, h, 0, 0);
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.beginPath();
  点.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  const 太 = clamp(1.2 + cam.s * 0.35, 1.4, 2.6);
  if (ctx.setLineDash) ctx.setLineDash([]);
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(255,252,240,0.55)"; ctx.lineWidth = 太 + 2.2; ctx.stroke();      // 縁取り（どの地の上でも読める）
  if (ctx.setLineDash) ctx.setLineDash([9, 6]);
  ctx.strokeStyle = "rgba(70,52,30,0.78)"; ctx.lineWidth = 太; ctx.stroke();
  if (ctx.setLineDash) ctx.setLineDash([]);
  ctx.restore();
}

/* ---- 矢と鉄砲の火（GDD 8.11）----

   遊ぶ側の申し出は「矢はもっと細いものがいい」「あらぬ方向に矢が飛んでいくときも
   あるので、あくまでも弓隊から敵に向かって矢が飛ぶように（鉄砲も）」であった。
   あらぬ方向のもとは三つあった。

     一、山なりの高さを盤の北（y の負）へ足していた。眺めを回すと北は画面の上で
         なくなるので、矢が横へ、ときに下へ弧を描いた（揚げ と同じく、画面の上は
         眺めの向きで盤の別の向きになる）。
     二、盤の組の居所から放っていた。絵の兵は組を歩いて追うので、居所とはずれる。
         城の狭間の射撃にいたっては、守る隊の芯（曲輪の真ん中）から放っていた。
     三、矢は太さ〇.五五・長さ七歩までを盤の寸法のまま引いていたので、寄ると
         太い黒い棒に見えた。

   いまは、矢と火は射った組の兵の立ち所から、狙った組の兵の立ち所へ飛ばす
   （盤の印 射手・的。engine の 放った跡）。端は放った刹那に決めて控えるので、
   飛んでいるあいだに兵が動いても矢の道は揺れない。太さは画面の一画素ほど、長さは
   人の丈の半ばほどに取る。 */
export function 画面の上() {
  const 縮 = 縦の縮み(), v = 今の向き();
  return v === 1 ? [-1 / 縮, 0] : v === 2 ? [0, 1 / 縮] : v === 3 ? [1 / 縮, 0] : [0, -1 / 縮];
}
/* 組の絵の兵の一人の立ち所。前 なら前の列（持ち場の一列目）から選ぶ */
function 兵の立ち所(q, k, 前) {
  const s = q ? 組の見た目(q) : null;
  if (!s || !s.初) return null;
  const 数 = Math.max(0, Math.min(50, Math.round(q.men)) - (s.借り || 0));
  const 域 = 前 ? Math.min(10, 数) : 数;
  for (let t = 0; t < 域; t++) { const i = (k + t) % 域; if (s.生[i]) return [s.sx[i], s.sy[i]]; }
  return null;
}
const 射の端の控え = new WeakMap();
export function 射の端(f, 本数, 前) {
  let e = 射の端の控え.get(f);
  if (e) return e;
  const d0 = Math.hypot(f.x2 - f.x, f.y2 - f.y) || 1;
  const px = -(f.y2 - f.y) / d0, py = (f.x2 - f.x) / d0;
  const 種 = Math.floor((f.乱 || 0) * 997);
  const O = [], T = [];
  for (let k = 0; k < 本数; k++) {
    const 寄 = (k - (本数 - 1) / 2) * (2.4 + d0 * 0.012);
    const o = 兵の立ち所(f.射手, 種 + k * 7, 前);
    O.push(o || [f.x + px * 寄 * 0.4, f.y + py * 寄 * 0.4]);
    const t = 兵の立ち所(f.的, 種 * 3 + k * 11, false);
    T.push(t || [f.x2 + px * 寄, f.y2 + py * 寄]);
  }
  e = { O, T };
  射の端の控え.set(f, e);
  return e;
}
/* 煙の寄せ。撃った組の絵の兵が盤の居所からずれていれば、そのぶん寄せる（撃った刹那に決める） */
const 射の寄せの控え = new WeakMap();
function 射の寄せ(f) {
  let v = 射の寄せの控え.get(f);
  if (v) return v;
  const q = f.射手, s = q ? 組の見た目(q) : null;
  v = s && s.初 ? [s.dx - q.x, s.dy - q.y] : [0, 0];
  射の寄せの控え.set(f, v);
  return v;
}
/* 矢。組で引き絞って一斉に放つので、七本が射手の兵から放たれ、山なりに飛んで的の兵の
   あたりへ落ちる。放つ高さは手の高さ、落ちるのは胸の高さ。着いたら地に突き立つ */
function 矢を描く(ctx, f, 上, 画一) {
  const a = 1 - f.t / f.life, u0 = f.t / f.life;
  const { O, T } = 射の端(f, 7, false);
  const 太 = clamp(1.1 * 画一, 0.05, 0.6), 矢長 = Math.max(2.6, 5 * 画一);
  ctx.save(); ctx.lineCap = "round";
  for (let n = 0; n < O.length; n++) {
    const ず = ((f.乱 || 0) * 97 + n * 13) % 1;          // 一本ごとの遅れ
    const u = clamp(u0 * (1.12 - ず * 0.22), 0, 1);
    if (u <= 0) continue;
    const ox = O[n][0], oy = O[n][1], tx = T[n][0], ty = T[n][1];
    const d0 = Math.hypot(tx - ox, ty - oy) || 1;
    const 弧 = Math.min(26, d0 * 0.085);
    const L0 = 揚げ(ox, oy), L1 = 揚げ(tx, ty);
    const 所 = (uu) => { const 高 = Math.sin(Math.PI * uu) * 弧 + 3.0 * (1 - uu) + 1.2 * uu;
      return [ox + (tx - ox) * uu + L0[0] + (L1[0] - L0[0]) * uu + 上[0] * 高,
        oy + (ty - oy) * uu + L0[1] + (L1[1] - L0[1]) * uu + 上[1] * 高]; };
    const h = 所(u), g = 所(Math.max(0, u - 0.02));
    let dx = h[0] - g[0], dy = h[1] - g[1];
    const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    const tx2 = h[0] - dx * 矢長, ty2 = h[1] - dy * 矢長;
    ctx.globalAlpha = a > 0.25 ? 0.9 : a * 3.6;
    ctx.strokeStyle = "#2E2A1E"; ctx.lineWidth = 太;
    ctx.beginPath(); ctx.moveTo(tx2, ty2); ctx.lineTo(h[0], h[1]); ctx.stroke();
    ctx.globalAlpha *= 0.85;                               // 矢筈の白羽
    ctx.strokeStyle = "#E9E3D2"; ctx.lineWidth = 太 * 1.6;
    ctx.beginPath(); ctx.moveTo(tx2, ty2); ctx.lineTo(tx2 + dx * 矢長 * 0.22, ty2 + dy * 矢長 * 0.22); ctx.stroke();
    if (u >= 0.995 && a < 0.45) {                         // 着いたしるしの土の跳ね
      ctx.globalAlpha = a * 0.8; ctx.fillStyle = "#A8987A";
      ctx.beginPath(); ctx.ellipse(tx + L1[0], ty + L1[1], 1.2 + (1 - a), 0.6 + (1 - a) * 0.5, 0, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}
/* 鉄砲の火。前の列の三人の筒先に閃きを置き、寄った絵では的へ走る短い光の筋を添える。
   引いた絵では、弾道の筋が「撃った」を伝える手がかりになる */
function 火を描く(ctx, f, 上, 画一, 個人絵) {
  const a = 1 - f.t / f.life, u = f.t / f.life;
  const { O, T } = 射の端(f, 3, true);
  ctx.save();
  for (let n = 0; n < O.length; n++) {
    const ox = O[n][0], oy = O[n][1], tx = T[n][0], ty = T[n][1];
    const d0 = Math.hypot(tx - ox, ty - oy) || 1, ux = (tx - ox) / d0, uy = (ty - oy) / d0;
    const L0 = 揚げ(ox, oy), L1 = 揚げ(tx, ty);
    const mx = ox + ux * 1.4 + L0[0] + 上[0] * 2.6, my = oy + uy * 1.4 + L0[1] + 上[1] * 2.6;   // 筒先（肩の高さ）
    const ex = tx + L1[0] + 上[0] * 1.5, ey = ty + L1[1] + 上[1] * 1.5;
    if (!個人絵) {
      ctx.globalAlpha = a * 0.8; ctx.strokeStyle = "#FFF4D8"; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(ex, ey); ctx.stroke();
    } else {
      const hx = mx + (ex - mx) * u, hy = my + (ey - my) * u, 筋 = Math.min(d0 * 0.25, 9);
      ctx.globalAlpha = 0.45 * a; ctx.strokeStyle = "#FFF4D8"; ctx.lineWidth = clamp(0.9 * 画一, 0.04, 0.5);
      ctx.beginPath(); ctx.moveTo(hx - ux * 筋, hy - uy * 筋); ctx.lineTo(hx, hy); ctx.stroke();
    }
    if (a > 0.35) {                                        // 筒先の火。芯と暈の二重に置く
      const b2 = (a - 0.35) / 0.65, ang2 = Math.atan2(uy, ux);
      ctx.globalAlpha = b2 * 0.45; ctx.fillStyle = "#FFCC66";
      ctx.beginPath(); ctx.arc(mx, my, 1.1 + (1 - b2) * 0.8, 0, 7); ctx.fill();
      ctx.globalAlpha = b2 * 0.95; ctx.fillStyle = "#FFF3C8";
      ctx.beginPath(); ctx.arc(mx, my, 0.5, 0, 7); ctx.fill();
      ctx.globalAlpha = b2 * 0.7; ctx.strokeStyle = "#FFE08A"; ctx.lineWidth = clamp(0.8 * 画一, 0.04, 0.4);
      for (const 角 of [-0.32, 0, 0.3]) {                  // 火箭。筒先から前へ、短く尖って散る
        ctx.beginPath(); ctx.moveTo(mx, my);
        ctx.lineTo(mx + Math.cos(ang2 + 角) * 2.2, my + Math.sin(ang2 + 角) * 2.2); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function drawBattle(ctx, b, sel, terrainCanvas, cam, W, H, dpr, selAll, 跡Canvas, 城Canvas, 斜め地, 区Canvas) {
  /* 新しい絵（関ヶ原だけ・GDD 8.11）。深く寄ったときは組を五十人にほどいて
     一人ずつ描く。引きはこれまでの絵のまま。理には触れない。

     ただし予算がある。関ヶ原の西口は組が六百も密集しており、倍率一.六で
     ほどくと画面に三万人が立って筆が止まる。見えている組×五十が予算を
     超えるあいだは従来の駒のままにし、寄って数が絞れたら一人ずつへ移る。 */
  /* 一人ずつ描く隊（真ん中に近い隊から予算まで。shinga.js 一人ずつ描く隊） */
  const 一人ずつ = 一人ずつ描く隊(b, cam, W, H);
  b.__一人ずつ = 一人ずつ; b.__cam = cam.s;           // 撮る道具が覗く（どの隊を一人ずつ描いたか）
  const 個人絵 = !!(一人ずつ && 一人ずつ.size);
  const 新絵隊 = [];
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  // 狙い札の置き場（画面の座標）。押せる所を、描いた側が控えて渡す。
  b.狙い札 = [];
  /* 斜めの眺め（battle/naname.js）。盤の縦を 縮 だけ縮め、地の高さぶん持ち上げる。
     画の上の縦は 画の縦(x, y)＝y×縮−浮き。カメラの縦（cam.y）は盤の所のまま持つ。 */
  const 縮 = 縦の縮み();
  /* 盤を回した眺め（naname.js 向き）。カメラは盤の所のまま持ち、描くときに視の所へ写す。
     地べたに貼るものは回した筆でそのまま描き、立つものは 視の筆へ で戻して描く。 */
  const [視cx, 視cy] = 視(cam.x, cam.y);
  const 上げ = (x, y) => { const [dx, dy] = 揚げ(x, y); return [x + dx, y + dy]; };   // 地の高さぶん持ち上げた所（回した筆の上）
  const 視y = (x, y) => 視(x, y)[1];                   // 奥から手前へ並べる鍵
  const S = (wx, wy) => [(画の横(wx, wy) - 視cx) * cam.s + W / 2, (画の縦(wx, wy) - 視cy * 縮) * cam.s + H / 2];

  ctx.save();
  ctx.translate(W / 2 - 視cx * cam.s, H / 2 - 視cy * 縮 * cam.s);
  ctx.scale(cam.s, cam.s * 縮);
  盤の筆を回す(ctx);
  盤の外を塗る(ctx, terrainCanvas);                  // 盤の外（上の 盤の外を塗る）。地はこの上に貼る
  /* 地の画布は、広い野では間引いて焼いてある（画面の側の 画布の倍 を参照）。
     貼るときに野の寸法まで引き伸ばす。斜めに焼いた地は、傾けずに（既に写してあるので）
     せり出しの分だけ上から貼る。 */
  if (斜め地 && 斜め地.画 && 縮 < 1) {
    ctx.save(); 視の筆へ(ctx); ctx.scale(1, 1 / 縮);
    ctx.drawImage(斜め地.画, 0, -斜め地.上, 斜め地.横 || FIELD.w, 斜め地.縦);
    /* 城攻めの広い盤では、城のまわり（区）を細かく焼いた画を野の上に重ねる。縁は透かしてある */
    if (斜め地.区 && 斜め地.区.画) { const q = 斜め地.区; ctx.drawImage(q.画, q.原.x, q.原.y - q.上, q.横, q.縦); }
    /* 稜線。頂の縁を画面の点の太さで引く（naname.js 斜めに焼く の 稜線）。焼いた画の筋は
       寄れば滲み、頂と奥の野が溶け合って見えた。向こうが深く隠れる所ほど濃い */
    if (斜め地.稜線) {
      const 引く = (筆, 線) => { for (let i = 0; i < 線.length; i += 4) { 筆.moveTo(線[i], 線[i + 1]); 筆.lineTo(線[i + 2], 線[i + 3]); } };
      // 道は稜線そのものに覚えさせる（斜め地は毎コマ写し直されるので、そこに置くと毎コマ組み直す）。
      // Path2D の無い所（試験の器）では、その都度引く
      if (!斜め地.稜線.道 && typeof Path2D === "function") 斜め地.稜線.道 = 斜め地.稜線.map((線) => { const 道 = new Path2D(); 引く(道, 線); return 道; });
      ctx.lineCap = "round"; ctx.lineWidth = 1.3 / cam.s;
      [0.22, 0.38, 0.55].forEach((a, i) => {
        ctx.strokeStyle = `rgba(28,38,26,${a})`;
        if (斜め地.稜線.道) ctx.stroke(斜め地.稜線.道[i]);
        else { ctx.beginPath(); 引く(ctx, 斜め地.稜線[i]); ctx.stroke(); }
      });
    }
    ctx.restore();
  } else {
    ctx.drawImage(terrainCanvas, 0, 0, FIELD.w, FIELD.h);
    if (区Canvas && b.map && b.map.区) ctx.drawImage(区Canvas, b.map.区.x0, b.map.区.y0, b.map.区.w, b.map.区.h);
  }
  // 戦の痕。地の上に重ねる（画布は地の半分の寸法なので、引き伸ばして貼る）
  if (跡Canvas) ctx.drawImage(跡Canvas, 0, 0, FIELD.w, FIELD.h);
  境の線を引く(ctx, S, dpr, cam);                    // 盤の縁（上の 境の線を引く）。兵はこの上に立つ
  /* 近景の肌理（GDD 8.11）。寄ったときだけ、地の肌理を画面の縮尺で刻む。
     焼いた地を引き伸ばすと滲むので、兵と同じ寸法の草と石を上から置く。 */
  if (個人絵) 近景の肌理(ctx, cam, W, H, dpr, b.map || null);
  /* 城に立つもの（石垣・門・櫓・天守）。地とは別の画布に焼いてある。
     肌理のあとに貼るので、草や砂の粒が石垣の上に乗ることもない。 */
  if (城Canvas && 斜め地 && 斜め地.城 && 斜め地.城.画 && 縮 < 1) {
    /* 斜めの眺めでは、石垣・門・櫓も地と同じだけ持ち上げて写したものを貼る */
    ctx.save(); 視の筆へ(ctx); ctx.scale(1, 1 / 縮);
    { const q = 斜め地.城, o = q.原 || { x: 0, y: 0 };
      ctx.drawImage(q.画, o.x, o.y - q.上, q.横 || FIELD.w, q.縦); }
    ctx.restore();
    /* 門・櫓・塀・御殿・蔵を立てて描く。兵を一人ずつ描く寄りでは、兵と前後を重ねるため
       新絵の兵描きへ預ける（tachimono.js 城を預ける）。傷みの帯はそのあとに描く */
    if (個人絵) 城を預ける(b.map);
    else 城を立てて描く(ctx, b.map);
  } else if (城Canvas) {
    const 区 = b.map && b.map.区;
    if (区) ctx.drawImage(城Canvas, 区.x0, 区.y0, 区.w, 区.h);
    else ctx.drawImage(城Canvas, 0, 0, FIELD.w, FIELD.h);
    城の傷みを描く(ctx, b.map);          // 帯だけは毎コマ。画布は門が破れるまで焼き直さない
    付城を描く(ctx, b.map);               // 付城は城山の外にあるので、城の画布に焼けない
  }
  /* 柵（battle/saku.js）。地の画布には焼かない（結う・破れるで変わる）。足元の土と影を地に貼り、柵は
     立つ物として描く（tachimono.js）。兵を一人ずつ描く寄りでは新絵の兵描きが兵と前後を重ねて
     立てる（shinga.js → tachimono.js 柵の物を並べる）ので、ここでは足元だけ */
  柵の眺めを決める(cam.s, 縮);
  if (柵の一覧().length || (b.phase === "deploy" && b.柵結い始点)) {
    柵の足元を描く(ctx);
    if (!個人絵) 柵を立てて描く(ctx, b);
  }
  /* 地の札（峰・村・渡し／曲輪・門・堀の名）。地と一緒に回さず、画面に向けて立てる。
     字の大きさは画面の点で決める。焼いていたころは焼きの細かさ（粗焼きか本焼きか）で
     字の大きさが四倍も違い、寄れば見上げるほど、引けば豆粒になった。 */
  /* 斜めの城では、札と門の押し合いの帯を兵と建物のあとに描く（遊ぶ側の申し出：
     「大手門」の札が兵に埋もれ、押し合いの帯が画面を横切っていた）。帯は画面の点で
     決めた短いものにして、門の札の下に付ける */
  const 城立体 = !!(b.map && 城Canvas && 斜め地 && 斜め地.城 && 斜め地.城.画 && 縮 < 1);
  const 角0 = 向きの角();
  const 画面で = (wx, wy, fn) => {
    const [x, y] = 上げ(wx, wy);
    ctx.save(); ctx.translate(x, y); if (角0) ctx.rotate(-角0); ctx.scale(1 / cam.s, 1 / (cam.s * 縮));
    fn(); ctx.restore();
  };
  const 札を立てる = () => {
    /* 広い盤の城攻めでは、野の札（峰・村・渡し）と城の札（曲輪・門・堀）の両方を立てる */
    const 札ら = b.map ? (b.map.広い ? [...地の札.野, ...(城Canvas ? 地の札.城 : [])] : (城Canvas ? 地の札.城 : null)) : 地の札.野;
    const 字 = b.map ? 13 : 15;
    if (札ら) for (const p of 札ら) 画面で(p.x, p.y, () => {
      ctx.font = p.font.replace(/[\d.]+px/, `${字}px`); ctx.textAlign = p.align; ctx.lineJoin = "round";
      if (p.縁) { ctx.lineWidth = 3; ctx.strokeStyle = p.st; ctx.strokeText(p.s, 0, 0); }
      ctx.fillStyle = p.fi; ctx.fillText(p.s, 0, 0);
    });
    /* 付城の名（城山の外なので、城の札に焼いていない） */
    if (b.map && b.map.付城) for (const f of b.map.付城) 画面で(f.x, f.y - f.hh - 16, () => {
      ctx.font = `${字}px 'Hiragino Mincho ProN',serif`; ctx.textAlign = "center"; ctx.lineJoin = "round";
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.strokeText(f.name, 0, 0);
      ctx.fillStyle = "rgba(62,64,50,0.95)"; ctx.fillText(f.name, 0, 0);
    });
    if (城立体) 城の帯を描く(b.map, 画面で, ctx);
  };
  if (!城立体) 札を立てる();

  // 布陣段階は自陣の範囲を示す（筋書きの一戦は布陣を動かせないので出さない）
  /* 城攻めの盤には帯を出さない。城攻めの戦は攻め口の方角（face）と寄せ手の側（myFar）を
     持たないので、帯は決め打ちの「盤の北の四割」になり、城の曲輪の中ほどを横切る。寄せ手は
     城の手引きのとおり大手口の前に布陣してあり、帯はその所とも合わない。もとは帯がほとんど
     見えなかったので目立たなかったが、境を読める太さにすると、城を横切る筋になる。
     広い盤の城攻めでは、寄せ手の帯は南の端の野（ownZone）なので、寄せ手の側にだけ出す */
  if (b.phase === "deploy" && !b.筋書き && (!b.map || (b.map.広い && (b.attacker === "P" || b.朝の布陣)))) 自陣の帯を描く(ctx, ownZone(b), S, cam.s, dpr);

  // 川の流れ（mori.js）。水面の筋が下手へ流れる
  if ((!b.map || b.map.広い) && !実の場) 川の流れを描く(ctx, (typeof performance !== "undefined" ? performance.now() : 0) / 1000, 1);
  // 集落の家と湿地の葦（sato.js）。兵を一人ずつ描く寄りでは、兵と前後を重ねて描く
  if ((!b.map || b.map.広い) && 縮 < 1 && !個人絵) {
    // 引いた眺めは、木・家・葦を一度だけ焼いておいた画を貼る（無ければ一本ずつ）
    /* 焼いた画は粗いので、寄って見るときは一本ずつ描く（兵のいない所へ寄ると、
       家と木だけがぼやけて映った） */
    const 焼きで足りる = 斜め地 && 斜め地.木 && 斜め地.木.画
      && cam.s * dpr <= 3 * 斜め地.木.画.width / (斜め地.木.横 || FIELD.w);   // 画素が三倍に伸びるまでは焼いた画で足りる
    if (焼きで足りる) {
      ctx.save(); 視の筆へ(ctx); ctx.scale(1, 1 / 縮);
      ctx.drawImage(斜め地.木.画, 0, -斜め地.木.上, 斜め地.木.横 || FIELD.w, 斜め地.木.縦);
      ctx.restore();
    } else { 里を描く(ctx, cam, W, H); if (斜め.森 === "木") 立木を描く(ctx, cam, W, H); }
  }

  // LOD：近距離＝10人駒、中距離＝50人組、遠距離＝武将隊（GDD 8.10）
  const lod = cam.s >= 0.55 ? "koma" : cam.s >= 0.3 ? "squad" : "corps";
  /* 奥から手前へ描く（GDD 8.10）。

     並びの順に描いていたので、北にいる隊が南の隊の上に重なることがあった。
     光は左上から差し、影は右下へ落ちる――その理屈からすれば、手前（南）の者が
     奥（北）の者を隠すのが道理である。厚みが出て、隊の前後が読めるようになる。 */
  const shown = b.corps.filter((c) => !c.dead).slice().sort((a, z) => 視y(a.x, a.y) - 視y(z.x, z.y));
  for (const c of shown) {
    const isP = c.side === "P";
    if (c.destroyed) continue;
    if (!isP && !c.seen && b.phase === "fight") continue;
    if (c.ambush && !c.revealed && !isP) continue;
    const live = c.squads.filter((q) => q.men > 0);
    /* 絵に出す頭数には床を張る（GDD 8.10）。

       組は五十人組である。それより多い人数が入ることはない――はずだった。
       名簿の組の id が重なると、戦のあとの書き戻しが人数を倍々に膨らませ、
       定員五十の組に十万二千六十八人が入っていた（core/roster.js の
       通し番号を据える を見よ）。その数がそのまま絵の大きさになるので、
       一辺八千画素の青い箱が盤を覆い尽くした。遊ぶ側の申し出は
       「兵数が多くなると、バグで大きな駒が出てくる」であった。

       元は名簿の側で断ってあるが、絵の側にも床を張る。床は五十である――
       組の max も膨れた値を取っていることがあるので、それを当てにはしない。
       何かの拍子に人数が壊れても、盤は読める形で出る。 */
    const 頭数 = (q) => Math.max(0, Math.min(50, Math.round(q.men)));
    if (!live.length) continue;
    // 敵味方の色。輪郭から駒まで、この色で通す（家の色をそのまま使わない）。
    const side = sideColor(c);

    // 隊の輪郭。まとまりが一目で分かるようにする。
    const 上げ所 = live.map((q) => 上げ(q.x, q.y));
    const xs = 上げ所.map((p) => p[0]), ys = 上げ所.map((p) => p[1]);
    const x0 = Math.min(...xs) - 12, x1 = Math.max(...xs) + 12;
    const y0 = Math.min(...ys) - 12, y1 = Math.max(...ys) + 12;
    const on = sel === c.id || selAll;
    const rr = 10;
    /* 隊の枠は、選んでいる隊だけに出す（遊ぶ側の判断。枠が無くても隊は押して選べる）。
       選ぶ当たりは組の広がりと名札で見ている（画面の側の hitCorps）。
       ただし一番引いた眺め（武将隊の段）では、枠そのものが隊の印なので出す。 */
    if (on || lod === "corps") {
    ctx.beginPath();
    ctx.moveTo(x0 + rr, y0);
    ctx.arcTo(x1, y0, x1, y1, rr); ctx.arcTo(x1, y1, x0, y1, rr);
    ctx.arcTo(x0, y1, x0, y0, rr); ctx.arcTo(x0, y0, x1, y0, rr);
    ctx.closePath();
    ctx.fillStyle = side + (on ? "4A" : isP ? "22" : "14");
    ctx.fill();
    /* 敵の隊は斜線で塗り分ける（色に頼らない識別）。

       ただし隊が幾十も重なる盤では、斜線どうしが重なって画面が一面の赤になる。
       斜線の間を広く、色を薄く取り、選んでいる隊だけは元の濃さで引く。 */
    if (!isP) {
      ctx.save(); ctx.clip();
      ctx.strokeStyle = side + (on ? "3A" : "1E"); ctx.lineWidth = (on ? 1.4 : 1.0) / cam.s;
      const 間 = on ? 9 : 17;
      for (let hx = x0 - (y1 - y0); hx < x1; hx += 間) {
        ctx.beginPath(); ctx.moveTo(hx, y1); ctx.lineTo(hx + (y1 - y0), y0); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.strokeStyle = on ? side : side + (isP ? "66" : "99");
    ctx.lineWidth = (on ? 3.4 : isP ? 1.6 : 2.2) / cam.s;
    if (!isP && !on) ctx.setLineDash([7 / cam.s, 5 / cam.s]);
    ctx.stroke();
    ctx.setLineDash([]);
    }

    if (lod === "corps") continue;
    if (個人絵 && 一人ずつ.has(c.id)) { 新絵隊.push(c); continue; }   // 組の体は新絵がまとめて描く（輪郭と選びは残す）

    const bright = shadeHex(side, isP ? 0.18 : 0.16), dark = shadeHex(side, isP ? -0.30 : -0.22);
    const edge = isP ? "rgba(255,255,255,0.95)" : "rgba(28,26,22,0.85)";
    const edge2 = isP ? "rgba(20,20,18,0.55)" : "rgba(28,26,22,0.9)";
    /* 丘や山の向こう斜面に隠れた組は描かない（naname.js 隠れの際） */
    const 見live = 縮 < 1 ? live.filter((q) => !(隠れの際(q.x, q.y) < 画の縦(q.x, q.y) - 4)) : live;
    if (lod === "squad") {
      for (const q of 見live) {
        const fill = q.origin === "直属" ? bright : dark;
        const size = 3.2 + (頭数(q) / 50) * 4.2;
        const [qx, qy] = 上げ(q.x, q.y);
        駒を立てて描く(ctx, qx, qy, q.facing, q.type, fill,
          q.origin === "直属" ? edge : edge2, size / 4.8, 縮);
        if (ARM_STATS[q.type].range > 0) {
          ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.arc(qx, qy, size * 0.75, 0, 7); ctx.stroke();
        }
      }
      continue;
    }
    for (const q of 見live) {
      const rows = Math.ceil(Math.ceil(頭数(q) / 10) / 5);
      const hw = 2 * KOMA + 4, d0 = -4, d1 = (rows - 1) * KOMA + 4;
      const [qx, qy] = 上げ(q.x, q.y);
      const pts = [[-hw, d0], [hw, d0], [hw, d1], [-hw, d1]].map(([a, bb]) => {
        const [ox, oy] = rot(a, bb, q.facing); return [qx + ox, qy + oy];
      });
      ctx.fillStyle = q.reserve ? side + "12" : side + "26";
      ctx.beginPath();
      pts.forEach((pt, i) => (i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])));
      ctx.closePath(); ctx.fill();
    }
    // 噛み合っている組どうしを短い線でつなぐ。どの50人が誰と戦っているかが分かる。
    if (lod === "koma" || lod === "squad") {
      ctx.lineCap = "round";
      for (const q of 見live) {
        if (q.link) {
          const [qx, qy] = 上げ(q.x, q.y), [lx, ly] = 上げ(q.link.x, q.link.y);
          ctx.strokeStyle = "rgba(40,36,28,0.42)"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(lx, ly); ctx.stroke();
          const mx = (qx + lx) / 2, my = (qy + ly) / 2;
          const ang = Math.atan2(ly - qy, lx - qx) + Math.PI / 2;
          ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(mx + Math.cos(ang) * 3.4, my + Math.sin(ang) * 3.4);
          ctx.lineTo(mx - Math.cos(ang) * 3.4, my - Math.sin(ang) * 3.4);
          ctx.stroke();
        } else if (q.aim && b.t - q.aim.t < 1.6 && (sel === c.id || selAll)) {
          ctx.strokeStyle = side + "44"; ctx.lineWidth = 0.8;
          ctx.setLineDash([3, 4]);
          ctx.beginPath(); ctx.moveTo(...上げ(q.x, q.y)); ctx.lineTo(...上げ(q.aim.x, q.aim.y)); ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }
    /* 駒の影（GDD 8.10）。

       地形は左上からの光で描いてあるのに、駒だけが影を持たず、紙の上に浮いて
       見えていた。淡い影を一つ落とすだけで、駒は野に立つ。影はまとめて一筆で
       塗る――駒ごとに色を替えては、千を超える駒で費えが嵩む。 */
    ctx.save();
    ctx.fillStyle = "rgba(40,36,28,0.16)";
    ctx.beginPath();
    for (const q of 見live) {
      const n = Math.ceil(頭数(q) / 10);
      const [qx, qy] = 上げ(q.x, q.y);
      for (let i = 0; i < n; i++) {
        const h1 = Math.sin(q.seed + i * 12.9898), h2 = Math.cos(q.seed + i * 78.233);
        const [ox, oy] = rot(((i % 5) - 2) * KOMA + h1 * 0, Math.floor(i / 5) * KOMA + h2 * 0, q.facing);
        ctx.moveTo(qx + ox + 2.2, qy + oy + 2.6);
        ctx.arc(qx + ox + 1.6, qy + oy + 2.2, 2.6, 0, 7);
      }
    }
    ctx.fill();
    ctx.restore();
    // 組も奥から手前へ
    見live.sort((a, z) => 視y(a.x, a.y) - 視y(z.x, z.y));
    for (const q of 見live) {
      const n = Math.ceil(頭数(q) / 10);
      const dis = q.dis || 0;
      const fill = shadeHex(q.origin === "直属" ? bright : dark, on ? 0.16 : 0);
      const stroke = q.origin === "直属" ? edge : edge2;
      const jit = Math.pow(dis, 1.8) * 2.2;                  // 位置の乱れ（控えめ）
      const spread = dis > 0.62 ? (dis - 0.62) * 2.6 : 0;    // 相当低いときだけ向きが乱れる
      const [qx, qy] = 上げ(q.x, q.y);
      for (let i = 0; i < n; i++) {
        const h1 = Math.sin(q.seed + i * 12.9898), h2 = Math.cos(q.seed + i * 78.233);
        const [ox, oy] = rot(((i % 5) - 2) * KOMA + h1 * jit, Math.floor(i / 5) * KOMA + h2 * jit, q.facing);
        駒を立てて描く(ctx, qx + ox, qy + oy, q.facing + h1 * spread * 2.0, q.type, fill, stroke, 1, 縮);
      }
      if (q.origin === "直属") {           // 直属家臣団は小旗を立てる（GDD 6.3）
        const [fx, fy] = rot(-2 * KOMA - 3, -3, q.facing);
        // 旗竿は画面の上へ立てる（回した眺めでも）
        ctx.save(); ctx.translate(qx + fx, qy + fy); if (向きの角()) ctx.rotate(-向きの角());
        ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -8); ctx.stroke();
        ctx.fillStyle = bright;
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5, -6.2); ctx.lineTo(0, -4.4); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.stroke();
        ctx.restore();
      }
    }
  }
  if (新絵隊.length) {
    新絵の兵描き(ctx, b, 新絵隊, cam, W, H,
      (typeof performance !== "undefined" ? performance.now() : 0) / 1000);
  } else if (typeof performance !== "undefined") 立体を休める(performance.now() / 1000);   // 兵を一人ずつ描かない眺め（駒の絵）。長く続けば、立体の兵の絵の棚を畳む
  // 預けた城（兵描きが呼ばれなかったときは、ここで立てる）と、その傷みの帯
  if (城立体) { if (個人絵) 預けた城を立てる(ctx); 札を立てる(); }
  // 戦いの気配。短く消える細い線と火花だけで、駒を隠さない。
  if (b.fx && b.fx.length) {
    const 上 = 画面の上(), 画一 = 1 / cam.s;
    /* 立ち上る向き（地べたの傾きに合わせた画面の上）。土煙・飛沫・刃の光は、盤の北ではなく
       画面の上へ立てる。北へ立てていたころは、眺めを回すと横へ流れた（矢と同じ取り違え） */
    const 縮0 = 縦の縮み(), 昇向 = [上[0] * 縮0, 上[1] * 縮0];
    for (const f of b.fx) {
      /* 矢と鉄砲の火（GDD 8.11）。射った組の兵から、狙った組の兵へ飛ばす（射の跡） */
      if (f.k === "arrow") { 矢を描く(ctx, f, 上, 画一); continue; }
      if (f.k === "shot") { 火を描く(ctx, f, 上, 画一, 個人絵); continue; }
      /* 斜めの眺めでは、気配もその所の地の高さだけ持ち上げる（起こりの所で量る） */
      ctx.save(); ctx.translate(...揚げ(f.x || 0, f.y || 0));
      try {
      const a = 1 - f.t / f.life;
      if (f.k === "煙") {
        /* 硝煙（GDD 8.11）。

           一斉に放てば、隊の前に白煙の帯が立つ。遠目にも「いま撃った」と
           分かるのはこれである。長く残し、風下へ流れながら膨らんで薄れる。
           立ち上るのは画面の上へ（盤の北へ流していたころは、眺めを回すと煙が
           横へ流れた）。撃った組の絵の兵が盤の居所からずれていれば、そのぶん寄せる */
        const u = f.t / f.life;
        const 寄 = 射の寄せ(f);
        const 昇 = 2.2 + 1.4 * f.t + u * u * 2.2;
        const cx3 = f.x + 寄[0] + (f.vx || 0) * f.t + 上[0] * 昇, cy3 = f.y + 寄[1] + (f.vy || 0) * f.t + 上[1] * 昇;
        const r3 = (f.r0 || 2) + u * 6.0;
        /* 丸を一つ置くと石鹸玉に見える。小さい丸を幾つも重ねて、縁をぼかす。 */
        const 乱3 = f.乱 || 0;
        ctx.globalAlpha = (1 - u) * (1 - u) * 0.20;
        ctx.fillStyle = "#F2F0E8";
        for (let k = 0; k < 5; k++) {
          const ang4 = (乱3 * 6.28 + k * 1.257) + u * 0.6;
          const d4 = r3 * (0.12 + ((乱3 * (3 + k)) % 1) * 0.55);
          ctx.beginPath();
          ctx.arc(cx3 + Math.cos(ang4) * d4, cy3 + Math.sin(ang4) * d4 * 0.75,
            r3 * (0.52 + ((乱3 * (7 + k * 3)) % 1) * 0.42), 0, 7);
          ctx.fill();
        }
      } else if (f.k === "clash") {
        if (個人絵) {
          /* 槍を合わせたしるし（新しい絵・GDD 8.11）。

             白い線が花火のように散るのは、駒の頃の印であった。一人ずつが
             描かれる絵では、刃がぶつかって土が舞うのが自然である。
             足元の土埃と、刃の光をひとつ二つ――それだけでよい。 */
          const 立 = (1 - a);
          ctx.globalAlpha = a * a * 0.34;
          ctx.fillStyle = "#B5A684";
          ctx.beginPath();
          ctx.ellipse(f.x + 昇向[0] * 立 * 2.4, f.y + 昇向[1] * 立 * 2.4, (f.big ? 3.2 : 2.2) + 立 * 5.5,
            ((f.big ? 3.2 : 2.2) + 立 * 5.5) * 0.55, 0, 0, 7);
          ctx.fill();
          if (a > 0.45) {                       // 刃の光は、当たった刹那だけ
            ctx.globalAlpha = (a - 0.45) * 1.5;
            ctx.strokeStyle = f.big ? "#FFE9B0" : "#F2F4F0";
            /* 光は髪ほどの細さに取る。盤の寸法のまま〇.六歩で引くと、寄った絵では白い棒が
               あちこちを向いて浮かび、飛び交う矢と見分けがつかなかった */
            ctx.lineWidth = clamp((f.big ? 1.3 : 1.0) * 画一, 0.05, f.big ? 0.9 : 0.6);
            const ang = f.x * 0.7 + f.y * 1.3;
            for (let k = 0; k < (f.big ? 2 : 1); k++) {
              const a2 = ang + k * 1.9, r2 = (f.big ? 3.4 : 2.4);
              ctx.beginPath();
              ctx.moveTo(f.x + Math.cos(a2) * r2 * 0.3 + 昇向[0] * 2, f.y + Math.sin(a2) * r2 * 0.3 + 昇向[1] * 2);
              ctx.lineTo(f.x + Math.cos(a2) * r2 + 昇向[0] * 2.6, f.y + Math.sin(a2) * r2 + 昇向[1] * 2.6);
              ctx.stroke();
            }
          }
        } else {
          ctx.globalAlpha = a * 0.9;
          ctx.strokeStyle = f.big ? "#E8B24A" : "#FFFFFF";
          ctx.lineWidth = f.big ? 1.4 : 1;
          const r = (f.big ? 5 : 3.5) + (1 - a) * 4;
          for (let k = 0; k < 3; k++) {
            const ang = f.x * 0.7 + f.y * 1.3 + k * 2.1;
            ctx.beginPath();
            ctx.moveTo(f.x + Math.cos(ang) * r * 0.4, f.y + Math.sin(ang) * r * 0.4);
            ctx.lineTo(f.x + Math.cos(ang) * r, f.y + Math.sin(ang) * r);
            ctx.stroke();
          }
        }
      } else if (f.k === "dust") {
        // 立ち上がって薄れる土煙。上へ流れる
        ctx.globalAlpha = a * a * 0.30;
        ctx.fillStyle = "#B9A98A";
        ctx.beginPath();
        ctx.arc(f.x + 昇向[0] * (1 - a) * 5, f.y + 昇向[1] * (1 - a) * 5, (f.r0 || 4) + (1 - a) * 11, 0, 7);
        ctx.fill();
      } else if (f.k === "splash") {
        /* 水飛沫。足元の輪と、跳ね上がる粒。
           白い弧が一つだけだと水滴に見えないので、輪と粒を重ねる。 */
        const r = (f.big ? 5.5 : 4) + (1 - a) * (f.big ? 10 : 7);
        ctx.globalAlpha = a * 0.7;
        ctx.strokeStyle = "#F0F7FA"; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = a * 0.85;
        ctx.fillStyle = "#FFFFFF";
        for (let k = 0; k < 4; k++) {
          const ang = f.x * 0.9 + f.y * 1.7 + k * 1.57;
          const d = r * (0.5 + k * 0.14);
          ctx.beginPath();
          ctx.arc(f.x + Math.cos(ang) * d + 昇向[0] * (1 - a) * 6, f.y + Math.sin(ang) * d * 0.5 + 昇向[1] * (1 - a) * 6, 1.5, 0, 7);
          ctx.fill();
        }
      } else if (f.k === "gate") {
        // 門扉への打ち込み。閃きが横一文字に走る
        ctx.globalAlpha = a * 0.9;
        ctx.strokeStyle = "#FFE8B0"; ctx.lineWidth = 2.2;
        const r = 8 + (1 - a) * 10;
        ctx.beginPath();
        ctx.moveTo(f.x - Math.cos(f.a) * r, f.y - Math.sin(f.a) * r);
        ctx.lineTo(f.x + Math.cos(f.a) * r, f.y + Math.sin(f.a) * r);
        ctx.stroke();
        ctx.globalAlpha = a * 0.45;
        ctx.fillStyle = "#FFF2CE";
        ctx.beginPath(); ctx.arc(f.x, f.y, 4 + (1 - a) * 7, 0, 7); ctx.fill();
      } else if (f.k === "鼓舞") {
        /* 計略「鼓舞」（battle/kobu.js）。届いた隊のまわりに金の輪が広がって薄れる */
        const r = (f.r || 40) * (0.35 + (1 - a) * 0.9);
        ctx.globalAlpha = a * 0.8;
        ctx.strokeStyle = "#E9C45C"; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, r, r * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = a * 0.35;
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, r * 0.8, r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (f.k === "chip") {
        // 飛び散る木屑。撃たれた向きへ飛び、落ちる
        const u = f.t;
        ctx.globalAlpha = a * 0.85;
        ctx.fillStyle = "#8A6B45";
        const cx2 = f.x + f.vx * u - 昇向[0] * 130 * u * u, cy2 = f.y + f.vy * u - 昇向[1] * 130 * u * u;   // 画面の下へ落ちる
        ctx.save(); ctx.translate(cx2, cy2); ctx.rotate(u * 9 + f.x);
        ctx.fillRect(-1.6, -0.9, 3.2, 1.8);
        ctx.restore();
      }
      } finally { ctx.restore(); }
    }
    ctx.globalAlpha = 1;
  }

  /* 木の下に入った隊は、梢に隠れる（GDD 8.1）。

     森に入れば視界は二百六十歩から九十五歩に狭まる。この決まりは前からあり、
     見えぬ敵は盤から落としてもいた。ただ、味方が森へ入っても見た目は野にいる
     ときと変わらないので、「木立に潜んだ」という手応えがまるでなかった。

     駒を先に描き、そのあとで梢をもう一度、透かして被せる。
     木の下にいる隊は葉に紛れ、木を出れば元通りはっきり見える。
     隠す絵と隠れる決まりが、同じ木立を指すことになる。 */
  /* 森を一本ずつの木で描く案では、木そのものが隊を隠すので被せない（mori.js）。
     梢の塊の案では、梢の高さまで持ち上げて被せる */
  const 木で描く = 縮 < 1 && 斜め.森 === "木";
  // 兵を一人ずつ描いているのに一人も映らない隊ばかりのとき（引いた眺めは上で焼いた画を貼った）
  if (木で描く && !実の場 && 個人絵 && !新絵隊.length) 立木を描く(ctx, cam, W, H);
  if ((!b.map || b.map.広い) && !実の場 && !木で描く && (FORESTS.length || WOODS.length)) {
    for (const f of [...WOODS, ...FORESTS]) {
      const 濃 = FORESTS.includes(f);
      ctx.save();
      ctx.translate(...(縮 < 1 && 斜め.森 === "塊" ? 画の揚げ(f.x, f.y) : 揚げ(f.x, f.y)));   // 斜めの眺めでは地（梢）の高さだけ持ち上げる
      ゆらぎ形(ctx, f, 0.96, 0.18);
      ctx.clip();
      /* 濃さの加減。六割まで被せると、木の下の隊がほとんど読めなくなった。
         下知を出す側が自分の隊を見失っては本末転倒である。
         「葉の間から覗いている」ところで止める。 */
      ctx.globalAlpha = 濃 ? 0.42 : 0.26;
      木の梢だけ(ctx, f, 濃, 濃 ? 48 : 22);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();

  // 空模様と日暮れ。地と隊の上、標識の下に被せる
  空模様を被せる(ctx, b, W, H);
  標識を描く(ctx, b, { S, W, H, sel, selAll, shown, 倍: () => cam.s, 人で: (c) => 個人絵 && 一人ずつ.has(c.id), 所: 本陣の所,
    /* 丘や山の陰に隠れた隊の標識は薄く描く。兵は隠れているのに札だけが頂の上に
       浮かぶと、頂の上に立っているように見える */
    陰: (c, x, y) => 縮 < 1 && 隠れの際(x, y) < 画の縦(x, y) - 6 });
}

/* 軍議で選んだ作戦の絵（battle/sakusen.js 作戦の絵）。布陣のあいだだけ、隊の行く先を破線の矢で、伏兵の隠れる所を輪で示す。
   盤の点を画面へ写してから引くので、どの眺めでも同じ太さに見える。長い線は細かく割って、遠近と起伏に沿わせる。
   添える字は、隊の旗と名札に掛からない所を選んで書き、書いた所を返す（名札のほうも、そこを避けて置く） */
function 作戦の絵を描く(ctx, 絵, S, 隊ら = []) {
  const 縁 = "rgba(255,255,255,0.92)", 藍 = "#1F5FA8", 朱 = "#B5372B", 橙 = "#D98A12";
  const 点ら = (線) => { const 出 = []; for (let i = 0; i < 線.length; i++) { const a = 線[Math.max(0, i - 1)], z = 線[i], n = i ? Math.max(1, Math.ceil(Math.hypot(z.x - a.x, z.y - a.y) / 90)) : 1; for (let k = 1; k <= n; k++) 出.push(S(a.x + (z.x - a.x) * k / n, a.y + (z.y - a.y) * k / n)); } return 出; };
  const 引く = (P) => { ctx.beginPath(); let 続 = false; for (const p of P) { if (!p) { 続 = false; continue; } if (続) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); 続 = true; } ctx.stroke(); };
  ctx.save(); ctx.lineCap = "butt"; ctx.lineJoin = "round";
  for (const 線 of 絵.線) {
    const P = 点ら(線), 色 = 線.敵 ? 朱 : 藍, 太 = 線.敵 ? 2.2 : 4;
    ctx.setLineDash([]); ctx.strokeStyle = 縁; ctx.lineWidth = 太 + 3; 引く(P);
    ctx.setLineDash(線.敵 ? [6, 6] : [11, 7]); ctx.strokeStyle = 色; ctx.lineWidth = 太; 引く(P); ctx.setLineDash([]);
    const 先 = P[P.length - 1]; let 元 = null; for (let i = P.length - 2; i >= 0 && 先; i--) if (P[i] && Math.hypot(P[i][0] - 先[0], P[i][1] - 先[1]) > 9) { 元 = P[i]; break; }
    if (!先 || !元) continue;
    const a = Math.atan2(先[1] - 元[1], 先[0] - 元[0]), 長 = 線.敵 ? 10 : 15;
    ctx.beginPath(); ctx.moveTo(先[0] + Math.cos(a) * 長 * 0.6, 先[1] + Math.sin(a) * 長 * 0.6);
    for (const s of [1, -1]) ctx.lineTo(先[0] - Math.cos(a + s * 0.62) * 長, 先[1] - Math.sin(a + s * 0.62) * 長);
    ctx.closePath(); ctx.lineWidth = 3; ctx.strokeStyle = 縁; ctx.stroke(); ctx.fillStyle = 色; ctx.fill();
  }
  for (const r of 絵.輪) {
    let P = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2; P.push(S(r.x + Math.cos(a) * r.r, r.y + Math.sin(a) * r.r)); }
    const 芯 = S(r.x, r.y); if (!芯 || P.some((p) => !p)) continue;
    const 半 = Math.max(...P.map((p) => Math.abs(p[0] - 芯[0]))); if (半 < 15) P = P.map((_, i) => [芯[0] + Math.cos(i / 28 * Math.PI * 2) * 15, 芯[1] + Math.sin(i / 28 * Math.PI * 2) * 11]);   // 引いた眺めでも、指で押せる大きさに
    ctx.globalAlpha = r.選 ? 1 : 0.8; ctx.strokeStyle = 縁; ctx.lineWidth = r.選 ? 7 : 5; 引く(P); ctx.strokeStyle = 橙; ctx.lineWidth = r.選 ? 4 : 2.2; 引く(P);
    if (r.選) { ctx.fillStyle = "rgba(217,138,18,0.20)"; ctx.fill(); } ctx.globalAlpha = 1;
  }
  ctx.font = "600 13px 'Hiragino Sans',sans-serif"; ctx.textAlign = "center"; ctx.lineWidth = 4; ctx.strokeStyle = 縁;
  const 跡 = [], 旗 = 絵.名.length ? 隊ら.map((c) => S(c.x, c.y)).filter(Boolean) : [];
  for (const n of 絵.名) {
    const p = S(n.x, n.y); if (!p) continue;
    const 半 = ctx.measureText(n.文).width / 2 + 4, 当 = ([x, y]) => 旗.filter(([u, v]) => Math.abs(u - x) < 半 + 44 && y > v - 50 && y - 14 < v + 14).length;
    const [x, y] = [[0, 30], [0, -24], [0, 58], [0, -56], [半 + 44, 6], [-半 - 44, 6], [0, 88], [0, -88], [半 + 44, 50], [-半 - 44, 50]].map(([dx, dy]) => [p[0] + dx, p[1] + dy]).reduce((m, q) => (当(q) < 当(m) ? q : m));
    ctx.strokeText(n.文, x, y); ctx.fillStyle = n.色 || "#A9670A"; ctx.fillText(n.文, x, y); 跡.push([x - 半, y - 13 - 16, 半 * 2, 17]);
  }
  ctx.restore();
  return 跡;
}

/* 標識（馬印・名札・士気の帯・狙い札）を、画面の点で描く。盤の眺め（上の drawBattle）と、遠近のある眺め（battle/jitsu/enkin.js）の
   両方が使う。眺 … { S（盤の所 → 画面の点。映らない所なら null）, W, H, sel, selAll, shown（奥から手前へ並べた隊）,
     倍(c, 点)（その所の一歩が何点か）, 人で(c, 点)（兵を一人ずつ描いているか）, 所(c)（絵の本陣の所）, 陰(c, x, y)（山の陰か）,
     向き(c, x, y)（向きの矢の角。無ければ隊の向きのまま）, 濃さ(c, 点)（遠い隊を薄くする割。無ければ一）,
     控える(c, x, y, [左, 上, 右, 下])（描いた所を控える先。無くてよい） } */
export function 標識を描く(ctx, b, 眺) {
  const { S, W, H, sel, selAll, shown } = 眺;
  /* 要所の守りの置き場を選んでいるあいだだけ、置ける橋・瀬・狭い口に小さな輪を出す（ui/BattleScreen.jsx 所を選ぶ押し） */
  if (b.選べる所) for (const z of b.選べる所) {
    const p = S(z.x, z.y); if (!p || p[0] < -20 || p[0] > W + 20 || p[1] < -20 || p[1] > H + 20) continue;
    ctx.save(); ctx.beginPath(); ctx.arc(p[0], p[1], 11, 0, Math.PI * 2); ctx.lineWidth = 5; ctx.strokeStyle = "rgba(20,18,14,0.55)"; ctx.stroke(); ctx.lineWidth = 2.6; ctx.strokeStyle = z.種 === "橋" ? "#F2C14E" : z.種 === "瀬" ? "#7CC6E8" : "#D8D2C0"; ctx.stroke(); ctx.restore();
  }

  /* 名札の重なりを避ける（GDD 8.2）。

     隊が六十を超える盤（関ヶ原）では、名札が中央で折り重なって一枚も読めない。
     置き場を上へ（足りねば下へ）ずらして、空いている所へ逃がす。
     置き場が見つからなければ、そのまま重ねて描く――名が消えるよりはましである。 */
  const 札の跡 = b.作戦の絵 && b.phase === "deploy" ? 作戦の絵を描く(ctx, b.作戦の絵, S, shown) : [];
  const 札の場 = (x0, y, w, h) => {
    for (const dy of [0, -17, 17, -34, 34, -51, 51, -68, 68]) {
      const x = 柵をよける(x0, y + dy, w);           // 縦に立つ柵を避けた横の所（下の 縦柵）
      const r = [x - w / 2 - 4, y + dy - h, w + 8, h + 2];
      let 当 = false;
      for (const o of 札の跡) {
        if (r[0] < o[0] + o[2] && o[0] < r[0] + r[2] && r[1] < o[1] + o[3] && o[1] < r[1] + r[3]) { 当 = true; break; }
      }
      if (!当) { 札の跡.push(r); return [x, y + dy]; }
    }
    return [柵をよける(x0, y, w), y];
  };

  /* 柵に名札を被せない（遊ぶ人の申し出「柵が非常に見にくい」。引いた眺めでは、隊の七十歩前の柵がちょうど名札の
     下に隠れていた）。画の上で縦に立つ柵は、名札を隊のいる側の横へずらして避ける。横に寝る柵は、名札の跡と同じに
     扱い、上か下へ逃がす（跡は、札を描く所より札の丈（十六）だけ上で比べているので、それに合わせる） */
  const 縦柵 = [];
  for (const s of 柵の一覧()) {
    const 端 = [S(s.x0, s.y0), S(s.x1, s.y1)]; if (!端[0] || !端[1]) continue;
    const [[ax, ay], [bx, by]] = 端;
    if (Math.max(ax, bx) < -80 || Math.min(ax, bx) > W + 80 || Math.max(ay, by) < -80 || Math.min(ay, by) > H + 80) continue;
    if (Math.abs(by - ay) >= Math.abs(bx - ax)) 縦柵.push([ax, ay, bx, by]);
    else { const n = Math.max(1, Math.ceil(Math.abs(bx - ax) / 24));
      for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n, y0 = ay + (by - ay) * u, y1 = ay + (by - ay) * v; 札の跡.push([Math.min(ax + (bx - ax) * u, ax + (bx - ax) * v), Math.min(y0, y1) - 3 - 16, Math.abs(bx - ax) / n, Math.abs(y1 - y0) + 6]); } }
  }
  const 柵をよける = (x, y, w) => {                  // y … 名札の上の端
    let 左 = -Infinity, 右 = Infinity;
    for (const [ax, ay, bx, by] of 縦柵) {
      const u0 = Math.max(Math.min(ay, by), y - 2), u1 = Math.min(Math.max(ay, by), y + 18); if (u0 > u1) continue;
      const 所 = (v) => (Math.abs(by - ay) < 1e-6 ? ax : ax + (bx - ax) * (v - ay) / (by - ay)), p = 所(u0), q = 所(u1);
      if (Math.max(p, q) <= x) 左 = Math.max(左, Math.max(p, q) + 7); else if (Math.min(p, q) > x) 右 = Math.min(右, Math.min(p, q) - 7);
    }
    const 半 = w / 2 + 4;
    if (右 - 左 < 半 * 2) return x;                  // 柵と柵のあいだに入らないほど狭ければ、動かさない
    return Math.max(左 + 半, Math.min(右 - 半, x));
  };

  // 標識・文字は画面座標で描く
  for (const c of shown) {
    /* 主人公の手勢（風雲モード・五人長から三百人長。hitori/tezei.js）は上司の隊に属するので、別の隊の印（馬印・名札・
       士気の帯）を出さない。兵は上司の隊のそばに描かれる。遊ぶ人の申し出：「10人組でも所属する武将とは別個として
       認識されています…あくまでも武将に所属する部隊なので、別個にする必要はない」 */
    if (c.手勢) continue;
    const isP = c.side === "P";
    const side = sideColor(c);          // 馬印も足元の印も、敵味方の色で描く
    /* 武将は隊の後ろ寄りに描く（c.gx/c.gy が算出済みならそこへ）。

       新しい絵では、同じ場所に兜と甲冑の将と馬廻の方陣が立つ（shinga.js）。
       標識（馬印・足元の駒・名札）を同じ点に重ねると、せっかくの将が
       白い丸と旗に隠れて見えない――遊ぶ側から「将が見えない」との申し出は
       これである。新しい絵のときは、標識だけを将の上へ逃がし、
       細い線で足元へ結ぶ。押せる所（狙い札）も札に付いて動く。 */
    const 芯点 = S(c.x, c.y);
    const 人で = !!芯点 && 眺.人で(c, 芯点);
    const 本 = 人で ? 眺.所(c) : null;
    const 将所 = 本 || { x: c.gx == null ? c.x : c.gx, y: c.gy == null ? c.y : c.gy };
    const 点 = S(将所.x, 将所.y); if (!点) continue;                   // 遠近のある眺めで、目の後ろの隊
    const [x, y0] = 点, 濃 = 眺.濃さ && sel !== c.id && !selAll ? 眺.濃さ(c, 点) : 1;
    if (眺.濃さ && (濃 < 0.12 || x < -120 || x > 眺.W + 120 || y0 < -60 || y0 > 眺.H + 160)) continue;
    /* 逃がす高さは、将の背丈より高く取る。実測で、将の丈は寄り七.二倍のとき
       五十二点ほど――二十六×倍×〇.三では札の底が将の兜に掛かっていた。 */
    const 逃 = 人で && !c.destroyed ? Math.min(92, Math.max(34, 30 * 眺.倍(c, 点) * 0.38)) : 0;
    const y = y0 - 逃;
    ctx.globalAlpha = 濃;
    if (逃 > 0) {                                  // 標識と将を結ぶ細い線
      ctx.strokeStyle = "rgba(60,58,50,0.45)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x, y0 - 4); ctx.stroke();
    }
    if (c.destroyed) {
      ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.fillRect(x - 26, y - 10, 52, 19);
      ctx.strokeStyle = side; ctx.lineWidth = 1; ctx.strokeRect(x - 26, y - 10, 52, 19);
      ctx.fillStyle = "#8A8478"; ctx.font = "12px sans-serif"; ctx.fillText("壊滅", x - 12, y + 4);
      continue;
    }
    /* 去就の定まらぬ隊は、敵でも味方でもないので隠さない（GDD 8.9）。
       松尾山にも南宮山にも、旗指物を立てた一万五千が白昼堂々と居座っている。
       それを「敵影」と点線で描くのは、見えているものを見えぬことにする話である。 */
    if (!isP && !c.seen && !c.日和見 && b.phase === "fight") {
      const 見た点 = c.lastSeen && b.t - c.lastSeen.t < 45 ? S(c.lastSeen.x, c.lastSeen.y) : null;
      if (見た点) {
        const [lx, ly] = 見た点;
        ctx.strokeStyle = side + "88"; ctx.setLineDash([5, 5]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(lx, ly, 28, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = side; ctx.font = "12px sans-serif"; ctx.fillText("敵影", lx - 13, ly + 4);
      }
      continue;
    }
    if (c.ambush && !c.revealed && !isP) continue;

    /* 山の陰の隊の標識は薄く */
    ctx.globalAlpha = (c.routed || c.withdraw ? 0.55 : 1) * (眺.陰(c, 将所.x, 将所.y) ? 0.45 : 1) * 濃;
    // 武将の居場所は馬印で示す。総大将は旗を二本立て、金の輪をつける。
    const lord = c.gen.lord && !c.detach;
    const H = lord ? 30 : 22;
    ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x, y - H); ctx.stroke();
    ctx.strokeStyle = "#3A382F"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x, y - H); ctx.stroke();
    const banner = (top, w2, h2) => {
      ctx.fillStyle = side;
      ctx.fillRect(x + 1, y - top, w2, h2);
      ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 1;
      ctx.strokeRect(x + 1, y - top, w2, h2);
    };
    banner(H, 11, 8);
    if (lord) banner(H - 10, 11, 8);
    // 足元の駒
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, sel === c.id ? 8 : 6.4, 0, 7); ctx.fill();
    ctx.fillStyle = side; ctx.beginPath(); ctx.arc(x, y, sel === c.id ? 5.6 : 4.2, 0, 7); ctx.fill();
    if (lord) {
      ctx.strokeStyle = "#D8B24A"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.stroke();
    }
    if (sel === c.id || selAll) {
      ctx.fillStyle = side + "33";
      ctx.beginPath(); ctx.arc(x, y, 20, 0, 7); ctx.fill();
      ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.stroke();
      ctx.strokeStyle = side; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.stroke();
      // 向きを示す矢
      const 矢 = 眺.向き ? 眺.向き(c, 将所.x, 将所.y) : c.facing;
      const fx2 = x + Math.cos(矢) * 24, fy2 = y + Math.sin(矢) * 24;
      ctx.strokeStyle = side; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(矢) * 15, y + Math.sin(矢) * 15); ctx.lineTo(fx2, fy2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(fx2, fy2);
      ctx.lineTo(fx2 + Math.cos(矢 + 2.5) * 6, fy2 + Math.sin(矢 + 2.5) * 6);
      ctx.lineTo(fx2 + Math.cos(矢 - 2.5) * 6, fy2 + Math.sin(矢 - 2.5) * 6);
      ctx.closePath(); ctx.fillStyle = side; ctx.fill();
    }
    ctx.globalAlpha = 濃;

    /* 狙い札（GDD 8.2）。

       敵をタップして接戦に向かわせる仕掛けは、隊が重なると押せなくなる。
       槍を合わせている最中の敵はなおさらで、味方の駒と重なって指が届かない。

       名札は、もともと重ならぬよう逃がして並べてある（上の 札の場）。
       味方の隊を選んでいるあいだ、敵の名札をそのまま「狙い札」とする。
       札には的の輪を添え、押せば、その隊へ差し向けられる。 */
    const 狙える = (sel || selAll) && !isP && !c.日和見 && !c.detach && b.phase === "fight";
    /* 分遣の札は役目（側面攻撃、丘取り…）で出す。ただし退きに入ると役目は
       解かれる（corps.js の 退かせる が c.task を落とす）ので、そのままでは
       札に「null」と出た。役目が無ければ隊の名を出す。 */
    const label = c.detach ? `${任の名(c.task) || c.name}${c.autonomous ? "・自律" : ""}`
      : c.ally ? `${c.name}（${c.ally}）` : c.name;
    ctx.font = c.detach ? "11px 'Hiragino Sans',sans-serif" : "600 13px 'Hiragino Sans',sans-serif";
    const w = ctx.measureText(label).width + (狙える ? 15 : 0);
    const ly0 = (c.gen.lord && !c.detach ? 34 : 26) + 14;
    const [札x, 札y] = 札の場(x, y - ly0, w, 16), ly = y - 札y;
    ctx.fillStyle = 狙える ? "rgba(255,246,240,0.96)" : "rgba(255,255,255,0.85)";
    ctx.fillRect(札x - w / 2 - 4, y - ly, w + 8, 16);
    if (眺.控える) 眺.控える(c, x, y, [札x - w / 2 - 6, y - ly - 3, 札x + w / 2 + 6, y - ly + 19]);
    if (狙える) {
      b.狙い札.push({ id: c.id, x: 札x - w / 2 - 8, y: y - ly - 4, w: w + 16, h: 24 });
      ctx.strokeStyle = side; ctx.lineWidth = 1.4;
      ctx.strokeRect(札x - w / 2 - 4, y - ly, w + 8, 16);
      // 的の輪
      const tx2 = 札x - w / 2 + 3, ty2 = y - ly + 8;
      ctx.strokeStyle = side; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(tx2, ty2, 4.6, 0, 7); ctx.stroke();
      ctx.fillStyle = side;
      ctx.beginPath(); ctx.arc(tx2, ty2, 1.7, 0, 7); ctx.fill();
    }
    /* 名札が駒から離れたら、細い線で結ぶ。どの隊の名かが分からなくなる。 */
    if (Math.abs(ly - ly0) > 4 || Math.abs(札x - x) > w / 2) {
      ctx.strokeStyle = "rgba(60,58,50,0.45)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(札x, y - ly + 8); ctx.lineTo(x, y - 10); ctx.stroke();
    }
    ctx.fillStyle = c.detach ? "#5B5850" : "#33332F";
    ctx.fillText(label, 札x - w / 2 + (狙える ? 15 : 0), y - ly + 12);

    // 士気（上段）と陣形維持（下段）を分けて示す
    const coh = c.squads.length ? c.squads.reduce((a, q) => a + q.cohesion, 0) / c.squads.length : 0;
    /* 槍衾の印（GDD 8.4）。構えが立っているあいだ、帯の左に小さく出す。 */
    if (c.衾) {
      ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillRect(x - 36, y + 11, 13, 13);
      ctx.strokeStyle = "#5A6E46"; ctx.lineWidth = 1; ctx.strokeRect(x - 36, y + 11, 13, 13);
      ctx.fillStyle = "#3A4A2E"; ctx.font = "10px 'Hiragino Sans',sans-serif";
      ctx.fillText("衾", x - 34, y + 21);
    }
    ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.fillRect(x - 22, y + 12, 44, 8);
    ctx.fillStyle = c.morale > 55 ? "#5C8C4A" : c.morale > 30 ? "#C89A3A" : "#B0483C";
    ctx.fillRect(x - 22, y + 12, (44 * c.morale) / 100, 4);
    ctx.fillStyle = "#4A6E8A";
    ctx.fillRect(x - 22, y + 16, (44 * coh) / 100, 4);
    if (c.fatigue > 45) {
      ctx.fillStyle = "rgba(154,123,79,0.9)"; ctx.fillRect(x - 22, y + 21, (44 * c.fatigue) / 100, 2);
    }
    /* 隊の様子を示す札。隊が多い盤では、これが一斉に出ると名札と重なって
       どれも読めなくなる。急を要するもの（敗走・撤退）は常に、そうでないものは
       選んでいる隊だけに出す。 */
    const 選中 = sel === c.id || selAll;
    const 急 = c.routed ? ["敗走", "#B0483C"] : c.withdraw ? ["撤退中", "#7C7668"] : null;
    const 常 = c.boxed ? ["密集防御", "#8A6A34"] : c.pinch >= 2 ? ["挟撃", "#B0483C"]
      : c.order === "射撃" ? ["射撃優先", "#4A6E8A"] : null;
    const tag = 急 || ((選中 || shown.length <= 14) ? 常 : null);
    if (tag) { ctx.fillStyle = tag[1]; ctx.font = "11px sans-serif"; ctx.fillText(tag[0], x - tag[0].length * 5.5, y + 34); }
    if (c.ambush && !c.revealed && isP) {
      ctx.strokeStyle = side; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = side; ctx.font = "11px sans-serif"; ctx.fillText("伏兵", x - 11, y + 34);
    }
  }
  ctx.globalAlpha = 1;
}

