import { z } from "zod";
import { apiError } from "@/src/lib/errors";
import {
  createSession,
  deleteSession,
  findBuildingByCode,
  getSessionDays,
  readSid,
  sessionCookie,
} from "@/src/lib/session";

// 送るもの：{ "code": "YURAKU-2026" }。前後の空白は除く。長すぎるコードは受け付けない
const LoginSchema = z.object({ code: z.string().trim().min(1).max(100) });

const invalidCode = () => apiError(401, "INVALID_CODE", "コードが正しくありません");

// ログイン：ビルのコードを確かめ、セッションを作って Cookie の sid を付ける
export async function POST(request: Request): Promise<Response> {
  const body = await request.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) return invalidCode();

  const building = await findBuildingByCode(parsed.data.code);
  if (!building) return invalidCode();

  const days = getSessionDays();
  const sid = await createSession(building.id, days);
  return Response.json(
    { building_name: building.name, center_phone: building.center_phone ?? "" },
    { headers: { "Set-Cookie": sessionCookie(sid, days * 24 * 60 * 60) } },
  );
}

// ログアウト：セッションの行と Cookie を消す。ログインしていなくても 204
export async function DELETE(request: Request): Promise<Response> {
  const sid = readSid(request);
  if (sid) await deleteSession(sid);
  return new Response(null, {
    status: 204,
    headers: { "Set-Cookie": sessionCookie("", 0) },
  });
}
