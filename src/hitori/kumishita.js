/* ==========================================================================
   組下（物頭・侍大将）

   遊ぶ人の申し出：「③物頭は100人長とやれることは同じですかね。物頭の内政、合戦で100人長のときとは違う面白いシステムが
   あるか検討して提案してみてください」。案への答え：「⑵いったんその提案内容で実装してみてください」。
   この書は案のうち、内二（組下の組頭を束ねる）・戦二（組ごとに下知する）・内三（得物を調える）を作る。
     組頭       … 物頭に取り立てられると、家から組頭が三人付く（雇うのでなく預かる）。名・統率・武勇・忠誠・手柄・組の兵科。
                   名は名字と名（遊ぶ人の申し出：「50人長になると名字を取得するので、家中の組織の中で50人長以上の者が出てくる
                   ときは、全て名字ありにしてください」。組頭は申し出に名指しされていないが、一組百五十人・三百人を率いるので
                   五十人長より上に当たると読んで、名字を付けた）。
                   見本の組み合わせで、実在の人物ではない（名は hitori/kakuu.js 上役の名の見本、名字は hitori/tezei_meibo.js
                   姓の見本・名字を選ぶ）。名字は、ほかの組頭・主人公の名字と重ねない。名字の無い古い記録の組頭には、
                   組下を整える で名字を付ける
     目をかける … 屋敷で組頭ごとに、金 目をかける費え で忠誠を 目をかける上げ 上げる（一人に月に一度）
     推挙       … 手柄が 推挙の手柄 に届いた組頭を上司に推挙すれば、覚えが 推挙の覚え 上がる。その組頭は取り立てられて去り、
                   新しい組頭が来る（月に一度）
     忠誠の移り … 月の初め、目をかけなかった組頭は忠誠が一下がる。忠誠が 逐電の境 を下回る組頭は、下回るぶん×二分の割で逐電し、
                   覚えが三下がって新しい組頭が来る
     合戦（戦二） … 預かる隊（上司の隊。山賊退治・威力偵察なら主命の組・偵察の組）の内に、組頭ごとの組を持つ（下の 組を組む）。
                   組ははじめ預かる隊の内で、隊と一つになって戦う。盤の右の欄の「組を出す」で組を隊にすれば（統率・武勇は
                   組頭のもの。士気は組頭の忠誠で上下する）、組ごとに下知でき、委任に戻せば預かる隊へ帰る（ui/BattleScreen.jsx）。
                   忠誠の低い組は、預かる隊が押されると隊を離れて崩れる（裏崩れ）。預かる隊には、組に入れない兵を 上司に残す割
                   残す（山賊退治・威力偵察では、みな組に入れる）
     軍議（戦一） … 軍議で持ち場か策が容れられれば、組をみな一つの隊（組下の隊。主人公を将とする）にして、その所に立てる
                   （下の 組下の隊を立てる。hitori/gungi.js）。組を出す・帰るの親は組下の隊になる
     合戦のあと … 組ごとに討ち・損を記し、組が敵の組を破るか、勝ち戦で槍を合わせれば手柄が一増える。勝てば忠誠が三上がり、
                   負ければ二下がり、組が崩れれば五下がる
     内三       … 組ごとに兵科（槍・弓・鉄砲・騎馬）を替える。鉄砲・馬は、手勢の兵科と同じく住む城の市の相場の一割で買い
                   揃える（hitori/tezei_meibo.js 兵科）。手もとの鉄砲・馬は、組の人数ぶんずつ組に割り当てる
   値はみな仮
   ========================================================================== */
import { placeSquads, notify } from "../battle/corps.js";
import { 淵をかすめる } from "../battle/route.js";
import { 従う道, 淵でない座, 追い付きの倍, 遠い追い付きの隔, 遠い追い付きの倍 } from "./tezei.js";
import { 鳴らす, 字の鍵, 兵科の名, 兵科の得物, 得物の負担の割, 名字を選ぶ } from "./tezei_meibo.js";
import { 組の鍵 } from "../core/roster.js";
import { 上役の名の見本 } from "./kakuu.js";
import { 相場 } from "../data/market.js";

export const 組下の身分 = ["物頭", "侍大将"];
export const 組下の身分か = (身分) => 組下の身分.includes(身分);
export const 組頭の数 = 3;
/* 組ひとつの定めの人数（物頭は三組で四百五十。遊ぶ人の申し出「物頭(500人まで)」） */
export const 組の人数 = { 物頭: 150, 侍大将: 300 };
export const 目をかける費え = 2, 目をかける上げ = 8, 推挙の手柄 = 3, 推挙の覚え = 6, 逐電の境 = 30, 逐電の割 = 0.02, 上司に残す割 = 0.4;
const 限 = (v, a, b) => Math.min(b, Math.max(a, v));
const 月番 = (s) => s.year * 12 + s.month;

/* 組頭の名（名字を除いた名。名字の無い古い記録の組頭はそのまま）と、使った名・使った名字（組頭と主人公のもの） */
export const 組頭の通称 = (x) => (x && x.姓 && String(x.名).startsWith(x.姓) ? x.名.slice(x.姓.length) : (x && x.名) || "");
const 使った名ら = (f, 組) => new Set(組.組頭ら.map(組頭の通称).concat([f.名]));
const 使った姓ら = (f, 組) => new Set([...組.組頭ら.map((x) => x.姓), f.姓].filter(Boolean));
/* 組頭を一人作る。r … 乱数。使った … 使った名（重ならないように。名字を除いた名で比べる）。
   名字は、名や能力を決める乱数（r）とは別に選ぶ（上の見出し。名字を足しても、名・統率・武勇・忠誠は変わらない）。
   鍵 … 名字を選ぶ鍵。使った姓 … 使った名字（選んだ名字を足す） */
function 組頭を作る(r, 番, 使った, 鍵, 使った姓) {
  let 名 = null;
  for (let k = 0; k < 30 && !名; k++) { const n = 上役の名の見本[Math.floor(r() * 上役の名の見本.length)]; if (!使った.has(n)) 名 = n; }
  if (!名) 名 = 上役の名の見本[Math.floor(r() * 上役の名の見本.length)];
  使った.add(名);
  const 鐘 = () => (r() + r() + r()) / 3;
  const 姓 = 名字を選ぶ(`${鍵}|組頭${番}|${名}`, 使った姓);
  使った姓.add(姓);
  return { id: `組頭${番}`, 名: 姓 + 名, 姓, 統率: Math.round(30 + 40 * 鐘()), 武勇: Math.round(30 + 40 * 鐘()), 忠誠: Math.round(55 + 15 * r()),
    手柄: 0, 兵科: "yari", 目をかけた: null };
}
/* 名字の無い組頭がいるか（古い記録。屋敷が開いたときに整える：hitori/FuunYashiki.jsx） */
export const 名字の要る組頭がいるか = (f) => !!(f && f.組下 && (f.組下.組頭ら || []).some((x) => !x.姓));
/* 組下を整える（物頭・侍大将で、まだ組頭がいなければ三人を迎える）。手もとの鉄砲・馬（百人長からの手勢の蓄え）は引き継ぐ。f を改めて返す */
export function 組下を整える(s) {
  const f = s && s.風雲;
  if (!f || !組下の身分か(f.身分) || f.討死) return f;
  if (!f.組下) {
    f.組下 = { 組頭ら: [], 番: 0, 推挙した: null, 蓄え: { ...((f.手勢 && f.手勢.蓄え) || {}) } };
  }
  const 組 = f.組下, 鍵 = `${f.名}|組下|${s.year}|${s.month}|${組.番}`, r = 鳴らす(字の鍵(鍵));
  /* 名字の無い古い記録の組頭に名字を付ける（名は 名字＋それまでの名） */
  if (名字の要る組頭がいるか(f)) {
    const 使った姓 = 使った姓ら(f, 組);
    for (const x of 組.組頭ら) if (!x.姓) { x.姓 = 名字を選ぶ(`${x.id}|${x.名}`, 使った姓); 使った姓.add(x.姓); x.名 = x.姓 + x.名; }
  }
  const 使った = 使った名ら(f, 組), 使った姓 = 使った姓ら(f, 組);
  while (組.組頭ら.length < 組頭の数) 組.組頭ら.push(組頭を作る(r, ++組.番, 使った, 鍵, 使った姓));
  return f;
}
/* 新しい組頭に替える（推挙・逐電のあと） */
function 組頭を替える(s, id) {
  const f = s.風雲, 組 = f.組下, 番 = 組.組頭ら.findIndex((x) => x.id === id);
  if (番 < 0) return null;
  const 鍵 = `${f.名}|組頭|${s.year}|${s.month}|${組.番}`, r = 鳴らす(字の鍵(鍵));
  const 新 = 組頭を作る(r, ++組.番, 使った名ら(f, 組), 鍵, 使った姓ら(f, 組));
  新.兵科 = "yari";                                   // 組の得物は物頭の手もとに戻る（組は槍から）
  組.組頭ら[番] = 新;
  return 新;
}
export const 組頭を見る = (f, id) => (f && f.組下 ? f.組下.組頭ら.find((x) => x.id === id) || null : null);

/* 目をかける（金 目をかける費え。一人に月に一度）。訳を返す（できれば null） */
export function 目をかけられるか(s, id) {
  const f = s && s.風雲, x = 組頭を見る(f, id);
  if (!x) return "組頭がいない";
  if (x.目をかけた === 月番(s)) return "今月はもう目をかけた";
  if ((f.金 || 0) < 目をかける費え) return `金が足りない（${目をかける費え}貫）`;
  return null;
}
export function 目をかける(s, id) {
  if (目をかけられるか(s, id)) return false;
  const f = s.風雲, x = 組頭を見る(f, id);
  f.金 -= 目をかける費え; x.忠誠 = 限(x.忠誠 + 目をかける上げ, 0, 100); x.目をかけた = 月番(s);
  return true;
}
/* 推挙（手柄 推挙の手柄 から。月に一度）。訳を返す（できれば null） */
export function 推挙できるか(s, id) {
  const f = s && s.風雲, x = 組頭を見る(f, id);
  if (!x) return "組頭がいない";
  if (f.組下.推挙した === 月番(s)) return "今月はもう推挙した";
  if (x.手柄 < 推挙の手柄) return `手柄が足りない（${x.手柄}／${推挙の手柄}）`;
  return null;
}
export function 推挙する(s, id, 記す) {
  if (推挙できるか(s, id)) return null;
  const f = s.風雲, x = 組頭を見る(f, id);
  f.覚え = 限((f.覚え || 0) + 推挙の覚え, 0, 100); f.組下.推挙した = 月番(s);
  const 新 = 組頭を替える(s, id);
  if (記す) 記す(s, `組頭の${x.名}（手柄${x.手柄}）を上司に推挙した。${x.名}は取り立てられて去り、覚えが${推挙の覚え}上がった。新しい組頭に${新.名}が来た。`);
  return 新;
}
/* 月の初め：目をかけなかった組頭の忠誠が一下がり、忠誠の低い組頭は逐電しうる。返すのは記す文の並び */
export function 組下の月の初め(s, 乱 = Math.random) {
  const f = s && s.風雲; if (!f || !f.組下 || !組下の身分か(f.身分)) return [];
  const 文 = [], 先月 = 月番(s) - 1;
  for (const x of [...f.組下.組頭ら]) {
    if (x.目をかけた !== 先月 && x.目をかけた !== 月番(s)) x.忠誠 = 限(x.忠誠 - 1, 0, 100);
    if (x.忠誠 < 逐電の境 && 乱() < (逐電の境 - x.忠誠) * 逐電の割) {
      f.覚え = 限((f.覚え || 0) - 3, 0, 100);
      const 新 = 組頭を替える(s, x.id);
      文.push(`組頭の${x.名}が逐電した（忠誠${x.忠誠}）。覚えが3下がった。新しい組頭に${新.名}が来た。`);
    }
  }
  return 文;
}

/* ---- 内三：組の兵科と得物（鉄砲・馬） ---- */
export const 組下の得物の数 = (f, 兵科) => { const 得 = 兵科の得物[兵科]; return 得 && f && f.組下 && f.組下.蓄え ? Math.max(0, f.組下.蓄え[得.種] || 0) : 0; };
/* その兵科の得物を、組にいくつ割り当てているか（ほかの組の兵科で使っている数） */
const 割り当て = (f, 兵科, 除く = null) => (f.組下 ? f.組下.組頭ら.filter((x) => x.兵科 === 兵科 && x.id !== 除く).length * (組の人数[f.身分] || 0) : 0);
export function 組の兵科を替えられるか(f, id, 兵科) {
  const x = 組頭を見る(f, id);
  if (!x || !組下の身分か(f.身分)) return "組頭がいない";
  if (!兵科の名[兵科]) return "その兵科は無い";
  if (x.兵科 === 兵科) return "いまの兵科";
  const 得 = 兵科の得物[兵科];
  if (得) {
    const 空き = 組下の得物の数(f, 兵科) - 割り当て(f, 兵科, id), 要 = 組の人数[f.身分] || 0;
    if (空き < 要) return `${得.名}が足りない（空き${Math.max(0, 空き)}／${要}${得.単位}）`;
  }
  return null;
}
export function 組の兵科を替える(f, id, 兵科) {
  if (組の兵科を替えられるか(f, id, 兵科)) return false;
  組頭を見る(f, id).兵科 = 兵科;
  return true;
}
/* 得物の一つの値（住む城の市の相場の一割）と、買い足す（三組ぶんまで、金の届くだけ）。返すのは買った数 */
export function 組下の得物の値(s, 兵科) {
  const 得 = 兵科の得物[兵科], f = s && s.風雲; if (!得 || !f) return 0;
  const 城 = (s.castles || []).find((c) => c.id === f.城);
  return 相場(s, 城, 得.種).buy * 得物の負担の割;
}
export const 組下の得物の上 = (f) => (組の人数[f && f.身分] || 0) * 組頭の数;
export function 組下の得物を買い足す(s, 兵科) {
  const 得 = 兵科の得物[兵科], f = s && s.風雲; if (!得 || !f || !f.組下) return 0;
  const 値 = 組下の得物の値(s, 兵科), 足りぬ = Math.max(0, 組下の得物の上(f) - 組下の得物の数(f, 兵科));
  const 数 = Math.min(足りぬ, Math.floor((f.金 || 0) / Math.max(1e-9, 値) + 1e-9));
  if (数 <= 0) return 0;
  f.金 -= Math.ceil(値 * 数);
  f.組下.蓄え = { ...(f.組下.蓄え || {}), [得.種]: 組下の得物の数(f, 兵科) + 数 };
  return 数;
}

/* ---- 戦二：合戦で組を組む ----
   遊ぶ人への案：「戦二『組ごとに下知する』：預かる隊を組頭ごとの組に分け、組ごとに下知できます（鉄砲組は放て、槍組は構え など）」。
   組は、はじめは預かる隊の内にいる（預かる隊の組に組頭の印を付けるだけで、隊は一つのまま戦う）。盤の右の欄の「組を出す」で組を
   預かる隊から出せば、組頭を将とする隊（統率・武勇は組頭のもの）になり、その組へ下知できる（ui/BattleScreen.jsx）。出した組を
   委任に戻せば、預かる隊へ帰って隊の内に戻る（下の 出した組を見る）。合戦が終われば、出した組はみな預かる隊へ戻す（盤の外の帳簿は
   隊の id で将を引くので。下の 組をみな納める）。
   はじめは組をみな別の隊にして、預かる隊について戦わせていた。組は小さいので崩れやすく（敵の広い陣に脇から包まれ、兵が二割あまりを
   切ると崩れる）、量ると、千二百の預かる隊から百五十の組を三つ分けると、九百の敵に勝っても組はみな崩れて兵の八割あまりを失い、
   味方の損は組を分けないとき（三百三十九）の二倍あまり（七百四）になった。組を出すのは、遊ぶ人が下知したいときだけにする。
   親 … 預かる隊。一人.組下 … { 組頭ら, 組の人数 }（hitori/fuun.js 風雲の一人）。全て … 預かる隊の兵をみな組に入れるか（山賊退治・
   威力偵察）。でなければ預かる隊の兵の 上司に残す割 を組に入れずに残す（預かる隊の直の兵）。組は預かる隊の兵を組頭の数で等しく
   分け（組の人数まで）、組頭の兵科の組から取る（足りなければ槍組から取ってその兵科に替える。hitori/tezei.js 手勢を組む と同じ）。
   組の兵（盤の組）には印を付ける（q.組下 = 組の番、q.組頭id）。返すのは組の書付け
   [{ k, 組頭id, 名, 兵科, 初（はじめの兵）, 隊（出した組の隊の id。内にいれば null）, 崩れ }]（組めなければ []） */
export function 組を組む(b, 隊id, 一人, 全て = false) {
  const 組下 = 一人 && 一人.組下;
  if (!組下 || !(組下.組頭ら || []).length || !b || !b.corps) return [];
  if (b.組下) return b.組下.組ら;
  const 親 = b.corps.find((c) => c.id === 隊id && !c.dead && !c.destroyed);
  if (!親) return [];
  const 生 = () => 親.squads.filter((q) => q.men > 0 && q.組下 == null);
  const 親の兵 = 生().reduce((a, q) => a + q.men, 0);
  const 分ける = 全て ? 親の兵 : Math.max(0, 親の兵 - Math.max(50, Math.round(親の兵 * 上司に残す割)));
  const 一組 = Math.floor(Math.min(組下.組の人数 || 150, 分ける / 組下.組頭ら.length));
  if (一組 < 5) return [];
  const 敵 = b.corps.filter((c) => c.side !== 親.side && !c.dead && !c.destroyed);
  const 敵まで = (q) => { let m = 1e12; for (const e of 敵) { const d = (e.x - q.x) ** 2 + (e.y - q.y) ** 2; if (d < m) m = d; } return m; };
  const 組ら = [];
  組下.組頭ら.forEach((x, k) => {
    const 兵科 = 兵科の名[x.兵科] ? x.兵科 : "yari";
    const 同じ = 生().filter((q) => q.type === 兵科).sort((a, z) => 敵まで(a) - 敵まで(z));
    const 槍ら = 生().filter((q) => q.type === "yari" && q.type !== 兵科).sort((a, z) => 敵まで(a) - 敵まで(z));
    const ほか = 生().filter((q) => q.type !== 兵科 && q.type !== "yari").sort((a, z) => 敵まで(a) - 敵まで(z));
    /* みな組に入れるとき（山賊退治・威力偵察）は、終いの組が端を取る */
    const 取る = []; let 残り = 全て && k === 組下.組頭ら.length - 1 ? 生().reduce((a, q) => a + q.men, 0) : 一組;
    for (const q of [...同じ, ...槍ら, ...ほか]) {
      if (残り <= 0) break;
      if (q.men <= 残り + 0.5) { q.type = 兵科; 取る.push(q); 残り -= q.men; continue; }
      const 分 = { ...q, id: `${q.id}#組${k}`, type: 兵科, men: 残り, max: 残り, engaged: false, foe: null, link: null, aim: null, cool: 0, seed: (q.seed || 0) + 911 + k };
      q.men -= 残り; q.max = Math.max(q.men, (q.max || 50) - 残り);
      親.squads.push(分); 取る.push(分); 残り = 0;
    }
    if (!取る.length) return;
    for (const q of 取る) { q.組下 = k; q.組頭id = x.id; }
    組ら.push({ k, 組頭id: x.id, 名: x.名, 兵科, 初: Math.round(取る.reduce((a, q) => a + q.men, 0)), 隊: null, 崩れ: false });
  });
  if (!組ら.length) return [];
  placeSquads(親, false);
  b.組下 = { 親: 親.id, 組ら, 頭: Object.fromEntries(組下.組頭ら.map((x) => [x.id, { 名: x.名, 統率: x.統率, 武勇: x.武勇, 忠誠: x.忠誠 }])), 見: -1 };
  b.組を付ける = 組の刻み;                          // 盤の刻みごとに、出した組と内の組を見る（battle/engine.js stepBattle）
  if (b.log) b.log.push({ t: b.t || 0, text: `${(一人 && 一人.名) || "主人公"}の預かる隊に、組頭${組ら.length}人の組（一組${Math.round(組ら[0].初)}人）がある。` });
  return 組ら;
}
const 組の隊のid = (b, k) => `${b.組下.親}#組${k}`;
/* 組の兵（内にいても出していても） */
export const 組の兵 = (b, k) => Math.round(((b && b.corps) || []).reduce((a, c) => a + (c.squads || []).reduce((a2, q) => a2 + (q.組下 === k && q.men > 0 ? q.men : 0), 0), 0));
/* 組を出せるか。訳を返す（出せれば null）。預かる隊を空にはしない（兵の無い隊は盤が壊滅とする。山賊退治・威力偵察では
   預かる隊の兵をみな組に入れるので、終いの一組は出せない） */
export function 組を出せるか(b, k) {
  const 下 = b && b.組下; if (!下) return "組が無い";
  const m = 下.組ら.find((x) => x.k === k); if (!m) return "組が無い";
  const 親 = b.corps.find((x) => x.id === 下.親 && !x.dead && !x.destroyed);
  if (!親) return "預かる隊がいない";
  if (m.隊) return null;
  if (!親.squads.some((q) => q.組下 === k && q.men > 0)) return "組の兵がいない";
  if (!親.squads.some((q) => q.組下 !== k && q.men > 0)) return "預かる隊が空になる";
  return null;
}
/* 組を出す：預かる隊の内の組を、組頭を将とする隊にする。出した組は下知を待つ（委任でない）。返すのはその隊（出せなければ null） */
export function 組を出す(b, k) {
  const 下 = b && b.組下; if (!下) return null;
  const m = 下.組ら.find((x) => x.k === k); if (!m) return null;
  if (m.隊) { const c0 = b.corps.find((x) => x.id === m.隊 && !x.dead && !x.destroyed); if (c0) return c0; m.隊 = null; }
  if (組を出せるか(b, k)) return null;
  const 親 = b.corps.find((x) => x.id === 下.親 && !x.dead && !x.destroyed);
  const 取る = 親.squads.filter((q) => q.組下 === k && q.men > 0);
  親.squads = 親.squads.filter((q) => !取る.includes(q));
  for (const q of 取る) { q.engaged = false; q.foe = null; q.link = null; }
  const 頭 = 下.頭[m.組頭id] || {}, 忠 = 限(頭.忠誠 == null ? 60 : 頭.忠誠, 0, 100);
  const 向 = 親.陣向き != null ? 親.陣向き : 親.facing;
  const cx = 取る.reduce((a, q) => a + q.x, 0) / 取る.length, cy = 取る.reduce((a, q) => a + q.y, 0) / 取る.length;
  const c = {
    id: 組の隊のid(b, k), side: 親.side, color: 親.color, name: `${m.名}の組`,
    /* 組頭には知略が無いので、知略は並みの五十（預かる隊の将の知略を引き継がない） */
    gen: { ...親.gen, id: `${親.gen.id}#組${k}`, name: m.名, lord: false, lead: 頭.統率 == null ? 50 : 頭.統率, valor: 頭.武勇 == null ? 50 : 頭.武勇, wit: 組頭の知略 },
    x: cx, y: cy, facing: 向, order: "待機", tx: cx, ty: cy,
    /* 組頭の忠誠で士気が上下する（忠誠六十で預かる隊と同じ。三十なら七.五下がる） */
    morale: 限(Math.round((親.morale == null ? 70 : 親.morale) + (忠 - 60) * 0.25), 5, 100), squads: 取る,
    formation: "横陣", routed: false, dead: false, destroyed: false, ambush: false, revealed: true,
    lastSeen: { x: cx, y: cy, t: b.t || 0 }, seen: false, loss: { 直属: 0, 地域: 0 }, feats: [],
    fatigue: 親.fatigue || 0, chargeT: 0, reformT: 0, faceTo: null, 陣向き: 向, pending: null, pinch: 0,
    northStart: 親.northStart, bank0: 親.bank0, auto: false, detach: false, parentId: 親.id, task: null,
    autonomous: false, boxed: false, 組下の組: k, 組頭id: m.組頭id, 兵科: m.兵科, 組の任せ: false, 上司に付く: false,
  };
  placeSquads(c, false);
  placeSquads(親, false);
  b.corps.push(c);
  m.隊 = c.id;
  if (b.log) b.log.push({ t: b.t || 0, text: `${m.名}の組を預かる隊から出した。` });
  return c;
}
/* 組を戻す：出した組を預かる隊の内へ戻す（組の兵と損の帳を預かる隊へ移す）。終い … 合戦の終わり（預かる隊が崩れていても戻す） */
export function 組を戻す(b, c, 終い = false) {
  const 下 = b && b.組下; if (!下 || !c) return false;
  const 親 = b.corps.find((x) => x.id === 下.親 && (終い || (!x.dead && !x.destroyed && !x.routed)));
  if (!親) return false;
  for (const q of c.squads) { q.engaged = false; q.foe = null; q.link = null; 親.squads.push(q); }
  for (const [鍵, v] of Object.entries(c.loss || {})) 親.loss[鍵] = (親.loss[鍵] || 0) + (Number(v) || 0);
  b.corps = b.corps.filter((x) => x !== c);
  const m = 下.組ら.find((x) => x.k === c.組下の組); if (m) m.隊 = null;
  if (!終い) { placeSquads(親, false); if (b.log) b.log.push({ t: b.t || 0, text: `${c.gen.name}の組が預かる隊に戻った。` }); }
  return true;
}
/* 合戦が終われば、出した組をみな預かる隊へ戻す（ui/BattleScreen.jsx 戦場を離れる）。軍議で組下の隊を立てていれば
   （下の 組下の隊を立てる）、組下の隊も、もとの隊へ戻す */
export function 組をみな納める(b) {
  const 下 = b && b.組下; if (!下) return;
  for (const m of 下.組ら) { if (!m.隊) continue; const c = b.corps.find((x) => x.id === m.隊); if (c) 組を戻す(b, c, true); else m.隊 = null; }
  if (!下.預かる隊) return;
  const 組下の隊 = b.corps.find((x) => x.id === 下.親), 元 = b.corps.find((x) => x.id === 下.預かる隊);
  if (!組下の隊 || !元) return;
  if (b.軍議 && (組下の隊.feats || []).includes("伏兵成功")) b.軍議.伏せ成功 = true;   // 勲功の策の功（hitori/gungi.js 軍議の働き）
  if (b.軍議) b.軍議.崩れた = !!(組下の隊.routed || 組下の隊.幕に崩れ || 組下の隊.destroyed || 組下の隊.dead);   // 殿の功名（hitori/koumyou.js）
  for (const q of 組下の隊.squads) { q.engaged = false; q.foe = null; q.link = null; 元.squads.push(q); }
  for (const [鍵, v] of Object.entries(組下の隊.loss || {})) 元.loss[鍵] = (元.loss[鍵] || 0) + (Number(v) || 0);
  b.corps = b.corps.filter((x) => x !== 組下の隊);
  下.親 = 元.id; 下.預かる隊 = null;
}
/* 組下の隊を立てる（軍議で持ち場か策が容れられたとき。hitori/gungi.js 軍議を決める）。預かる隊の内の組（組頭の組をみな）を、
   主人公を将とする一つの隊にして 所 { x, y, 向 } に置く。統率・武勇・知略は主人公のもの。これからは組下の隊が組の親（組を出す・
   帰る先）で、もとの隊（b.組下.預かる隊）は采配に任せる。返すのはその隊（立てられなければ null） */
export function 組下の隊を立てる(b, 一人, 所) {
  const 下 = b && b.組下; if (!下 || 下.預かる隊 || !所) return null;
  const 元 = b.corps.find((x) => x.id === 下.親 && !x.dead && !x.destroyed); if (!元) return null;
  for (const m of 下.組ら) { if (!m.隊) continue; const c = b.corps.find((x) => x.id === m.隊); if (c) 組を戻す(b, c, true); else m.隊 = null; }
  const 取る = 元.squads.filter((q) => q.組下 != null && q.men > 0);
  if (!取る.length || !元.squads.some((q) => q.組下 == null && q.men > 0)) return null;
  元.squads = 元.squads.filter((q) => !取る.includes(q));
  for (const q of 取る) { q.engaged = false; q.foe = null; q.link = null; }
  const 向 = 所.向 != null ? 所.向 : 元.facing, 名 = (一人 && 一人.名) || "主人公";
  const c = {
    id: `${元.id}#組下`, side: 元.side, color: 元.color, name: `${名}の組下`,
    gen: { ...元.gen, id: `${元.gen.id}#組下`, name: 名, lord: false,
      lead: 一人 && 一人.統率 != null ? 一人.統率 : 50, valor: 一人 && 一人.武勇 != null ? 一人.武勇 : 50, wit: 一人 && 一人.知略 != null ? 一人.知略 : 50 },
    x: 所.x, y: 所.y, facing: 向, order: "待機", tx: 所.x, ty: 所.y, morale: 元.morale == null ? 70 : 元.morale, squads: 取る,
    formation: "横陣", routed: false, dead: false, destroyed: false, ambush: false, revealed: true,
    lastSeen: { x: 所.x, y: 所.y, t: b.t || 0 }, seen: false, loss: { 直属: 0, 地域: 0 }, feats: [],
    fatigue: 元.fatigue || 0, chargeT: 0, reformT: 0, faceTo: null, 陣向き: 向, pending: null, pinch: 0,
    northStart: 元.northStart, bank0: 元.bank0, auto: true, detach: false, parentId: null, task: null,
    autonomous: false, boxed: false, 組下の隊: true,
  };
  placeSquads(c, true);
  placeSquads(元, true);
  b.corps.push(c);
  下.預かる隊 = 元.id; 下.親 = c.id;
  if (b.log) b.log.push({ t: b.t || 0, text: `${名}が組下（${Math.round(取る.reduce((a, q) => a + q.men, 0))}人）を率いて${元.name}を離れた。` });
  return c;
}
/* ---- 盤の刻みごと（battle/engine.js stepBattle が b.組を付ける として呼ぶ） ----
   出した組 … 遊ぶ人が下知しているあいだは、その下知のまま。委任に戻せば（組の任せ）、預かる隊へ帰り、預かる隊の組から 組の戻りの隔
              のうちまで来れば隊の内へ戻る。帰る途中で噛み合うか、組の兵から 組の構えの隔 のうちに敵の組が来れば槍を合わせる。
              采配はこの組に下知しない（c.上司に付く。battle/ai.js。采配の下知と、帰る歩みとが打ち消し合わないように）。
              預かる隊が崩れ・退き・討たれていれば、采配に任せる
   内の組   … 組頭の忠誠が 崩れの忠誠 より低い組は、預かる隊が噛み合って士気が 崩れの士気 を切ると、隊を離れて崩れる（裏崩れ）。
              案の「忠誠が低いと、合戦で崩れたり逐電したりします」
   値は仮 */
export const 組の構えの隔 = 70, 組の戻りの隔 = 36, 崩れの忠誠 = 40, 崩れの士気 = 45, 組頭の知略 = 50;
const 生きた組 = (c) => (c.squads || []).filter((q) => q.men > 0);
function 組の刻み(b) {
  const 下 = b.組下; if (!下) return;
  const 親 = b.corps.find((x) => x.id === 下.親 && !x.dead && !x.destroyed);
  const 見る = b.t - 下.見 >= 0.5 || b.t < 下.見;
  if (見る) 下.見 = b.t;
  for (const m of 下.組ら) {
    if (m.隊) {
      const c = b.corps.find((x) => x.id === m.隊);
      if (!c) { m.隊 = null; continue; }
      if (c.dead || c.destroyed) { m.崩れ = true; continue; }        // 討ち尽くされた組（損の帳は、終いに 組をみな納める で預かる隊へ移す）
      if (c.routed) m.崩れ = true;
      出した組を見る(b, c, 親);
      continue;
    }
    if (!見る || !親) continue;
    /* 城攻めでは、崩れた寄せ手の隊は立て直して門へ戻る（battle/oshihiki.js）。預かる隊が戻れば、隊の内の組も戻っている */
    if (m.親ごと && !親.routed && b.map && 親.side === b.attacker) { m.親ごと = false; m.崩れ = false; }
    if (m.崩れ) continue;
    if (親.routed) { m.崩れ = true; m.親ごと = true; continue; }   // 預かる隊ごと崩れた
    const 頭 = 下.頭[m.組頭id] || {};
    if ((頭.忠誠 == null ? 60 : 頭.忠誠) >= 崩れの忠誠) continue;
    if (!(親.morale < 崩れの士気) || !生きた組(親).some((q) => q.engaged)) continue;
    const c = 組を出す(b, m.k); if (!c) continue;
    c.routed = true; c.order = "敗走"; c.立て直し = null; c.退き門 = null; c.崩れた刻 = b.t; c.組の任せ = true; c.auto = true;
    m.崩れ = true;
    notify(b, `${m.名}の組が預かる隊を離れて崩れた（組頭の忠誠${頭.忠誠}）。`, c.side === "P" ? "bad" : "good");
  }
}
export function 出した組を見る(b, c, 親) {
  if (c.routed || c.withdraw) { c.上司に付く = false; return; }
  if (c.auto && !c.組の任せ) c.組の任せ = true;                  // 委任の釦は、預かる隊へ帰す
  if (!c.組の任せ) { c.上司に付く = false; return; }
  if (!親 || 親.routed || 親.withdraw || !生きた組(親).length) { c.上司に付く = false; c.auto = true; c.従い = false; c.追い付き = null; return; }
  c.上司に付く = true; c.auto = true;
  /* 噛み合っているか、すぐそこに敵が来ていれば槍を合わせる */
  const 我 = 生きた組(c);
  if (!我.length) return;
  let 近い = null, 近d = Infinity;
  for (const e of b.corps) {
    if (e.side === c.side || e.dead || e.destroyed) continue;
    if (c.side === "P" && e.ambush && !e.revealed) continue;
    if (Math.hypot(e.x - c.x, e.y - c.y) > 900) continue;
    for (const p of e.squads) { if (!(p.men > 0)) continue; for (const q of 我) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < 近d) { 近d = d; 近い = { p, e }; } } }
  }
  if (我.some((q) => q.engaged) || (近い && 近d < 組の構えの隔)) {
    c.従い = false; c.追い付き = null; c.wp = null; c.pending = null; c.faceTo = null;
    c.order = "接戦"; c.狙い = null; if (近い) { c.target = 近い.e.id; c.tx = 近い.p.x; c.ty = 近い.p.y; }
    return;
  }
  /* 預かる隊の組から 組の戻りの隔 のうちまで来れば、隊の内へ戻る */
  let 親d = Infinity, 的 = null;
  for (const p of 生きた組(親)) for (const q of 我) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < 親d) { 親d = d; 的 = p; } }
  if (親d < 組の戻りの隔) { 組を戻す(b, c); return; }
  /* 預かる隊へ帰る（hitori/tezei.js 手勢を親に付ける と同じ歩み方：追い付き・淵を跨ぐなら預かる隊の来た道を辿る） */
  const 元x = 親.席x != null ? 親.席x : 親.x, 元y = 親.席y != null ? 親.席y : 親.y;
  const [tx, ty] = 淵でない座(的.x, 的.y, 元x, 元y);
  c.追い付き = 親d > 遠い追い付きの隔 ? 遠い追い付きの倍 : 追い付きの倍;
  c.order = "移動"; c.狙い = null; c.target = null; c.pending = null; c.faceTo = null; c.従い = true;
  if (淵をかすめる(c.x, c.y, tx, ty)) {
    if (!c.wp || !c.wp.length || b.t - (c.従い道刻 == null ? -99 : c.従い道刻) > 6) { c.wp = 従う道(c, 親, tx, ty); c.従い道刻 = b.t; }
    else if (c.wp[c.wp.length - 1].末) c.wp[c.wp.length - 1] = { x: tx, y: ty, r: 8, 末: true };
  } else if (c.wp && c.wp.length && c.wp[0].回り) {
    if (c.wp[c.wp.length - 1].末) c.wp[c.wp.length - 1] = { x: tx, y: ty, r: 8, 末: true };
  } else c.wp = null;
  if (c.wp && c.wp.length) { c.tx = c.wp[0].x; c.ty = c.wp[0].y; } else { c.tx = tx; c.ty = ty; }
}

/* ---- 合戦のあと：組頭の手柄と忠誠。返すのは記す文 ----
   組の討ち（組の兵が討った敵の数。battle/engine.js applyDamage が b.組下の討ち に付ける）・破り（組の兵が潰した敵の組。b.組下の破り）・
   損（はじめの兵 − 残る兵）を記す。組が敵の組を破るか、勝ち戦で槍を合わせれば手柄が一増える。勝てば忠誠が三上がり、負ければ
   二下がり、組が崩れれば（出した組が崩れた・裏崩れ・預かる隊ごと崩れた）五下がる */
export function 組下の戦の跡(s, b) {
  const f = s && s.風雲, 下 = b && b.組下;
  if (!f || !f.組下 || !下 || !下.組ら.length) return "";
  const 勝 = b.result === "P", 討ち = b.組下の討ち || {}, 破り = b.組下の破り || {};
  const 文 = [];
  for (const m of 下.組ら) {
    const x = 組頭を見る(f, m.組頭id); if (!x) continue;
    const 損 = Math.max(0, m.初 - 組の兵(b, m.k)), 討 = Math.round(討ち[m.k] || 0), 破 = 破り[m.k] || 0;
    const 前 = { 手柄: x.手柄, 忠誠: x.忠誠 };
    if (破 > 0 || (勝 && (損 > 0.5 || 討 > 0))) x.手柄 += 1;
    x.忠誠 = 限(x.忠誠 + (m.崩れ ? -5 : 0) + (勝 ? 3 : -2), 0, 100);
    文.push(`${x.名}の組（討ち${討}・損${Math.round(損)}${破 ? `・敵の組を${破}つ破る` : ""}）手柄${前.手柄}→${x.手柄}・忠誠${前.忠誠}→${x.忠誠}${m.崩れ ? "（崩れた）" : ""}`);
  }
  return 文.length ? `組下：${文.join("、")}。` : "";
}
