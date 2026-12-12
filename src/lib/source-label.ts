// 相談の画面で出す、根拠のページの文。「p.3 空調時間」、根拠が無いときは「なし」
export function sourceLabel(sourcePage: number | null, titles: { page: number; title: string }[]): string {
  if (sourcePage === null) return "なし";
  const title = titles.find((t) => t.page === sourcePage)?.title;
  return title ? `p.${sourcePage} ${title}` : `p.${sourcePage}`;
}
