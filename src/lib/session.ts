import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/src/lib/db";

// ログインの状態（セッション）を扱う部品。
// セッション＝「この Cookie の持ち主は、どのビルの人か」を、サーバの sessions の表に覚えておくしくみ

export const SESSION_COOKIE = "sid";

export type Session = {
  sessionId: string;
  building: { id: number; name: string; center_phone: string | null };
};

// バイトの並びを16進数の文字列にする
function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ビルのコードを SHA-256 のハッシュ（16進数の文字列）にする。
// 見本のデータ（scripts/seed.mts）と同じ方法なので、buildings.access_code_hash と比べられる
export async function hashCode(code: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return toHex(new Uint8Array(digest));
}

// ログインの期限の日数（wrangler.jsonc の vars の SESSION_DAYS）
export function getSessionDays(): number {
  const days = Number(getCloudflareContext().env.SESSION_DAYS);
  return Number.isInteger(days) && days > 0 ? days : 30;
}

// コードに合うビルを探す。無ければ null
export async function findBuildingByCode(code: string): Promise<Session["building"] | null> {
  return getDb()
    .prepare("SELECT id, name, center_phone FROM buildings WHERE access_code_hash = ?")
    .bind(await hashCode(code))
    .first<Session["building"]>();
}

// sessions に行を足し、推測できない id（32バイトの乱数を16進数にしたもの）を返す
export async function createSession(buildingId: number, days: number): Promise<string> {
  const id = toHex(crypto.getRandomValues(new Uint8Array(32)));
  await getDb()
    .prepare("INSERT INTO sessions (id, building_id, expires_at) VALUES (?, ?, datetime('now', ?))")
    .bind(id, buildingId, `+${days} days`)
    .run();
  return id;
}

// sessions からその行を消す（ログアウト）
export async function deleteSession(sid: string): Promise<void> {
  await getDb().prepare("DELETE FROM sessions WHERE id = ?").bind(sid).run();
}

// ログインの状態を確かめる。期限内なら、セッションの番号とビルを返す。
// sid が無い、見つからない、期限が切れているなら null
export async function getSession(sid: string | undefined): Promise<Session | null> {
  if (!sid) return null;
  const row = await getDb()
    .prepare(
      `SELECT s.id AS session_id, b.id, b.name, b.center_phone
         FROM sessions s JOIN buildings b ON b.id = s.building_id
        WHERE s.id = ? AND s.expires_at > datetime('now')`,
    )
    .bind(sid)
    .first<{ session_id: string; id: number; name: string; center_phone: string | null }>();
  if (!row) return null;
  return {
    sessionId: row.session_id,
    building: { id: row.id, name: row.name, center_phone: row.center_phone },
  };
}

// リクエストの Cookie ヘッダーから sid を取り出す。無ければ undefined
export function readSid(request: Request): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) return rest.join("=") || undefined;
  }
  return undefined;
}

// Set-Cookie の値を作る。maxAge 秒で消える。本番のときだけ Secure を付ける
// （手元の http://localhost では、Secure の付いた Cookie が送られないため）
export function sessionCookie(value: string, maxAge: number): string {
  const parts = [`${SESSION_COOKIE}=${value}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAge}`];
  if (process.env.NODE_ENV === "production") parts.push("Secure");
  return parts.join("; ");
}
