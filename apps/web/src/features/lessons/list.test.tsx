import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import type { Lesson } from "../../lib/types";
import { LessonList } from "./LessonList";

const lesson = {
  id: "a1",
  unitName: "二次関数",
  schoolLevel: "FOUNDATION",
  status: "DRAFT",
  expiresAt: "2027-01-23T15:30:00.000Z",
} as Lesson;

const DAY = 24 * 60 * 60 * 1000;
const expiry = Date.parse(lesson.expiresAt);

function render(
  lessons: Lesson[] | undefined,
  isPending = false,
  now = expiry - 10 * DAY,
) {
  const element = (
    <LessonList
      lessons={lessons}
      isPending={isPending}
      now={now}
      onRetry={() => {}}
    />
  );
  const router = createMemoryRouter([{ path: "/", element }]);
  return renderToStaticMarkup(<RouterProvider router={router} />);
}

describe("授業の一覧", () => {
  it("単元と保存期限(日本時間)と、編集画面へのリンクを出す", () => {
    const out = render([lesson]);
    expect(out).toContain('href="/lessons/a1"');
    expect(out).toContain("二次関数");
    expect(out).toContain("保存期限 1/24");
    expect(out).not.toContain("削除");
  });

  // 期限は日本時間の 1/24 0:30
  it.each([
    ["2027-01-20T14:59:00Z", null],
    ["2027-01-20T15:00:00Z", "あと3日で削除"],
    ["2027-01-22T14:59:00Z", "あと2日で削除"],
    ["2027-01-22T15:00:00Z", "明日削除"],
    ["2027-01-23T15:00:00Z", "今日削除"],
  ])("%s の時点の警告は %s", (now, warning) => {
    const out = render([lesson], false, Date.parse(now));
    if (warning) expect(out).toContain(warning);
    else expect(out).not.toContain("削除");
  });

  it("テーマがあれば見出しにして、単元はその下に出す", () => {
    const out = render([{ ...lesson, theme: "最大値と最小値" }]);
    expect(out).toContain(">最大値と最小値</a>");
    expect(out).toContain("<p>二次関数</p>");
  });

  it("テーマが空なら、単元を見出しにする", () => {
    const out = render([{ ...lesson, theme: null }]);
    expect(out).toContain(">二次関数</a>");
    expect(out).not.toContain("<p>二次関数</p>");
  });

  it("単元が空なら「単元未設定」", () => {
    expect(render([{ ...lesson, unitName: null }])).toContain("単元未設定");
  });

  it("読み込み中、失敗、0件を出し分ける", () => {
    expect(render(undefined, true)).toContain("読み込み中");
    expect(render(undefined)).toContain("読み込めませんでした");
    expect(render(undefined)).toContain("もう一度試す");
    expect(render([])).toContain("まだ授業がありません");
    expect(render([])).toContain('href="/lessons/new"');
  });
});
