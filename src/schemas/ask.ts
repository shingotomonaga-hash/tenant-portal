import { z } from "zod";

// POST /api/ask に送るもの：{ "question": "…" }（docs/api.md）
// 前後の空白を除いて、1〜500文字
export const QUESTION_MAX = 500;

export const AskSchema = z.object({
  question: z.string().trim().min(1).max(QUESTION_MAX),
});

export type AskInput = z.infer<typeof AskSchema>;
