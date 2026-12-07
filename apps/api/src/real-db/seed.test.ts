import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createPrismaClient } from "../db.js";
import {
  DEMO_ACTIVITIES,
  DEMO_EMAIL,
  DEMO_LESSON_TTL_DAYS,
} from "../seed/demo-data.js";
import { runSeed } from "../seed/run-seed.js";
import { testDatabaseUrl } from "../test-support/test-db.js";

const OTHER_EMAIL = "seed-test-other@example.com";
const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-01T00:00:00.000Z");

const prisma = createPrismaClient(testDatabaseUrl());

async function removeSeedUsers(): Promise<void> {
  await prisma.user.deleteMany({
    where: { email: { in: [DEMO_EMAIL, OTHER_EMAIL] } },
  });
}

async function findDemoUser() {
  return prisma.user.findUniqueOrThrow({ where: { email: DEMO_EMAIL } });
}

beforeEach(removeSeedUsers);

afterAll(async () => {
  await removeSeedUsers();
  await prisma.$disconnect();
});

describe("シード(本物のDB)", () => {
  it("ユーザー1人・授業1件・活動が、決めた件数だけできる", async () => {
    await runSeed(prisma, { passwordHash: "dummy-hash", now: NOW });

    const user = await findDemoUser();
    expect(user.passwordHash).toBe("dummy-hash");
    const lessons = await prisma.lesson.findMany({
      where: { userId: user.id },
      include: { activities: { orderBy: { position: "asc" } } },
    });
    expect(lessons).toHaveLength(1);
    const lesson = lessons[0];
    if (!lesson) throw new Error("授業が作られていない");
    expect(lesson.expiresAt.getTime()).toBe(
      NOW.getTime() + DEMO_LESSON_TTL_DAYS * DAY_MS,
    );
    expect(lesson.activities.map((a) => a.position)).toEqual(
      DEMO_ACTIVITIES.map((a) => a.position),
    );
  });

  it("何度実行しても、ユーザー1人・授業1件のまま。期限とパスワードは、新しくなる", async () => {
    await runSeed(prisma, { passwordHash: "hash-1", now: NOW });
    const later = new Date(NOW.getTime() + 10 * DAY_MS);
    await runSeed(prisma, { passwordHash: "hash-2", now: later });

    expect(await prisma.user.count({ where: { email: DEMO_EMAIL } })).toBe(1);
    const user = await findDemoUser();
    expect(user.passwordHash).toBe("hash-2");
    expect(await prisma.lesson.count({ where: { userId: user.id } })).toBe(1);
    expect(
      await prisma.activity.count({ where: { lesson: { userId: user.id } } }),
    ).toBe(DEMO_ACTIVITIES.length);
    const lesson = await prisma.lesson.findFirstOrThrow({
      where: { userId: user.id },
    });
    expect(lesson.expiresAt.getTime()).toBe(
      later.getTime() + DEMO_LESSON_TTL_DAYS * DAY_MS,
    );
  });

  it("デモ用ユーザーの授業は、実行のたびに作り直す(増やした授業は消える)", async () => {
    await runSeed(prisma, { passwordHash: "hash-1", now: NOW });
    const user = await findDemoUser();
    await prisma.lesson.create({
      data: {
        userId: user.id,
        sourceText: "あとから増やした授業",
        schoolLevel: "MID",
        expiresAt: new Date(NOW.getTime() + DAY_MS),
      },
    });
    expect(await prisma.lesson.count({ where: { userId: user.id } })).toBe(2);

    await runSeed(prisma, { passwordHash: "hash-1", now: NOW });
    expect(await prisma.lesson.count({ where: { userId: user.id } })).toBe(1);
  });

  it("他のユーザーのデータには、触れない", async () => {
    const other = await prisma.user.create({
      data: { email: OTHER_EMAIL, passwordHash: "other-hash" },
    });
    await prisma.lesson.create({
      data: {
        userId: other.id,
        sourceText: "別の人の授業",
        schoolLevel: "MID",
        expiresAt: new Date(NOW.getTime() + DAY_MS),
      },
    });

    await runSeed(prisma, { passwordHash: "hash-1", now: NOW });

    expect(await prisma.user.count({ where: { email: OTHER_EMAIL } })).toBe(1);
    expect(await prisma.lesson.count({ where: { userId: other.id } })).toBe(1);
  });

  it("授業と活動を指す外部キーは、すべて、消しても止まらない(CASCADE か SET NULL)", async () => {
    const rows = await prisma.$queryRaw<
      { child: string; parent: string; rule: string }[]
    >`
      SELECT conrelid::regclass::text AS child,
             confrelid::regclass::text AS parent,
             confdeltype::text AS rule
      FROM pg_constraint
      WHERE contype = 'f'
        AND confrelid IN ('"Lesson"'::regclass, '"Activity"'::regclass)`;
    expect(rows.length).toBeGreaterThan(0);
    const blocking = rows.filter((row) => row.rule !== "c" && row.rule !== "n");
    expect(blocking).toEqual([]);
  });

  it("利用条件への同意は、入れない。すでにある同意は、消さない", async () => {
    await runSeed(prisma, { passwordHash: "hash-1", now: NOW });
    const first = await findDemoUser();
    expect(first.termsAcceptedAt).toBeNull();
    expect(first.termsVersion).toBeNull();

    await prisma.user.update({
      where: { id: first.id },
      data: { termsAcceptedAt: NOW, termsVersion: "test-version" },
    });
    await runSeed(prisma, { passwordHash: "hash-1", now: NOW });
    const second = await findDemoUser();
    expect(second.termsVersion).toBe("test-version");
    expect(second.termsAcceptedAt?.getTime()).toBe(NOW.getTime());
  });
});
