// 質問の中の個人情報を、AI に送る前と記録する前に伏せる（docs/api.md の POST /api/ask の 3）
// 電話番号 → [電話番号]、メールアドレス → [メールアドレス]、部屋番号 → [部屋番号]、名乗った氏名 → [氏名]
// 質問のほかの文字（全角の「？」など）は変えない

const D = "[0-9０-９]"; // 半角・全角の数字
const HYPHEN = "[-‐－―ー]"; // いろいろな横棒

// 0 で始まり、横棒で区切ってもよい数字の並び。前後に数字が続くものは外す（時刻や金額をまちがえないため）
const PHONE = new RegExp(`(?<!${D})[0０]${D}{1,4}${HYPHEN}?${D}{1,4}${HYPHEN}?${D}{3,4}(?!${D})`, "g");
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
const ROOM = new RegExp(`${D}{2,5}号室`, "g");
// 名乗り：「〇〇と申します」、または、文の始め・電話番号のあとの「の〇〇です。」
const NAME_MOSHIMASU = /[\p{Script=Han}々]{1,4}(?=と申します)/gu;
const NAME_DESU = /(^|[。、]|\[電話番号\]\s*の)([\p{Script=Han}々]{1,4})(?=です(?:[。、]|$))/gu;

// 電話番号の数字は、10けたか11けた
const digitCount = (s: string) => (s.match(/[0-9０-９]/g) ?? []).length;

export function redact(text: string): string {
  return text
    .replace(EMAIL, "[メールアドレス]")
    .replace(PHONE, (m) => (digitCount(m) === 10 || digitCount(m) === 11 ? "[電話番号]" : m))
    .replace(ROOM, "[部屋番号]")
    .replace(NAME_MOSHIMASU, "[氏名]")
    .replace(NAME_DESU, (_m, before: string) => `${before}[氏名]`);
}
