import type { Metadata } from "next";
import Link from "next/link";
import { requireSession } from "@/src/lib/auth";
import { Icon } from "@/app/_components/icon";
import { telHref } from "@/app/_components/tel";

export const metadata: Metadata = { title: "ホーム｜テナントポータル" };

// ホームの画面（ストーリー1。ログインのあとの入口）
export default async function HomePage() {
  const { building } = await requireSession();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-8">
        <p className="text-sm font-medium text-teal-700">ようこそ</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{building.name}</h1>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* 相談の入口 */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7 lg:col-span-2">
          <div className="flex items-start gap-4">
            <span className="grid size-11 flex-none place-items-center rounded-lg bg-teal-50 text-teal-700">
              <Icon name="chat" size="lg" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">困りごとを相談する</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {building.name}のテナントマニュアルをもとに、24時間すぐにお答えします。
              </p>
            </div>
          </div>
          <Link
            href="/ask"
            className="mt-6 flex items-center justify-between gap-3 rounded-md border border-slate-300 bg-white px-4 py-3 text-sm text-slate-500 hover:border-teal-600"
          >
            <span className="truncate">例：土曜日も空調は使えますか？</span>
            <span className="flex flex-none items-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-sm font-semibold text-white">
              相談する
              <Icon name="arrow" size="sm" />
            </span>
          </Link>
        </section>

        {/* 管理センター */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-500">管理センター</h2>
          {building.center_phone ? (
            <a
              href={telHref(building.center_phone)}
              className="mt-3 flex items-center gap-2 text-2xl font-bold tracking-wide text-slate-900 hover:text-teal-800"
            >
              <Icon name="phone" className="text-teal-700" />
              {building.center_phone}
            </a>
          ) : (
            <p className="mt-3 text-sm text-slate-600">電話番号は、ビルの掲示をご確認ください。</p>
          )}
          <p className="mt-4 rounded-md bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
            火災・水漏れ・閉じ込め・けが・不審者は、すぐにお電話ください。
          </p>
        </section>
      </div>
    </div>
  );
}
