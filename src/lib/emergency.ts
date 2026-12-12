import type { Answer } from "@/src/schemas/answer";
import type { Session } from "@/src/lib/session";

// 緊急のときに、画面のいちばん上へ大きく出す中身
export type EmergencyNotice = {
  message: string; // 画面に出す文
  phone: string | null; // そのビルの管理センターの電話番号（buildings.center_phone）
  tel: string | null; // 押すと電話をかける画面が開くリンク先（例：tel:0300000000）
};

export const EMERGENCY_MESSAGE = "すぐに管理センターへ電話してください";

// 回答の緊急度が high のときだけ、文と電話番号を返す。medium と low では null（何も出さない）
export function emergencyNotice(
  urgency: Answer["urgency"],
  building: Pick<Session["building"], "name" | "center_phone">,
): EmergencyNotice | null {
  if (urgency !== "high") return null;
  const phone = building.center_phone || null;
  // tel: のリンク先は、ハイフンなどを除いた数字だけにする
  const digits = phone?.replace(/\D/g, "") ?? "";
  return { message: EMERGENCY_MESSAGE, phone, tel: digits ? `tel:${digits}` : null };
}
