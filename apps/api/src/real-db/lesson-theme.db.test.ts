import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { makeClient } from "../test-support/api.js";
import { makeRealApp } from "../test-support/real-app.js";
import { truncateAll } from "../test-support/test-db.js";

let real: Awaited<ReturnType<typeof makeRealApp>>;
let client: ReturnType<typeof makeClient>;

beforeAll(async () => {
  real = await makeRealApp();
  client = makeClient(real.app, real.origin);
});
afterAll(async () => {
  await real.close();
});
beforeEach(async () => {
  await truncateAll(real.prisma);
});

describe("本物のDB: 授業のテーマ(3-20)", () => {
  it("作成で保存され、null で空に戻せる", async () => {
    const user = await client.signUp("theme");
    const id = await client.createLesson(user, { theme: "最大値と最小値" });
    const saved = () => real.prisma.lesson.findUniqueOrThrow({ where: { id } });
    expect((await saved()).theme).toBe("最大値と最小値");
    const res = await client.call({
      method: "PATCH",
      url: `/lessons/${id}`,
      user,
      body: { theme: null },
    });
    expect(res.statusCode).toBe(200);
    expect((await saved()).theme).toBeNull();
  });
});
