// 画面（ログイン・ホーム・相談）で使う、ログインの確かめ（currentSession・requireSession）
// ログインしていないときは、ログインの画面（/login）に移す
import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({ sid: undefined as string | undefined, getSession: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (name === "sid" && h.sid ? { name, value: h.sid } : undefined) }),
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));
vi.mock("@/src/lib/session", () => ({ SESSION_COOKIE: "sid", getSession: h.getSession }));

import { currentSession, requireSession } from "@/src/lib/auth";

const session = { sessionId: "abc", building: { id: 1, name: "有楽町Aビル", center_phone: "03-0000-0000" } };

beforeEach(() => {
  h.sid = undefined;
  h.getSession.mockReset();
});

describe("currentSession", () => {
  it("Cookie の sid を getSession に渡し、ログインしていればセッションを返す", async () => {
    h.sid = "abc";
    h.getSession.mockResolvedValue(session);

    expect(await currentSession()).toEqual(session);
    expect(h.getSession).toHaveBeenCalledWith("abc");
  });

  it("Cookie が無ければ null を返す", async () => {
    h.getSession.mockResolvedValue(null);

    expect(await currentSession()).toBeNull();
  });
});

describe("requireSession", () => {
  it("ログインしていれば、セッションを返す", async () => {
    h.sid = "abc";
    h.getSession.mockResolvedValue(session);

    expect(await requireSession()).toEqual(session);
  });

  it("ログインしていない（期限切れを含む）なら、ログインの画面（/login）に移す", async () => {
    h.sid = "old";
    h.getSession.mockResolvedValue(null);

    await expect(requireSession()).rejects.toThrow("REDIRECT:/login");
  });
});
