// 相談の画面：根拠のページの表示（sourceLabel）
import { describe, it, expect } from "vitest";
import { sourceLabel } from "@/src/lib/source-label";

const titles = [
  { page: 3, title: "空調時間" },
  { page: 16, title: "ゴミ・廃棄物" },
];

describe("sourceLabel", () => {
  it("根拠のページがあれば「p.3 空調時間」のように、番号と見出しを出す", () => {
    expect(sourceLabel(3, titles)).toBe("p.3 空調時間");
  });

  it("根拠のページが無い（null）なら「なし」を出す", () => {
    expect(sourceLabel(null, titles)).toBe("なし");
  });

  it("見出しが見つからないページなら、番号だけを出す", () => {
    expect(sourceLabel(7, titles)).toBe("p.7");
  });
});
