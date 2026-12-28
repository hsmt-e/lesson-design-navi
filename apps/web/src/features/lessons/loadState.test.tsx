import { onlineManager, QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/api";
import { createQueryClient } from "../../lib/queryClient";
import { LessonEditPage } from "./LessonEditPage";
import { LessonNewPage } from "./LessonNewPage";

const state = vi.hoisted(() => ({
  lesson: {} as Record<string, unknown>,
  profile: {} as Record<string, unknown>,
}));
vi.mock("../../hooks/useLesson", () => ({
  useLesson: () => state.lesson,
  useUpdateLesson: () => ({}),
}));
vi.mock("../../hooks/useProfile", () => ({
  useProfile: () => state.profile,
}));

function show(element: React.ReactNode) {
  const router = createMemoryRouter([{ path: "/", element }]);
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const failed = (status: number, code: "not_found" | "internal_error") => ({
  isError: true,
  isFetchedAfterMount: true,
  error: new ApiError(status, code),
  refetch: () => {},
});

afterEach(() => onlineManager.setOnline(true));

describe("読み込みの状態", () => {
  it("編集画面の取得に失敗したら、再試行を出す", () => {
    state.lesson = failed(500, "internal_error");
    expect(show(<LessonEditPage />)).toContain("もう一度試す");
  });

  it("授業が無いときは、再試行を出さない", () => {
    state.lesson = failed(404, "not_found");
    const out = show(<LessonEditPage />);
    expect(out).toContain("授業が見つかりません");
    expect(out).not.toContain("もう一度試す");
  });

  it("新規画面で設定の取得に失敗したら、フォームを出さず再試行を出す", () => {
    state.profile = { isError: true };
    const out = show(<LessonNewPage />);
    expect(out).toContain("もう一度試す");
    expect(out).not.toContain("<form");
  });

  it("新規画面の取得中は、読み込み中を出す", () => {
    state.profile = { isError: false };
    expect(show(<LessonNewPage />)).toContain("読み込み中");
  });

  it("オフラインでも保留にせず、失敗にする", async () => {
    onlineManager.setOnline(false);
    const client = createQueryClient();
    await expect(
      client.fetchQuery({
        queryKey: ["x"],
        retry: false,
        queryFn: () => Promise.reject(new Error("offline")),
      }),
    ).rejects.toThrow("offline");
  }, 1000);
});
