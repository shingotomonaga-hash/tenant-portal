// ストーリー1：ビルの共通のコードでログインする（POST /api/session・DELETE /api/session）
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { req } from "./helpers";
import { createFakeD1, addBuilding } from "./fake-d1";

// データベースは本物につながず、メモリの中の SQLite（フェイク）に置き換える
const h = vi.hoisted(() => ({ fake: null as ReturnType<typeof createFakeD1> | null }));
vi.mock("@/src/lib/db", () => ({ getDb: () => h.fake!.db }));
// wrangler.jsonc の vars（SESSION_DAYS）の代わり
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({ env: { SESSION_DAYS: "30" } }),
}));

import { POST, DELETE } from "@/app/api/session/route";

beforeEach(() => {
  h.fake = createFakeD1();
  addBuilding(h.fake.sqlite, { name: "有楽町Aビル", code: "YURAKU-2026", center_phone: "03-0000-0000" });
  addBuilding(h.fake.sqlite, { name: "大手町Aビル", code: "OTEMACHI-2026", center_phone: "03-9999-9999" });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

// Set-Cookie の値から sid を取り出す
function sidFrom(res: Response): string | undefined {
  return res.headers.get("set-cookie")?.match(/(?:^|;\s*)sid=([^;]*)/)?.[1];
}

// エラーの code を取り出す
async function errorCode(res: Response): Promise<string> {
  const body = (await res.json()) as { error: { code: string } };
  return body.error.code;
}

function countSessions(): number {
  const row = h.fake!.sqlite.prepare("SELECT COUNT(*) AS n FROM sessions").get() as { n: number };
  return row.n;
}

describe("POST /api/session", () => {
  it("YURAKU-2026 なら 200 と、有楽町Aビルの名前と管理センターの電話番号を返す", async () => {
    const res = await POST(req("POST", "/api/session", { code: "YURAKU-2026" }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ building_name: "有楽町Aビル", center_phone: "03-0000-0000" });
  });

  it("OTEMACHI-2026 なら大手町Aビルの名前と電話番号を返す（ビルを取り違えない）", async () => {
    const res = await POST(req("POST", "/api/session", { code: "OTEMACHI-2026" }));

    expect(await res.json()).toEqual({ building_name: "大手町Aビル", center_phone: "03-9999-9999" });
  });

  it("正しいコードなら、sessions に期限が30日後の行を足し、その id を Cookie の sid に入れる", async () => {
    const res = await POST(req("POST", "/api/session", { code: "YURAKU-2026" }));
    const sid = sidFrom(res);

    const row = h.fake!.sqlite
      .prepare(
        "SELECT s.id, b.name, julianday(s.expires_at) - julianday(s.created_at) AS days FROM sessions s JOIN buildings b ON b.id = s.building_id WHERE s.id = ?",
      )
      .get(sid!) as { id: string; name: string; days: number } | undefined;
    expect(row?.name).toBe("有楽町Aビル");
    expect(row?.days).toBeCloseTo(30, 3);
  });

  it("Cookie の sid に HttpOnly・SameSite=Lax・30日の期限・Path=/ を付ける", async () => {
    const res = await POST(req("POST", "/api/session", { code: "YURAKU-2026" }));
    const cookie = res.headers.get("set-cookie") ?? "";

    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Max-Age=2592000/);
    expect(cookie).toMatch(/Path=\//);
  });

  it("手元（本番でない）では、Cookie に Secure を付けない", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const res = await POST(req("POST", "/api/session", { code: "YURAKU-2026" }));

    expect(res.headers.get("set-cookie")).not.toMatch(/Secure/i);
  });

  it("本番では、Cookie に Secure を付ける", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const res = await POST(req("POST", "/api/session", { code: "YURAKU-2026" }));

    expect(res.headers.get("set-cookie")).toMatch(/Secure/i);
  });

  it("ログインするたびに、別の推測しにくい sid を作る", async () => {
    const a = sidFrom(await POST(req("POST", "/api/session", { code: "YURAKU-2026" })));
    const b = sidFrom(await POST(req("POST", "/api/session", { code: "YURAKU-2026" })));

    expect(a).not.toBe(b);
    expect(a!.length).toBeGreaterThanOrEqual(32);
  });

  it("登録されていないコード ABC-0000 なら 401 と INVALID_CODE を返し、Cookie を付けず、セッションを作らない", async () => {
    const res = await POST(req("POST", "/api/session", { code: "ABC-0000" }));

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({
      error: { code: "INVALID_CODE", message: "コードが正しくありません" },
    });
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(countSessions()).toBe(0);
  });

  it("空のコードなら 401 と INVALID_CODE を返す", async () => {
    const res = await POST(req("POST", "/api/session", { code: "" }));

    expect(res.status).toBe(401);
    expect(await errorCode(res)).toBe("INVALID_CODE");
  });

  it("code が無い、または文字でないなら 401 と INVALID_CODE を返す", async () => {
    const noCode = await POST(req("POST", "/api/session", {}));
    const notString = await POST(req("POST", "/api/session", { code: 12345 }));

    expect(noCode.status).toBe(401);
    expect(await errorCode(noCode)).toBe("INVALID_CODE");
    expect(notString.status).toBe(401);
    expect(await errorCode(notString)).toBe("INVALID_CODE");
  });

  it("送るものが JSON でないなら 401 と INVALID_CODE を返す", async () => {
    const res = await POST(
      new Request("http://localhost/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{こわれた",
      }),
    );

    expect(res.status).toBe(401);
    expect(await errorCode(res)).toBe("INVALID_CODE");
  });
});

describe("DELETE /api/session", () => {
  it("ログイン中なら 204 を返し、sessions からその行を消し、Cookie を消す", async () => {
    const sid = sidFrom(await POST(req("POST", "/api/session", { code: "YURAKU-2026" })));

    const res = await DELETE(req("DELETE", "/api/session", undefined, sid));

    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(countSessions()).toBe(0);
    expect(res.headers.get("set-cookie")).toMatch(/sid=;/);
    expect(res.headers.get("set-cookie")).toMatch(/Max-Age=0/);
  });

  it("ログインしていなくても 204 を返す", async () => {
    const res = await DELETE(req("DELETE", "/api/session"));

    expect(res.status).toBe(204);
  });

  it("ほかの人のセッションは消さない", async () => {
    const mine = sidFrom(await POST(req("POST", "/api/session", { code: "YURAKU-2026" })));
    await POST(req("POST", "/api/session", { code: "OTEMACHI-2026" }));

    await DELETE(req("DELETE", "/api/session", undefined, mine));

    expect(countSessions()).toBe(1);
  });
});
