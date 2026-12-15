import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// 2-16: 先生が貼った本文と、生徒の実情は、DBに保存しない。(schema.prisma の文字を読む)
const rel = "prisma/schema.prisma";
const file = [
  resolve(process.cwd(), rel),
  resolve(process.cwd(), "apps/api", rel),
].find((p) => existsSync(p));
const schema = file ? readFileSync(file, "utf8") : "";
const lesson = /model\s+Lesson\s*\{([\s\S]*?)\n\}/.exec(schema)?.[1] ?? "";

describe("2-16 本文を保存しない(スキーマ)", () => {
  it("Lesson モデルを読み取れる(これが落ちたら、他の2つは意味がない)", () => {
    expect(lesson).toMatch(/^\s*inferredUnit\s/m);
  });

  it("Lesson に sourceText の列が無い", () => {
    expect(lesson).not.toMatch(/^\s*sourceText\s/m);
  });

  it("Lesson に studentContext の列が無い", () => {
    expect(lesson).not.toMatch(/^\s*studentContext\s/m);
  });
});
