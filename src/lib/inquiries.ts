import { getDb } from "@/src/lib/db";
import type { Answer } from "@/src/schemas/answer";

// 届いた質問と AI の回答を inquiries に記録する（question は個人情報を伏せたあとの文）
export async function recordInquiry(
  rec: { buildingId: number; sessionId: string; question: string } & Answer,
): Promise<void> {
  await getDb()
    .prepare(
      `INSERT INTO inquiries (building_id, session_id, question, answer, urgency, category, source_page)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(rec.buildingId, rec.sessionId, rec.question, rec.answer, rec.urgency, rec.category, rec.source_page)
    .run();
}
