import { 刻みの札, 月の刻み, 十日刻みか } from "./toki.js";
import { extraIncome, fiefWanted, stipendOf, 役の要る身分, 身分の位, 城を明け渡す, 城を守る将, canHoldCastle, castleRankNeed, 尺を量る, 家の尺を改める, 身分を控える, RANKS, 当主の城の主 } from "./rank.js";
import { courtRank } from "./province.js";
import { newRoster, rosterSum, 名簿を繕う, 組の番, 通し番号を据える } from "./roster.js";
import { 姫を整える } from "./hime.js";
import { clamp, fmt, monthsBetween, 姓, 能力を広げる, 能力の欄 } from "./util.js";
import { findPath, findPathVia } from "./paths.js";
import { CASTLES, TOWNS } from "../data/castles.js";
import { SPECIAL_OPTIONS } from "../data/diplo.js";
import { FACTIONS } from "../data/factions.js";
import { GENERALS } from "../data/generals.js";
import { px, py } from "../data/geo.js";
import { PARENT } from "../data/newcomers.js";
import { 改まった名, 改まった名乗り } from "../data/kaimei.js";
import { MOB_POLICY } from "../data/roads.js";
import { 城の上がり, 大身の割, 蔵の目減り, 初めの金 } from "./keizai.js";
import { 城の年貢の割 } from "./gun.js";
import { 能力を見直す } from "../data/nouryoku.js";
import { 城の馬, 城の鉄砲 } from "../data/arms.js";
import { 直属の兵科 } from "../data/arms.js";
import { SUBJECT, masterOf } from "../data/diplo.js";

export const relKey = (a, b) => [a, b].sort().join("|");


/* 盟約の印から相手を取り出す（GDD 12.1）。

   これまで「印にその家の名が含まれるか」で見ていた。印は "a|b" という字であるから、
   字として含まれるかを見ると、"so"（宗家）が "chosokabe|ichijo" に、
   "iga"（伊賀惣国）が "ouchi|shiga" に、"oda"（織田家）が "oda_h|…"（小田家）に、
   それぞれ引っかかる。他家の盟約が自家のものとして数えられていた。
   区切りで分けて、名そのものと突き合わせる。 */
export const 盟約の相手 = (k, fid) => {
  const p = k.split("|");
  return p[0] === fid ? p[1] : p[1] === fid ? p[0] : null;
};
export const 己の盟約 = (k, fid) => 盟約の相手(k, fid) != null;


export function initState(player) {
  const factions = JSON.parse(JSON.stringify(FACTIONS));
  for (const f of Object.values(factions)) f.prestige = 50;
  /* 本拠（GDD 6.4）。家の本城である。陣触れはここから出る。
     当主のいる城を本拠とする。当主が居らねば、いちばん石高の高い城。 */
  const 本拠を定める = (fid, 城ら, 将ら) => {
    const 主 = 将ら.find((x) => x.faction === fid && x.lord);
    if (主 && 主.at && 城ら.some((c) => c.id === 主.at)) return 主.at;
    const 我 = 城ら.filter((c) => c.faction === fid);
    if (!我.length) return null;
    return [...我].sort((a, b) => b.koku - a.koku)[0].id;
  };
  const relations = {};
  const ids = Object.keys(factions);
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    relations[relKey(ids[i], ids[j])] = { trust: 45 + Math.round(Math.random() * 10), state: "中立", until: null };
  }
  // 史実に沿った初めの間柄。阿波の国人は三好に従い、その旗の下にある。
  // 天文十五年（1546）の間柄。史実に拠る。
  const START_TIES = [
    // ── 東国。河越夜戦の直後であり、北条は今川・武田と和を結んだばかり。
    ["hojo", "takeda", "同盟", 74],         // 甲相同盟（天文十三年ごろ成立）
    ["hojo", "imagawa", "不可侵", 58],      // 第二次河東一乱の和睦（天文十四年十月）
    ["takeda", "imagawa", "同盟", 76],      // 甲駿同盟。武田が今川・北条を調停した
    ["hojo", "uesugi_y", "敵対", 8],        // 河越夜戦で山内上杉を破ったばかり
    ["hojo", "koga", "敵対", 10],           // 古河公方も河越で北条に敗れた
    ["uesugi_y", "koga", "同盟", 72],       // 関東管領と古河公方は連合していた
    ["uesugi_y", "imagawa", "同盟", 66],    // 今川は上杉と通じて北条を挟撃した
    ["hojo", "satomi", "敵対", 12],         // 里見は房総で北条と争う
    ["takeda", "murakami", "敵対", 10],     // 武田は信濃で村上と争っていた
    ["takeda", "nagao", "敵対", 22],        // 信濃をめぐり長尾とも緊張
    // ── 東海。松平は今川に従い、織田と争う。
    ["matsudaira", "imagawa", "従属", 64],  // 広忠は今川に依存を深めていた
    ["matsudaira", "oda", "敵対", 8],       // 第二次安城合戦のさなか
    ["oda", "imagawa", "敵対", 12],         // 三河をめぐる争い
    ["oda", "yamato", "敵対", 18],          // 織田三家は同族ながら相争う
    ["oda", "ise", "敵対", 22],
    /* 水野信元は天文十三年に今川と縁を切り（於大の方の離縁がその結果である）、
       織田方に転じた。独立した国人でありながら織田に属し、のちに信長に
       誅されるほど臣下に近い。対等の同盟より、従属のほうが近い。 */
    ["mizuno", "oda", "従属", 68, "oda"],   // 水野は織田の旗の下に転じていた
    ["oda", "saito", "敵対", 20],           // 美濃をめぐる争い
    // ── 畿内・西国
    ["ashikaga", "miyoshi", "従属", 44],    // 将軍家は細川・三好に擁されていた
    ["shingai", "miyoshi", "従属", 78],     // 新開は三好に従う阿波の国人
    ["kagawa", "miyoshi", "従属", 70],      // 讃岐香川も三好の下にある
    ["miyoshi", "honganji", "不可侵", 56],
    ["kobayakawa", "mori", "同盟", 82],     // 小早川は毛利の一族
    ["mori", "ouchi", "従属", 74],          // 毛利は大内に属する安芸の国人
    ["takeda_a", "amago", "従属", 62],      // 安芸武田は尼子を頼む
    ["ouchi", "amago", "敵対", 14],         // 大内と尼子は山陰山陽を争う
    ["ouchi", "otomo", "敵対", 26],         // 北九州をめぐる争い
    ["ryuzoji", "otomo", "従属", 52],       // 龍造寺は大友の傘下にあった
    // ── 九州・四国
    ["shimazu", "ito", "敵対", 16],         // 日向をめぐる争い
    ["chosokabe", "ichijo", "従属", 58],    // 長宗我部は一条を頼っていた
    /* 土佐七雄（GDD 12.2）。一五四六年の土佐は、公家大名の一条を上に戴きつつ、
       中央に本山、東に安芸、西に津野、その間に大平・香宗我部・長宗我部が
       割拠する形であった。もっとも力があったのは本山梅慶（茂宗）で、
       吉良を併せて土佐中央を握り、一条とも長宗我部とも相容れない。 */
    ["ohira", "ichijo", "従属", 60],        // 大平は一条の傘下にある
    ["tsuno", "ichijo", "従属", 56],        // 津野も一条を頼む
    ["motoyama", "ichijo", "敵対", 18],     // 本山は一条と土佐の主を争う
    ["motoyama", "chosokabe", "敵対", 12],  // 本山と長宗我部は宿敵である
    ["motoyama", "ohira", "敵対", 26],      // 本山は吾川へも手を伸ばす
    ["kosokabe", "aki", "同盟", 70],        // 香宗我部は安芸氏と結ぶ
    ["aki", "chosokabe", "敵対", 16],       // 安芸と長宗我部は香美をめぐり争う
    ["kosokabe", "chosokabe", "不可侵", 52],// のちに親泰が養子に入る間柄
    /* 城と大名家の増補（第二期）。立てた六家の、一五四六年の立ち位置。 */
    ["kimotsuki", "shimazu", "敵対", 14],   // 肝付は島津と大隅を争う
    ["kimotsuki", "ito", "同盟", 66],       // 肝付と伊東は島津を挟む
    ["aso", "sagara", "不可侵", 54],        // 阿蘇と相良は肥後を分け合う
    ["aso", "kikuchi", "敵対", 24],         // 菊池（義武）とは相容れない
    ["munakata", "ouchi", "従属", 68],      // 宗像は大内に属する筑前の国人
    ["hatakeyama_k", "miyoshi", "敵対", 16],// 畠山は三好に河内を侵されつつある
    ["hatakeyama_k", "saika", "同盟", 62],  // 紀伊の守護として雑賀と結ぶ
    ["ogasawara", "takeda", "敵対", 10],    // 武田は信濃府中を狙っている
    ["ogasawara", "murakami", "同盟", 68],  // 信濃の国衆は武田に対して結ぶ
    ["kiso", "ogasawara", "従属", 54],      // 木曽は信濃守護の下にある
    ["kiso", "takeda", "敵対", 22],
    ["kono", "ouchi", "不可侵", 54],
    // ── 奥羽
    ["date", "ashina", "同盟", 66],         // 天文の乱を経て和した
    ["nanbu", "kunohe", "従属", 48, "nanbu"],   // 九戸は南部の一族ながら不穏（主は南部）
    ["nanbu", "oura", "従属", 46, "nanbu"],     // 大浦も南部に属する（主は南部）
    ["mogami", "date", "従属", 56],         // 最上は伊達と縁を結ぶ
    /* 初めの間柄の増補（第三期）。一五四六年四月の、上下と縁を書き足す。

       これまで間柄を書いていなかった家は、みな「中立」から始まっていた。
       浅井は家の説き書きに「六角に押さえられ、当主久政は屈従を選んでいる」と
       ありながら、盤の上では六角と何の縁も無い。書き足す。 */
    // ── 畿内・近江
    ["azai", "rokkaku", "従属", 50],        // 久政は六角に屈し、賢政の名まで貰う
    ["bessho", "akamatsu", "従属", 58],     // 別所は赤松の被官として三木に拠る
    ["uragami", "akamatsu", "敵対", 20],    // 浦上政宗は主家赤松から離れつつある
    ["hatano", "miyoshi", "不可侵", 52],    // 波多野は細川晴元方として三好と並ぶ
    ["tsutsui", "miyoshi", "敵対", 22],     // 筒井順昭は大和で三好・木沢と争う
    ["wakasa", "asakura", "不可侵", 56],    // 若狭武田は朝倉の助けを仰ぐ
    ["isshiki", "wakasa", "敵対", 18],      // 丹後一色と若狭武田は境を争う
    // ── 北陸
    ["kaga_ikko", "asakura", "敵対", 12],   // 享禄・天文の乱以来の宿怨
    /* 一向衆の本家は大坂（石山）である。証如の代、山科を焼かれて移った。
       加賀は下間を通じて本山が直に治め、長島願証寺は蓮如の血を引く一族が
       住持する末寺であって、いずれも本山の指図で動く。ゆえに臣従とする。 */
    ["kaga_ikko", "honganji", "臣従", 84],  // 加賀は本願寺の国である
    ["ikko", "honganji", "臣従", 80],       // 長島願証寺も本山の下にある
    ["shiina", "nagao", "従属", 54],        // 椎名は越後長尾を頼む
    ["jinbo", "shiina", "敵対", 18],        // 神保と椎名は越中を二分して争う
    // ── 関東。河越夜戦の直後であり、上杉方の国衆が北条へ靡きはじめる。
    ["narita", "uesugi_y", "従属", 44],     // 成田はなお山内上杉に属する
    ["yura", "uesugi_y", "従属", 46],       // 横瀬（由良）も上杉方
    ["ota", "hojo", "敵対", 12],            // 岩付太田は扇谷の遺臣として北条と戦う
    ["chiba", "hojo", "従属", 52],          // 千葉は北条に接近していた
    ["yuki", "koga", "同盟", 70],           // 結城政勝は古河公方を支える
    ["nasu", "utsunomiya", "敵対", 16],     // 那須と宇都宮は下野の宿敵
    ["oda_h", "satake", "敵対", 18],        // 小田と佐竹は常陸を争う
    ["edo_h", "satake", "従属", 54],        // 水戸江戸氏は佐竹の下にある
    // ── 奥羽
    ["kakizaki", "ando", "従属", 56],       // 蠣崎は下国安東に年貢を納めていた
    ["osaki", "date", "従属", 50],          // 大崎は伊達の介入を受けて久しい
    ["nihonmatsu", "date", "従属", 48],     // 二本松畠山は天文の乱で稙宗方
    ["tamura", "date", "同盟", 60],         // 田村隆顕は伊達と縁を結ぶ
    ["soma", "date", "同盟", 58],           // 相馬顕胤は稙宗の婿である
    ["tendo", "mogami", "敵対", 20],        // 天童は最上八楯の盟主として最上に抗す
    ["shiba", "nanbu", "敵対", 16],         // 高水寺斯波は南部に圧されている
    ["namioka", "nanbu", "不可侵", 50],     // 浪岡北畠は南部の圧を受けつつ保つ
    // ── 中国・四国
    ["nanjo", "amago", "従属", 56],         // 伯耆南条は尼子に属する
    ["mimura", "amago", "従属", 52],        // 三村家親はこのころ尼子方
    ["shoo", "mimura", "敵対", 20],         // 庄と三村は備中を争う
    ["masuda", "ouchi", "従属", 62],        // 石見益田は大内に従う
    ["yoshimi", "ouchi", "従属", 54],       // 吉見も大内の下にある（のち陶に抗す）
    ["yamana", "amago", "敵対", 18],        // 但馬山名は尼子の伸長を防ぐ
    ["kurushima", "kono", "従属", 66],      // 来島村上は河野の水軍である
    ["saionji", "kono", "敵対", 20],        // 西園寺と河野は伊予を分けて争う
    // ── 九州
    ["akizuki", "ouchi", "従属", 60],       // 秋月文種は大内に属する筑前の国人
    ["so", "ouchi", "不可侵", 58],          // 対馬宗氏は大内と通交の利を分かつ
    ["kamachi", "otomo", "従属", 58],       // 蒲池鑑盛は大友に従う筑後の旗頭
    ["shiga", "otomo", "臣従", 80],         // 志賀は大友の一族であり重臣である
    ["kikuchi", "otomo", "敵対", 10],       // 菊池義武は兄義鑑に叛いている
    ["omura", "arima", "従属", 68],         // 大村純忠は有馬晴純の子である
    ["hata", "matsura", "敵対", 24],        // 波多と松浦党は上松浦の旗頭を争う
    ["sagara", "shimazu", "不可侵", 52],    // 相良と島津は肥薩の境で和を保つ
    ["tsuchimochi", "ito", "敵対", 18],     // 土持は伊東と日向を争う
    /* 城と大名家の増補（第四期）。立てた十四家の、一五四六年の立ち位置。 */
    ["hoshino", "otomo", "従属", 62],       // 星野は大友の下にある筑後の国人
    ["tajiri", "otomo", "従属", 58],        // 田尻も大友に属する
    ["negoro", "saika", "同盟", 72],        // 根来と雑賀は紀州の鉄砲衆として結ぶ
    ["negoro", "hatakeyama_k", "不可侵", 54],
    ["yukawa", "hatakeyama_k", "従属", 66], // 湯川は紀伊守護畠山の被官である
    ["yukawa", "saika", "敵対", 22],        // 日高の地をめぐって雑賀と競う
    ["yamana_b", "amago", "従属", 58],      // 山名理興は尼子を頼んで神辺に拠る
    ["yamana_b", "ouchi", "敵対", 8],       // 神辺合戦のさなかである
    ["yamanouchi", "amago", "従属", 52],    // 山内も尼子の下にある備後の国人
    ["yamanouchi", "yamana_b", "同盟", 62],
    ["miura", "amago", "敵対", 12],         // 三浦は高田城を尼子に脅かされ続ける
    ["matsuda", "uragami", "敵対", 16],     // 松田と浦上は備前を二分して争う
    ["ochi", "tsutsui", "敵対", 14],        // 越智は筒井と大和の主を争う
    ["tochi", "tsutsui", "同盟", 64],       // 十市は筒井方に立つ
    ["ochi", "tochi", "敵対", 20],
    ["naito", "hatano", "敵対", 18],        // 丹波守護代の内藤と、八上の波多野
    ["mariyatsu", "hojo", "従属", 54],      // 真里谷の内訌に敗れた信隆は北条を頼む
    ["mariyatsu", "satomi", "敵対", 14],    // 里見は信応を助けて上総を侵す
    ["kyogoku", "azai", "従属", 46],        // 名門京極は、被官であった浅井に擁されている
    ["ii", "imagawa", "従属", 60],          // 井伊は今川の下に置かれ、人質を出している
    /* 初めの間柄の増補（第四期）。第三期で抜けていた伊勢・北陸・奥羽ほか。
       間柄が無いこと自体は差し支えないが、史実に間柄があった所は書く。 */
    // ── 伊勢・志摩。南の国司北畠と、北の国人（長野・神戸・関）が争う
    ["nagano_k", "kitabatake", "敵対", 20], // 長野工藤は北畠と伊勢を分けて争う
    ["kanbe", "kitabatake", "敵対", 24],    // 神戸ら北伊勢の国人も国司に従わない
    ["kuki", "kitabatake", "従属", 58],     // 志摩の九鬼は北畠の被官である
    // ── 北陸。加賀一向一揆に対して、能登畠山と朝倉が共に戦った
    ["hatakeyama", "kaga_ikko", "敵対", 14],
    ["hatakeyama", "asakura", "同盟", 60],  // 享禄・天文の乱以来の共闘
    // ── 越後・佐渡。守護代長尾の下に、揚北衆と佐渡本間がある
    ["agakita", "nagao", "従属", 44],       // 揚北衆は長尾に属しつつ、しばしば背く
    ["honma", "nagao", "従属", 46],         // 佐渡本間は越後の下にある
    // ── 関東。河越夜戦の直後、下野の佐野はなお上杉方
    ["sano", "uesugi_y", "従属", 46],
    ["sano", "utsunomiya", "不可侵", 50],   // 下野の国人どうし、境を侵さない
    // ── 備中。庄と石川は姻戚、三村とは争う
    ["shimizu", "shoo", "同盟", 58],
    ["shimizu", "mimura", "敵対", 22],
    // ── 奥羽。伊達稙宗の縁が北へ広がっている
    ["kokubun", "date", "従属", 46],        // 陸奥宮城の国分は伊達に属する
    ["kasai", "date", "不可侵", 52],        // 葛西晴胤は天文の乱で稙宗方
    ["kasai", "osaki", "敵対", 24],         // 葛西と大崎は境を接して争う
    ["abe", "nanbu", "不可侵", 48],         // 遠野阿曽沼は南部と境を接する
    ["shirakawa", "satake", "敵対", 18],    // 白河結城と佐竹は長年の抗争
    ["shirakawa", "nasu", "敵対", 22],      // 那須とも境目を争う
    ["nikaido", "ashina", "不可侵", 50],    // 須賀川二階堂は蘆名の圧を受けつつ保つ
    ["daihoji", "mogami", "敵対", 22],      // 庄内大宝寺と最上は争う
    ["daihoji", "onodera", "敵対", 20],
    ["onodera", "ando", "敵対", 22],        // 小野寺と安東は雄勝・仙北を争う
    ["onodera", "mogami", "敵対", 20],
    // ── 蝦夷・琉球
    ["ainu_w", "kakizaki", "敵対", 20],     // 蠣崎とアイヌの和議は天文十九年である
    ["ainu_e", "kakizaki", "敵対", 18],
    ["ryukyu", "shimazu", "不可侵", 54],    // 琉球と島津は通交の利を分かつ
  ];
  /* 上下のある間柄には、どちらが上かを書き留めておく（GDD 12.2）。

     書き留めていなかったころは、石高で見当をつけるほかなかった。
     見当は石高の上下でひっくり返るので、三好に従っていた足利将軍家が、
     いつのまにか「三好の主」と読まれ、三好が二人の主に仕えていることになった。
     並びは（下、上）を常とし、逆のものだけ主を書き添えてある。 */
  for (const [a, b, st, tr, 主] of START_TIES) {
    const k = relKey(a, b);
    if (!relations[k]) continue;
    relations[k].state = st; relations[k].trust = tr; relations[k].until = null;
    if (SUBJECT.includes(st)) relations[k].master = 主 || b;
  }
  const specials = {};
  for (const t of TOWNS) specials[t.id] = { state: "中立", faction: null, anger: 0, months: 0 };
  const 盤 = {
    /* 卓（GDD 15.3）。ひとつの遊びを見分ける印。

       これが無いと、記録の置き場は「別の遊びで上書きしようとしている」ことに
       気づけない。実際、新しく始めただけで、進めていた盤が黙って消えた。
       盤ごとに違う印を持たせ、置き場の側で守る。 */
    /* 印は賽から起こす。時計を混ぜてはならない。

       もとは Date.now() を混ぜていた。ところが卓の印は、置き場を守るためだけの
       ものではない。外交・調略・縁組の賽は籤(s.卓, …) から起こしているので、
       印に時計が入っていると、賽を固定しても盤が毎回ずれる。
       同じ種で二度回して 従56/54・臣13/19・城の持ち主まで食い違った。
       ★gaiko が時折倒れていたのもこれである。

       遊ぶ側にとっては Math.random が本物の賽なので、卓ごとに違う印が出る。
       一兆通りあれば、人ひとりの持つ数枚の記録がぶつかることはない。 */
    卓: `t${Math.floor(Math.random() * 1e12).toString(36)}`,
    player, year: 1546, month: 4,
    救援の検め: true,      // 援軍に出した先を攻め取った扱いにする誤り（govern/kaesu.js）は、この版で始めた盤には起きない
    factions,
    castles: 馬と鉄砲を配る(assignKokuCap(CASTLES.map((c) => ({
      ...c, x: px(c.lon), y: py(c.lat),
      najimi: 70,            // 地域家臣団が現城主を受け入れる度合い（GDD 6.2）
      rost: newRoster(c.local, `loc-${c.id}`),   // 地域家臣団の組の名簿
      kokuBase: Math.round(c.koku * 1.25),        // 治水の伸びを測るための元の余地
      /* 田の限りは三段に分かれる（GDD 4.6）。

         盤の総石高 1,258万石は、慶長三年（一五九八）の検地高 1,860万石の
         〇.六八倍である。天文十五年の把握が粗いからであって、地の力が
         それしかないわけではない。竿を入れれば実りは表に出る。

           石高       いま実っている高。開墾で増える
           田畑可能地  開ける余地。治水で広がる（kokuMax）

         初めの田畑可能地は、拠点定義では石高の一.一二五倍であった。岡豊城で
         余地一千六十二石、開墾一手はその十六分なので百七十一石しか開けない。
         石高が百七十一石増えても軍役の器は六人しか増えず、田を開くことと
         兵が増えることの繋がりが読めなかった。一.二五倍に改める。
         一手で三百石ほど開き、三人が働けば七百三十六石になる。
           慶長の高    治水が届く限り。石高の一.四七八倍（kokuCap）
           元禄の高    地の力そのもの。石高の二.〇五一倍（kokuGen）

         元禄十年（一六九七）の郷帳は 2,580万石。慶長からさらに三割九分
         伸びている。新田開発と治水が百年かけて開いた分である。
         この遊びは一六〇〇年の天下統一、一七〇〇年の世界制覇を構想と
         するので、元禄の高をもって地の天井とする。

         はじめから元禄の高までは開けない。一国を丸ごと押さえて検地を
         行ってはじめて、限りが慶長の高から元禄の高へ引き上がる。
         引き上がるだけであって、石高がその場で増えるわけではない。
         そこから先は、みずから治水して田畑可能地を広げ、開墾で田を開く。 */
      kokuMax: Math.round(c.koku * 1.25),          // 開ける余地（拠点定義の一.一二五倍を改める）
      kokuCap: Math.round(c.koku * 1.478),         // 治水の届く限り＝慶長三年の検地高
      kokuGen: Math.round(c.koku * 2.051),         // 地の天井＝元禄十年の検地高
      well: 100,             // 井戸。城工作で傷むと籠城が続かない（GDD 9.2）
      lordId: null, intrigue: false,
    })))),
    // 知行を定めてから、城を預かる者に身分を保証する
    generals: assignRanks(CASTLES, fillKeepers(CASTLES, GENERALS).map((g) => ({
      ...g, unity: clamp(g.retTrain + 8, 30, 100), merit: 0,
      retCap: g.retinue,                        // 軍役の器。加増すれば増える（GDD 6.4）
      /* 本領（GDD 6.4）。その武将が根付く城である。

         これまで持っていたのは「いま居る所」（at）だけであった。ゆえに城を
         落とすと攻めた将が全員そこに住み着き、禄高までがその城の余禄で
         数え直された。出陣しただけで身代が変わる、という妙なことが起きていた。

         武将は城とその城が抱える土地に根付く。居場所と根は別である。
         初めは居る城をそのまま本領とする。 */
      本領: g.at || null,
      /* 望む知行は家の大きさで変わる（rank.js 家の尺）。盤を立てる途中なので、
         拠点定義の城の石高で家の尺を量る。 */
      fief: Math.round(fiefWanted(g, { castles: CASTLES }) * (0.72 + Math.random() * 0.34)),
      rost: newRoster(g.retinue, `ret-${g.id}`, 直属の兵科) }))),
    armies: [], orders: {}, ledger: [], sieges: [], promo: null, campaigns: [],
    relations, specials, plots: [], intel: {}, prev: {},
    hime: [],                                    // 姫（GDD 6.8）。下で家々に配る
    chronicle: [{ y: 1546, m: 4, text: "尾張は織田三家に分かれ、美濃は斎藤道三が握る。天下はまだ遠い。" }],
    能力を広げた: true,                          // 武将帳の値は広げた後のもの（能力の幅を繕う を通さない）
    能力を見直した: true,                        // 見直しも当てた後のもの（data/nouryoku.js）
    郡代: {},                                    // 郡の id → 郡代の id（core/gun.js）。初めはどの郡も城主が兼ねる
  };
  姫を整える(盤);                                 // 家の石高に応じて姫を立てる
  // 家ごとに本拠を据える。陣触れはここから出る。
  for (const fid of Object.keys(盤.factions)) {
    盤.factions[fid].本拠 = 本拠を定める(fid, 盤.castles, 盤.generals);
  }
  /* 家の尺を控え、初めの身分を控える（rank.js 家の尺・身分の境）。
     国主に就けるかは身分で決まるので、国主を据える前に行う。 */
  家の尺を改める(盤);
  国主を据える(盤);                               // 国ごとに国主を一人（GDD 6.4）
  城主の札を据える(盤);                           // 城ごとに城主を一人（GDD 6.4）
  /* 初めの蔵（core/keizai.js）。月の実入りのおよそ半年分を足す。

     年貢は郡を治める者の手腕で増減する（core/gun.js）。治める者は城主であるから、
     城主の札を据えてから勘定する。先に勘定すると、札を据えたあとの月の実入りと
     食い違うことがある。 */
  for (const fid of Object.keys(盤.factions)) {
    const 実入り = 盤.castles.filter((c) => c.faction === fid)
      .reduce((a, c) => a + 城の上がり(c, 城の年貢の割(盤, c)) - c.local * 0.075 * MOB_POLICY[盤.factions[fid].mobilization ?? 1].upkeep, 0);
    盤.factions[fid].gold = 初めの金(盤.factions[fid].gold, 実入り);
  }
  城の名を改める(盤);                             // 始めの年より後の名は当てない（天文十五年の名）
  武将の名を改める(盤);                           // 人の名も同じ。開いた年に合わせた名乗りにする
  return 盤;
}

// 旧いセーブには名簿がない。読み込み時に作る。
export function migrateRosters(s) {
  /* まず、組の通し番号を記録から引き継ぐ（GDD 6.2）。

     これをせずに新しい組を立てると、記録の中の組と同じ id を名乗る。
     id が重なると戦のあとの書き戻しで兵が倍々に膨れる――五万七千で出した
     軍が、城を落とした時には二十一万になっていた。繕うより先に、
     これ以上重ならぬようにする。 */
  let 最 = 0;
  const 見る = (r) => { for (const q of r || []) 最 = Math.max(最, 組の番(q.id)); };
  for (const c of s.castles) 見る(c.rost);
  for (const g of s.generals) { 見る(g.rost); 見る(g.locRost); }
  for (const a of s.armies || []) 見る(a.rost);
  通し番号を据える(最);

  for (const c of s.castles) if (!c.rost) c.rost = newRoster(Math.max(0, c.local), `loc-${c.id}`);
  for (const gq of s.generals) if (!gq.rost) gq.rost = newRoster(Math.max(0, gq.retinue), `ret-${gq.id}`, 直属の兵科);
  for (const a of s.armies || []) if (!a.rost) a.rost = newRoster(Math.max(0, a.local), `arm-${a.id}`);

  /* 既に膨れてしまった記録を繕う。定員を超えた組を定員へ戻し、重なった id に
     別の番号を振る。そのうえで、持ち主の人数を名簿の和へ合わせ直す――
     合わせ直さねば、総勢を数え直す筋を通ったとたんに幻の兵が戻ってくる。 */
  let 戻し = 0;
  /* 引くのは「取り除いた幻の兵のぶんだけ」である。

     はじめは控えの人数を名簿の和で上書きした。ところが古い記録には、
     名簿と控えが元から食い違っている城がいくつもある（名簿を後から足した
     繕いを通っているからである）。上書きすると、幻でもなんでもない兵まで
     消える――この記録では城の兵が百十四万から七十五万へ、三十九万人も
     減った。繕いが記録を壊しては本末転倒である。

     定員を超えていた分を数え、その数だけを控えから引く。食い違いには
     手を触れない（それはそれで、これまでどおり rosterSync が均す）。 */
  const 引く = (持ち主, 鍵, 数) => {
    if (数 > 0) 持ち主[鍵] = Math.max(0, Math.round((持ち主[鍵] || 0) - 数));
  };
  const 将の戻し = new Map();
  for (const c of s.castles) {
    if (!c.rost) continue;
    const 戻 = 名簿を繕う(c.rost, `loc-${c.id}`);
    引く(c, "local", 戻); 戻し += 戻;
  }
  for (const g of s.generals) {
    if (g.rost) {
      const 戻 = 名簿を繕う(g.rost, `ret-${g.id}`);
      引く(g, "retinue", 戻); 戻し += 戻;
      if (戻 > 0) 将の戻し.set(g.id, 戻);
    }
    if (g.locRost) 戻し += 名簿を繕う(g.locRost, `loc-${g.id}`);
  }
  for (const a of s.armies || []) {
    const 戻 = a.rost ? 名簿を繕う(a.rost, `arm-${a.id}`) : 0;
    引く(a, "local", 戻); 戻し += 戻;
    // 軍の総勢は地の兵と直属の和であるから、抱えた将の繕いも総勢から引く
    const 将の分 = (a.gens || []).reduce((t, id) => t + (将の戻し.get(id) || 0), 0);
    引く(a, "men", 戻 + 将の分);
  }
  if (戻し > 0) s.名簿を繕った = (s.名簿を繕った || 0) + 戻し;
  return s;
}

// 名のある将を置いていない城には城代を据える。無人の城があると出陣も守備も成り立たない。
export const KEEPER_NAMES = ["城代", "留守居", "番頭", "代官"];

export function fillKeepers(castles, generals) {
  const out = [...generals];
  for (const c of castles) {
    if (out.some((g) => g.at === c.id && g.faction === c.faction)) continue;
    const k = Math.abs(c.id.split("").reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
    const nm = `${c.name.replace(/城$|御堂$|館$|本願寺$/, "")}${KEEPER_NAMES[k % KEEPER_NAMES.length]}`;
    out.push({
      id: `keeper-${c.id}`, name: nm, faction: c.faction,
      lead: 能力を広げる(52 + (k % 13), "lead"), valor: 能力を広げる(50 + (k % 15), "valor"),
      wit: 能力を広げる(46 + (k % 12), "wit"), gov: 能力を広げる(50 + (k % 14), "gov"),
      loyal: 74 + (k % 16), age: 30 + (k % 22), at: c.id,
      retinue: Math.round(140 + (c.koku / 10000) * 22), retTrain: 52 + (k % 10),
    });
  }
  return out;
}

// 城を預かる者には城主相応の知行を与える。
// 城を任されながら物頭のまま、というのは筋が通らない。
export function assignRanks(castles, generals) {
  // 家中の格を定める。城の数だけ家老を立て、当主のいる城は当主が預かる。
  for (const fid of [...new Set(castles.map((c) => c.faction))]) {
    const cs = castles.filter((c) => c.faction === fid);
    const gs = generals.filter((g) => g.faction === fid);
    if (!cs.length || !gs.length) continue;
    /* 家老・宿老の境は家の大きさで動く（rank.js 家の尺・身分の境）。 */
    const 尺 = 尺を量る(cs.reduce((t, c) => t + c.koku, 0));
    const lord = gs.find((g) => g.lord);
    // 当主が座す城を除いた数だけ、家老が要る
    const seatId = lord ? lord.at : null;
    const need = cs.filter((c) => c.id !== seatId).length;
    // 城ごとに、その城の筆頭を家老に立てる
    for (const c of cs) {
      if (c.id === seatId) continue;
      const here = gs.filter((g) => g.at === c.id && !g.lord);
      if (!here.length) continue;
      const head = [...here].sort((a, b) =>
        (b.lead + b.gov + b.wit) - (a.lead + a.gov + a.wit))[0];
      // 家老の禄高に届くだけの知行を与える。城が小さければ届かぬこともある。
      // 余禄の分け前を見込んで逆算する。
      /* 家老の境は家の尺で動く。小さな家では境が低いが、その城を預かるに要る
         禄高（castleRankNeed）は城の大きさで決まるので、そちらにも届かせる。
         もとの八千四百石は、どの城の要る禄高（高くて八千石）も越えていた。 */
      const 要る = Math.round(Math.max(RANKS[1].min * 尺, castleRankNeed(c)) * 1.05);
      const extra = extraIncome(c);
      const others = here.filter((x) => x !== head).reduce((t, x) => t + (x.fief || 0), 0);
      let want = Math.max(head.fief || 0, 1000);
      for (let i = 0; i < 40; i++) {
        const total = others + want;
        const got = want + (total > 0 ? extra * (want / total) : 0);
        if (got >= 要る) break;
        want = Math.round(want * 1.15) + 300;
        if (want > c.koku * 0.75) break;
      }
      head.fief = want;
    }
    // 当主の知行は家の身代。石高に見合う高を持たせる。
    if (lord) {
      const koku = cs.reduce((t, c) => t + c.koku, 0);
      lord.fief = Math.max(lord.fief || 0, Math.round(koku * 0.22));
    }
    // 宿老は、城を預かる家老の中から選ぶ。城を持たぬ者が宿老になるのは筋が違う。
    // 一城のみの家に宿老は要らない。
    const heads = cs.filter((c) => c.id !== seatId).map((c) => {
      const here = gs.filter((g) => g.at === c.id && !g.lord);
      return here.length
        ? [...here].sort((a, b) => (b.fief || 0) - (a.fief || 0))[0] : null;
    }).filter(Boolean);
    const nSenior = cs.length >= 4 ? Math.max(1, Math.floor(cs.length / 4)) : 0;
    [...heads].sort((a, b) => (b.lead + b.gov + b.wit) - (a.lead + a.gov + a.wit))
      .slice(0, nSenior)
      .forEach((g) => {
        const c = castles.find((x) => x.id === g.at);
        if (!c) return;
        const extra = extraIncome(c);
        const here = gs.filter((x) => x.at === c.id && !x.lord && x !== g);
        const others = here.reduce((t, x) => t + (x.fief || 0), 0);
        let want = g.fief || 0;
        for (let i = 0; i < 40; i++) {
          const total = others + want;
          const got = want + (total > 0 ? extra * (want / total) : 0);
          if (got >= Math.round(RANKS[0].min * 尺 * 1.03)) break;
          want = Math.round(want * 1.12) + 500;
          if (want > c.koku * 0.8) break;
        }
        g.fief = want;
      });
  }
  // 幼き当主には後見を立てる（GDD 6.6）
  for (const fid of [...new Set(castles.map((c) => c.faction))]) {
    const lord = generals.find((g) => g.lord && g.faction === fid);
    if (!lord || (lord.age || 30) >= 15) continue;
    let kin = generals.filter((g) => g.faction === fid && g.id !== lord.id && (g.age || 0) >= 25);
    if (!kin.length) kin = generals.filter((g) => g.faction === fid && g.id !== lord.id && (g.age || 0) >= 18);
    if (!kin.length) continue;
    const sur = 姓(lord.name);
    const pick = [...kin].sort((a, b) =>
      (姓(b.name) === sur ? 1 : 0) - (姓(a.name) === sur ? 1 : 0)
      || (b.lead + b.gov + b.wit) - (a.lead + a.gov + a.wit))[0];
    lord.guardian = pick.id;
    pick.at = lord.at;                       // 後見は当主のもとに詰める
  }
  // 当主の子には家格に応じた知行を宛がう
  for (const c of castles) {
    const lord = generals.find((g) => g.lord && g.faction === c.faction);
    if (!lord) continue;
    const kids = generals.filter((g) => PARENT[g.id] === lord.id && g.at === c.id && !g.lord);
    if (!kids.length) continue;
    const sorted = [...kids].sort((a, b) => (b.age || 0) - (a.age || 0));
    sorted.forEach((k, i) => {
      const floor = i === 0 ? Math.round(c.koku * 0.10) : Math.round(c.koku * 0.055);
      k.fief = Math.max(k.fief || 0, floor);
    });
  }
  // 城ごとに、配った知行が石高の八割を超えぬよう収める（当主の分は御料なので除く）
  for (const c of castles) {
    const gs2 = generals.filter((g) => g.at === c.id && g.faction === c.faction && !g.lord);
    const room = Math.round(c.koku * 0.8);
    let sum = gs2.reduce((a, g) => a + (g.fief || 0), 0);
    if (sum > room && sum > 0) {
      const k = room / sum;
      for (const g of gs2) g.fief = Math.round((g.fief || 0) * k);
    }
  }
  return generals;
}

/* 馬と鉄砲を城へ配る（GDD 6.3）。

   槍と弓は村々の百姓が自前で携えて出るので数えない。
   馬は牧のある国に多く、鉄砲は伝来まもないので持つ家が限られる。
   数の拠りどころは data/arms.js に置いた。 */
export function 馬と鉄砲を配る(castles) {
  const 家の石高 = {};
  for (const c of castles) 家の石高[c.faction] = (家の石高[c.faction] || 0) + c.koku;
  for (const c of castles) {
    if (c.horse == null) c.horse = 城の馬(c);
    if (c.gun == null) c.gun = 城の鉄砲(c, 家の石高[c.faction] || 0);
  }
  return castles;
}

export function assignKokuCap(castles) {
  for (const c of castles) {
    if (c.kokuCap == null) c.kokuCap = Math.round(c.kokuMax * 1.2);
    c.province = c.kuni || null;
  }
  return castles;
}


/* --------------------------------------------------- 難易度（GDD 13.3）
   易しくするために数字を甘くするのではなく、
   他家の動きの速さと厳しさを変える。こちらの兵や石高には手を加えない。 */
/* 難易度で変えるもの、変えないもの（GDD 13.2）。

   もとは世界の速さを一律に上げ下げしていた。他家の内政・攻めの頻度・調略の
   頻度をまとめて掛けるので、易しくすると盤が固まらず、難しくすると三十年で
   巨大勢力ばかりの別のゲームになる。難易度で世界の姿が変わってしまう。

   世界の道理――大名の器量が家の色を決めること、弱い家が外交で身を守ること、
   大身が弱きから呑むこと――は、どの難易度でも同じである。易しいから道理が
   緩む、というのは筋が通らない。

   難易度で変えるのは二つ。

     一　采配の切れ味（aiSharp）… 的をどれだけ正しく選べるか。易しければ二番手
         三番手の城へ向かい、好機を逃す。難しければ最も値打ちのある城を選ぶ。
     二　遊ぶ側への当たり（aiVsPlayer）… 諸家が遊ぶ側の城をどれだけ重く見るか。
         難しければ寄ってたかって狙い、易しければ見逃す。

   世界の速さ（aiGrow・aiEager・aiNeed・aiPlot）にも幅は残すが、狭くする。
   易でも盤は健全に動き、難でも世界の形は大きく変わらない。 */
export const LEVELS = {
  易: {
    name: "易", desc: "他家は的を選び損ね、こちらを狙うことも少ない。まず仕組みを覚えたいときに。",
    aiGrow: 0.8,        // 他家の内政の効き
    aiEager: 0.85,      // 他家が攻めに出る頻度
    aiNeed: 1.20,       // 攻めに要する兵力の比
    aiPlot: 0.6,        // 他家の調略の頻度
    aiSharp: 0.45,      // 最も値打ちのある的を選ぶ確かさ
    aiVsPlayer: 0.75,   // 遊ぶ側の城をどれだけ重く見るか
    reliefP: 1.25,      // こちらへの後詰の来やすさ
    tribute: 1.2,       // こちらの収入
  },
  普通: {
    name: "普通", desc: "この時代のありようをそのまま。",
    aiGrow: 1, aiEager: 1, aiNeed: 1.05, aiPlot: 1,
    aiSharp: 0.8, aiVsPlayer: 1, reliefP: 1, tribute: 1,
  },
  難: {
    name: "難", desc: "他家は的を過たず、隙あらばこちらへ寄ってくる。謀も絶えぬ。",
    aiGrow: 1.2, aiEager: 1.15, aiNeed: 0.95, aiPlot: 1.8,
    aiSharp: 1, aiVsPlayer: 1.6, reliefP: 0.8, tribute: 0.88,
  },
};

export const lv = (s) => LEVELS[s.level || "普通"];


/* --------------------------------------------- 来月の見通し（GDD 4.1）
   月次報告に数字が並ぶだけでは判断ができない。
   何が入り、何が出て、兵糧はいつ尽きるのかを先に示す。 */
export function forecast(s, fid) {
  const f = s.factions[fid];
  const mine = s.castles.filter((c) => c.faction === fid);
  const up = MOB_POLICY[f.mobilization].upkeep;
  const nextMonth = s.month === 12 ? 1 : s.month + 1;
  const harvest = [9, 10, 11].includes(nextMonth) ? 3 : 1;
  let inGold = 0, outGold = 0, inFood = 0, outFood = 0, troops = 0, food = 0;
  let 上がり計 = 0, 総石高 = 0;
  for (const c of mine) {
    const ret = s.generals.filter((x) => x.at === c.id && x.faction === fid && !x.captive)
      .reduce((a, x) => a + x.retinue, 0);
    const t = c.local + ret;
    troops += t; food += c.food;
    // 年貢は郡を治める者の手腕で増減する（core/gun.js。month.js と同じ勘定）
    const 割 = 城の年貢の割(s, c);
    inGold += 城の上がり(c, 割);
    上がり計 += 城の上がり(c, 割); 総石高 += c.koku || 0;
    // 扶持は地の兵にだけ掛かる（手勢は武将の知行が養う。month.js と同じ勘定）
    outGold += c.local * 0.075 * up;
    inFood += Math.round((c.koku / 12) * 0.5 * harvest * (c.min / 80) * 割);
    outFood += Math.round(t * 0.08 * up);
  }
  for (const a of s.armies.filter((x) => x.faction === fid)) {
    troops += a.men;
    outFood += Math.round(a.men * 0.09);
  }
  const g = specialBonus(s, fid, "gold") - specialBonus(s, fid, "upkeep");
  inGold += Math.max(0, g); outGold += Math.max(0, -g);
  // 大身の費えと蔵の目減り（month.js と同じ勘定。core/keizai.js）
  const 大身 = Math.round(上がり計 * 大身の割(総石高));
  const 目減り = 蔵の目減り(f.gold, 上がり計);
  outGold += 大身 + 目減り;
  const netFood = inFood - outFood;
  // 兵糧が尽きるまでの月数。収穫の多い月とそうでない月を織り込んで概算する。
  let left = null;
  if (netFood < 0) {
    let sim = food, m = 0, mo = s.month;
    while (sim > 0 && m < 120) {
      mo = mo === 12 ? 1 : mo + 1;
      const h = [9, 10, 11].includes(mo) ? 3 : 1;
      let gain = 0, loss = 0;
      for (const c of mine) {
        const ret = s.generals.filter((x) => x.at === c.id && x.faction === fid && !x.captive)
          .reduce((a, x) => a + x.retinue, 0);
        gain += Math.round((c.koku / 12) * 0.5 * h * (c.min / 80));
        loss += Math.round((c.local + ret) * 0.08 * up);
      }
      for (const a of s.armies.filter((x) => x.faction === fid)) loss += Math.round(a.men * 0.09);
      sim += gain - loss; m++;
    }
    left = m >= 120 ? null : m;
  }
  return {
    inGold: Math.round(inGold), outGold: Math.round(outGold), netGold: Math.round(inGold - outGold),
    inFood, outFood, netFood, gold: f.gold, food, troops, months: left, harvest: harvest > 1,
    大身, 目減り,
  };
}


export const relOf = (g, a, b) => g.relations[relKey(a, b)] || { trust: 45, state: "中立", until: null };

/* 約束を交わした間柄か（GDD 11.1）。

   朝敵はここから外す。惣無事令を拒んだ家を討つのは天下人の命によるもので、
   私戦ではない。ゆえに、たとえ不可侵や同盟を結んでいても、朝敵となった家へは
   咎めなく兵を出せる。秀吉の小田原はこの形であった――北条と誼を通じていた
   諸家も、こぞって寄せ手に加わった。

   朝敵の帳（s.朝敵）を見るのはここ一箇所である。攻められるか、采配が狙うか、
   約束を破る咎めがあるか――そのすべてがこの関を通る。 */
/* 風雲モードで、遊ぶ人が自ら差配する武将と城（hitori/fuun.js 家老から上：主人公は家老に届けば武将の帳に入り、城主に
   任じられる）。遊ぶ人の申し出：「家老となったら城を任されて城とその周囲の城で合戦をしかけることができる」。
   主人公の仕える家はAIが動かす（s.autoPlay）が、AIの差配（出陣の将と発つ城・兵を寄せる・援軍・後詰・城の内政・調略の的・
   忠誠の移ろい・寿命・家督・恩賞など）は、この武将とその城に手を出さない */
export const 風雲の主のid = "fuun-hero";
export const 風雲の主か = (g) => !!(g && g.風雲の主);
export const 風雲の主の城か = (s, c) => !!(s && s.風雲 && c && c.lordId === 風雲の主のid);
/* 主人公が自分の城から出した軍（ui/MapScreen.jsx の出陣で印を立てる）。加勢・囲み・在陣の始末は、AIでなく遊ぶ人が決める */
export const 風雲の主の軍か = (s, a) => !!(s && s.風雲 && a && a.風雲の主の軍);
/* 家老から上の主人公が、自分の城から仕掛けた戦（風雲の主の軍）で城を取ったときの勲功：城の石高一万石につき（値は仮。
   遊ぶ人に出した案「家老から：自分で仕掛けた戦で城を取る　城の石高一万石につき5」。govern/war.js sackCastle） */
export const 風雲の城を取る勲功 = 1;     // 遊ぶ人の答え「（勲功の速さは）遅めがいいです」により五から一へ（値は仮）
/* ---- 風雲の主人公が大名になる（遊ぶ人の申し出：「風雲モードはモードで、大名でキャンペーンと同じシステムにしてください」。
   大名への道は 家督・下剋上・独立。hitori/daimyo.js・core/house.js pickHeir）。大名になれば、遊ぶ家を主人公の家に替え、
   AIの差配を止める（遊ぶ人がキャンペーンと同じく家を差配する）。値はみな仮 ---- */
export const 風雲の大名か = (s) => !!(s && s.風雲 && s.風雲.身分 === "大名");
/* 風雲の主人公で、まだ大名でない者。AIの差配・寿命・子の生まれ・合戦や落城での討死と捕縛の判じから外す。大名になれば
   キャンペーンの当主と同じに扱う */
export const 風雲で守られるか = (s, g) => !!(g && g.風雲の主 && !風雲の大名か(s));
export function 風雲の主を大名に(s, 道) {
  const f = s && s.風雲; if (!f) return null;
  const g = (s.generals || []).find((x) => x.風雲の主);
  if (!g) return null;
  g.lord = true; g.loyal = 100;
  f.身分 = "大名"; f.上司 = null; f.城を待つ = false;
  f.大名 = { 道, 年: s.year, 月: s.month, 家: g.faction };
  s.player = g.faction;
  s.autoPlay = false;
  const 家 = s.factions[g.faction] || {};
  const 文 = `${g.name}が${道}により${家.name || ""}の当主となった。`;
  f.記 = [...(f.記 || []), { 年: s.year, 月: s.month, 文 }].slice(-60);
  s.chronicle = [...(s.chronicle || []), { y: s.year, m: s.month, text: 文 }];
  s.monthEvents = [...(s.monthEvents || []), 文];
  s.msg = 文;
  return g;
}
/* 主人公が籠っている主人公の城（その囲みは遊ぶ人が決める。主人公が出陣して留守なら、城はAIの差配で守る） */
export const 風雲の主の籠る城か = (s, c) => 風雲の主の城か(s, c)
  && (s.generals || []).some((q) => q.風雲の主 && q.at === c.id && !q.captive);

export const atPeace = (g, a, b) => {
  if ((g.朝敵 || {})[b]) return false;                 // 朝敵へは咎めなく兵を出せる
  const r = relOf(g, a, b);
  return r.state === "不可侵" || r.state === "同盟" || r.state === "臣従" || r.state === "従属";
};

/* その家はまだ在るか（GDD 12.4）。

   家を滅ぼしても、勢力の記録そのもの（名・色・金）は盤に残る。戦国記や捕虜の
   「旧主」の名を出すのに要るからである。残っているだけで、家として立ってはいない。

   これを見ずに金だけを見ていたため、滅んだ家から身代金の申し出が来ていた。
   城を失えば年貢も兵糧も入らぬのに、金二千六百貫を抱えたまま使者を寄越す形である。
   拠るべき城が一つも無ければ、その家はもう無い。 */
export const houseAlive = (g, fid) => !!fid && !!g.factions[fid]
  && g.castles.some((c) => c.faction === fid);

export const intelFresh = (g, castleId) => {
  const i = g.intel[castleId];
  return !!i && monthsBetween(i.y, i.m, g.year, g.month) <= 12;
};

export const specialBonus = (g, fid, key) => {
  let v = 0;
  for (const t of TOWNS) {
    const st = g.specials[t.id];
    if (!st || st.faction !== fid) continue;
    const o = (SPECIAL_OPTIONS[t.kind] || []).find((x) => x.key === st.state);
    if (o && o[key]) v += o[key];
  }
  return v;
};

// 敵城の内情は、偵察するか忍びを味方につけない限り分からない（GDD 11.2 / 13.2）
export const canSee = (g, c) => c.faction === g.player || intelFresh(g, c.id) || specialBonus(g, g.player, "intel") > 0;

export const hid = (g, c, v, digits) => (canSee(g, c) ? (digits === 0 ? Math.round(v) : fmt(v)) : "？");


/* ------------------------------------------------ 旗の下（GDD 12.1）

   従属・臣従は、関係の記録そのものには上下がない。石高の大きいほうを主とする
   （天下の趨勢を判ずる underBanner と同じ理屈）。

   指図が通るのは「自家」と「臣従の家」だけである。
   臣従は旗の下に完全に入り、独立の望みを捨てた間柄ゆえ、こちらの下知が通る。
   同盟・従属は対等か、あるいは緩やかな結びつきであって、
   どの城からどれだけ兵を出すかまで指図できる立場にない。 */
export const factionKoku = (g, fid) => g.castles.filter((c) => c.faction === fid).reduce((a, c) => a + c.koku, 0);

/* 上下のある間柄で、上に立っているのはどの家か（GDD 12.1）。
   結んだときに r.master へ書き留めてある。古い記録には無いので石高で見当をつける。 */
export function 主家(g, a, b) {
  const r = relOf(g, a, b);
  return masterOf(r, a, b, factionKoku(g, a), factionKoku(g, b));
}

/* その家は自分に臣従しているか。

   かつては「臣従の間柄で、石高の大きいほうが主」と決めていた。
   そのため、膝を屈した相手の石高をこちらが追い越した途端、
   主従がひとりでに裏返っていた。書き留めた向きで判ずる。 */
export function isVassal(g, me, other) {
  if (!me || !other || me === other) return false;
  if (relOf(g, me, other).state !== "臣従") return false;
  return 主家(g, me, other) === me;
}

// 自分がその家の下に立っているか（従属・臣従のいずれでも）
export function 膝を屈している(g, me, other) {
  if (!me || !other || me === other) return false;
  if (!SUBJECT.includes(relOf(g, me, other).state)) return false;
  return 主家(g, me, other) === other;
}

/* ------------------------------------------- 旗の下（GDD 12.2）

   膝を屈するのは、その家にとって一生の決めごとである。二人の主は持てない。
   主を替えるには、いったん旗を翻して（独立して）からでなければならない。

   主に付けば、それまで他家と結んでいた誼は解ける。以後、外交は主のものに従う。
   下にある家が自ら結べるのは不可侵まで（主が敵と見ている家とは結べない）。 */
/* 相手を探すのに、関係の帳面を端から端まで繰ってはいけない。

   関係は家と家の組であるから、家が百十三あれば六千三百二十八本になる。
   一家の主を知りたいだけで、その六千三百二十八本を繰り、いちいち鍵の字を
   区切って（split）突き合わせていた。月送り一回に三百九十一ミリ秒かかって
   いたうち、五割八分がこの走査であった。

   家の数だけ回って、鍵を組み立てて引けばよい。百十三回で済む。
   五十六分の一である。家を増やすと関係は二乗で増えるので、
   ここを直しておかないと、家を足すたびに月送りが重くなる。 */
/* 出征中の者の元（GDD 6.4）。

   軍にいる者は城に立たない（at が空）ので、どの城の人事にも出ず、武将の帳にも
   「出征中」としか出なかった。遊ぶ側は褒賞も知行も与えられず、どこから出たかも
   分からない。本領がその家の城ならそこを、なければ出陣元の城を元とする。
   返すのは { 城, 軍, 居所, 様 }。城に立っている者には null を返す。 */
export function 出征の元(g, gen) {
  if (!gen || gen.at != null || gen.captive) return null;
  const 軍 = (g.armies || []).find((a) => (a.gens || []).includes(gen.id)) || null;
  const 自城 = (id) => id && g.castles.find((c) => c.id === id && c.faction === gen.faction);
  const 城 = 自城(gen.本領) || (軍 && 自城(軍.from)) || null;
  const 居所 = 軍 ? g.castles.find((c) => c.id === (軍.在陣 || 軍.at)) || null : null;
  const 行く先 = 軍 && 軍.target ? g.castles.find((c) => c.id === 軍.target) || null : null;
  // いまの様子を一言で（城を囲む／城の下に在陣／道を行く）
  const 様 = !軍 ? "" : 軍.sieging && 居所 ? `${居所.name}を囲む`
    : 軍.在陣 && 居所 ? `${居所.name}に在陣`
    : (軍.path || []).length > 1 ? `${行く先 ? 行く先.name + "へ" : ""}行軍中`
    : 居所 ? `${居所.name}の前` : "行軍中";
  return { 城, 軍, 居所, 様 };
}

export function 主を探す(g, fid) {
  for (const other of Object.keys(g.factions || {})) {
    if (other === fid) continue;
    const r = (g.relations || {})[relKey(fid, other)];
    if (!r || !SUBJECT.includes(r.state)) continue;
    if (r.master === fid) continue;                 // 自分が上に立っている
    return other;                                   // 疑わしきは下とみなす
  }
  return null;
}

// その家が旗の下に置いている家々
export const 旗の下の家 = (g, fid) => Object.keys(g.factions || {})
  .filter((other) => {
    if (other === fid) return false;
    const r = (g.relations || {})[relKey(fid, other)];
    return !!r && SUBJECT.includes(r.state) && r.master === fid;
  });

/* 下に付いた家が、それまで結んでいた誼を解く。
   同盟も不可侵も、主の外交に吸い込まれる。縁組の同盟であれば姫は生家へ戻る。 */
export function 旗の下に入る(g, 下, 上, 解いた) {
  for (const k of Object.keys(g.relations)) {
    const 相 = 盟約の相手(k, 下);
    if (!相 || 相 === 上) continue;
    const r = g.relations[k];
    if (!["同盟", "不可侵"].includes(r.state)) continue;
    const 前 = r.state;
    r.state = "中立"; r.until = null;
    if (r.婚姻) {
      const h = (g.hime || []).find((x) => x.id === r.婚姻);
      if (h) { h.嫁 = null; const 城 = g.castles.find((c) => c.faction === h.faction); if (城) h.at = 城.id; }
      r.婚姻 = null;
    }
    if (解いた) 解いた(相, 前);
  }
}

// 指図の通る間柄か（自家、または臣従の家）
export const underMyBanner = (g, me, other) => me === other || isVassal(g, me, other);

/* 同じ旗の下か（GDD 7.4）。

   underMyBanner は「相手が自分の旗の下にいるか」であって、向きがある。
   援軍の受け渡しのように、どちらが上かを問わず「身内か」を見たい場面では、
   向きを取り違えると味方が敵になる――実測では、臣従した大名に下知して当家の城へ
   援軍を出させたところ、着いた軍が寄せ手と見なされ、自分の城が囲まれた形になった
   （underMyBanner(軍の家, 城の家) は「城の家が軍の家の旗の下か」を問うので、
   主従が逆のときに偽になる）。両の向きを見る。 */
export const 同じ旗の下 = (g, a, b) => !!a && !!b
  && (a === b || underMyBanner(g, a, b) || underMyBanner(g, b, a));

// 頼むことはできるが、指図はできない間柄か（同盟・従属）
export function canAskAid(g, me, other) {
  if (!me || !other || me === other) return false;
  const st = relOf(g, me, other).state;
  if (st === "同盟") return true;
  if (SUBJECT.includes(st)) return 主家(g, me, other) !== me;   // 相手が上（下知が来る側）
  return false;
}

/* ------------------------------------------- 援軍として着いた軍か（GDD 7.4）

   援けに行った先で、援けるはずの相手と戦っていた。

   着いた城と戦うか否かを「旗の下か（underMyBanner ＝ 自家か臣従の家）」だけで
   測っていた。同盟はそこに入らない。対等の間柄であって、指図の通る相手ではない
   からである。そのため、同盟国の求めに応じて援軍を出すと、着いた月にその同盟国と
   野戦が始まった。

   かといって「和を結んでいる家の城なら攻めない」とは決められない。不可侵の相手へ
   覚悟のうえで攻めかかる、という筋はあるからである（約束を破る問いを経て出陣する）。
   決め手は着いた先ではなく、出したときの心づもりである。
   援軍として出した軍には助勢の印をつけ、その印を見て判ずる。

   寄騎（敵城を攻める本隊に付ける援軍）にも aid の印はつくが、助勢はつかない。
   本隊とはぐれて単騎で敵城へ着いても、これまで通り攻める。 */
export function 援けに着く(g, army, castle) {
  if (!army || !castle) return false;
  if (army.faction === castle.faction) return true;      // 自家の城
  /* 旗の下の家どうしは、助勢の印があろうとなかろうと身内である。
     印は他家（同盟・不可侵）へ差し向けた軍を見分けるためのものだった。 */
  if (同じ旗の下(g, army.faction, castle.faction)) return true;
  if (!army.助勢) return false;                          // 攻めるために出た軍
  if (atPeace(g, army.faction, castle.faction)) return true;
  /* 頼まれて（下知されて）来た軍は、頼んだ家と城の家の間柄で見る（GDD 7.4）。

     頼んだ家（aid）と城の家には約束があっても、来た家と城の家には約束が無いことがある。松平に下知して
     水野の城へ援軍を出させると、松平と水野に約束が無いので、松平の軍は救うはずの水野の城へ攻め寄せて
     いた。 */
  return !!army.aid && army.aid !== army.faction
    && (同じ旗の下(g, army.aid, castle.faction) || atPeace(g, army.aid, castle.faction));
}

/* ------------------------------------------------ 旧い記録を繕う

   かつては味方の城へ向かうときにも「戦役」を起こしていた。戦役は敵城を攻める
   ための仕組みで、着けば軍議が開かれ「攻めかかるか」と問われる。
   その名残が記録に残っていると、直したあとも味方を攻める形が続いてしまう。

   読み込むときに、旗の下の城を狙う戦役を落とす。 */
/* その出陣は、約束を破る「裏切り」か（GDD 12.1 / 12.2）。

   不可侵・同盟を破って兵を出せば、信用と威信を失う。ただし次の二つは裏切りでは
   ない。

     一　囲まれた味方の城を救いに行く（後詰）
     二　旗の下の家の城へ兵を移す

   二を見ていなかったので、臣従した家の軍をその家の城のあいだで動かしただけで
   「約束を破って兵を出した」と咎められ、臣従が中立に落ちていた。遊ぶ側の申し出は
   「臣従大名をその大名の領地内で移動させたら、攻めた判定になって臣従関係が
   切れた」であった。臣従した家の軍は大名が動かせるのだから、身内の移し替えを
   裏切りと読んではならない。

   出す家は、出陣元の城の家である（臣従の城から出せば、その家の軍になる）。 */
export function 裏切りの出陣か(s, 主, 出す家, 的, { 救いに行く } = {}) {
  if (!的) return false;
  if (救いに行く) return false;
  const 家 = 出す家 || 主;
  if (的.faction === 主 || 的.faction === 家) return false;
  if (underMyBanner(s, 主, 的.faction) || underMyBanner(s, 的.faction, 主)) return false;
  if (underMyBanner(s, 家, 的.faction) || underMyBanner(s, 的.faction, 家)) return false;
  return atPeace(s, 主, 的.faction);
}

export function 旗の下を狙う戦役を落とす(s) {
  if (!Array.isArray(s.campaigns)) return s;
  s.campaigns = s.campaigns.filter((c) => {
    const t = s.castles.find((x) => x.id === c.target);
    if (!t) return false;                       // 城そのものが無い戦役も落とす
    return !underMyBanner(s, c.faction || s.player, t.faction);
  });
  return s;
}

// 記録を読むときの繕い一式
/* ------------------------------------------ 古い記録に残った申し送りを繕う

   仕組みを直しても、直す前の記録に書き込まれてしまったものまでは戻らない。
   遊びの途中で直しが入るのだから、読み込むときに繕っておく。
   ここで落とすのは「もう成り立たない申し送り」だけで、遊んだ跡は触らない。 */
export function 立たぬ申し送りを落とす(s) {
  // 一、滅んだ家からの身代金の申し出。受けても取り立てようがない。
  if (s.ransomOffer) {
    const q = (s.generals || []).find((x) => x.id === s.ransomOffer.genId);
    if (!q || !q.captive || !houseAlive(s, s.ransomOffer.from)) s.ransomOffer = null;
  }
  // 一の二、捕虜の仕官の願い。すでに捕虜でない者の願いは落とす。
  if (s.仕官の願い) {
    const q = (s.generals || []).find((x) => x.id === s.仕官の願い.genId);
    if (!q || !q.captive || q.captive.by !== s.player) s.仕官の願い = null;
  }
  // 二、捕虜の処遇を問う列。すでに捕虜でない者、盤にいない者は落とす。
  if (Array.isArray(s.captives)) {
    s.captives = s.captives.filter((id) => {
      const q = (s.generals || []).find((x) => x.id === id);
      return !!q && !!q.captive;
    });
  }
  // 三、負の知行。加増が没収に化ける不具合で、負を抱えた記録が残っている。
  for (const q of s.generals || []) {
    if (typeof q.fief === "number" && q.fief < 0) q.fief = 0;
  }
  // 四、滅亡の始末を問う列。討死などで盤を去った者は飛ばす。
  if (s.warSettle && Array.isArray(s.warSettle.queue)) {
    const 残り = s.warSettle.queue.filter((id) => (s.generals || []).some((x) => x.id === id));
    s.warSettle = 残り.length ? { ...s.warSettle, queue: 残り } : null;
  }
  /* 五、上下のある盟約に、どちらが上かを書き入れる。
     かつては書き留めず、そのときどきの石高で上下を決めていた。読み込むときに、
     いまの石高で見当をつけて書き留める。以後は石高が動いても向きは変わらない。 */
  for (const k of Object.keys(s.relations || {})) {
    const r = s.relations[k];
    if (!r || !SUBJECT.includes(r.state) || r.master) continue;
    const [a1, b1] = k.split("|");
    const koku = (fid) => (s.castles || []).filter((c) => c.faction === fid).reduce((t, c) => t + c.koku, 0);
    r.master = koku(a1) >= koku(b1) ? a1 : b1;
  }
  /* 六、道中の援軍に助勢の印をつける。
     印を見て「攻めるか援けるか」を判ずるようにしたが、直す前に出した軍には
     印がない。そのまま着けば、援けに行った先で同盟国と戦うことになる。
     いま道中にある軍のうち、援軍として出され（aid）、向かう先が和を結んでいる
     家の城であるものに、遡って印をつける。 */
  for (const a of s.armies || []) {
    if (a.助勢 != null || a.aid == null) continue;
    const 的 = (s.castles || []).find((x) => x.id === a.target);
    if (!的) continue;
    if (的.faction !== a.faction && atPeace(s, a.faction, 的.faction)) a.助勢 = true;
  }
  return s;
}

/* 石高の三段を、古い記録にも与える（GDD 4.6）。

   田畑可能地・慶長の高・元禄の高は盤を立てるときに据えている。ところが
   記録から読み込んだ盤には、書き込まれた当時の値がそのまま入っている。
   繕わなければ、続きから遊ぶ限り、田畑可能地は石高の一.一二五倍のまま、
   慶長の高は田畑可能地と同じままで、治水は永久に空打ちになる。
   遊ぶ側からは「直したはずのものが直っていない」と映る。

   三段は「天文十五年の把握」を元に決まる。いまの石高ではない。開墾して
   増えたぶんまで元に取ると、開くほど天井が逃げていく。元の高は kokuBase
   （据えたときの田畑可能地＝当時は石高の一.一二五倍）から逆に引く。

   いずれも max を取る。すでに開いた田を、繕いで取り上げてはならない。 */
function 石高の三段を繕う(s) {
  for (const c of s.castles || []) {
    const 元 = c.kokuBase ? Math.round(c.kokuBase / 1.125) : c.koku;
    c.kokuMax = Math.max(c.kokuMax || 0, Math.round(元 * 1.25), c.koku);
    c.kokuCap = Math.max(c.kokuCap || 0, Math.round(元 * 1.478), c.kokuMax);
    c.kokuGen = Math.max(c.kokuGen || 0, Math.round(元 * 2.051), c.kokuCap);
  }
}

// 軍役の器を、古い記録の武将にも与える（いま抱えている手勢がそのまま器になる）
function 軍役の器を繕う(s) {
  for (const g of s.generals || []) if (g.retCap == null) g.retCap = g.retinue;
}

/* 城主の札を据える（GDD 6.4）。

   城主は任じた者に固定する、と決めた。ところが盤を立てたときには札が一つも
   無く、記録にも入っていない――初めの盤で札のある城は二百七十一のうち零で
   あった。札が無い城は「いま居る者のうち最も身代の高い者」に落ちるので、
   固定の仕組みが働かない。城主が出陣すれば城主でなくなり、大身が入れば
   すげ替わる。

   そこで、札の無い城には、いまその城を預かっている者をそのまま札として据える。
   据えた時点での顔ぶれは変わらないので、盤の見え方は変わらない。変わるのは
   「以後それが動かなくなる」ことである。

   城主の格に届かぬ者は城代として据える。留守を任された以上、その者が城を
   預かっている。落としたばかりで遊ぶ側の差配を待っている城には手を触れない。 */
/* 二つの城の城主を解く（GDD 6.4）。

   一人が二つの城の札を持つ姿は、古い記録に残っている（実測では三十年で二人）。
   根の城の札を残し、ほかは明け渡す。明けた城は、そこに残る将が継ぐ。 */
export function 二重の城主を解く(s) {
  const 直した = [];
  const 数 = new Map();
  for (const c of s.castles || []) {
    if (!c.lordId) continue;
    if (!数.has(c.lordId)) 数.set(c.lordId, []);
    数.get(c.lordId).push(c);
  }
  for (const [gid, ら] of 数) {
    if (ら.length < 2) continue;
    const g = (s.generals || []).find((x) => x.id === gid);
    if (!g) continue;
    const 残す = ら.find((c) => c.id === g.本領) || ら[0];
    for (const c of ら) {
      if (c.id === 残す.id) continue;
      直した.push({ 城: c, ...城を明け渡す(s, c, g) });
    }
  }
  return 直した;
}

export function 城主の札を据える(s) {
  const 待ち = new Set((s.委ねる待ち || []).map((x) => x.castleId));
  const 据えた = [];
  for (const c of s.castles || []) {
    if (待ち.has(c.id)) continue;
    /* 当主の城には札を立てない。当主が陣中にあっても、城に残る者は留守を預かる城代で
       あって城主ではない。前に立ててしまった札（当主が城を離れた月に、残る者へ立てていた）
       も、ここで下ろす（rank.js 当主の城の主） */
    if (当主の城の主(s, c)) { c.lordId = null; c.城代 = false; continue; }
    const 札 = c.lordId && (s.generals || []).find((x) => x.id === c.lordId
      && x.faction === c.faction && !x.captive);
    if (札) continue;
    /* 立ち寄っただけの将を城主にしない（GDD 6.4）。

       もとは「その城にいる最も身代の重い者」を無条件に据えていた。ところが
       他の城の城主が通りかかっただけでも札が立ち、立ち去っても札は残る
       （札は「その家の生きている将」なら有効とみなすため）。こうして一人が
       二つの城の城主になっていた――実測では三十年で二人、札の七／一七二が
       本領でない城に立っていた。

       ほかに城を預かっている者と、役を預かる者（国主・旗頭。根の城でなければ）は
       据えない。誰も残らなければ札は空のままとする。守りはこれまでどおり
       「城を守る将」が率いる。 */
    const 居る = (s.generals || []).filter((x) => x.at === c.id && x.faction === c.faction && !x.captive);
    if (居る.some((x) => x.lord)) { c.lordId = null; continue; }  // 当主のいる城に札は要らない
    const 据えられる = 居る.filter((x) => {
      if ((s.castles || []).some((o) => o.id !== c.id && o.lordId === x.id)) return false;
      if ((x.役 === "国主" || x.役 === "旗頭") && x.本領 !== c.id) return false;
      return true;
    });
    const 主 = [...据えられる].sort((a, b) => stipendOf(s, b) - stipendOf(s, a))[0];
    if (!主) { c.lordId = null; continue; }
    c.lordId = 主.id;
    c.城代 = !canHoldCastle(主, s, c);
    据えた.push(c);
  }
  return 据えた;
}

/* 旗頭の名残を落とす（GDD 6.4）。

   方面（国の決め打ち）は廃した。古い記録には g.方面 が残っており、旗頭の
   役国が空のままになっている。受け持ちは根から数えるので、根の国を役国として
   据え直す。 */
/* 旗頭でない者の名のまま在陣している軍を繕う（GDD 6.4）。

   家督を継いで大名になった旗頭は、その場で役を解かれる。ところが役だけを
   解いて軍を放っていたので、在陣していた軍は「もう旗頭でない者」の手に
   残り続けた。実際の記録では、大名になった織田信長の名のまま五つの軍が
   二万五千の兵を抱えて在陣していた。陣を払う下知も加勢を催す段も、
   みな軍の旗頭を頼りに動くので、どの手も届かない。

   いま旗頭でない者を指している軍は、旗を外して大名の直の手勢に戻す。
   誰に継がせるかは、家督の段（rank.js の 家督で役を引き継ぐ）が問う。
   ここで勝手に別の旗頭へ付け替えると、問う前に決まってしまう。 */
function 旗の無い軍を繕う(s) {
  const 旗 = new Set((s.generals || []).filter((g) => g.役 === "旗頭" && !g.captive).map((g) => g.id));
  let 外し = 0;
  for (const a of s.armies || []) {
    if (!a.旗頭 || 旗.has(a.旗頭)) continue;
    a.旗頭 = null; 外し++;
  }
  return 外し;
}

function 旗頭の名残を繕う(s) {
  for (const g of s.generals || []) {
    if (g.役 !== "旗頭") { if (g.方面) g.方面 = null; continue; }
    if (!g.役国) {
      const c = (s.castles || []).find((x) => x.id === (g.本領 || g.at) && x.faction === g.faction);
      if (c) g.役国 = c.kuni;
    }
    g.方面 = null;
  }
}

/* 城の名を、その年のものに改める（GDD 4.7）。

   天文十五年の名で盤を立てているが、世が進めば名は変わる。稲葉山が岐阜になり、
   石山本願寺の跡に大坂城が建ち、黒川は若松と改まる。年が来たら盤の名も改める。

   拾うのは「同じ地で建て替えられたもの」と「近くへ本城の役目が移ったもの」に
   限る（src/data/kaimei.js）。遠くへ移ったものは入れない――盤の上の場所は
   動かぬのに名だけ飛べば、地図と名が食い違う。

   改まった年に立ち会えば戦国記に残す。古い記録を読み込んだときは、既に過ぎた
   改名を黙って当てる（何十年ぶんもの報せが並んでも仕方がない）。 */
export function 城の名を改める(s, { 告げる } = {}) {
  const 改めた = [];
  for (const c of s.castles || []) {
    const 新 = 改まった名(c.id, s.year);
    if (!新 || c.name === 新.名) continue;
    const 旧 = c.name;
    c.name = 新.名;
    c.旧名 = c.旧名 || 旧;
    改めた.push({ c, 旧, 新 });
    if (告げる && s.year === 新.y) {
      告げる(`${旧}が${新.名}と改まった（${新.訳}）。`);
    }
  }
  return 改めた;
}

/* 武将の名を改める（GDD 4.7）。城の名と同じ筋で、年が来たら名乗りを改める。 */
export function 武将の名を改める(s, { 告げる } = {}) {
  const 改めた = [];
  for (const g of s.generals || []) {
    const 新 = 改まった名乗り(g.id, s.year);
    if (!新 || g.name === 新.名) continue;
    const 旧 = g.name;
    g.name = 新.名;
    g.旧名 = g.旧名 || 旧;
    改めた.push({ g, 旧, 新 });
    /* 告げるのは、まさにその年に改まったときだけ。古い記録を読み込んだときは、
       黙って直す（十年ぶんの改名が一度に流れても読めない）。 */
    if (告げる && s.year === 新.y) 告げる(`${旧}が${新.名}と名を改めた（${新.訳}）。`);
  }
  return 改めた;
}

/* 古い記録の武将の値を、広げた尺度へ写す（core/util.js 能力を広げる）。

   武将帳の値を広げたので、それより前に始めた盤の者は狭い尺度のままである。
   一度だけ写して印を付ける。盤の増補で後から足す者は、すでに広げた帳から来るので、
   増補より先に写さねばならない（先に足すと二度写すことになる）。 */
/* 写すのと同時に、武将帳で元値を改めた者はその値に合わせる。
   上杉謙信（長尾景虎）の武勇は八十八から、最上の九十六に改めた（遊ぶ側の例示による）。 */
const 元値の改め = { kagetora: { valor: [88, 96] } };

function 能力の幅を繕う(s) {
  if (s.能力を広げた) return;
  for (const g of s.generals || []) {
    for (const [k, [前, 後]] of Object.entries(元値の改め[g.id] || {})) if (g[k] === 前) g[k] = 後;
    for (const k of 能力の欄) if (g[k] != null) g[k] = 能力を広げる(g[k], k);
  }
  s.能力を広げた = true;
}

/* 武将の値の見直し（data/nouryoku.js）を、古い記録にも一度だけ当てる。
   武勇は合戦で与える損害の強さとして定め直し、名のある将の値を改めた。 */
function 能力の見直しを繕う(s) {
  if (s.能力を見直した) return;
  for (const g of s.generals || []) 能力を見直す(g);
  s.能力を見直した = true;
}

/* 風雲モードの身分の並びを改めた（hitori/fuun.js 風雲の段。遊ぶ人の申し出：「組の最小単位は5人のほうがいい」。
   足軽→十人長→三十人長→五十人長… を 足軽→五人長→十人長→五十人長… に）。改める前の記録は、段の並びのまま読み替える
   （勲功の目安も段の並びのまま引き継いだので、もとの十人長は五人長に、もとの三十人長は十人長に当たる。手勢の名簿は、
   身分が替わったので次に屋敷を開いたとき今の形に整う：hitori/tezei_meibo.js 手勢の名簿を整える）。改めた記録には
   段の版（二）を置き、二度は読み替えない。記録の見出し（save/save.js）も同じ読み替えで出す */
export const 風雲の段の版 = 2;
const 古い段の読み替え = { 十人長: "五人長", 三十人長: "十人長" };
export const 風雲の今の身分 = (f) => (!f ? null : (f.段の版 || 0) >= 風雲の段の版 ? f.身分 : (古い段の読み替え[f.身分] || f.身分));
function 風雲の段の名を繕う(s) {
  const f = s && s.風雲;
  if (!f || (f.段の版 || 0) >= 風雲の段の版) return;
  f.身分 = 風雲の今の身分(f);
  f.段の版 = 風雲の段の版;
}

export function migrateSave(s) {
  // 卓の印の無い古い記録には、いま与える（以後、置き場が守れるようになる）
  if (!s.卓) s.卓 = `t${(s.player || "x")}${s.year || 0}-旧`;
  風雲の段の名を繕う(s);                          // 風雲の身分の並び（十人長→五人長・三十人長→十人長）
  能力の幅を繕う(s);                              // 狭い尺度の値を、広げた尺度へ
  能力の見直しを繕う(s);                          // 武勇の定め直しと、名のある将の値の改め
  石高の三段を繕う(s);
  軍役の器を繕う(s);
  migrateRosters(s);
  旗の下を狙う戦役を落とす(s);
  立たぬ申し送りを落とす(s);
  // 姫のいない古い記録には、いま立てる（GDD 6.8）
  if (!Array.isArray(s.hime)) { s.hime = []; 姫を整える(s); }
  物故の控えを繕う(s);                            // 盤にいない史実の将を「死んだ者」と見なす
  盤の増補を取り込む(s);                          // 後から足した城・武将・家・特殊勢力
  城の座標を揃える(s);                            // 調べ直して改めた城の座標を、古い記録にも当てる
  if (!s.郡代) s.郡代 = {};                       // 郡代の無かった頃の記録（郡の導入の段階二より前）
  身分の控えを繕う(s);                            // 家の尺の無かった頃の記録。いまの身分を控えて据え置く
  本領と本拠を繕う(s);
  本拠を追う(s);                                  // 当主のいる城へ本拠を合わせ直す
  役の名を改める(s);                              // 家老→国主・宿老→旗頭（GDD 6.4）
  国主を据える(s);                                // 役の欄の無い古い記録に国主を据える
  旗頭の名残を繕う(s);                            // 方面を廃した。役国を根から据え直す
  旗の無い軍を繕う(s);                            // 旗頭でない者の名のまま在陣している軍を戻す
  二重の城主を解く(s);                            // 一人で二つの城を持つ姿を解く（古い記録の繕い）
  城主の札を据える(s);                            // 札の無い城に、いまの城主を札として据える
  城の名を改める(s);                              // その年までに改まった城の名を当てる
  武将の名を改める(s);                            // 旧い記録の武将にも、その年までの名乗りを当てる
  刻みの札を繕う(s);                              // 月ごとに進めていた頃の記録（キャンペーン）
  将の無い軍を繕う(s);                            // 兵だけ残って浮いていた軍を解く
  重なった将を一人にする(s);                      // 同じ人物が二つの名で盤にいる姿を解く
  return s;
}

/* キャンペーンを十日ごとに進めるようになる前の記録。その月の囲みと軍議をもう決めていた印は年と月だけで書いてあるので、
   一日の札に直す（core/toki.js 刻みの札）。直さないと、読み込んだ月に同じ囲みをもう一度決められてしまう。遅参や次の下知を
   待った長さも、月の数から刻みの数に直す */
function 刻みの札を繕う(s) {
  if (!十日刻みか(s) || s.旬 != null) return;
  s.旬 = 0;
  for (const x of [...(s.sieges || []), ...(s.campaigns || [])]) if (x.decided === `${s.year}-${s.month}`) x.decided = 刻みの札(s);
  for (const c of s.campaigns || []) if (c.waited) c.waited *= 月の刻み(s);
  for (const a of s.armies || []) if (a.在陣待ち) a.在陣待ち *= 月の刻み(s);
}

/* 同じ人物が、二つの id で盤に立っていた（武将帳の重なり）。

   長尾景虎は改名の表で上杉政虎・輝虎・謙信と名を改めるのに、後年に世に出る者の
   表にも「上杉政虎」が別の者として載っていた。一五八八年の記録では、上杉謙信と
   上杉政虎が同じ織田家に並んで仕えていた。表からは除いたが、すでに盤に出た者は
   ここで除く。本の者が既に没していても、重なりのほうは生き返りであるから除く。
   左が重なり、右が本の者。 */
const 重なり = { kenshin: "kagetora" };

function 重なった将を一人にする(s) {
  for (const 写 of Object.keys(重なり)) {
    const g = (s.generals || []).find((x) => x.id === 写);
    s.emerged = [...new Set([...(s.emerged || []), 写])];
    if (!g || g.lord) continue;                    // 家を背負っていれば、盤の筋が崩れるので残す
    s.generals = s.generals.filter((x) => x.id !== 写);
    for (const c of s.castles || []) if (c.lordId === 写) c.lordId = null;
    for (const a of s.armies || []) if ((a.gens || []).includes(写)) a.gens = a.gens.filter((x) => x !== 写);
    for (const x of s.generals) if (x.寄親 === 写) x.寄親 = null;
    s.captives = (s.captives || []).filter((x) => x !== 写);
    if (!Array.isArray(s.物故)) s.物故 = [];
    if (!s.物故.includes(写)) s.物故 = [...s.物故, 写];
  }
  return s;
}

/* 将のいない軍を、読み込みのときにも繕う（GDD 6.4）。

   城を委ねるときに将を残らず置くと、地の兵だけの軍が在陣し続けていた。
   落とし穴は塞いだが、すでにできてしまった軍は記録の中に残っている。
   兵は失わせない――出陣元（無ければ足下の城）へ返す。 */
export function 将の無い軍を繕う(s) {
  for (const a of [...(s.armies || [])]) {
    if ((a.gens || []).length) continue;
    const 元 = s.castles.find((c) => c.id === a.from && c.faction === a.faction)
      || s.castles.find((c) => c.id === a.at && c.faction === a.faction)
      || s.castles.find((c) => c.faction === a.faction);
    if (元) {
      元.local = (元.local || 0) + Math.max(0, a.local || 0);
      if (a.rost && a.rost.length) 元.rost = [...(元.rost || []), ...a.rost];
    }
    s.armies = s.armies.filter((x) => x.id !== a.id);
    s.sieges = (s.sieges || []).filter((x) => x.armyId !== a.id);
    s.pendingArrivals = (s.pendingArrivals || []).filter((id) => id !== a.id);
    s.campaigns = (s.campaigns || []).map((c) => ({ ...c,
      armies: (c.armies || []).filter((id) => id !== a.id),
      arrived: (c.arrived || []).filter((id) => id !== a.id) })).filter((c) => c.armies.length);
  }
  return s;
}

/* 盤の増補を、古い記録へ取り込む（GDD 15.3）。

   盤は育っている。二百四十九城・八百十二将で始めたものが、いまは
   二百七十一城・九百七十二将になった。ところが記録は盤の写しを丸ごと抱えて
   いるので、古い記録を読んでも増補は入ってこない。出羽も佐渡も蝦夷も琉球も、
   その盤には無いままである。

   道はそうではない。街道と地点（paths.js の NODES）は常に最新の城で組まれる
   ので、記録の側にだけ城が無い、という食い違いが起きる。いまのところ実害は
   出ていないが（六十城どうしを検めて、盤に無い城を経由する道は零本）、
   放っておく筋のものではない。

   足し方は「史実の持ち主のまま足す」。増補で立てた家は、古い記録には家ごと
   存在しないので、滅んだ家を勝手に復活させることにはならない。

     出羽　最上・天童・大宝寺・小野寺・安東
     佐渡　本間　　蝦夷　蠣崎とアイヌ三家　　琉球　琉球王国

   もし本来の持ち主が既に滅んでいれば、その城は誰の物でもない――が、盤には
   持ち主の無い城という形が無いので、そのときは足さない。滅んだ家を復活
   させるよりは、盤に出ないほうが害が少ない。 */
/* 家の尺の無かった頃の記録（core/rank.js 家の尺・身分の境）。

   その頃の境は、家の大小によらず一つであった（尺が一のときの境）。その境で
   いまの身分を控えてから、家の尺を量る。大きな家の家臣も、読み込んだとたんに
   身分が下がることはない。以後に上がる身分は、家の大きさに応じた境で測る。 */
function 身分の控えを繕う(s) {
  const 家ら = Object.values(s.factions || {});
  if (!家ら.length || 家ら.every((f) => f.家の尺 != null)) return;
  for (const f of 家ら) if (f.家の尺 == null) f.家の尺 = 1;
  家の尺を改める(s);
  for (const f of 家ら) f.恩賞の尺 = f.家の尺;      // 恩賞は、いまの尺から先のぶんだけ配る
}

/* 足す城と武将を、盤を立てるときと同じ形にこしらえる。
   欄の一つでも欠ければ、そこから静かに壊れていく。 */
function 新しい城(c) {
  const 城 = 馬と鉄砲を配る(assignKokuCap([{
    ...c, x: px(c.lon), y: py(c.lat),
    najimi: 70,
    rost: newRoster(c.local, `loc-${c.id}`),
    kokuBase: Math.round(c.koku * 1.25),
    kokuMax: Math.round(c.koku * 1.25),
    kokuCap: Math.round(c.koku * 1.478),
    kokuGen: Math.round(c.koku * 2.051),
    well: 100,
    lordId: null, intrigue: false,
  }]))[0];
  return 城;
}

function 新しい将(g, s) {
  return {
    ...g, unity: clamp(g.retTrain + 8, 30, 100), merit: 0,
    retCap: g.retinue,
    本領: g.at || null,
    fief: Math.round(fiefWanted(g, s) * 0.9),
    rost: newRoster(g.retinue, `ret-${g.id}`, 直属の兵科),
  };
}

/* 物故の控えを、控えの無い古い記録にも与える（GDD 6.7）。

   将が盤から消える筋（討死・切腹・出奔・寿命）は控えを残すようにしたが、それ
   以前に書かれた記録には控えが無い。控えが無いまま増補を通せば、死んだ者が
   ことごとく生き返る――二十年遊んだ記録で五十九人が立ち上がった。

   そこで、控えの無い記録に限り「いま盤にいない史実の将は、すでに死んだ者」と
   見なして控えに載せる。遊びの途中で史実の将が盤から消える訳は、ほぼ死のほかに
   ない。代わりに、その記録が書かれるまでに足した武将は、その記録には出て
   こなくなる。死者を歩かせるより、そのほうがまだしも軽い。以後に足す者は
   控えに載らないので、これまでどおり増補で盤に出る。 */
function 物故の控えを繕う(s) {
  if (Array.isArray(s.物故)) return;
  const 居る = new Set((s.generals || []).map((g) => g.id));
  s.物故 = GENERALS.filter((g) => !居る.has(g.id)).map((g) => g.id);
}

/* 城の座標を、城のデータに揃える。

   郡の当てのために城の在り処を調べ直し、座標のずれていた城（数km、美作の岩屋城は
   約二十km）を改めた（data/castles.js の冒頭）。古い記録には、古い座標と、それから
   計った盤の位置（x・y）が残っている。街道と地点（paths.js の NODES）は常に城の
   データで組まれるので、そのままでは地図の城の印と街道の端が食い違う。
   読み込みのたびに、城のデータの経緯度と、それから計る盤の位置に揃える。
   城は遊びの中で動かないので、揃えても失うものはない。 */
function 城の座標を揃える(s) {
  const 元 = new Map(CASTLES.map((c) => [c.id, c]));
  for (const c of s.castles || []) {
    const d = 元.get(c.id);
    if (!d || (c.lon === d.lon && c.lat === d.lat)) continue;
    c.lon = d.lon; c.lat = d.lat; c.x = px(d.lon); c.y = py(d.lat);
  }
}

export function 盤の増補を取り込む(s) {
  if (!Array.isArray(s.castles) || !Array.isArray(s.generals)) return s;
  const 城id = new Set(s.castles.map((c) => c.id));
  const 生きている家 = (fid) => !!(s.factions || {})[fid]
    && (s.castles.some((c) => c.faction === fid)
      || s.generals.some((g) => g.faction === fid && !g.captive));

  // 一、家。増補で立てた家がなければ加える
  for (const fid of Object.keys(FACTIONS)) {
    if (!s.factions[fid]) s.factions[fid] = { ...JSON.parse(JSON.stringify(FACTIONS[fid])), prestige: 50 };
  }

  // 二、城。史実の持ち主が盤にいる（＝増補で立てた家）ものだけを足す
  const 足した城 = [];
  for (const c of CASTLES) {
    if (城id.has(c.id)) continue;
    // その家が古い記録で既に滅んでいるなら足さない（復活させない）
    const 増補の家 = !s.castles.some((x) => x.faction === c.faction)
      && !s.generals.some((g) => g.faction === c.faction);
    if (!増補の家 && !生きている家(c.faction)) continue;
    s.castles.push(新しい城(c));
    城id.add(c.id);
    足した城.push(c);
  }

  /* 三、武将。増補で足した者を加える。

     はじめ「足した城に居る者だけ」としていたが、それでは足りなかった。
     武将の増補は城の増補とは別に進んでいて、既にある城へ人を足したものが
     百十九名あった（島津忠将、肝付兼演……）。城が盤にあるなら、その者も
     盤に居るべきである。

     置く先は、その城がまだその家のものである場合に限る。他家に落ちた城へ
     昔の家臣を湧かせては、盤の理が崩れる。

     居場所の無い者（後年に世に出る者）は加えない。時が来れば出てくる。 */
  const 将id = new Set(s.generals.map((g) => g.id));
  const 物故 = new Set(s.物故 || []);
  let 足した将 = 0;
  for (const g of GENERALS) {
    if (将id.has(g.id)) continue;
    if (物故.has(g.id)) continue;                            // 死んだ者は据え直さない
    if (!g.at || !城id.has(g.at)) continue;                 // 居場所の無い者は加えない
    const 城 = s.castles.find((c) => c.id === g.at);
    if (!城 || 城.faction !== g.faction) continue;           // 主が変わった城には湧かせない
    s.generals.push(新しい将(g, s));
    将id.add(g.id);
    足した将++;
  }

  // 四、特殊勢力。増補で足したものを加える
  if (Array.isArray(s.specials)) {
    const 印 = new Set(s.specials.map((x) => x.id));
    for (const t of TOWNS) if (!印.has(t.id)) s.specials.push({ id: t.id, tie: null, 家: null, 月: 0 });
  }

  // 五、間柄。足した家との間柄が無ければ中立で結ぶ
  if (s.relations) {
    const ids = Object.keys(s.factions);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const k = relKey(ids[i], ids[j]);
      if (!s.relations[k]) s.relations[k] = { trust: 45, state: "中立", until: null };
    }
  }

  if (足した城.length) {
    s.chronicle = s.chronicle || [];
    s.chronicle.push({ y: s.year, m: s.month,
      text: `盤が広がった。${[...new Set(足した城.map((c) => c.kuni))].join("・")}の`
        + `${足した城.length}城と${足した将}人の武将が加わった。` });
  }
  return s;
}

/* 国ごとに家老（旗頭）を一人据える（GDD 6.4）。

   家老は禄高で決まる階級ではなく、大名が任じる役である。家が城を持つ国に
   つき一人まで置ける。盤を立てるときは、その国でいちばん身代の重い者を
   据えておく。以後は遊ぶ側（と采配）が任じ直す。

   古い記録にも同じ繕いをする。役の欄が無いままでは、家老が一人もいない
   家ばかりになってしまう。 */
export function 国主を据える(s) {
  for (const fid of Object.keys(s.factions || {})) {
    const 国 = [...new Set(s.castles.filter((c) => c.faction === fid).map((c) => c.kuni))];
    /* 当主のいる国には国主を置かない（GDD 6.4）。大名が自ら差配する国に国主を
       立てるのは、屋上に屋を架すようなものである。開始時の九十六名のうち
       七十一名が当主と同じ国にいたので、ここで据えぬようにする。据えてしまうと
       初月の繕いで一斉に解け、戦国記が離役の報せで埋まる。 */
    const 当主 = s.generals.find((g) => g.faction === fid && g.lord && !g.captive);
    const 当主の城 = 当主 && s.castles.find((c) => c.id === (当主.本領 || 当主.at));
    for (const kuni of 国) {
      if (当主の城 && 当主の城.kuni === kuni) continue;
      /* その国に役持ちが居るなら、据えない（GDD 6.4）。

         もとは「国主が居るか」しか見ていなかった。旗頭は役の欄が「旗頭」なので
         この目を素通りし、記録を読むたびに旗頭が国主へ据え直されていた。役が
         変われば寄親でなくなるので、寄騎はその月に残らず離れる。遊ぶ側の画面には
         「柴田勝家は寄親を離れた」と七人ぶん並んだ――織田信長を旗頭に立てた
         記録を読み直しただけで、である。旗頭の根の国には国主を置かない。 */
      if (s.generals.some((g) => g.faction === fid && !g.captive
        && (g.役 === "国主" || g.役 === "旗頭") && g.役国 === kuni)) continue;
      /* 国主となれるのは家老（禄高八千石）以上である（GDD 6.4）。
         役は身分あってのものなので、その国に家老以上が居らねば国主は置かない。 */
      const 候 = s.generals.filter((g) => g.faction === fid && !g.captive && !g.lord
        && g.役 !== "旗頭"                          // 旗頭を国主へ据え替えない（寄騎が離れる）
        && 身分の位(g, s) >= 役の要る身分.国主
        && (s.castles.find((c) => c.id === (g.本領 || g.at)) || {}).kuni === kuni);
      if (!候.length) continue;
      const 主 = [...候].sort((a, b) => stipendOf(s, b) - stipendOf(s, a))[0];
      主.役 = "国主"; 主.役国 = kuni;
    }
  }
  return s;
}

/* 役の名を改める（GDD 6.4）。

   身分と役を分けたので、役の名も改めた。

     もとの「家老（＝一国の旗頭）」 → 国主
     もとの「宿老（＝方面軍）」     → 旗頭

   身分のほう（物頭・侍大将・家老・宿老）は禄高で定まる格として残る。
   古い記録には古い名で書き留められているので、読み込みのときに直す。 */
export function 役の名を改める(s) {
  for (const g of s.generals || []) {
    if (g.役 === "家老") g.役 = "国主";
    else if (g.役 === "宿老") g.役 = "旗頭";
  }
  return s;
}

/* 本拠は当主のいる城を追う（GDD 6.4）。

   本拠は家の本城であり、陣触れはここから出る。決まりは初めから「当主のいる城」
   であったが、盤を組むときに一度定めるきりで、当主が移っても追いかけていなかった。
   稲葉山城に当主がいるのに、陣触れを開くと観音寺城が出る――という形で表れた。

   当主が陣中にある（軍に加わっていて城にいない）ときは動かさない。陣に本拠は
   無い。当主が居らぬ家、あるいは本拠を失った家は、石高のいちばん高い城とする。 */
export function 本拠を追う(s) {
  for (const fid of Object.keys(s.factions || {})) {
    const f = s.factions[fid];
    const 我 = (s.castles || []).filter((c) => c.faction === fid);
    if (!我.length) { f.本拠 = null; continue; }
    const 主 = (s.generals || []).find((x) => x.faction === fid && x.lord && !x.captive && x.at);
    if (主 && 我.some((c) => c.id === 主.at)) { f.本拠 = 主.at; continue; }
    // 当主が陣中にあるか、他家の城にいる。いまの本拠が自領なら、そのまま据え置く
    if (f.本拠 && 我.some((c) => c.id === f.本拠)) continue;
    f.本拠 = [...我].sort((a, b) => b.koku - a.koku)[0].id;
  }
  return s;
}

/* 本領と本拠の無い古い記録を繕う（GDD 6.4）。

   本領はいま居る城とする。出陣中の者は、行き先ではなく出陣元を本領とする
   （出た先に根があるわけではない）。それも分からねば、家の本拠に置く。
   本拠は当主のいる城、居らねば石高のいちばん高い城。

   繕いは「無いものを埋める」だけにする。すでに本領のある者には触れない。 */
export function 本領と本拠を繕う(s) {
  for (const fid of Object.keys(s.factions || {})) {
    const f = s.factions[fid];
    if (f.本拠 && s.castles.some((c) => c.id === f.本拠 && c.faction === fid)) continue;
    const 主 = s.generals.find((x) => x.faction === fid && x.lord && x.at);
    const 我 = s.castles.filter((c) => c.faction === fid);
    f.本拠 = (主 && 我.some((c) => c.id === 主.at)) ? 主.at
      : (我.length ? [...我].sort((a, b) => b.koku - a.koku)[0].id : null);
  }
  // 出陣中の者の出どころ。軍の from を本領とみなす
  const 出どころ = {};
  for (const a of s.armies || []) for (const gid of a.gens || []) 出どころ[gid] = a.from;
  for (const g of s.generals) {
    if (g.本領 && s.castles.some((c) => c.id === g.本領)) continue;
    g.本領 = g.at || 出どころ[g.id] || (s.factions[g.faction] || {}).本拠 || null;
  }
  return s;
}

/* 奪われた城を本領としたままの者を繕う（GDD 6.4）。

   城が落ちれば、そこを根としていた将は逃げるか捕らわれる。逃げた者の本領は
   奪われた城を指したままになっていた。禄高は本領から出るのだから、他家のものと
   なった城から己の身代が出ることになる。軍を解いたときの帰り先にも響く。

   落城・内応・寝返り――城主が変わる筋はいくつもあるので、その一つ一つで
   繕うのではなく、月ごとに一度、盤ぜんたいを見て直す。

   繕い先は、いま立っている城。陣中の者は出陣元。それも自家のものでなければ
   家の本拠とする。捕虜は繕わない（帰参のときに繕われる）。 */
export function 奪われた本領を繕う(s) {
  const 出どころ = {};
  for (const a of s.armies || []) for (const gid of a.gens || []) 出どころ[gid] = a.from;
  const 自家か = (id, fid) => id && s.castles.some((c) => c.id === id && c.faction === fid);
  const 直した = [];
  for (const g of s.generals) {
    if (g.captive) continue;
    if (自家か(g.本領, g.faction)) continue;
    const 先 = [g.at, 出どころ[g.id], (s.factions[g.faction] || {}).本拠]
      .find((id) => 自家か(id, g.faction));
    if (!先 || 先 === g.本領) continue;
    /* 欄が空なだけの者は、本領を奪われたのではない（GDD 6.4）。

       世に出たばかりの者・生まれたばかりの子は、まだ本領の欄が無い。それを
       「奪われた」と数えて報せていたので、登場の報せの隣に「本多忠勝は本領を
       失い、長篠城に居を移した」と並んでいた。据えはするが、告げはしない。 */
    const 空 = !g.本領;
    g.本領 = 先;
    if (!空) 直した.push(g);
  }
  return 直した;
}

/* 旗の下が保てるかを検め直す（GDD 12.1）。

   石高の比は、結ぶ瞬間にしか見ていなかった。結んだ後は一度も見直さない。
   そのため「一.七倍のときに従属させ、その後に相手が育った」という組が残る。
   測ると、今川の下に松平が一.三四倍で、北条の下に百四十万石の三好が二.〇二倍で
   ぶら下がっていた。これが北条八十三城という化け物勢力の正体である。

   主が力を失えば、旗の下は保てない。実際そういうものであった――義輝の将軍家も、
   衰えた守護大名も、旗を掲げたまま下の者に見限られた。

   崩れの目安は、結ぶときの関門より緩くする（従属は結び二.五倍・崩れ二倍、
   臣従は結び四倍・崩れ三倍）。同じ数にすると、境目で結んでは離れを繰り返す。

   幕府を開いた者は、崩れの目安がさらに緩む。権威が実力の差を補うからである。
   秀吉の死後に豊臣の旗が急に色褪せたのは、その権威が一代のものだったからで、
   幕府はそれを制度に変えるための仕掛けであった。 */
export function 旗の下を検め直す(s) {
  const 石 = {};
  for (const c of s.castles || []) 石[c.faction] = (石[c.faction] || 0) + c.koku;
  const 解けた = [];
  for (const k of Object.keys(s.relations || {})) {
    const r = s.relations[k];
    if (r.state !== "従属" && r.state !== "臣従") continue;
    const [a, b] = k.split("|");
    if (!石[a] || !石[b]) continue;                  // どちらかが滅んでいる。別の筋で始末する
    const 主 = r.master || (石[a] >= 石[b] ? a : b);
    const 下 = 主 === a ? b : a;
    const 比 = (石[主] || 1) / Math.max(1, 石[下] || 1);
    /* 幕府を開いていれば、実力の差が薄くとも旗は保たれる。 */
    const 位 = courtRank(s, 主);
    const 緩 = 位 && 位.key === "征夷大将軍" ? 0.45 : (位 && 位.号令) ? 0.55 : 位 ? 0.75 : 1;
    const 要 = (r.state === "臣従" ? 3.0 : 2.0) * 緩;
    if (比 >= 要) continue;
    if (r.state === "臣従") {
      r.state = "従属";                              // 旗の下からは出るが、なお貢は納める
      解けた.push({ 主, 下, 前: "臣従", 後: "従属", 比 });
    } else {
      r.state = "中立"; r.master = null; r.until = null;
      r.trust = Math.min(r.trust, 55);               // 離れた後も、まったくの他人ではない
      解けた.push({ 主, 下, 前: "従属", 後: "中立", 比 });
    }
  }
  return 解けた;
}

/* ------------------------------------------------ 軍の道（GDD 7.1）

   兵を出すとき、他家の領を素通りしてはならない。通ってよいのは、
   自家の城と、旗の下・同盟の城だけである。目当ての城そのものは通れずとも
   よい――そこへ攻め入るのだから。

   この掟は遊ぶ側の画面（MapScreen の 出陣の道、panels の出陣先選び）には
   入っていたが、他家の采配には入っていなかった。他家は findPath を素で
   使い、いちばん安い道を辿っていた。

   そのため、来島村上が伊予の国分山城から、河野の川之江城を素通りして
   土佐の岡豊城へ攻め込む、ということが起きた。地図の上では道が繋がって
   いるが、途中は他家の領である。遊ぶ側から見れば「見えない街道がある」
   としか映らない。

   通れる道が無ければ null を返す。素の道へ落として繕ったりはしない。
   落とせば、この掟は無いのと同じである。 */
/* 通ってよいのは、自家の領と、自分の旗の下にある家の領だけである。

   上下は一方通行である。従えている側は、従えた家の領を兵が通る。断れる
   道理がない。逆に、従っている側が主家の領を勝手に通り抜けて、その先の
   家へ攻め入ることはできない。主家がそれを許すはずがない。

   同盟と不可侵は、通行を許さない。誼を通じることと、領内を軍が抜ける
   ことは別である。同盟の領を素通りできてしまうと、同盟を結んだ相手の
   隣家が、いきなり遠くの家に攻められることになる。 */
export const 旗の下か = (g, 上, 下) => {
  if (!上 || !下) return false;
  if (上 === 下) return true;
  const r = (g.relations || {})[relKey(上, 下)];
  return !!r && SUBJECT.includes(r.state) && r.master === 上;
};

// 道を借りているか（借道）。向きがある。借りた側だけが通れる。
export const 道を借りている = (s, fid, 相) => {
  const 期 = (s.借道 || {})[`${fid}>${相}`];
  if (!期) return false;
  return s.year < 期.y || (s.year === 期.y && s.month <= 期.m);
};

export const 通れる城 = (s, fid) => (id) => {
  const mid = s.castles.find((y) => y.id === id);
  if (!mid) return true;                       // 城でない中継（湊・宿）は通れる
  return 旗の下か(s, fid, mid.faction) || 道を借りている(s, fid, mid.faction);
};

/* 水軍の家は、山を越えて攻めない（GDD 10章）。

   来島村上が伊予の島から四国山地を越えて土佐の岡豊城を囲む、ということが
   起きた。旗の下の掟には適っていたが、絵として成り立たない。船で立つ家は
   船で戦う。街道と海路は通るが、山道と難所は通らない。 */
export const 水軍の家 = (s, fid) => !!(s.factions[fid] || {}).水軍;
const 山越えの道 = new Set(["山道", "難所"]);

/* 残す を渡せば、通れる城のうちでそれに適うものだけを通る（小荷駄は、敵に囲まれた味方の城を避ける。govern/konida.js） */
export function 軍の道(s, fid, from, to, 残す = null) {
  if (from === to) return [from];
  const 道の可否 = 水軍の家(s, fid) ? (r) => !r || !山越えの道.has(r[3]) : null, 通 = 通れる城(s, fid);
  return findPathVia(from, to, 残す ? (id) => 通(id) && 残す(id) : 通, 道の可否);
}
