import { getDb } from "@/src/lib/db";

// マニュアルの1ページ（manual_pages の1行のうち、回答に使う列）
export type ManualPage = { page: number; title: string; content: string };

// 返すページの数と、返すのに要る点数
const MAX_PAGES = 3;
const MIN_SCORE = 2;

// 空白と、句読点・記号（、。？！「」など）
const SKIP = /[\s\p{P}\p{S}]/gu;
// ひらがなだけの組（「から」「ます」など）。どの文にも出てくるので数えない
const HIRAGANA_ONLY = /^\p{Script=Hiragana}{2}$/u;

// 文を、となり合う「2文字の組」の並びにする（同じ組が何度も出てくれば、その回数だけ入る）
// 例：「空調時間」→ 空調・調時・時間
function pairList(text: string): string[] {
  const chars = [...text.normalize("NFKC").replace(SKIP, "")];
  const pairs: string[] = [];
  for (let i = 0; i < chars.length - 1; i++) {
    const pair = chars[i] + chars[i + 1];
    if (!HIRAGANA_ONLY.test(pair)) pairs.push(pair);
  }
  return pairs;
}

// 文の「2文字の組」の集まり（同じ組は1つにまとめる）
function bigrams(text: string): Set<string> {
  return new Set(pairList(text));
}

// 質問に関係するページを、点数の高い順に3ページまで返す
// 点数は、質問と、ページの見出しと本文に共通する「2文字の組」の数。2に届かないページは返さない
// ページは、ログインしたビルの分（buildingId）だけを manual_pages から取り出す
export async function searchPages(buildingId: number, question: string): Promise<ManualPage[]> {
  const { results } = await getDb()
    .prepare("SELECT page, title, content FROM manual_pages WHERE building_id = ?")
    .bind(buildingId)
    .all<ManualPage>();

  const wanted = bigrams(question);
  return results
    .map((p) => {
      // 見出しと本文は別々に組にする（つなげると、見出しの終わりと本文の始まりで、ありもしない組ができる）
      const pairs = [...pairList(p.title), ...pairList(p.content)];
      const inPage = new Set(pairs);
      const score = [...wanted].filter((pair) => inPage.has(pair)).length;
      // 同点のときに使う「話題の濃さ」：質問の組がページに出てくる回数 ÷ ページの組の数
      const density = pairs.length === 0 ? 0 : pairs.filter((pair) => wanted.has(pair)).length / pairs.length;
      return { page: p, score, density };
    })
    .filter((s) => s.score >= MIN_SCORE)
    // 点数の高い順。同点なら、話題の濃いページ（その話題に絞って書いたページ）を先に。それも同じならページ番号の小さい順
    .sort((a, b) => b.score - a.score || b.density - a.density || a.page.page - b.page.page)
    .slice(0, MAX_PAGES)
    .map((s) => s.page);
}
