import { apiError } from "@/src/lib/errors";
import { getSession, readSid } from "@/src/lib/session";
import { redact } from "@/src/lib/redact";
import { searchPages } from "@/src/lib/search";
import { askLlm } from "@/src/lib/llm";
import { recordInquiry } from "@/src/lib/inquiries";
import { AskSchema } from "@/src/schemas/ask";
import { AnswerSchema, type Answer } from "@/src/schemas/answer";

const llmUnavailable = () =>
  apiError(503, "LLM_UNAVAILABLE", "回答を受け取れませんでした。時間をおいて、もう一度お送りください。");

// 質問して回答を受け取る（処理の順番は docs/api.md の POST /api/ask）
export async function POST(request: Request): Promise<Response> {
  // 1. 入力を確かめる（ログインより先。空の質問は、ログインしていなくても 400）
  const body = await request.json().catch(() => null);
  const parsed = AskSchema.safeParse(body);
  if (!parsed.success) return apiError(400, "INVALID_QUESTION", "質問を1〜500文字で入力してください");

  // 2. Cookie の sid からログインを確かめ、ビルを決める（ビルの id は送るものから受け取らない）
  const session = await getSession(readSid(request));
  if (!session) return apiError(401, "NOT_LOGGED_IN", "ログインしてください");
  const { building } = session;

  // 3. 個人情報を伏せる
  const question = redact(parsed.data.question);

  // 4. そのビルのマニュアルから、近いページを3つまで探す
  const pages = await searchPages(building.id, question);

  // 5. AI で回答を作る（1回だけ）。AI の返したものは信用せず、形をもう一度確かめる
  let answer: Answer;
  try {
    const result = AnswerSchema.safeParse(
      await askLlm({ building: { name: building.name, center_phone: building.center_phone ?? "" }, pages, question }),
    );
    if (!result.success) return llmUnavailable();
    answer = result.data;
  } catch {
    return llmUnavailable();
  }
  // 渡していないページを根拠にしていたら、根拠なしにする
  if (answer.source_page !== null && !pages.some((p) => p.page === answer.source_page)) {
    answer = { ...answer, source_page: null };
  }

  // 6. 記録する
  await recordInquiry({ buildingId: building.id, sessionId: session.sessionId, question, ...answer });

  // 7. 4つの項目だけを返す
  return Response.json({
    answer: answer.answer,
    urgency: answer.urgency,
    category: answer.category,
    source_page: answer.source_page,
  });
}
