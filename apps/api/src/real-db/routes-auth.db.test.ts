import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { makeClient, type Req } from "../test-support/api.js";
import { makeRealApp } from "../test-support/real-app.js";

vi.setConfig({ testTimeout: 30_000 });

// 認証なしで呼んでよいルート。ここに足すのは、意図して公開するときだけ。
const PUBLIC = new Set([
  "GET /health",
  "POST /auth/register",
  "POST /auth/login",
  "POST /auth/logout",
]);

const collected: { method: string; url: string }[] = [];
let real: Awaited<ReturnType<typeof makeRealApp>>;
let client: ReturnType<typeof makeClient>;

beforeAll(async () => {
  real = await makeRealApp({
    options: {
      onRoute: (route) => {
        for (const method of [route.method].flat())
          collected.push({ method, url: route.url });
      },
    },
  });
  await real.app.ready();
  client = makeClient(real.app, real.origin);
});
afterAll(async () => {
  await real.close();
});

describe("本物のアプリ: 全ルートの認証", () => {
  it("許可リスト以外の、登録済みの全ルートは、未ログインで401", async () => {
    const keys = collected.map((r) => `${r.method} ${r.url}`);
    // 集め損ねていないこと(授業とプロファイルのルートが、一覧に入っている)
    for (const k of [
      "GET /lessons",
      "POST /lessons",
      "GET /lessons/:id",
      "PATCH /lessons/:id",
      "DELETE /lessons/:id",
      "GET /profile",
      "PUT /profile",
    ]) {
      expect(keys, k).toContain(k);
    }
    const targets = collected.filter(
      (r) =>
        !["HEAD", "OPTIONS"].includes(r.method) &&
        !PUBLIC.has(`${r.method} ${r.url}`),
    );
    expect(targets.length).toBeGreaterThanOrEqual(7);
    for (const r of targets) {
      const method = r.method as Req["method"];
      const url = r.url.replace(/:\w+/g, "x").replace(/\*/g, "x");
      const res = await client.call({
        method,
        url,
        ...(method === "POST" || method === "PUT" || method === "PATCH"
          ? { body: {} }
          : {}),
      });
      expect(res.statusCode, `${r.method} ${r.url}`).toBe(401);
    }
  });
});
