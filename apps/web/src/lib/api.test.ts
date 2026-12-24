import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api } from "./api.ts";

const respond = (status: number, body: string | null) => {
  const fetchMock = vi.fn<typeof fetch>(
    async () => new Response(body, { status }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("api", () => {
  it("/api を付け、Cookie を含めて呼び、JSON を返す", async () => {
    const fetchMock = respond(200, '{"ok":true}');
    await expect(api("/lessons")).resolves.toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/lessons");
    expect(init).toMatchObject({ method: "GET", credentials: "include" });
    expect(init?.headers).toBeUndefined();
    expect(init?.body).toBeUndefined();
  });

  it("本文があるときは、JSON にして Content-Type を付ける", async () => {
    const fetchMock = respond(201, "{}");
    await api("/lessons", { method: "POST", body: { a: 1 } });
    const [, init] = fetchMock.mock.calls[0]!;
    expect(init?.headers).toEqual({ "Content-Type": "application/json" });
    expect(init?.body).toBe('{"a":1}');
  });

  it("204 は undefined", async () => {
    respond(204, null);
    await expect(
      api("/auth/logout", { method: "POST" }),
    ).resolves.toBeUndefined();
  });

  it.each([
    [401, '{"error":"unauthenticated"}', "unauthenticated", "unauthenticated"],
    [
      409,
      '{"error":"email_taken","message":"登録済み"}',
      "email_taken",
      "登録済み",
    ],
    [400, '{"error":"new_code"}', "unknown_error", "unknown_error"],
    [500, "null", "unknown_error", "unknown_error"],
    [502, "<html></html>", "unknown_error", "unknown_error"],
    [200, "<html></html>", "unknown_error", "unknown_error"],
  ])("%i %s は ApiError(%s)", async (status, body, code, message) => {
    respond(status, body);
    const error = await api("/x").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status, code, message });
  });

  it("通信できないときは network_error", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("failed")));
    await expect(api("/x")).rejects.toMatchObject({
      status: 0,
      code: "network_error",
    });
  });

  it("本文を読んでいる間の取り消しも、ApiError にしない", async () => {
    const controller = new AbortController();
    vi.stubGlobal("fetch", async () => ({
      status: 200,
      ok: true,
      json: () => {
        controller.abort();
        return Promise.reject(controller.signal.reason);
      },
    }));
    await expect(
      api("/x", { signal: controller.signal }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("取り消したときは、ApiError にしない", async () => {
    const controller = new AbortController();
    controller.abort();
    vi.stubGlobal("fetch", () => Promise.reject(controller.signal.reason));
    await expect(api("/x", { signal: controller.signal })).rejects.toBe(
      controller.signal.reason,
    );
  });
});
