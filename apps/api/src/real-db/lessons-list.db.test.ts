import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { listOf, makeClient, profileOf } from "../test-support/api.js";
import { makeRealApp } from "../test-support/real-app.js";
import { truncateAll } from "../test-support/test-db.js";

vi.setConfig({ testTimeout: 30_000 });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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

describe("本物のDB: 期限・一覧・既定値", () => {
  it("期限切れは、一覧に出ず、持ち主でも取得・変更・削除が404。DBの行は残る。期限内は200", async () => {
    const a = await client.signUp("a");
    const keep = await client.createLesson(a);
    const old = await client.createLesson(a);
    await real.prisma.lesson.update({
      where: { id: old },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const listed = listOf(
      (await client.call({ method: "GET", url: "/lessons", user: a })).json(),
    ).map((l) => l.id);
    expect(listed).toEqual([keep]);
    expect(
      (await client.call({ method: "GET", url: `/lessons/${keep}`, user: a }))
        .statusCode,
    ).toBe(200);
    expect(
      (await client.call({ method: "GET", url: `/lessons/${old}`, user: a }))
        .statusCode,
    ).toBe(404);
    expect(
      (
        await client.call({
          method: "PATCH",
          url: `/lessons/${old}`,
          user: a,
          body: { unitName: "x" },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (await client.call({ method: "DELETE", url: `/lessons/${old}`, user: a }))
        .statusCode,
    ).toBe(404);
    expect(await real.prisma.lesson.count()).toBe(2);
  });

  it("一覧は、新しい順に、最大100件", async () => {
    const a = await client.signUp("a");
    const ids: string[] = [];
    for (let i = 0; i < 105; i += 1) {
      ids.push(await client.createLesson(a));
      await sleep(3);
    }
    const listed = listOf(
      (await client.call({ method: "GET", url: "/lessons", user: a })).json(),
    ).map((l) => l.id);
    expect(listed).toHaveLength(100);
    expect(listed).toEqual([...ids].reverse().slice(0, 100));
  });

  it("GET /profile(行なし)の既定値は、DBの @default と同じ。行は作られない", async () => {
    const a = await client.signUp("a");
    const user = await real.prisma.user.findUniqueOrThrow({
      where: { email: a.email },
    });
    const res = await client.call({ method: "GET", url: "/profile", user: a });
    expect(res.statusCode).toBe(200);
    expect(await real.prisma.classroomProfile.count()).toBe(0);
    const shown = profileOf(res.json());
    const row = await real.prisma.classroomProfile.create({
      data: { userId: user.id },
    });
    let compared = 0;
    for (const [key, value] of Object.entries(row as Record<string, unknown>)) {
      if (
        ["id", "userId", "createdAt", "updatedAt"].includes(key) ||
        value instanceof Date
      )
        continue;
      if (!(key in shown)) continue;
      expect(shown[key], key).toEqual(value);
      compared += 1;
    }
    expect(compared).toBeGreaterThan(3);
  });
});
