import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession, SESSION_COOKIE, type Session } from "@/src/lib/session";

// 画面（サーバ側）で使う、ログインの確かめ。ログインの状態はストーリー1の getSession で調べる
// cache：1回の画面づくりの中で何度呼んでも、データベースを読むのは1回だけにする

// ログインしていればセッション、していなければ null
export const currentSession = cache(async (): Promise<Session | null> => {
  const sid = (await cookies()).get(SESSION_COOKIE)?.value;
  return getSession(sid);
});

// ログインしていなければ、ログインの画面（/login）に移す
export async function requireSession(): Promise<Session> {
  const session = await currentSession();
  if (!session) redirect("/login");
  return session;
}
