// テストで使う、D1 の代わりのデータベース（フェイク）。
// Node に入っている SQLite（node:sqlite）をメモリの中に作り、
// migrations/0001_init.sql で本物と同じ表を作る。D1 で使う prepare / bind / first / all / run だけをまねる
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

type Value = string | number | null;

export function createFakeD1() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(
    readFileSync(join(process.cwd(), "migrations/0001_init.sql"), "utf8"),
  );

  const prepare = (sql: string) => {
    let values: Value[] = [];
    const statement = {
      bind(...args: Value[]) {
        values = args;
        return statement;
      },
      async first<T>() {
        return (sqlite.prepare(sql).get(...values) ?? null) as T | null;
      },
      async all<T>() {
        return { results: sqlite.prepare(sql).all(...values) as T[] };
      },
      async run() {
        const r = sqlite.prepare(sql).run(...values);
        return { meta: { changes: Number(r.changes) } };
      },
    };
    return statement;
  };

  return {
    // getDb() の代わりに返すもの
    db: { prepare } as unknown as D1Database,
    // テストの準備や確かめに使う、直接の SQL
    sqlite,
  };
}

// 見本のデータと同じ方法（SHA-256 の16進数）で、ビルを1つ入れる
export function addBuilding(
  sqlite: DatabaseSync,
  b: { name: string; code: string; center_phone: string },
): number {
  const hash = createHash("sha256").update(b.code).digest("hex");
  const r = sqlite
    .prepare(
      "INSERT INTO buildings (name, access_code_hash, center_phone) VALUES (?, ?, ?)",
    )
    .run(b.name, hash, b.center_phone);
  return Number(r.lastInsertRowid);
}
