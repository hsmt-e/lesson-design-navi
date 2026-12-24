import {
  MutationObserver,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  loginMutation,
  postLogin,
  postRegister,
  registerMutation,
} from "../../hooks/useAuth";
import { authErrorMessage } from "./errorMessage";
import { LoginPage } from "./LoginPage";
import { RegisterPage } from "./RegisterPage";

const html = (page: React.ReactNode) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );

function stubFetch() {
  const fetchMock = vi.fn<typeof fetch>(async () =>
    Response.json({ user: {} }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("ログインと登録", () => {
  it.each([
    [<LoginPage />, ["login-email", "login-password"]],
    [
      <RegisterPage />,
      ["register-email", "register-password", "register-terms"],
    ],
  ])("ラベルと入力欄がひも付く", (page, ids) => {
    const out = html(page);
    for (const id of ids) {
      expect(out).toContain(`for="${id}"`);
      expect(out).toContain(`id="${id}"`);
    }
  });

  it.each([
    ["/auth/login", () => postLogin({ email: "a@example.com", password: "x" })],
    [
      "/auth/register",
      () =>
        postRegister({
          email: "a@example.com",
          password: "x",
          termsAccepted: true,
          termsVersion: "v",
        }),
    ],
  ])("%s に JSON を POST する", async (path, send) => {
    const fetchMock = stubFetch();
    await send();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain(path);
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("content-type")).toContain("json");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      email: "a@example.com",
      password: "x",
    });
  });

  const user = { email: "a@example.com", password: "x" };
  const seeded = () => {
    const client = new QueryClient();
    client.setQueryData(["lessons"], ["前の利用者の授業"]);
    return client;
  };

  it("ログインに成功すると、前のキャッシュが消える", async () => {
    stubFetch();
    const client = seeded();
    await new MutationObserver(client, loginMutation(client)).mutate(user);
    expect(client.getQueryData(["lessons"])).toBeUndefined();
  });

  it("登録に成功すると、前のキャッシュが消える", async () => {
    stubFetch();
    const client = seeded();
    await new MutationObserver(client, registerMutation(client)).mutate({
      ...user,
      termsAccepted: true,
      termsVersion: "v",
    });
    expect(client.getQueryData(["lessons"])).toBeUndefined();
  });

  it("ログインに失敗したら、キャッシュは消えない", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ error: "invalid_credentials" }, { status: 401 }),
      ),
    );
    const client = seeded();
    await expect(
      new MutationObserver(client, loginMutation(client)).mutate(user),
    ).rejects.toThrow();
    expect(client.getQueryData(["lessons"])).toBeDefined();
  });

  it.each([
    ["invalid_credentials", "パスワードが違います"],
    ["email_taken", "登録できません"],
    ["rate_limited", "上限に達しました"],
    [undefined, "送信できませんでした"],
  ])("エラーコード %s の文言", (code, text) => {
    expect(authErrorMessage(code)).toContain(text);
  });
});
