// ストーリー2：質問に関係するマニュアルのページを探す（searchPages）
// 質問と、ページの見出しと本文に共通する「2文字の組」の数を点数にし、点数の高い順に3ページまで返す
import { describe, it, expect, vi, beforeEach } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { createFakeD1, addBuilding } from "./fake-d1";

// データベースは本物につながず、メモリの中の SQLite（フェイク）に置き換える
const h = vi.hoisted(() => ({ fake: null as ReturnType<typeof createFakeD1> | null }));
vi.mock("@/src/lib/db", () => ({ getDb: () => h.fake!.db }));

import { searchPages } from "@/src/lib/search";

beforeEach(() => {
  h.fake = createFakeD1();
});

// ページを1つ入れる
function addPage(buildingId: number, page: number, title: string, content: string) {
  h.fake!.sqlite
    .prepare("INSERT INTO manual_pages (building_id, page, title, content) VALUES (?, ?, ?, ?)")
    .run(buildingId, page, title, content);
}

// 見本のデータ（seed/ の3つのビルのマニュアル）を、フェイクのデータベースに入れ、ビルの名前から id を引けるようにする
// seed/seed.sql は .gitignore されているので、無いときは npm run seed で作る
function loadSeed(): Record<string, number> {
  if (!existsSync("seed/seed.sql")) execSync("npm run seed -- 2026", { stdio: "ignore" });
  h.fake!.sqlite.exec(readFileSync("seed/seed.sql", "utf8"));
  const rows = h.fake!.sqlite.prepare("SELECT id, name FROM buildings").all() as { id: number; name: string }[];
  return Object.fromEntries(rows.map((r) => [r.name, r.id]));
}

describe("searchPages（見本のマニュアルで、受け入れ条件を確かめる）", () => {
  it("有楽町Aビルで「土曜日も空調は使えますか？」なら、いちばん上に p.3 空調時間 を返す", async () => {
    const ids = loadSeed();

    const pages = await searchPages(ids["有楽町Aビル"], "土曜日も空調は使えますか？");

    expect(pages[0].page).toBe(3);
    expect(pages[0].title).toContain("空調時間");
  });

  it("大手町Aビルで「フィットネスジムは何時まで使えますか？」なら、いちばん上に p.11 6-4 オフィスサポートフロア を返す", async () => {
    const ids = loadSeed();

    const pages = await searchPages(ids["大手町Aビル"], "フィットネスジムは何時まで使えますか？");

    expect(pages[0].page).toBe(11);
    expect(pages[0].title).toContain("6-4");
    expect(pages[0].title).toContain("オフィスサポートフロア");
  });

  it("丸の内Aビルで「駐輪場の料金は？」なら、いちばん上に p.23 を返す", async () => {
    const ids = loadSeed();

    const pages = await searchPages(ids["丸の内Aビル"], "駐輪場の料金は？");

    expect(pages[0].page).toBe(23);
  });

  it("大手町Aビルで「土曜日も空調は使えますか？」なら、有楽町Aビル・丸の内Aビルのページを1つも返さない", async () => {
    const ids = loadSeed();
    const otemachiPages = h.fake!.sqlite
      .prepare("SELECT page, title FROM manual_pages WHERE building_id = ?")
      .all(ids["大手町Aビル"]) as { page: number; title: string }[];

    const pages = await searchPages(ids["大手町Aビル"], "土曜日も空調は使えますか？");

    for (const p of pages) {
      expect(otemachiPages).toContainEqual({ page: p.page, title: p.title });
    }
  });
});

describe("searchPages（探し方の決まり）", () => {
  it("点数の高い順に、3ページまでしか返さない", async () => {
    const b = addBuilding(h.fake!.sqlite, { name: "テストビル", code: "TEST-1", center_phone: "03-1111-1111" });
    addPage(b, 1, "空調", "空調の時間");
    addPage(b, 2, "空調時間", "土曜日の空調の時間");
    addPage(b, 3, "空調時間", "土曜日の空調の時間と延長");
    addPage(b, 4, "空調", "空調の延長");
    addPage(b, 5, "空調時間と延長", "土曜日と日曜日の空調の時間と延長の申込");

    const pages = await searchPages(b, "土曜日と日曜日の空調の時間と延長の申込");

    expect(pages).toHaveLength(3);
    expect(pages.map((p) => p.page)).toEqual([5, 3, 2]);
  });

  it("ひらがなだけの組（から、ます など）は数えない", async () => {
    const b = addBuilding(h.fake!.sqlite, { name: "テストビル", code: "TEST-1", center_phone: "03-1111-1111" });
    // 質問と共通するのは「ですか」「ますか」「ありま」のような、ひらがなだけの組だけ
    addPage(b, 1, "おしらせ", "ありますか。できますか。ですから、ありません。");

    const pages = await searchPages(b, "ありますか？できますか？");

    expect(pages).toEqual([]);
  });

  it("点数が2に届かないページは返さない（共通する組が1つだけのページ）", async () => {
    const b = addBuilding(h.fake!.sqlite, { name: "テストビル", code: "TEST-1", center_phone: "03-1111-1111" });
    // 「空調」の1組だけが共通する
    addPage(b, 1, "設備", "空調を止めるときは管理センターへ");
    // 「空調」「調時」「時間」の3組が共通する
    addPage(b, 2, "空調時間", "平日の空調時間は8時から");

    const pages = await searchPages(b, "空調時間");

    expect(pages.map((p) => p.page)).toEqual([2]);
  });

  it("空白と句読点を除いてから組を作る（「空、調」も「空調」として数える）", async () => {
    const b = addBuilding(h.fake!.sqlite, { name: "テストビル", code: "TEST-1", center_phone: "03-1111-1111" });
    addPage(b, 1, "空調時間", "空調時間のご案内");

    const pages = await searchPages(b, "空、調 時。間");

    expect(pages.map((p) => p.page)).toEqual([1]);
  });

  it("見出しだけに共通する組も数える", async () => {
    const b = addBuilding(h.fake!.sqlite, { name: "テストビル", code: "TEST-1", center_phone: "03-1111-1111" });
    addPage(b, 1, "駐輪場", "料金は月500円です");

    const pages = await searchPages(b, "駐輪場はありますか");

    expect(pages.map((p) => p.page)).toEqual([1]);
  });

  it("ログインしたビルのページだけを返す（同じ文のページがほかのビルにあっても返さない）", async () => {
    const a = addBuilding(h.fake!.sqlite, { name: "Aビル", code: "A-1", center_phone: "03-1111-1111" });
    const other = addBuilding(h.fake!.sqlite, { name: "Bビル", code: "B-1", center_phone: "03-2222-2222" });
    addPage(other, 7, "空調時間", "土曜日の空調時間");

    const pages = await searchPages(a, "土曜日の空調時間");

    expect(pages).toEqual([]);
  });

  it("返すページには、ページ番号・見出し・本文が入っている", async () => {
    const b = addBuilding(h.fake!.sqlite, { name: "テストビル", code: "TEST-1", center_phone: "03-1111-1111" });
    addPage(b, 4, "空調時間", "平日の空調時間は8時から");

    const pages = await searchPages(b, "空調時間");

    expect(pages[0]).toMatchObject({ page: 4, title: "空調時間", content: "平日の空調時間は8時から" });
  });
});
