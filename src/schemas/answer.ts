import { z } from "zod";

// AI の回答の形（構造化出力で受け取る）。指示の文は prompts/answer.md
// POST /api/ask が返す4つの項目と同じ（docs/api.md）

// 緊急度：high（すぐに人が動く）、medium（今日中）、low（それ以外）
export const URGENCIES = ["high", "medium", "low"] as const;

// 分類：docs/backlog.md で決めた7つ
export const CATEGORIES = ["空調", "ゴミ", "入退館", "停電", "共用施設", "駐輪場", "その他"] as const;

export const AnswerSchema = z.object({
  // 回答の文（画面の回答の欄に出す）
  answer: z.string().min(1),
  // 緊急度（high なら、画面に管理センターの電話番号を大きく出す）
  urgency: z.enum(URGENCIES),
  // 分類
  category: z.enum(CATEGORIES),
  // 根拠のページ番号。根拠が無いとき（記載なし・答えない範囲）は null
  source_page: z.number().int().positive().nullable(),
});

export type Answer = z.infer<typeof AnswerSchema>;
