import type { ReactNode } from "react";
import Link from "next/link";
import { requireSession } from "@/src/lib/auth";
import { Icon } from "@/app/_components/icon";
import { AppNav } from "./app-nav";

// ログインのあとの画面（ホーム・相談する）で共通のヘッダー。ログインしていなければ、ログインの画面に移す
export default async function AppLayout({ children }: { children: ReactNode }) {
  const { building } = await requireSession();

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:shadow"
      >
        本文へ移動
      </a>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-8 flex-none place-items-center rounded-md bg-teal-700 text-white">
              <Icon name="building" size="sm" />
            </span>
            <span className="hidden text-sm font-semibold tracking-wide text-slate-900 sm:inline">テナントポータル</span>
            <span className="hidden h-4 w-px bg-slate-200 sm:block" aria-hidden="true" />
            <span className="truncate text-sm text-slate-700">{building.name}</span>
          </Link>
          <AppNav />
        </div>
      </header>
      <main id="main">{children}</main>
    </>
  );
}
