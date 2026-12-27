/* 城攻めの盤の向き。盤の下（寄せ手の来る側）が、実際のどの方角にあたるか。
   城ごとの戦場の元（ba/s_<城id>.json）を作るとき、土地の形から、軍勢の寄せやすい側を選んだもの（推測。史実の大手の向きではない）。
   ここに無い城は、下が南。tools/chizu2/shiro_muki.cjs が書き出す（手では直さない） */
const 組 = {
  1: ""
    + " agata fukumaru hanakuma hasuike hiketa himenono hinoe hirado iida ishiyama_bz izumi kaibukiyama kameyama_t kanbe kannabe karasawa kishitake"
    + " kokubunyama konosumi koriyama_a kosokabe kounkoji kouyama kurokawa kururi kuwana makabe matsumae mihara miki motosakura motoyama naegi nagashino"
    + " nakagusuku nakamura oka oshamanbe sannohe sanuki sendai shibushi shimoda shirakawa shozui sumoto sunomata tachibanayama takao takato takatori takiyama"
    + " tamanawa tamonyama teraike tetori uchijo ushiki usuki uyui yokote",      // 下が西
  2: ""
    + " akizuki gassan goshaku gujo hamanoyakata ichijodani itajima iwamura iwaya_m jizogatake kagomori kaizu katsuyama_k kunohe kushiro masuyama matsukura"
    + " matsukura_h miyake nagashima nihonmatsu nirayama odawara oki okochi omura saika sakamoto sakurao shikano shurijo sizunai sogo tochio torigoe tsuwano"
    + " umagatake wakasa yagami yatsushiro yonago",      // 下が北
  3: ""
    + " amagiri edo esashi hachigata hakodate hirai hitoyoshi ichinomiya iimoriyama iwadono kakegawa kameyama_ki kanagawa kariya kasugayama katsuyama_n"
    + " kawarada kisofukushima kitanosho koga komoro kozan kuniyoshi matsuyama_bc matsuyama_m miharu minato minowa misaki negoshi nochiseyama numata obi okou"
    + " otaki oura rumoi sarukake shigisan takata_m takatenjin takeda tateyama tenjinyama tochijo tsutagatake uozu watari yagi yamabuki yamamotoyama yokota"
    + " yokoyama",      // 下が東
};
const 表 = new Map(Object.entries(組).flatMap(([回, s]) => s.trim().split(" ").filter(Boolean).map((id) => [id, +回])));
export const 城の回 = (id) => 表.get(id) || 0;
/* 盤の辺（S 下・W 左・N 上・E 右）の、実際の方角の名 */
export const 盤の方 = (回, 辺) => "南西北東"[("SWNE".indexOf(辺) + (回 || 0)) % 4];
/* 盤の隅（S か N と、E か W）の、実際の方角の名。南北を先に言う（南東、北西） */
export const 盤の隅 = (回, 縦, 横) => { const a = 盤の方(回, 縦), b = 盤の方(回, 横); return "南北".includes(a) ? a + b : b + a; };
