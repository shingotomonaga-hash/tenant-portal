// ストーリー4：緊急のとき、管理センターの電話番号を大きく表示する（表示する中身を決める emergencyNotice）
// 画面への表示は別に作る。ここでは、回答の緊急度とビルから、表示する中身だけを決める
import { describe, it, expect } from "vitest";
import { emergencyNotice } from "@/src/lib/emergency";

const yuraku = { name: "有楽町Aビル", center_phone: "03-0000-0000" };
const otemachi = { name: "大手町Aビル", center_phone: "03-9999-9999" };

describe("emergencyNotice", () => {
  it("有楽町Aビルで緊急度が high なら、「すぐに管理センターへ電話してください」と 03-0000-0000 を返す", () => {
    expect(emergencyNotice("high", yuraku)).toEqual({
      message: "すぐに管理センターへ電話してください",
      phone: "03-0000-0000",
      tel: "tel:0300000000",
    });
  });

  it("大手町Aビルで緊急度が high なら、電話番号は 03-9999-9999 になる", () => {
    expect(emergencyNotice("high", otemachi)?.phone).toBe("03-9999-9999");
  });

  it("緊急度が medium なら、何も返さない（null）", () => {
    expect(emergencyNotice("medium", yuraku)).toBeNull();
  });

  it("緊急度が low なら、何も返さない（null）", () => {
    expect(emergencyNotice("low", yuraku)).toBeNull();
  });

  it("押すと電話をかける画面が開くように、電話番号から tel: のリンク先を作る（数字だけにする）", () => {
    expect(emergencyNotice("high", otemachi)?.tel).toBe("tel:0399999999");
  });

  it("ビルに電話番号が登録されていなくても、high なら文は返す（電話番号と tel は null）", () => {
    expect(emergencyNotice("high", { name: "テストビル", center_phone: null })).toEqual({
      message: "すぐに管理センターへ電話してください",
      phone: null,
      tel: null,
    });
  });
});
