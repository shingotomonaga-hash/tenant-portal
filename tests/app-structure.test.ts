import { readdirSync, readFileSync } from "node:fs";
import { join, parse } from "node:path";
import { describe, expect, it } from "vitest";

// Next.js は app/ の中の icon.tsx などを「アイコンや OGP 画像を作るファイル」として扱う。
// 画面の部品にこの名前を付けると、npm run build だけが失敗する（テストと型の確認では見つからない）。
// _ で始まるフォルダ（private folder）の中は、この扱いから外れる。
const RESERVED = [
  "icon",
  "apple-icon",
  "opengraph-image",
  "twitter-image",
  "sitemap",
  "robots",
  "manifest",
];

function listRouteFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name.startsWith("_") ? [] : listRouteFiles(path);
    }
    return [path];
  });
}

describe("app/ のファイル名", () => {
  it("Next.js の特別な名前のファイルは、export default を持つ", () => {
    const reserved = listRouteFiles("app").filter((file) => {
      const { name, ext } = parse(file);
      return RESERVED.includes(name) && [".ts", ".tsx", ".js", ".jsx"].includes(ext);
    });
    const missing = reserved.filter(
      (file) => !/export\s+default\b/.test(readFileSync(file, "utf8")),
    );
    expect(missing).toEqual([]);
  });
});
