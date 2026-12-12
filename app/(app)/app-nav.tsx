"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/app/_components/icon";

// MVP の画面は「ホーム」と「相談する」の2つだけ。ほかの画面へのリンクは置かない
const LINKS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "ホーム", icon: "home" },
  { href: "/ask", label: "相談する", icon: "chat" },
];

export function AppNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  // ログアウト：DELETE /api/session のあと、ログインの画面へ
  async function logout() {
    setLeaving(true);
    await fetch("/api/session", { method: "DELETE" }).catch(() => null);
    router.replace("/login");
    router.refresh();
  }

  return (
    <nav className="ml-auto flex items-center gap-1" aria-label="メニュー">
      {LINKS.map((l) => {
        const current = pathname === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={current ? "page" : undefined}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-medium hover:bg-slate-100 hover:text-slate-900 ${current ? "bg-teal-50 text-teal-800" : "text-slate-600"}`}
          >
            <Icon name={l.icon} size="sm" />
            {l.label}
          </Link>
        );
      })}
      <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden="true" />
      <button
        type="button"
        onClick={logout}
        disabled={leaving}
        className="flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-60"
      >
        <Icon name="logout" size="sm" />
        <span className="sr-only sm:not-sr-only">ログアウト</span>
      </button>
    </nav>
  );
}
