import { describe, expect, it } from "vitest";
import {
  activityInputSchema,
  createLessonSchema,
  MAX_ACTIVITIES_PER_LESSON,
} from "@lesson/shared";
import {
  assertSafeSeedTarget,
  DEMO_ACTIVITIES,
  DEMO_EMAIL,
  DEMO_LESSON_BODY,
  DEMO_LESSON_TTL_DAYS,
  resolveDemoPassword,
} from "./demo-data.js";

function messageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return "";
}

describe("デモ用の授業", () => {
  it("授業の入力は、APIの入力の検査を通り、項目が捨てられない", () => {
    const parsed = createLessonSchema.safeParse(DEMO_LESSON_BODY);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      for (const key of Object.keys(DEMO_LESSON_BODY)) {
        expect(parsed.data).toHaveProperty(key);
      }
    }
  });

  it("活動は、1から順に並び、上限に収まる", () => {
    expect(DEMO_ACTIVITIES.map((a) => a.position)).toEqual(
      DEMO_ACTIVITIES.map((_, index) => index + 1),
    );
    expect(DEMO_ACTIVITIES.length).toBeLessThanOrEqual(
      MAX_ACTIVITIES_PER_LESSON,
    );
  });

  it("活動は、APIの入力の検査を通る", () => {
    for (const activity of DEMO_ACTIVITIES) {
      const parsed = activityInputSchema.safeParse({
        content: activity.content,
        plannedMin: activity.plannedMin,
      });
      expect(parsed.success).toBe(true);
    }
  });

  it("活動の時間の合計が、授業の時間と同じ", () => {
    const total = DEMO_ACTIVITIES.reduce((sum, a) => sum + a.plannedMin, 0);
    expect(total).toBe(DEMO_LESSON_BODY.durationMin);
  });

  it("練り上げ・ペア・個人思考が、すべて出てくる", () => {
    const text = DEMO_ACTIVITIES.map((a) => a.content).join("\n");
    expect(text).toContain("練り上げ");
    expect(text).toContain("ペア");
    expect(text).toContain("個人思考");
  });

  it("実在の連絡先やURLを含まない(メールは example.com だけ)", () => {
    expect(DEMO_EMAIL.endsWith("@example.com")).toBe(true);
    const text = JSON.stringify([DEMO_LESSON_BODY, DEMO_ACTIVITIES]);
    expect(text).not.toContain("@");
    expect(text).not.toContain("http");
  });

  it("期限は30日", () => {
    expect(DEMO_LESSON_TTL_DAYS).toBe(30);
  });
});

describe("接続先の安全装置", () => {
  it("localhost と 127.0.0.1 は、許す", () => {
    expect(() =>
      assertSafeSeedTarget("postgresql://u:p@localhost:5432/lesson", undefined),
    ).not.toThrow();
    expect(() =>
      assertSafeSeedTarget(
        "postgresql://u:p@127.0.0.1:5432/lesson",
        "development",
      ),
    ).not.toThrow();
  });

  it("ローカル以外のホストは、止める", () => {
    expect(() =>
      assertSafeSeedTarget(
        "postgresql://u:p@db.example.com:5432/lesson",
        undefined,
      ),
    ).toThrow();
  });

  it("host を上書きする指定がある接続先は、止める", () => {
    expect(() =>
      assertSafeSeedTarget(
        "postgresql://u:p@localhost:5432/lesson?host=db.example.com",
        undefined,
      ),
    ).toThrow();
    expect(() =>
      assertSafeSeedTarget(
        "postgresql://u:p@localhost:5432/lesson?hostaddr=203.0.113.5",
        undefined,
      ),
    ).toThrow();
  });

  it("NODE_ENV=production は、止める", () => {
    expect(() =>
      assertSafeSeedTarget(
        "postgresql://u:p@localhost:5432/lesson",
        "production",
      ),
    ).toThrow();
  });

  it("接続先が無い、または、URLとして読めないときは、止める", () => {
    expect(() => assertSafeSeedTarget(undefined, undefined)).toThrow();
    expect(() => assertSafeSeedTarget("", undefined)).toThrow();
    expect(() => assertSafeSeedTarget("not a url", undefined)).toThrow();
  });

  it("エラーの文に、パスワードが出ない", () => {
    const message = messageOf(() =>
      assertSafeSeedTarget(
        "postgresql://user:SECRETPW@db.example.com:5432/lesson",
        undefined,
      ),
    );
    expect(message).not.toBe("");
    expect(message).not.toContain("SECRETPW");
  });
});

describe("デモ用のパスワード", () => {
  it("環境変数があれば、その値を使う", () => {
    const custom = "a".repeat(16);
    expect(resolveDemoPassword(custom)).toEqual({
      password: custom,
      generated: false,
    });
  });

  it("無ければ、毎回違う、長いランダムな値を作る", () => {
    const a = resolveDemoPassword(undefined);
    const b = resolveDemoPassword(undefined);
    expect(a.generated).toBe(true);
    expect(a.password.length).toBeGreaterThanOrEqual(24);
    expect(a.password).not.toBe(b.password);
  });

  it("短すぎる値と長すぎる値は、止める", () => {
    expect(() => resolveDemoPassword("short")).toThrow();
    expect(() => resolveDemoPassword("x".repeat(129))).toThrow();
  });
});
