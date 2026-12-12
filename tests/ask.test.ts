// ストーリー3：質問して、マニュアルに基づく回答を受け取る（POST /api/ask）
import { describe, it, expect, vi, beforeEach } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { req } from "./helpers";
import { createFakeD1, addBuilding } from "./fake-d1";

// データベースは本物につながず、メモリの中の SQLite（フェイク）に置き換える
const h = vi.hoisted(() => ({ fake: null as ReturnType<typeof createFakeD1> | null }));
vi.mock("@/src/lib/db", () => ({ getDb: () => h.fake!.db }));
// AI は本物につながず、置き換える（テストごとに返すものを決める）
vi.mock("@/src/lib/llm", () => ({ askLlm: vi.fn() }));

import { POST } from "@/app/api/ask/route";
import { askLlm } from "@/src/lib/llm";

const llm = vi.mocked(askLlm);

let yurakuId: number;

beforeEach(() => {
  h.fake = createFakeD1();
  llm.mockReset();
  yurakuId = addBuilding(h.fake.sqlite, { name: "有楽町Aビル", code: "YURAKU-2026", center_phone: "03-0000-0000" });
});

// 期限内のセッションを入れ、その sid を返す
function login(buildingId: number): string {
  const sid = `sid-${buildingId}`;
  h.fake!.sqlite
    .prepare("INSERT INTO sessions (id, building_id, expires_at) VALUES (?, ?, datetime('now', '+1 day'))")
    .run(sid, buildingId);
  return sid;
}

// ページを1つ入れる
function addPage(buildingId: number, page: number, title: string, content: string) {
  h.fake!.sqlite
    .prepare("INSERT INTO manual_pages (building_id, page, title, content) VALUES (?, ?, ?, ?)")
    .run(buildingId, page, title, content);
}

// 見本のデータ（seed/ の3つのビルのマニュアル）を入れ、有楽町Aビルの id を返す
function loadSeed(): number {
  h.fake = createFakeD1();
  if (!existsSync("seed/seed.sql")) execSync("npm run seed -- 2026", { stdio: "ignore" });
  h.fake.sqlite.exec(readFileSync("seed/seed.sql", "utf8"));
  const row = h.fake.sqlite.prepare("SELECT id FROM buildings WHERE name = '有楽町Aビル'").get() as { id: number };
  return row.id;
}

async function errorCode(res: Response): Promise<string> {
  const body = (await res.json()) as { error: { code: string } };
  return body.error.code;
}

function inquiries() {
  return h.fake!.sqlite.prepare("SELECT * FROM inquiries").all() as Record<string, unknown>[];
}

const NOT_IN_MANUAL =
  "この内容は、有楽町Aビルのテナントマニュアルに記載がありません。管理センター（03-0000-0000）にお問い合わせください。";

describe("POST /api/ask（受け入れ条件）", () => {
  it("有楽町Aビルで「土曜日も空調は使えますか？」なら、p.3 空調時間 を AI に渡し、AI の回答・根拠・分類を返す", async () => {
    const buildingId = loadSeed();
    const sid = login(buildingId);
    llm.mockResolvedValue({
      answer: "事務所の土曜日は9:00〜15:00に空調をご利用いただけます。",
      urgency: "low",
      category: "空調",
      source_page: 3,
    });

    const res = await POST(req("POST", "/api/ask", { question: "土曜日も空調は使えますか？" }, sid));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      answer: "事務所の土曜日は9:00〜15:00に空調をご利用いただけます。",
      urgency: "low",
      category: "空調",
      source_page: 3,
    });
    const sent = llm.mock.calls[0][0];
    expect(sent.pages.map((p) => p.page)).toContain(3);
  });

  it("マニュアルに無い質問でも、AI に渡すビルの名前と電話番号はログインしたビルのものにする", async () => {
    const sid = login(yurakuId);
    llm.mockResolvedValue({ answer: NOT_IN_MANUAL, urgency: "low", category: "その他", source_page: null });

    const res = await POST(req("POST", "/api/ask", { question: "近くのおすすめのランチは？" }, sid));

    expect(llm.mock.calls[0][0].building).toEqual({ name: "有楽町Aビル", center_phone: "03-0000-0000" });
    expect(await res.json()).toEqual({ answer: NOT_IN_MANUAL, urgency: "low", category: "その他", source_page: null });
  });

  it("「090-1234-5678 の山田です。1203号室の空調が止まりました」なら、AI に送る文では電話番号・氏名・部屋番号が置き換わっている", async () => {
    const sid = login(yurakuId);
    llm.mockResolvedValue({ answer: "管理センターへご連絡ください。", urgency: "medium", category: "空調", source_page: null });

    await POST(req("POST", "/api/ask", { question: "090-1234-5678 の山田です。1203号室の空調が止まりました" }, sid));

    expect(llm.mock.calls[0][0].question).toBe("[電話番号] の[氏名]です。[部屋番号]の空調が止まりました");
  });
});

describe("POST /api/ask（入力の確かめ）", () => {
  it("空の質問なら、ログインしていなくても 400 と INVALID_QUESTION を返す", async () => {
    const res = await POST(req("POST", "/api/ask", { question: "" }));

    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe("INVALID_QUESTION");
  });

  it("空白だけの質問なら 400 と INVALID_QUESTION を返す", async () => {
    const sid = login(yurakuId);

    const res = await POST(req("POST", "/api/ask", { question: "   　" }, sid));

    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe("INVALID_QUESTION");
  });

  it("501文字の質問（上限より1文字長い）なら 400 と INVALID_QUESTION を返し、AI を呼ばない", async () => {
    const sid = login(yurakuId);

    const res = await POST(req("POST", "/api/ask", { question: "あ".repeat(501) }, sid));

    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe("INVALID_QUESTION");
    expect(llm).not.toHaveBeenCalled();
  });

  it("500文字ちょうどの質問は受け付けて 200 を返す", async () => {
    const sid = login(yurakuId);
    llm.mockResolvedValue({ answer: NOT_IN_MANUAL, urgency: "low", category: "その他", source_page: null });

    const res = await POST(req("POST", "/api/ask", { question: "あ".repeat(500) }, sid));

    expect(res.status).toBe(200);
  });

  it("question が無い、または文字でないなら 400 と INVALID_QUESTION を返す", async () => {
    const res = await POST(req("POST", "/api/ask", { question: 123 }));

    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe("INVALID_QUESTION");
  });
});

describe("POST /api/ask（ログインの確かめ）", () => {
  it("ログインしていなければ 401 と NOT_LOGGED_IN を返し、AI を呼ばない", async () => {
    const res = await POST(req("POST", "/api/ask", { question: "土曜日も空調は使えますか？" }));

    expect(res.status).toBe(401);
    expect(await errorCode(res)).toBe("NOT_LOGGED_IN");
    expect(llm).not.toHaveBeenCalled();
  });

  it("期限の切れた sid なら 401 と NOT_LOGGED_IN を返す", async () => {
    h.fake!.sqlite
      .prepare("INSERT INTO sessions (id, building_id, expires_at) VALUES ('old', ?, datetime('now', '-1 minute'))")
      .run(yurakuId);

    const res = await POST(req("POST", "/api/ask", { question: "土曜日も空調は使えますか？" }, "old"));

    expect(res.status).toBe(401);
    expect(await errorCode(res)).toBe("NOT_LOGGED_IN");
  });
});

describe("POST /api/ask（個人情報を伏せる）", () => {
  it("電話番号を伏せてから AI に渡す", async () => {
    const sid = login(yurakuId);
    llm.mockResolvedValue({ answer: "管理センターへご連絡ください。", urgency: "medium", category: "空調", source_page: null });

    await POST(req("POST", "/api/ask", { question: "折り返しは03-1234-5678にお願いします。空調が止まりました" }, sid));

    const sent = llm.mock.calls[0][0].question;
    expect(sent).not.toContain("03-1234-5678");
    expect(sent).toContain("[電話番号]");
  });

  it("メールアドレスを伏せてから AI に渡す", async () => {
    const sid = login(yurakuId);
    llm.mockResolvedValue({ answer: "管理センターへご連絡ください。", urgency: "low", category: "その他", source_page: null });

    await POST(req("POST", "/api/ask", { question: "返事は taro.yamada@example.co.jp にください" }, sid));

    const sent = llm.mock.calls[0][0].question;
    expect(sent).not.toContain("taro.yamada@example.co.jp");
    expect(sent).toContain("[メールアドレス]");
  });

  it("inquiries には、伏せたあとの質問を記録する", async () => {
    const sid = login(yurakuId);
    llm.mockResolvedValue({ answer: "管理センターへご連絡ください。", urgency: "medium", category: "空調", source_page: null });

    await POST(req("POST", "/api/ask", { question: "090-1234-5678 です。空調が止まりました" }, sid));

    expect(inquiries()[0].question).toBe("[電話番号] です。空調が止まりました");
  });
});

describe("POST /api/ask（AI が使えないとき）", () => {
  it("AI が使えない（エラーになる）なら 503 と LLM_UNAVAILABLE を返す", async () => {
    const sid = login(yurakuId);
    llm.mockRejectedValue(new Error("connection error"));

    const res = await POST(req("POST", "/api/ask", { question: "土曜日も空調は使えますか？" }, sid));

    expect(res.status).toBe(503);
    expect(await errorCode(res)).toBe("LLM_UNAVAILABLE");
  });

  it("AI の回答の形が違う（緊急度が決めた3つにない）なら 503 と LLM_UNAVAILABLE を返し、記録しない", async () => {
    const sid = login(yurakuId);
    llm.mockResolvedValue({ answer: "…", urgency: "urgent", category: "空調", source_page: 3 } as never);

    const res = await POST(req("POST", "/api/ask", { question: "土曜日も空調は使えますか？" }, sid));

    expect(res.status).toBe(503);
    expect(await errorCode(res)).toBe("LLM_UNAVAILABLE");
    expect(inquiries()).toHaveLength(0);
  });
});

describe("POST /api/ask（返すものと記録）", () => {
  it("返すのは answer・urgency・category・source_page の4つだけ", async () => {
    const sid = login(yurakuId);
    addPage(yurakuId, 3, "空調時間", "土曜日の空調時間は9:00〜15:00です");
    llm.mockResolvedValue({ answer: "9:00〜15:00です。", urgency: "low", category: "空調", source_page: 3 });

    const res = await POST(req("POST", "/api/ask", { question: "土曜日の空調時間は？" }, sid));

    expect(Object.keys(await res.json()).sort()).toEqual(["answer", "category", "source_page", "urgency"]);
  });

  it("回答を inquiries に、ビル・セッション・回答・緊急度・分類・根拠のページといっしょに記録する", async () => {
    const sid = login(yurakuId);
    addPage(yurakuId, 3, "空調時間", "土曜日の空調時間は9:00〜15:00です");
    llm.mockResolvedValue({ answer: "9:00〜15:00です。", urgency: "low", category: "空調", source_page: 3 });

    await POST(req("POST", "/api/ask", { question: "土曜日の空調時間は？" }, sid));

    expect(inquiries()).toEqual([
      expect.objectContaining({
        building_id: yurakuId,
        session_id: sid,
        question: "土曜日の空調時間は？",
        answer: "9:00〜15:00です。",
        urgency: "low",
        category: "空調",
        source_page: 3,
      }),
    ]);
  });

  it("AI が、渡していないページの番号を根拠にしたら、source_page を null にする", async () => {
    const sid = login(yurakuId);
    addPage(yurakuId, 3, "空調時間", "土曜日の空調時間は9:00〜15:00です");
    llm.mockResolvedValue({ answer: "9:00〜15:00です。", urgency: "low", category: "空調", source_page: 99 });

    const res = await POST(req("POST", "/api/ask", { question: "土曜日の空調時間は？" }, sid));

    expect(((await res.json()) as { source_page: number | null }).source_page).toBeNull();
  });

  it("AI に渡すページは、ログインしたビルのものだけ", async () => {
    const other = addBuilding(h.fake!.sqlite, { name: "大手町Aビル", code: "OTEMACHI-2026", center_phone: "03-9999-9999" });
    addPage(other, 7, "空調時間", "土曜日の空調時間は終日です");
    const sid = login(yurakuId);
    llm.mockResolvedValue({ answer: NOT_IN_MANUAL, urgency: "low", category: "空調", source_page: null });

    await POST(req("POST", "/api/ask", { question: "土曜日の空調時間は？" }, sid));

    expect(llm.mock.calls[0][0].pages).toEqual([]);
  });
});
