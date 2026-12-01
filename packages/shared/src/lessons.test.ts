import { describe, expect, it } from "vitest";
import { activityInputSchema } from "./lessons.js";

describe("activityInputSchema", () => {
  it("plannedMin は 1〜120 の整数", () => {
    for (const n of [0, 121, 1.5]) {
      expect(
        activityInputSchema.safeParse({ content: "a", plannedMin: n }).success,
      ).toBe(false);
    }
    for (const n of [1, 120]) {
      expect(
        activityInputSchema.safeParse({ content: "a", plannedMin: n }).success,
      ).toBe(true);
    }
  });
  it("content は 1〜500 文字", () => {
    const ok = (s: string) =>
      activityInputSchema.safeParse({ content: s, plannedMin: 5 }).success;
    expect(ok("あ".repeat(500))).toBe(true);
    expect(ok("あ".repeat(501))).toBe(false);
    expect(ok("")).toBe(false);
  });
  it("boardPoint は 500 文字まで(省略できる)", () => {
    const ok = (b?: string) =>
      activityInputSchema.safeParse({
        content: "a",
        plannedMin: 5,
        boardPoint: b,
      }).success;
    expect(ok()).toBe(true);
    expect(ok("あ".repeat(500))).toBe(true);
    expect(ok("あ".repeat(501))).toBe(false);
  });
});
