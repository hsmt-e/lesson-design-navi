import { describe, expect, it } from "vitest";
import { Prisma } from "../../generated/prisma/client.js";

// 2-16: 生成された Prisma クライアントの Lesson の列に、本文が無い。
const fields = Object.keys(Prisma.LessonScalarFieldEnum);

describe("2-16 本文を保存しない(生成された Prisma クライアント)", () => {
  it("Lesson の列を読み取れる", () => {
    expect(fields).toContain("inferredUnit");
  });

  it("Lesson に sourceText の列が無い", () => {
    expect(fields).not.toContain("sourceText");
  });

  it("Lesson に studentContext の列が無い", () => {
    expect(fields).not.toContain("studentContext");
  });
});
