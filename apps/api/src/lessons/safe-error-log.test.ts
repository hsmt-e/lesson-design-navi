import { describe, expect, it } from "vitest";
import { describeErrorForLog } from "./safe-error-log.js";

describe("describeErrorForLog", () => {
  it("message・meta に本文が入っていても、出力に本文が出ない", () => {
    const secret = "生徒の実情:山田さんは欠席が多い";
    const err = Object.assign(
      new Error(
        `Invalid prisma.lesson.create() invocation: data: { sourceText: "${secret}" }`,
      ),
      { code: "P2002", meta: { target: secret } },
    );
    err.name = "PrismaClientKnownRequestError";
    const out = describeErrorForLog(err);
    expect(out).toEqual({
      name: "PrismaClientKnownRequestError",
      code: "P2002",
    });
    expect(JSON.stringify(out)).not.toContain("生徒の実情");
  });

  it("Error 以外が投げられても、値を出さない", () => {
    expect(describeErrorForLog("生徒の実情")).toEqual({ name: "UnknownError" });
    expect(describeErrorForLog(null)).toEqual({ name: "UnknownError" });
  });
});
