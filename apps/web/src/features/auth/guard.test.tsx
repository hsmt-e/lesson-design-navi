import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import type * as Router from "react-router";
import { describe, expect, it, vi } from "vitest";
import { routes } from "../../routes";

const state = vi.hoisted(() => ({ me: {} as Record<string, unknown> }));
vi.mock("../../hooks/useMe", () => ({ useMe: () => state.me }));
// 画面を描くだけのテストでは移動が起きないので、移動先を文字で出す
vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  Navigate: ({ to }: { to: string }) => <p>移動:{to}</p>,
}));

function show(path: string, me: Record<string, unknown>) {
  state.me = me;
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const loggedOut = { data: null, isPending: false };

describe("認証ガード", () => {
  it.each([
    "/lessons",
    "/lessons/new",
    "/lessons/abc",
    "/lessons/abc/print",
    "/lessons/abc/board",
    "/settings",
  ])("未ログインでは /login へ: %s", (path) => {
    expect(show(path, loggedOut)).toContain("移動:/login");
  });

  it.each(["/login", "/register", "/terms", "/about", "/nothing"])(
    "未ログインでも開ける: %s",
    (path) => {
      expect(show(path, loggedOut)).not.toContain("移動:");
    },
  );

  it("読み込み中はスピナーを出し、移動しない", () => {
    const out = show("/lessons", { data: undefined, isPending: true });
    expect(out).toContain('role="status"');
    expect(out).not.toContain("移動:");
  });

  it("確認に失敗したら、移動せず、やり直しを出す", () => {
    const out = show("/lessons", { data: undefined, isPending: false });
    expect(out).toContain("もう一度試す");
    expect(out).not.toContain("移動:");
  });

  it("ログイン中は画面を出す", () => {
    const out = show("/settings", { data: {}, isPending: false });
    expect(out).not.toContain("移動:");
    expect(out).not.toContain('role="status"');
    expect(out).toContain("<h2");
  });
});
