import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "../db.js";
import { testDatabaseUrl } from "../test-support/test-db.js";

// 2-16: 本物のテストDBの Lesson に、本文の列が無い(information_schema)。
const prisma = createPrismaClient(testDatabaseUrl());

async function lessonColumns(): Promise<string[]> {
  const rows = await prisma.$queryRawUnsafe<{ column_name: string }[]>(
    "select column_name from information_schema.columns where table_schema = 'public' and lower(table_name) = 'lesson'",
  );
  return rows.map((r) => r.column_name);
}

describe("2-16 本文を保存しない(本物のDBの列)", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("Lesson の列を読み取れる", async () => {
    expect(await lessonColumns()).toContain("inferredUnit");
  });

  it("Lesson に sourceText の列が無い", async () => {
    expect(await lessonColumns()).not.toContain("sourceText");
  });

  it("Lesson に studentContext の列が無い", async () => {
    expect(await lessonColumns()).not.toContain("studentContext");
  });
});
