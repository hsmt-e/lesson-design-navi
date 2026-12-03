import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// server.ts が、組み立てを createServerApp に任せていること。
// ここが崩れると、本物のDBのテストが見ている組み立てと、本番の組み立てが、食い違い始める。
describe("server.ts は、組み立てを createServerApp に任せている", () => {
  it("buildApp を直接呼ばず、createServerApp を呼ぶ", () => {
    const text = readFileSync(resolve(process.cwd(), "src/server.ts"), "utf8");
    expect(text).toContain("createServerApp(");
    expect(text).not.toMatch(/\bbuildApp\s*\(/);
  });
});
