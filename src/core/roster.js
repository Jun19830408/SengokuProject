import { ARMS } from "../data/roads.js";
import { castellanOf } from "./rank.js";

/* ------------------------------------------------------- 組の名簿（GDD 6.2）
   武将の直属も地域家臣団も、五十人組の名簿として持つ。
   合戦の損害はこの名簿に書き戻され、補充されない限り欠けたまま次の戦へ持ち越す。 */
export let ROSTER_SEQ = 0;

/* 組の id の通し番号は、記録から引き継がねばならない（GDD 6.2）。

   この数は読み込みのたび〇に戻っていた。戻れば、次に立てた組は
   「ret-nobunaga-1」と名乗る――記録の中に既にある組と同じ名である。
   同じ id の組が二つあると、戦のあとの書き戻し（戦の跡を記す）が
   「その id の生き残りの合計」を、その二つのどちらにも書き込む。戦のたびに倍々で
   膨れ、五万七千で出陣した軍が、城を落とした時には二十一万になっていた。
   実際の記録では、定員五十の組に十万二千六十八人が二つ入っていた。

   記録を読んだら、そこにある番号より先から振る。 */
export function 通し番号を据える(n) {
  if (Number.isFinite(n) && n > ROSTER_SEQ) ROSTER_SEQ = Math.floor(n);
}
export const 組の番 = (id) => {
  const m = /-(\d+)b*$/.exec(String(id || ""));
  return m ? Number(m[1]) : 0;
};

/* 五十人組の名簿を作る。

   mix を渡せば、その兵科の割り（一割きざみの百分率）で組を立てる。
   渡さなければ、これまで通り ARMS の定めの割りになる。
   隊の強さは兵科で変わる（騎馬は槍より白兵に強く、弓鉄砲は遠くへ届く）ので、
   割りを変えれば、そのまま盤の上の駒の形も戦い方も変わる。 */
export function 兵科の割り(mix) {
  if (!mix) return ARMS;
  const 和 = ARMS.reduce((a, x) => a + Math.max(0, mix[x.key] || 0), 0);
  if (和 <= 0) return ARMS;
  return ARMS.map((x) => ({ ...x, ratio: Math.max(0, mix[x.key] || 0) / 和 }));
}

/* 城の蓄えで、その兵科をどこまで立てられるか（GDD 6.3）。

   槍と弓は村々の百姓が自前で携えて出るので、いくらでも立つ。
   騎馬は馬が、鉄砲は鉄砲がなければ立たない。
   割りをそのまま呑めぬときは、足りぬぶんを槍に振り替える。 */
export function 蓄えに合わせる(mix, 人数, 蓄え) {
  const m = { yari: 0, yumi: 0, teppo: 0, kiba: 0, ...(mix || {}) };
  const 和 = ["yari", "yumi", "teppo", "kiba"].reduce((a, k) => a + Math.max(0, m[k]), 0) || 1;
  const 人 = (k) => Math.round(人数 * Math.max(0, m[k]) / 和);
  const 馬 = Math.max(0, Math.floor((蓄え && 蓄え.horse) || 0));
  const 砲 = Math.max(0, Math.floor((蓄え && 蓄え.gun) || 0));
  const 騎 = Math.min(人("kiba"), 馬);
  const 鉄 = Math.min(人("teppo"), 砲);
  const 弓 = 人("yumi");
  const 槍 = Math.max(0, 人数 - 騎 - 鉄 - 弓);      // 足りぬぶんは槍が埋める
  return { yari: 槍, yumi: 弓, teppo: 鉄, kiba: 騎,
    足りぬ馬: Math.max(0, 人("kiba") - 騎), 足りぬ鉄砲: Math.max(0, 人("teppo") - 鉄) };
}

// 名簿に含まれる兵科ごとの人数
export function rosterArms(rost) {
  const out = { yari: 0, yumi: 0, teppo: 0, kiba: 0 };
  for (const q of rost || []) if (out[q.t] != null) out[q.t] += q.m;
  return out;
}

export function newRoster(total, tag, mix) {
  const r = [];
  for (const a of 兵科の割り(mix)) {
    let men = Math.round(total * a.ratio);
    while (men > 0) {
      const m = Math.min(50, men);
      r.push({ id: `${tag}-${++ROSTER_SEQ}`, t: a.key, m, max: 50 });
      men -= m;
    }
  }
  return r;
}

export const rosterSum = (r) => (r || []).reduce((a, q) => a + q.m, 0);

/* 兵を足す。まず欠けた組を埋め、それでも余れば新しい組を立てる。

   埋める順は、手柄の重い組からである。

   もとは名簿の並び順に埋めていた。これでは、幾度も戦って十人まで擦り減った
   古参の組が、いつまでも十人のままということが起きる。次の戦で消えれば、
   長も死ぬ。名を挙げた者ほど死にやすい、という逆さまなことになっていた。

   兵を減らすときは手柄の無い組から削っている（rosterCut）。足すときも同じ
   理屈で、手柄の重い組から埋めるのが筋である。国許で兵を集めれば、まず
   名の知られた組頭の下へ配される――そういう順になる。

   手柄が同じなら、欠けの大きい組を先に埋める。潰れかけた組から手当てする。

   名を挙げた組（五十人長より上。勲功五より上）は、兵種の割に縛られず先に満たす。
   補充は兵種の割（槍五割六分・弓二割一分・騎馬二割・鉄砲三分）で配るので、もとは
   その兵種の取り分の中でしか埋まらなかった。鉄砲の組は取り分が三分しかなく、
   百六十人を補っても五人しか回らない。手柄を挙げやすいのは射手であるのに、
   名を挙げた鉄砲の組ほど欠けたまま次の戦に出て消えていた（tests/kumigashira 三で、
   勲功四十三の鉄砲の組が五十人から十一人まで擦り減り、補充のたびに数人ずつしか
   戻らなかった）。名を挙げた組を満たしたあとの残りを、これまでどおり兵種の割で配る。 */
export function rosterAdd(r, n, tag) {
  if (!r || n <= 0) return r || [];
  let left = Math.round(n);
  // 手柄の重い順、同じなら人数の少ない順（潰れかけた古参が先）
  const 順 = [...r].sort((a, b) => (b.功 || 0) - (a.功 || 0) || a.m - b.m);
  for (const q of 順) {
    if (left <= 0 || (q.功 || 0) < 階の段[1].要) break;          // 名を挙げた組だけ（手柄の重い順に並んでいる）
    if (q.m >= q.max) continue;
    const add = Math.min(q.max - q.m, left);
    q.m += add; left -= add;
  }
  const 割る = left;
  for (const a of ARMS) {
    const want = Math.round(割る * a.ratio);
    let give = want;
    for (const q of 順) {
      if (give <= 0) break;
      if (q.t !== a.key || q.m >= q.max) continue;
      const add = Math.min(q.max - q.m, give);
      q.m += add; give -= add; left -= add;
    }
    while (give > 0) {
      const m = Math.min(50, give);
      r.push({ id: `${tag}-${++ROSTER_SEQ}`, t: a.key, m, max: 50 });
      give -= m; left -= m;
    }
  }
  if (left > 0) for (const q of 順) { if (left <= 0) break; const add = Math.min(q.max - q.m, left); q.m += add; left -= add; }
  return r;
}

// 兵を減らす。人数の少ない組から消していく。
export function rosterCut(r, n) {
  let left = Math.round(n);
  // 手柄の無い組から先に削る。名の知られた長を、帳面の都合で消さない。
  const order = [...r].sort((a, b) => (a.功 || 0) - (b.功 || 0) || a.m - b.m);
  for (const q of order) {
    if (left <= 0) break;
    const take = Math.min(q.m, left);
    q.m -= take; left -= take;
  }
  return r.filter((q) => q.m > 0);
}

// 名簿から n 人ぶんを切り分けて持ち出す（出陣・寄騎）
export function rosterTake(src, n) {
  const out = [];
  let left = Math.round(n);
  /* 手柄のある組から順に連れて行く（GDD 6.2）。

     名の知られた長は、その武将が兵を出すたびに出陣する。留守居に回されて
     いては、二度と手柄を重ねられない。手柄の同じ組どうしでは、充実した
     組を先とする。

     組を割って連れ出すときは、長も出陣する（手柄は連れ出したほうへ移す）。
     もっとも、手柄のある組は先に丸ごと連れ出されるので、割れるのは
     たいてい手柄のない組である。 */
  const order = [...src].sort((a, b) => (b.功 || 0) - (a.功 || 0) || b.m - a.m);
  for (const q of order) {
    if (left <= 0) break;
    if (q.m <= left) { out.push({ id: q.id, t: q.t, m: q.m, max: q.max, 功: q.功 }); left -= q.m; q.m = 0; }
    else {
      out.push({ id: q.id + "b", t: q.t, m: left, max: q.max, 功: q.功 });
      q.m -= left; left = 0; q.功 = 0;
    }
  }
  const rest = src.filter((q) => q.m > 0);
  return { taken: out, rest };
}

// 名簿を保つ。総数と食い違っていれば辻褄を合わせる。
export function rosterSync(holder, key, total, tag) {
  if (!holder[key] || !holder[key].length) holder[key] = newRoster(Math.max(0, total), tag);
  const d = Math.round(total) - rosterSum(holder[key]);
  if (d > 0) rosterAdd(holder[key], d, tag);
  else if (d < 0) holder[key] = rosterCut(holder[key], -d);
  return holder[key];
}

/* ------------------------------------------------ 駒の長（GDD 6.2）

   盤の駒は五十人組であり、名簿の一組と一対一である（corps.js が組の id を
   駒の src に持たせている）。ならば組ひとつに長がひとり居る、と見てよい。

   長の名は、組の id から起こす。控えに文字を持たなくてよいし、同じ組なら
   何度数えても同じ名が出る。補充されても組の id は変わらないので、長は
   生き続けて部下だけが入れ替わる。組が名簿から消えれば、長も死ぬ。

   出陣で組の一部を連れ出すと、連れ出したぶんの id に「b」が付く
   （rosterTake）。末尾の b を落として、元の長の手柄に帰す。 */
export const 組の鍵 = (id) => String(id || "").replace(/b+$/, "");

/* 通称の材料。名も無き足軽の呼び名であるから、姓は持たない。
   十二×十二×六で八百六十四通り。天下の組が一万四千あっても、
   同じ名が居ることはあるが、一つの家の中ではまず重ならない。 */
const 頭 = ["与", "藤", "弥", "喜", "孫", "彦", "源", "太", "半", "新", "又", "小",
  "甚", "伝", "勘", "作", "市", "角", "喜", "宗"];
const 尾 = ["三郎", "七郎", "九郎", "十郎", "兵衛", "太夫", "助", "作", "市", "蔵",
  "介", "八", "右衛門", "左衛門", "次郎", "五郎", "六郎", "四郎"];
const 冠 = ["", "", "", "", "権", "左", "右", "小", "大", "上"];   // 権三郎・左七郎の類

/* 名も無き足軽の通称を、賽で一つ起こす（風雲モードの主人公の初めの名。遊ぶ人の申し出：「プレイヤーの最初の名前は与平ですが、
   ランダムでその都度変えてください」）。材料は組頭の名（下の 長の名）と同じ */
export function 通称を起こす(rand = Math.random) {
  const 引く = (a) => a[Math.floor(rand() * a.length) % a.length];
  return 引く(冠) + 引く(頭) + 引く(尾);
}

/* 組の id から、その長の通称を起こす。字を控えずに済ませるための決め打ちである。

   代を添えるのは、長が武将に取り立てられて組を離れたときのためである。
   組はそのまま残り、次の者が長に立つ。代を進めなければ、同じ名の者が
   もう一度そこに現れることになる。 */
export function 長の名(id, 代) {
  const k = 組の鍵(id) + (代 ? `#${代}` : "");
  let h = 2166136261;
  for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return 冠[(h >>> 20) % 冠.length] + 頭[h % 頭.length] + 尾[(h >>> 8) % 尾.length];
}

// 物頭に届いた組（武将に取り立てられる者）を探す
export const 物頭の要 = () => 階の段[階の段.length - 1].要;
export function 取り立てるべき組(rost) {
  let 出 = null;
  for (const q of rost || []) {
    if ((q.功 || 0) < 階の段[階の段.length - 1].要) continue;
    if (!出 || q.功 > 出.功) 出 = q;
  }
  return 出;
}

/* 階（GDD 6.4）。勲功で位が上がる。

   十人長・五十人長といっても、盤の駒はつねに五十人組である。人数そのもの
   ではなく、位の名と受け取るのがよい。物頭に届いた者は、武将に取り立てる
   資格を得る（house.js の makePromotion がここを見る）。 */
/* 勲功の目盛り。

   もとは物頭を六十に置いていた。ところが損害を書き戻して実物どおりに測ると、
   百六十戦を重ねても誰も届かなかった。名を挙げた古参が全滅すれば勲功ごと
   消えて振り出しに戻るので、頂は上下して積み上がらないのである。

     五十人長（五）　　　　二戦
     百人長（十五）　　　十二戦
     三百人長（三十五）　九十五戦
     物頭（六十）　　　　百六十戦でも届かず

   物頭に届いて武将に取り立てられる道が、事実上閉じていた。三十へ下げる。
   三百人長の三十五より軽くなるので、三百人長も三十へ寄せ、間を詰めた。
   「組が消えれば長も死ぬ」筋はそのままに、生き延びた者には手の届く梯子とする。 */
export const 階の段 = [
  { 名: "十人長", 要: 0 }, { 名: "五十人長", 要: 5 }, { 名: "百人長", 要: 12 },
  { 名: "三百人長", 要: 20 }, { 名: "物頭", 要: 30 },
];
export const 長の階 = (勲) => {
  let out = 階の段[0];
  for (const x of 階の段) if ((勲 || 0) >= x.要) out = x;
  return out.名;
};

/* 戦のあと、いちばん働いた組頭を戦国記に残す（GDD 6.2）。

   遊ぶ側には盤の上の一人ひとりの働きは見えない。だが数字は動いている。
   その日いちばん討ち取った組の長を、名を挙げて記す。

   討ち取った相手は、敵の組頭ではなく、敵の隊を率いた武将の名で書く。
   他家の組頭まで控えれば記録が膨らむし、そこまでは要らない。
   「福留親政の手勢の一隊を破った」で、誰と戦ったかは十分に伝わる。 */
export function 組頭の働きを記す(s, b, 我side, 場) {
  const 功 = b.武功 || {};
  if (!Object.keys(功).length) return;
  /* 組は武将の直属だけでなく、城の地域家臣団や出征中の軍にもある。
     討って出た兵の多くは城の名簿から出るので、そこを見ねば何も見つからない。 */
  const 我組 = [];
  const 拾 = (rost, 主) => { for (const q of rost || []) 我組.push({ q, 主 }); };
  for (const gen of s.generals) if (gen.faction === s.player) 拾(gen.rost, gen.name);
  for (const c of s.castles) if (c.faction === s.player) 拾(c.rost, `${c.name}の地の兵`);
  for (const a of s.armies || []) if (a.faction === s.player) 拾(a.rost, "出征の兵");
  let 頭 = null;
  for (const x of 我組) {
    const n = 功[組の鍵(x.q.id)];
    if (n && (!頭 || n > 頭.n)) 頭 = { n, ...x };
  }
  if (!頭 || 頭.n < 2) return;                        // 一駒では、まだ記すに足りない
  const 敵 = b.corps.filter((c) => c.side !== 我side && c.gen)
    .sort((a, c) => Object.values(c.loss || {}).reduce((x, y) => x + y, 0)
      - Object.values(a.loss || {}).reduce((x, y) => x + y, 0))[0];
  const 名 = 長の名(頭.q.id, 頭.q.代);
  const 階 = 長の階((頭.q.功 || 0) + 頭.n);
  s.chronicle.push({ y: s.year, m: s.month,
    text: `${場 ? `${場}下の戦で、` : ""}${頭.主}の${名}が`
      + `${敵 && 敵.gen ? `${敵.gen.name}の手勢の` : "敵の"}一隊を${頭.n}つまで破った。`
      + `${階 === "物頭" ? `${名}は物頭の勲功に達している。` : `いまは${階}である。`}` });
}

/* ここに置く理由。

   もとは画面（ui/panels.jsx）の中にあった。ところが画面の中にあるものは、
   実際に描いて字を拾わねば確かめられない。以前も同じことをして、戦国記の
   一行が正しいかを測れずにいた。測れる場所に置いてから書く。 */

/* 組頭の帳（GDD 6.2）。

   盤の駒は五十人組であり、名簿の一組と一対一である。組ひとつに長がひとり
   居て、敵の駒を討ち取るたびに手柄が積まれる。名は組の id から起こすので、
   補充されても同じ長のままであり、組が全滅すれば長も消える。

   載せるのは手柄を挙げた者だけである。一度も働いていない長まで並べては、
   帳面が数百行になって読めない。手柄を挙げた瞬間から、この帳に名が載る。

   勲功が物頭に届いた者は、武将に取り立てる資格を得る。 */
export function 組頭の帳(g) {
  const 出 = [];
  /* 誰の隊の組頭かを添える。

     組は三つの居場所を渡り歩く。城の名簿に控え、出陣で軍の名簿へ移り、
     盤の上では武将の隊に組み込まれる。ゆえに「いまどこの名簿にあるか」で
     答えては、城に戻ったとたん「地域家臣団」としか言えなくなる。

     隊は武将に属している。組が盤の上で誰の下に立ったかは、戦のあとに
     組そのものへ刻んである（q.将／MapScreen の writeBackRosters）。
     手柄を立てた組は必ず盤に立っているのだから、刻みは必ずある。

     刻みの無い組（この仕掛けより前の記録）は、居場所から当てる。
     城なら城主、軍なら率いる将、武将の名簿ならその武将である。 */
  const 将の名 = (id) => {
    const x = g.generals.find((q) => q.id === id);
    return x ? x.name : null;
  };
  const 見 = (rost, 所, 控, 種) => {
    for (const q of rost || []) {
      if (!q.功) continue;
      出.push({ 鍵: 組の鍵(q.id), 名: 長の名(q.id), 功: q.功, 階: 長の階(q.功), 兵: q.m,
        所, 属: (q.将 && 将の名(q.将)) || 控, 種 });
    }
  };
  for (const gen of g.generals) {
    if (gen.faction !== g.player || gen.captive) continue;
    const c = g.castles.find((x) => x.id === gen.at);
    見(gen.rost, c ? c.name : "出征中", gen.name, "直属");
  }
  for (const c of g.castles) {
    if (c.faction !== g.player) continue;
    const 主 = castellanOf(g, c);
    見(c.rost, c.name, 主 ? 主.name : "城主なし", "城の兵");
  }
  for (const a of g.armies || []) {
    if (a.faction !== g.player) continue;
    const 将ら = (a.gens || []).map((id) => g.generals.find((x) => x.id === id)).filter(Boolean);
    const 大将 = [...将ら].sort((x, y) => (y.lead || 0) - (x.lead || 0))[0];
    見(a.rost, "出征中", 大将 ? 大将.name : "将なし", "軍の兵");
  }
  /* 割って連れ出した組は鍵で束ねる（出陣で組を分けると id に b が付く）。
     居場所は、人数の多いほうを採る。半端な五人のほうを出しても仕方がない。 */
  const 束 = new Map();
  for (const x of 出) {
    const y = 束.get(x.鍵);
    if (y) {
      y.功 += x.功;
      if (x.兵 > y.兵) { y.所 = x.所; y.属 = x.属; y.種 = x.種; }
      y.兵 += x.兵;
      y.階 = 長の階(y.功);
    } else 束.set(x.鍵, { ...x });
  }
  return [...束.values()].sort((a, b) => b.功 - a.功);
}


/* ------------------------------------------- 戦の跡を名簿へ書き戻す（GDD 6.2）

   合戦が終わったら、盤の上で起きたことを名簿へ帰す。帰すのは三つである。

     生き残り　どの組が何人残ったか
     手柄　　　どの組が敵の駒を幾つ討ち取ったか
     将　　　　どの武将の隊で戦ったか

   三つめが要る。組は三つの居場所を渡り歩くからである。城の名簿に控え、
   出陣で軍の名簿へ移り、盤の上では武将の隊に組み込まれる。「いまどこの
   名簿にあるか」だけを見ていては、城に戻ったとたん「地域家臣団」としか
   言えなくなる。隊は武将に属しているのだから、誰の下で戦ったかを組に
   刻んでおく。

   ここに置く理由。もとは画面（ui/MapScreen.jsx）の中にあり、実際に月を
   送って合戦を通さねば確かめられなかった。測れる場所に置いてから書く。 */
/* 分遣した隊の id は「武将の id ＋ # ＋ 役」である（corps.js）。
   側面へ回った組も、高みへ登った組も、率いているのは元の武将である。
   刻むのは役ではなく人であるから、# より前を採る。 */
const 隊の主 = (id) => String(id || "").split("#")[0];

export function 戦の跡(corpsList, b) {
  const 生 = new Map();          // 組の id → 生き残り
  const 将 = new Map();          // 組の鍵 → 率いた武将の id
  /* 盤の上の隊だけでなく、散った組（分遣が畳まれるときに兵の尽きた組）も読む。
     読まねば損害が書き戻されず、討ち死にした組が古い人数のまま城へ帰る。 */
  const 皆 = [...(corpsList || []), ...((b && b.散った) || [])];
  for (const c of 皆) {
    for (const q of c.squads || []) {
      if (!q.src) continue;
      生.set(q.src, (生.get(q.src) || 0) + Math.max(0, Math.round(q.men)));
      将.set(組の鍵(q.src), 隊の主(c.id));
    }
  }
  return { 生, 将, 功: (b && b.武功) || {} };
}

/* 一つの名簿へ、戦の跡を書き戻す。全滅した組は名簿から落ちる（長も死ぬ）。 */
export function 戦の跡を記す(rost, 跡) {
  if (!rost) return [];
  for (const q of rost) {
    /* 五十人組は五十人を超えない。これは名簿の根の決まりであって、
       盤の上の組も定員までしか立たない。にもかかわらず、ここで定員を
       超える人数が書き込まれることがあった――同じ id の組が二つあると、
       跡.生 がその id の生き残りを足し合わせてしまうからである
       （id が重なる元は 通し番号を据える の注記を見よ）。
       書き戻しの側でも床を張る。ここで止めておけば、どこかで id が
       重なっても、兵が湧き出すところまでは行かない。 */
    if (跡.生.has(q.id)) q.m = Math.min(跡.生.get(q.id), q.max || 50);
    const 鍵 = 組の鍵(q.id);
    const 得 = 跡.功[鍵];
    if (得) q.功 = (q.功 || 0) + 得;
    if (跡.将.has(鍵)) q.将 = 跡.将.get(鍵);
  }
  return rost.filter((q) => q.m > 0);
}

/* ------------------------------------------ 名簿を繕う（GDD 6.2）

   既に膨れてしまった記録を直す。直すのは二つ。

     定員を超えた組　　五十人組に十万人が入っている。定員まで戻す。
     id の重なった組　　同じ id の組には、改めて別の番号を振る。

   どちらも「名簿の和」を変えるので、持ち主の人数（直属・地の兵・軍の総勢）も
   名簿に合わせ直さねばならない。合わせ直さねば、総勢を組み直す筋を通った
   とたんに人数が元へ戻る（軍の損を分ける の注記と同じ理屈である）。

   返すのは、戻した人数である。 */
export function 名簿を繕う(rost, tag) {
  if (!rost || !rost.length) return 0;
  let 戻し = 0;
  // この名簿にある番号より先から振る（振り直した先が重ならぬように）
  for (const q of rost) 通し番号を据える(組の番(q.id));
  const 見た = new Set();
  for (const q of rost) {
    const 定 = q.max || 50;
    if (q.m > 定) { 戻し += q.m - 定; q.m = 定; }
    /* 振り直した先が、また重なっては意味がない。通し番号は記録から
       引き継いでいるはずだが、名簿だけを手で繕うこともあるので、
       この名簿の中で空いている番号が出るまで進める。 */
    while (見た.has(q.id)) q.id = `${tag}-${++ROSTER_SEQ}`;
    見た.add(q.id);
  }
  return 戻し;
}

/* ============================================ 軍の損を分ける（GDD 7.4 / 8.6）

   盤の外で起きる戦――着陣の始末、囲みの強攻、後詰、海の上、行き合いの野戦――は、
   損害を「軍の総勢（men）」と「地の兵（local）」からだけ引いていた。将の直属には
   一指も触れない。

   地の兵が尽きた軍は、そこから先いくら討たれても総勢だけが減る。ところが総勢を
   組み直す筋が盤にはいくつもある（城を委ねる、月送りの合流、束ねる）。どれも
   「総勢＝地の兵＋直属の和」で数え直すので、回った途端に総勢が元へ戻る――
   討たれたはずの兵が生き返る。遊ぶ側の申し出は「陣触れで大軍で攻めて連戦し
   続けていると、なぜか兵が増える」であった。実測では、地の兵を使い果たした
   二千六百の軍が、深志城で四百四十七人を失ったのち、城を委ねた途端に
   二千六百へ戻っていた。

   損は地の兵と直属へ、頭数の割で配る。地の兵は名簿（五十人組）から、直属も
   将ごとの名簿から削る。配りきれぬ端数は、手勢の残っている者から順に引く。 */
export function 軍の損を分ける(s, army, 損) {
  if (!army || !(損 > 0)) return 0;
  const 将ら = (army.gens || [])
    .map((id) => ((s || {}).generals || []).find((g) => g.id === id))
    .filter((g) => g && !g.captive);
  const 引 = 損を配る(army, 将ら, 損, `arm-${army.id}`);
  army.men = Math.max(0, army.local + 将ら.reduce((t, g) => t + Math.max(0, g.retinue || 0), 0));
  return 引;
}

/* 城方の損（govern/war.js 着いた月の野戦）も、軍と同じ割で配る。城にいる将の手勢も、城の兵と並んで
   戦っている。もとは地の兵からだけ引いていたので、手勢を抱えた城でも地の兵が先に尽き、落ちた城の
   七割が、軍の着いたその月に落ちていた */
export function 城の損を分ける(s, castle, 損) {
  if (!castle || !(損 > 0)) return 0;
  const 将ら = ((s || {}).generals || []).filter((g) => g.at === castle.id && g.faction === castle.faction && !g.captive);
  return 損を配る(castle, 将ら, 損, `loc-${castle.id}`);
}

/* 持ち主（軍か城）の地の兵と、将ごとの手勢へ、損を頭数の割で配る。引いた人数を返す */
function 損を配る(持ち主, 将ら, 損, 札) {
  const 直 = 将ら.reduce((t, g) => t + Math.max(0, g.retinue || 0), 0);
  const 地 = Math.max(0, 持ち主.local || 0);
  const 総 = 地 + 直;
  持ち主.local = 地;
  if (総 <= 0) return 0;
  const 引 = Math.min(Math.round(損), 総);
  let 地分 = Math.min(地, Math.round(引 * (地 / 総)));
  let 直分 = 引 - 地分;
  if (直分 > 直) { 地分 = Math.min(地, 地分 + (直分 - 直)); 直分 = 直; }
  if (地分 > 0) {
    持ち主.local = 地 - 地分;
    if (持ち主.rost && 持ち主.rost.length) rosterSync(持ち主, "rost", 持ち主.local, 札);
  }
  if (直分 > 0) {
    let 残 = 直分;
    const 並 = [...将ら].sort((a, b) => (b.retinue || 0) - (a.retinue || 0));
    for (const g of 並) {                                  // まず割に応じて
      if (残 <= 0) break;
      const 割 = Math.floor(直分 * (Math.max(0, g.retinue || 0) / 直));
      const 減 = Math.min(Math.max(0, g.retinue || 0), 割, 残);
      if (減 > 0) { g.retinue = Math.max(0, (g.retinue || 0) - 減); 残 -= 減; }
    }
    for (const g of 並) {                                  // 端数は手勢の残る者から
      if (残 <= 0) break;
      const 減 = Math.min(Math.max(0, g.retinue || 0), 残);
      if (減 > 0) { g.retinue = Math.max(0, (g.retinue || 0) - 減); 残 -= 減; }
    }
    for (const g of 将ら) {
      if (g.rost && g.rost.length) rosterSync(g, "rost", Math.max(0, g.retinue || 0), `ret-${g.id}`);
    }
  }
  return 引;
}
