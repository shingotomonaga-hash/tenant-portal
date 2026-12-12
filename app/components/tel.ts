// 電話番号から、押すと電話をかける画面が開くリンク先（tel:）を作る。数字だけにする
export function telHref(phone: string): string {
  return `tel:${phone.replace(/\D/g, "")}`;
}
