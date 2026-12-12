import { getDb } from "@/src/lib/db";

export type PageTitle = { page: number; title: string };

// そのビルのマニュアルの、ページ番号と見出しの一覧（根拠の見出しを画面に出すため。本文は返さない）
export async function listPageTitles(buildingId: number): Promise<PageTitle[]> {
  const { results } = await getDb()
    .prepare("SELECT page, title FROM manual_pages WHERE building_id = ? ORDER BY page")
    .bind(buildingId)
    .all<PageTitle>();
  return results;
}
