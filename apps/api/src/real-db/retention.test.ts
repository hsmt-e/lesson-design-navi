import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createPrismaClient } from "../db.js";
import { deleteExpired } from "../retention/delete-expired.js";
import { testDatabaseUrl, truncateAll } from "../test-support/test-db.js";

const NOW = new Date("2026-12-10T00:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const past = (days: number) => new Date(NOW.getTime() - days * DAY_MS);
const future = (days: number) => new Date(NOW.getTime() + days * DAY_MS);

const prisma = createPrismaClient(testDatabaseUrl());

async function makeUser(
  email: string,
  extra: { isDemo?: boolean; expiresAt?: Date } = {},
) {
  return prisma.user.create({
    data: { email, passwordHash: "hash", ...extra },
  });
}

async function makeLesson(userId: string, expiresAt: Date) {
  return prisma.lesson.create({
    data: {
      userId,
      sourceText: "テスト用の授業",
      schoolLevel: "MID",
      expiresAt,
      activities: { create: [{ position: 1, content: "活動", plannedMin: 5 }] },
    },
  });
}

async function makeSession(userId: string, id: string, expiresAt: Date) {
  return prisma.session.create({ data: { id, userId, expiresAt } });
}

beforeEach(async () => {
  await truncateAll(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("期限切れの削除(本物のDB)", () => {
  it("期限切れの授業だけが消える(活動も一緒に)。期限内の授業は残る", async () => {
    const user = await makeUser("a@example.com");
    await makeLesson(user.id, past(1));
    const keep = await makeLesson(user.id, future(1));

    const result = await deleteExpired(prisma, { now: NOW, dryRun: false });

    expect(result.lessons).toBe(1);
    const rest = await prisma.lesson.findMany({ where: { userId: user.id } });
    expect(rest.map((lesson) => lesson.id)).toEqual([keep.id]);
    expect(await prisma.activity.count()).toBe(1);
  });

  it("期限と同じ時刻の授業も消える(getOwnedLesson と同じ境目)", async () => {
    const user = await makeUser("a@example.com");
    await makeLesson(user.id, NOW);

    const result = await deleteExpired(prisma, { now: NOW, dryRun: false });

    expect(result.lessons).toBe(1);
    expect(await prisma.lesson.count()).toBe(0);
  });

  it("期限切れのセッションだけが消える。ユーザーは消えない", async () => {
    const user = await makeUser("a@example.com");
    await makeSession(user.id, "session-old", past(1));
    await makeSession(user.id, "session-new", future(1));

    const result = await deleteExpired(prisma, { now: NOW, dryRun: false });

    expect(result.sessions).toBe(1);
    const rest = await prisma.session.findMany();
    expect(rest.map((session) => session.id)).toEqual(["session-new"]);
    expect(await prisma.user.count()).toBe(1);
  });

  it("期限切れの使い捨てデモのアカウントは、授業・セッションごと消える", async () => {
    const demo = await makeUser("demo-old@example.com", {
      isDemo: true,
      expiresAt: past(1),
    });
    await makeLesson(demo.id, future(5));
    await makeSession(demo.id, "demo-session", future(5));

    const result = await deleteExpired(prisma, { now: NOW, dryRun: false });

    expect(result.demoUsers).toBe(1);
    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.lesson.count()).toBe(0);
    expect(await prisma.session.count()).toBe(0);
    expect(await prisma.activity.count()).toBe(0);
  });

  it("期限内の使い捨てデモと、通常のユーザーは、消えない(通常のユーザーに期限が付いていても)", async () => {
    await makeUser("demo-new@example.com", {
      isDemo: true,
      expiresAt: future(1),
    });
    await makeUser("normal@example.com", { expiresAt: past(1) });

    const result = await deleteExpired(prisma, { now: NOW, dryRun: false });

    expect(result.demoUsers).toBe(0);
    expect(await prisma.user.count()).toBe(2);
  });

  it("他のユーザーの、期限内のデータには、触れない", async () => {
    const a = await makeUser("a@example.com");
    const b = await makeUser("b@example.com");
    await makeLesson(a.id, past(2));
    await makeSession(a.id, "a-session", past(2));
    await makeLesson(b.id, future(2));
    await makeSession(b.id, "b-session", future(2));

    await deleteExpired(prisma, { now: NOW, dryRun: false });

    expect(await prisma.lesson.count({ where: { userId: b.id } })).toBe(1);
    expect(await prisma.session.count({ where: { userId: b.id } })).toBe(1);
    expect(await prisma.lesson.count({ where: { userId: a.id } })).toBe(0);
  });

  it("確認だけ(dryRun)では、件数を返して、何も消さない", async () => {
    const demo = await makeUser("demo-old@example.com", {
      isDemo: true,
      expiresAt: past(1),
    });
    await makeLesson(demo.id, past(1));
    await makeSession(demo.id, "old-session", past(1));

    const result = await deleteExpired(prisma, { now: NOW, dryRun: true });

    expect(result).toEqual({ lessons: 1, sessions: 1, demoUsers: 1 });
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.lesson.count()).toBe(1);
    expect(await prisma.session.count()).toBe(1);
  });

  it("何度実行しても同じ(2回目は0件)", async () => {
    const user = await makeUser("a@example.com");
    await makeLesson(user.id, past(1));
    await makeSession(user.id, "old-session", past(1));

    await deleteExpired(prisma, { now: NOW, dryRun: false });
    const second = await deleteExpired(prisma, { now: NOW, dryRun: false });

    expect(second).toEqual({ lessons: 0, sessions: 0, demoUsers: 0 });
  });

  it("期限なしの使い捨てデモ(期限が無い)は、消えない(対象外)", async () => {
    await makeUser("demo-no-limit@example.com", { isDemo: true });

    const result = await deleteExpired(prisma, { now: NOW, dryRun: false });

    expect(result.demoUsers).toBe(0);
    expect(await prisma.user.count()).toBe(1);
  });

  it("User と Lesson を指す外部キーは、すべて CASCADE(Activity を指すものは、CASCADE か SET NULL)", async () => {
    const rows = await prisma.$queryRaw<
      { child: string; parent: string; rule: string }[]
    >`
      SELECT conrelid::regclass::text AS child,
             confrelid::regclass::text AS parent,
             confdeltype::text AS rule
      FROM pg_constraint
      WHERE contype = 'f'
        AND confrelid IN ('"User"'::regclass, '"Lesson"'::regclass, '"Activity"'::regclass)`;
    expect(rows.length).toBeGreaterThan(0);
    const strict = rows.filter(
      (row) => row.parent !== '"Activity"' && row.rule !== "c",
    );
    const loose = rows.filter(
      (row) =>
        row.parent === '"Activity"' && row.rule !== "c" && row.rule !== "n",
    );
    expect({ strict, loose }).toEqual({ strict: [], loose: [] });
  });
});
