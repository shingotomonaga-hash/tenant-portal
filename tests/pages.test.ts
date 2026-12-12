// 相談の画面：根拠の見出しを出すための、ページ番号と見出しの一覧（listPageTitles）
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createFakeD1, addBuilding } from "./fake-d1";

const h = vi.hoisted(() => ({ fake: null as ReturnType<typeof createFakeD1> | null }));
vi.mock("@/src/lib/db", () => ({ getDb: () => h.fake!.db }));

import { listPageTitles } from "@/src/lib/pages";

function addPage(buildingId: number, page: number, title: string) {
  h.fake!.sqlite
    .prepare("INSERT INTO manual_pages (building_id, page, title, content) VALUES (?, ?, ?, '本文')")
    .run(buildingId, page, title);
}

beforeEach(() => {
  h.fake = createFakeD1();
});

describe("listPageTitles", () => {
  it("そのビルのページ番号と見出しだけを、番号の小さい順に返す（本文は返さない）", async () => {
    const a = addBuilding(h.fake!.sqlite, { name: "Aビル", code: "A-1", center_phone: "03-1111-1111" });
    const b = addBuilding(h.fake!.sqlite, { name: "Bビル", code: "B-1", center_phone: "03-2222-2222" });
    addPage(a, 16, "ゴミ・廃棄物");
    addPage(a, 3, "空調時間");
    addPage(b, 5, "ほかのビルのページ");

    expect(await listPageTitles(a)).toEqual([
      { page: 3, title: "空調時間" },
      { page: 16, title: "ゴミ・廃棄物" },
    ]);
  });
});
