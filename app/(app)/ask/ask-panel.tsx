"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/app/_components/icon";
import { telHref } from "@/app/_components/tel";
import { emergencyNotice } from "@/src/lib/emergency";
import { sourceLabel } from "@/src/lib/source-label";
import type { Answer } from "@/src/schemas/answer";
import type { PageTitle } from "@/src/lib/pages";

const MAX = 500;
const EXAMPLES = ["土曜日も空調は使えますか？", "ゴミはどこに出せばいいですか？", "夜遅くにビルに入るには？"];

type Result =
  | { kind: "idle" }
  | { kind: "loading"; question: string }
  | { kind: "answer"; question: string; answer: Answer }
  | { kind: "error"; question: string; message: string };

type Props = { buildingName: string; centerPhone: string | null; titles: PageTitle[] };

// 質問を POST /api/ask に送り、回答・分類・根拠を出す。緊急度が high なら、電話番号を回答の上に大きく出す
export function AskPanel({ buildingName, centerPhone, titles }: Props) {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [result, setResult] = useState<Result>({ kind: "idle" });
  const topRef = useRef<HTMLDivElement>(null);

  async function send(q: string) {
    const text = q.trim();
    if (!text) {
      setInputError("質問を入力してください");
      return;
    }
    setInputError(null);
    setResult({ kind: "loading", question: text });
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text }),
      });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const body = (await res.json().catch(() => null)) as (Answer & { error?: { message: string } }) | null;
      if (res.ok && body) {
        setResult({ kind: "answer", question: text, answer: body });
        // 緊急のときは、画面のいちばん上の電話番号が見えるようにする
        if (body.urgency === "high") {
          window.scrollTo({ top: 0 });
          topRef.current?.focus();
        }
        return;
      }
      if (res.status === 400) {
        setResult({ kind: "idle" });
        setInputError(body?.error?.message ?? "質問を1〜500文字で入力してください");
        return;
      }
      setResult({ kind: "error", question: text, message: body?.error?.message ?? "回答を受け取れませんでした。" });
    } catch {
      setResult({ kind: "error", question: text, message: "通信できませんでした。通信の状態を確かめて、もう一度お試しください。" });
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(question);
  }

  const notice = result.kind === "answer" ? emergencyNotice(result.answer.urgency, { name: buildingName, center_phone: centerPhone }) : null;
  const loading = result.kind === "loading";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* 緊急（緊急度 high のとき、回答より上・画面のいちばん上に出す。ストーリー4 の emergencyNotice の中身） */}
      <div ref={topRef} tabIndex={-1} className="focus:outline-none">
        {notice && (
          <div role="alert" className="mb-6 rounded-xl border-2 border-red-600 bg-red-50 p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="grid size-10 flex-none place-items-center rounded-full bg-red-600 text-white">
                  <Icon name="alert" />
                </span>
                <div>
                  <p className="text-base font-bold text-red-800">緊急：{notice.message}</p>
                  <p className="mt-0.5 text-sm text-red-800">{buildingName}の管理センター</p>
                </div>
              </div>
              {notice.phone && notice.tel && (
                <a
                  href={notice.tel}
                  aria-label={`管理センター ${notice.phone} に電話する`}
                  className="flex items-center justify-center gap-3 rounded-lg bg-red-600 px-5 py-3 text-white hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                >
                  <Icon name="phone" size="lg" />
                  <span className="text-4xl font-bold leading-none tracking-wide tabular-nums">{notice.phone}</span>
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">相談する</h1>
        <p className="mt-1 text-sm text-slate-500">{buildingName}のテナントマニュアルをもとにお答えします</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5 lg:items-start">
        {/* 質問 */}
        <form
          onSubmit={onSubmit}
          noValidate
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:sticky lg:top-20 lg:col-span-2"
        >
          <label htmlFor="question" className="block text-sm font-medium text-slate-800">
            質問
          </label>
          <textarea
            id="question"
            name="question"
            rows={5}
            maxLength={MAX}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            aria-describedby={inputError ? "q-help q-error" : "q-help"}
            aria-invalid={inputError ? true : undefined}
            placeholder="例：土曜日も空調は使えますか？"
            className={`mt-2 block w-full resize-y rounded-md border bg-white px-3 py-2.5 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 ${inputError ? "border-red-500" : "border-slate-300"}`}
          />
          {inputError && (
            <p id="q-error" role="alert" className="mt-2 text-sm text-red-700">
              {inputError}
            </p>
          )}
          <p id="q-help" className="mt-2 flex items-center gap-1.5 text-sm font-medium text-slate-800">
            <Icon name="lock" size="sm" />
            お名前・電話番号・部屋番号は書かないでください
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="質問の例">
            <span className="text-xs text-slate-500">例</span>
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setQuestion(ex)}
                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700 hover:border-teal-600 hover:text-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                {ex}
              </button>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="text-xs tabular-nums text-slate-500">
              {question.length} / {MAX}
            </span>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-teal-700/70"
            >
              <Icon name="send" size="sm" />
              送る
            </button>
          </div>
        </form>

        {/* 回答 */}
        <div className="lg:col-span-3" aria-live="polite">
          {result.kind === "loading" && (
            <article aria-busy="true" className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <QuestionHeader question={result.question} />
              <div className="px-5 py-5 sm:px-6">
                <p role="status" className="flex items-center gap-2 text-sm text-teal-800">
                  <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-teal-200 border-t-teal-700" />
                  マニュアルを確認しています
                </p>
                <div className="mt-5 space-y-3" aria-hidden="true">
                  <div className="h-5 w-16 animate-pulse rounded-full bg-slate-200" />
                  <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
                  <div className="h-4 w-11/12 animate-pulse rounded bg-slate-200" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
                </div>
              </div>
            </article>
          )}

          {result.kind === "answer" && (
            <article className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <QuestionHeader question={result.question} />
              <div className="px-5 py-5 sm:px-6">
                <div className="flex flex-wrap items-center gap-2">
                  {result.answer.urgency === "high" && (
                    <span className="flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                      <Icon name="alert" size="sm" />
                      緊急度：高
                    </span>
                  )}
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                    <span className="sr-only">分類：</span>
                    {result.answer.category}
                  </span>
                </div>
                {/* AI の回答は文字として出す（HTML として読まない） */}
                <div className="mt-4 space-y-3 text-[0.9375rem] leading-7 whitespace-pre-wrap text-slate-800">{result.answer.answer}</div>
                <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <Icon name="doc" size="sm" className="text-teal-700" />
                    根拠：{sourceLabel(result.answer.source_page, titles)}
                  </p>
                </div>
              </div>
              {centerPhone && (
                <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-3.5 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <span>解決しないときは</span>
                  <a href={telHref(centerPhone)} className="flex items-center gap-1.5 font-semibold text-teal-700 hover:underline">
                    <Icon name="phone" size="sm" />
                    管理センター {centerPhone}
                  </a>
                </div>
              )}
            </article>
          )}

          {result.kind === "error" && (
            <article className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <QuestionHeader question={result.question} />
              <div className="px-5 py-6 sm:px-6">
                <div role="alert" className="flex items-start gap-3 rounded-md bg-red-50 px-4 py-3 text-sm text-red-800">
                  <Icon name="alert" size="sm" className="mt-0.5" />
                  <p>{result.message}</p>
                </div>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    onClick={() => void send(result.question)}
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
                  >
                    <Icon name="refresh" size="sm" />
                    もう一度送る
                  </button>
                  {centerPhone && (
                    <a href={telHref(centerPhone)} className="flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline">
                      <Icon name="phone" size="sm" />
                      管理センター {centerPhone}
                    </a>
                  )}
                </div>
              </div>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}

function QuestionHeader({ question }: { question: string }) {
  return (
    <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
      <p className="text-xs text-slate-500">質問</p>
      <p className="mt-1 font-medium break-words whitespace-pre-wrap">{question}</p>
    </div>
  );
}
