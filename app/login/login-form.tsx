"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/app/_components/icon";

// ビルのコードを POST /api/session に送る。うまくいけばホームへ、違えばエラーを出す
export function LoginForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      if (res.ok) {
        router.replace("/");
        router.refresh();
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      setError(body?.error?.message ?? "コードが正しくありません");
    } catch {
      setError("通信できませんでした。通信の状態を確かめて、もう一度お試しください。");
    }
    setLoading(false);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      {error && (
        <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-md bg-red-50 px-3 py-2.5 text-sm text-red-800">
          <Icon name="alert" size="sm" className="mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      <label htmlFor="code" className="block text-sm font-medium text-slate-800">
        ビルのコード
      </label>
      <input
        id="code"
        name="code"
        type="text"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="例：YURAKU-2026"
        aria-invalid={error ? true : undefined}
        className={`mt-2 block w-full rounded-md border bg-white px-3 py-2.5 font-mono text-base tracking-wider text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 ${error ? "border-red-500" : "border-slate-300"}`}
      />
      <button
        type="submit"
        disabled={loading}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-teal-700/70"
      >
        {loading && <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {loading ? "確認中…" : "ログイン"}
      </button>
    </form>
  );
}
