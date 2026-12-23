import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  lessonBody,
  listOf,
  makeClient,
  type TestUser,
} from "../test-support/api.js";
import { makeRealApp } from "../test-support/real-app.js";
import { truncateAll } from "../test-support/test-db.js";

vi.setConfig({ testTimeout: 30_000 });

type Real = Awaited<ReturnType<typeof makeRealApp>>;
let real: Real;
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

async function userIdOf(user: TestUser): Promise<string> {
  const row = await real.prisma.user.findUniqueOrThrow({
    where: { email: user.email },
  });
  return row.id;
}

/** 授業1件(活動1件つき)と、プロファイルを作る */
async function seedData(user: TestUser): Promise<string> {
  const res = await client.call({
    method: "POST",
    url: "/lessons",
    user,
    body: lessonBody(),
  });
  if (res.statusCode >= 300) {
    throw new Error(`授業を作れませんでした: ${res.statusCode}`);
  }
  const userId = await userIdOf(user);
  const lesson = await real.prisma.lesson.findFirstOrThrow({
    where: { userId },
  });
  await real.prisma.activity.create({
    data: { lessonId: lesson.id, position: 1, content: "活動", plannedMin: 5 },
  });
  await real.prisma.classroomProfile.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
  return userId;
}

async function countsFor(userId: string) {
  return {
    users: await real.prisma.user.count({ where: { id: userId } }),
    lessons: await real.prisma.lesson.count({ where: { userId } }),
    activities: await real.prisma.activity.count({
      where: { lesson: { userId } },
    }),
    profiles: await real.prisma.classroomProfile.count({ where: { userId } }),
    sessions: await real.prisma.session.count({ where: { userId } }),
  };
}

describe("DELETE /me/data(本物のDB)", () => {
  it("DELETE /me/data: 未ログインは401", async () => {
    const res = await client.call({ method: "DELETE", url: "/me/data" });
    expect(res.statusCode).toBe(401);
  });

  it("DELETE /me/data: 自分の授業(活動も)とプロファイルが消え、アカウントとログインは残る", async () => {
    const user = await client.signUp("a");
    const userId = await seedData(user);
    const before = await countsFor(userId);
    expect(before).toMatchObject({
      users: 1,
      lessons: 1,
      activities: 1,
      profiles: 1,
    });

    const res = await client.call({ method: "DELETE", url: "/me/data", user });

    expect(res.statusCode).toBe(204);
    const after = await countsFor(userId);
    expect(after).toEqual({
      users: 1,
      lessons: 0,
      activities: 0,
      profiles: 0,
      sessions: before.sessions,
    });
    const list = await client.call({ method: "GET", url: "/lessons", user });
    expect(list.statusCode).toBe(200);
    expect(listOf(list.json())).toEqual([]);
  });

  it("DELETE /me/data: 他のユーザーのデータは消えない", async () => {
    const a = await client.signUp("a");
    const b = await client.signUp("b");
    await seedData(a);
    const bId = await seedData(b);
    const beforeB = await countsFor(bId);

    await client.call({ method: "DELETE", url: "/me/data", user: a });

    expect(await countsFor(bId)).toEqual(beforeB);
  });

  it("DELETE /me/data: 何度実行しても同じ(204)", async () => {
    const user = await client.signUp("a");
    const userId = await seedData(user);

    const first = await client.call({
      method: "DELETE",
      url: "/me/data",
      user,
    });
    const second = await client.call({
      method: "DELETE",
      url: "/me/data",
      user,
    });

    expect(first.statusCode).toBe(204);
    expect(second.statusCode).toBe(204);
    expect((await countsFor(userId)).lessons).toBe(0);
  });

  it("DELETE /me/data: Origin が違うと拒否され、データは残る", async () => {
    const user = await client.signUp("a");
    const userId = await seedData(user);

    const res = await client.call({
      method: "DELETE",
      url: "/me/data",
      user,
      origin: "https://evil.example",
    });

    expect([400, 403]).toContain(res.statusCode);
    expect((await countsFor(userId)).lessons).toBe(1);
  });
});

describe("DELETE /me/data と使用記録(本物のDB)", () => {
  it("授業は消え、使用記録(AIの回数)は残る", async () => {
    const user = await client.signUp("a");
    const userId = await seedData(user);
    await real.prisma.usageLog.create({
      data: { userId, date: new Date("2026-12-22T00:00:00.000Z"), calls: 3 },
    });

    const res = await client.call({ method: "DELETE", url: "/me/data", user });

    expect(res.statusCode).toBe(204);
    expect((await countsFor(userId)).lessons).toBe(0);
    const logs = await real.prisma.usageLog.findMany({ where: { userId } });
    expect(logs.map((log) => log.calls)).toEqual([3]);
  });
});

describe("DELETE /me(本物のDB)", () => {
  it("DELETE /me: 未ログインは401", async () => {
    const res = await client.call({ method: "DELETE", url: "/me" });
    expect(res.statusCode).toBe(401);
  });

  it("DELETE /me: アカウントごと消え(授業・活動・プロファイル・セッションも)、Cookie が消される", async () => {
    const user = await client.signUp("a");
    const userId = await seedData(user);

    const res = await client.call({ method: "DELETE", url: "/me", user });

    expect(res.statusCode).toBe(204);
    expect(String(res.headers["set-cookie"])).toContain("session=");
    expect(await countsFor(userId)).toEqual({
      users: 0,
      lessons: 0,
      activities: 0,
      profiles: 0,
      sessions: 0,
    });
    expect(await real.prisma.user.count({ where: { email: user.email } })).toBe(
      0,
    );
  });

  it("DELETE /me: 他のユーザーのデータは消えない", async () => {
    const a = await client.signUp("a");
    const b = await client.signUp("b");
    await seedData(a);
    const bId = await seedData(b);
    const beforeB = await countsFor(bId);

    await client.call({ method: "DELETE", url: "/me", user: a });

    expect(await countsFor(bId)).toEqual(beforeB);
  });

  it("DELETE /me: 消したあとの同じ Cookie は、401", async () => {
    const user = await client.signUp("a");
    await client.call({ method: "DELETE", url: "/me", user });

    const res = await client.call({ method: "GET", url: "/lessons", user });

    expect(res.statusCode).toBe(401);
  });

  it("DELETE /me: Origin が違うと拒否され、アカウントは残る", async () => {
    const user = await client.signUp("a");
    const userId = await userIdOf(user);

    const res = await client.call({
      method: "DELETE",
      url: "/me",
      user,
      origin: "https://evil.example",
    });

    expect([400, 403]).toContain(res.statusCode);
    expect((await countsFor(userId)).users).toBe(1);
  });
});
