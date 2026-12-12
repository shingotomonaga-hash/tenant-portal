import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { AnswerSchema, type Answer } from "@/src/schemas/answer";
import type { ManualPage } from "@/src/lib/search";
import systemPrompt from "@/prompts/answer.md";

// 使うモデル（速く答えるため Haiku。CLAUDE.md の決まり）。モデル名はここ1か所だけに書く
export const MODEL = "claude-haiku-5-5";

export type LlmInput = {
  building: { name: string; center_phone: string };
  pages: ManualPage[];
  question: string; // 個人情報を伏せたあとの質問
};

// AI が使えない、または回答の形が読み取れないときのエラー
export class LlmError extends Error {}

// < > & を置き換え、タグとして読まれないようにする（質問やマニュアルの文で、決めたタグを閉じさせないため）
const escape = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

// AI に送るユーザーのメッセージ（prompts/answer.md の「受け取るもの」の形）
function buildMessage({ building, pages, question }: LlmInput): string {
  const manual = pages
    .map((p) => `<manual page="${p.page}" title="${escape(p.title)}">\n${escape(p.content)}\n</manual>`)
    .join("\n");
  return [
    `<building name="${escape(building.name)}" center_phone="${escape(building.center_phone)}"></building>`,
    manual,
    `<question>\n${escape(question)}\n</question>`,
  ]
    .filter((s) => s !== "")
    .join("\n");
}

// AI に回答を作ってもらう（1回の質問につき1回だけ呼ぶ）。形は AnswerSchema で受け取る
export async function askLlm(input: LlmInput): Promise<Answer> {
  // 秘密の値は、リクエストのたびに getCloudflareContext().env から読む（モジュールの外に置かない）
  const client = new Anthropic({
    apiKey: getCloudflareContext().env.ANTHROPIC_API_KEY,
    timeout: 20_000,
    maxRetries: 1,
  });
  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 4096,
    // 短い回答なので、考える量を少なくして速く答える
    output_config: { effort: "low", format: zodOutputFormat(AnswerSchema) },
    system: systemPrompt,
    messages: [{ role: "user", content: buildMessage(input) }],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new LlmError("回答の形が読み取れませんでした");
  }
  return response.parsed_output;
}
