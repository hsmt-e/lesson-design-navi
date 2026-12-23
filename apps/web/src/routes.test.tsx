import { renderToString } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { routes } from "./routes.tsx";

const open = (path: string) =>
  createMemoryRouter(routes, { initialEntries: [path] });
const html = (path: string) =>
  renderToString(<RouterProvider router={open(path)} />);

describe("画面のルーティング", () => {
  it.each([
    ["/login", "ログイン"],
    ["/lessons", "授業の一覧"],
    ["/lessons/new", "授業を作る"],
    ["/lessons/abc", "授業の編集"],
    ["/lessons/abc/print", "プリントの印刷"],
    ["/lessons/abc/board", "板書計画"],
    ["/settings", "設定"],
    ["/terms", "利用条件"],
    ["/about", "このアプリについて"],
    ["/no-such-page", "ページが見つかりません"],
    ["/lessons/abc/no-such", "ページが見つかりません"],
  ])("%s は「%s」の画面", (path, title) => {
    expect(html(path)).toContain(`<h2>${title}</h2>`);
  });

  it("/ は /lessons へ移動する", async () => {
    const router = open("/");
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe("/lessons");
    });
  });
});
