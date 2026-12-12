import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentSession } from "@/src/lib/auth";
import { Icon } from "@/app/_components/icon";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "ログイン｜テナントポータル" };

// ログインの画面（ストーリー1）。ログインしていれば、ホームに移す
export default async function LoginPage() {
  if (await currentSession()) redirect("/");

  return (
    <main id="main" className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="grid size-12 place-items-center rounded-lg bg-teal-700 text-white">
            <Icon name="building" size="lg" />
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">テナントポータル</h1>
          <p className="mt-1.5 text-sm text-slate-500">入居ビルのテナントマニュアルで、困りごとを解決</p>
        </div>
        <LoginForm />
        <p className="mt-6 text-center text-xs text-slate-500">コードは、ビルの管理センターからお知らせしています</p>
      </div>
    </main>
  );
}
