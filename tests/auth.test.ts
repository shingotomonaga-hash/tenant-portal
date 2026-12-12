// ストーリー1：ログインの状態を確かめる関数（getSession・readSid）
// ほかのストーリーの API と画面は、この関数でログインしているかを確かめる
import { describe, it, expect, vi, beforeEach } from "vitest";
import { req } from "./helpers";
import { createFakeD1, addBuilding } from "./fake-d1";

const h = vi.hoisted(() => ({ fake: null as ReturnType<typeof createFakeD1> | null }));
vi.mock("@/src/lib/db", () => ({ getDb: () => h.fake!.db }));
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({ env: { SESSION_DAYS: "30" } }),
}));

import { getSession, readSid } from "@/src/lib/session";

let yurakuId: number;

beforeEach(() => {
  h.fake = createFakeD1();
  yurakuId = addBuilding(h.fake.sqlite, { name: "有楽町Aビル", code: "YURAKU-2026", center_phone: "03-0000-0000" });
});

// セッションの行を直接入れる（期限は、今からの差で指定する。例：'+1 day'、'-1 minute'）
function insertSession(id: string, buildingId: number, offset: string) {
  h.fake!.sqlite
    .prepare("INSERT INTO sessions (id, building_id, expires_at) VALUES (?, ?, datetime('now', ?))")
    .run(id, buildingId, offset);
}

describe("getSession", () => {
  it("期限内の sid なら、セッションの番号とビル（id・名前・電話番号）を返す", async () => {
    insertSession("sid-ok", yurakuId, "+1 day");

    expect(await getSession("sid-ok")).toEqual({
      sessionId: "sid-ok",
      building: { id: yurakuId, name: "有楽町Aビル", center_phone: "03-0000-0000" },
    });
  });

  it("sid が無いなら null を返す", async () => {
    expect(await getSession(undefined)).toBeNull();
    expect(await getSession("")).toBeNull();
  });

  it("登録されていない sid なら null を返す", async () => {
    expect(await getSession("sid-unknown")).toBeNull();
  });

  it("期限が切れた sid なら null を返す", async () => {
    insertSession("sid-old", yurakuId, "-1 minute");

    expect(await getSession("sid-old")).toBeNull();
  });
});

describe("readSid", () => {
  it("リクエストの Cookie から sid を取り出す", () => {
    expect(readSid(req("POST", "/api/ask", {}, "abc123"))).toBe("abc123");
  });

  it("ほかの Cookie と並んでいても sid だけを取り出す", () => {
    const request = new Request("http://localhost/api/ask", {
      headers: { cookie: "theme=dark; sid=xyz789; lang=ja" },
    });

    expect(readSid(request)).toBe("xyz789");
  });

  it("Cookie が無いなら undefined を返す", () => {
    expect(readSid(req("POST", "/api/ask", {}))).toBeUndefined();
  });
});
