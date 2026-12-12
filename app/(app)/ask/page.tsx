import type { Metadata } from "next";
import { requireSession } from "@/src/lib/auth";
import { listPageTitles } from "@/src/lib/pages";
import { AskPanel } from "./ask-panel";

export const metadata: Metadata = { title: "相談する｜テナントポータル" };

// 相談する画面（ストーリー2・3・4）。根拠の見出しを出すため、そのビルのページ番号と見出しを渡す
export default async function AskPage() {
  const { building } = await requireSession();
  const titles = await listPageTitles(building.id);

  return <AskPanel buildingName={building.name} centerPhone={building.center_phone} titles={titles} />;
}
