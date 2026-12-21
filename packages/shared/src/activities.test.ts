import { describe, expect, it } from "vitest";
import {
  activityInputSchema,
  activityOrderSchema,
  activityUpdateSchema,
} from "./lessons.js";

// 上限・境界の数字は、定数を共有せず、直接書く(定数を変えたときに、テストが気づくため)
const ids = (n: number) => Array.from({ length: n }, (_, i) => `id-${i}`);

describe("activityInputSchema の境界(2-13)", () => {
  it("content 500文字・plannedMin 1 と 120・boardPoint 500文字は通る", () => {
    for (const plannedMin of [1, 120]) {
      expect(
        activityInputSchema.safeParse({
          content: "あ".repeat(500),
          plannedMin,
          boardPoint: "あ".repeat(500),
        }).success,
      ).toBe(true);
    }
  });
  it("content が空・501文字、plannedMin が 0・121・小数、boardPoint が501文字は弾く", () => {
    const ok = { content: "x", plannedMin: 5 };
    for (const bad of [
      { ...ok, content: "" },
      { ...ok, content: "あ".repeat(501) },
      { ...ok, plannedMin: 0 },
      { ...ok, plannedMin: 121 },
      { ...ok, plannedMin: 1.5 },
      { ...ok, boardPoint: "あ".repeat(501) },
    ]) {
      expect(activityInputSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe("activityUpdateSchema(2-13)", () => {
  it("空の本文は通る。boardPoint は null で空にできる", () => {
    expect(activityUpdateSchema.safeParse({}).success).toBe(true);
    expect(activityUpdateSchema.safeParse({ boardPoint: null }).success).toBe(
      true,
    );
  });
  it("boardPoint は500文字まで通り、501文字は弾く", () => {
    expect(
      activityUpdateSchema.safeParse({ boardPoint: "あ".repeat(500) }).success,
    ).toBe(true);
    expect(
      activityUpdateSchema.safeParse({ boardPoint: "あ".repeat(501) }).success,
    ).toBe(false);
  });
  it("content が空、plannedMin が 0・121 は弾く。1 と 120 は通る", () => {
    expect(activityUpdateSchema.safeParse({ content: "" }).success).toBe(false);
    expect(activityUpdateSchema.safeParse({ plannedMin: 0 }).success).toBe(
      false,
    );
    expect(activityUpdateSchema.safeParse({ plannedMin: 121 }).success).toBe(
      false,
    );
    expect(activityUpdateSchema.safeParse({ plannedMin: 1 }).success).toBe(
      true,
    );
    expect(activityUpdateSchema.safeParse({ plannedMin: 120 }).success).toBe(
      true,
    );
  });
  it("知らない項目(lessonId・position など)は、捨てられる", () => {
    const r = activityUpdateSchema.safeParse({
      content: "x",
      lessonId: "l",
      position: 9,
    });
    expect(r.success).toBe(true);
    if (r.success) expect(Object.keys(r.data)).toEqual(["content"]);
  });
});

describe("activityOrderSchema(2-13)", () => {
  it("IDが30個までは通り、31個は弾く", () => {
    expect(
      activityOrderSchema.safeParse({ activityIds: ids(30) }).success,
    ).toBe(true);
    expect(
      activityOrderSchema.safeParse({ activityIds: ids(31) }).success,
    ).toBe(false);
  });
  it("空の配列は通る(集合の一致は、窓口が確かめる)", () => {
    expect(activityOrderSchema.safeParse({ activityIds: [] }).success).toBe(
      true,
    );
  });
  it("空文字のID・文字列でないID・配列でない・キーが無いは弾く", () => {
    for (const bad of [
      { activityIds: ["a", ""] },
      { activityIds: [1, 2] },
      { activityIds: "x" },
      {},
    ]) {
      expect(activityOrderSchema.safeParse(bad).success).toBe(false);
    }
  });
});
