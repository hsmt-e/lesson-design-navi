import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import {
  createFakeLessonStore,
  createFakeProfileStore,
} from "../testing/fake-lesson-stores.js";
import {
  createLessonTestApp,
  DAY_MS,
  TEST_NOW,
} from "../testing/lesson-test-app.js";
import type { LessonRecord } from "./stores.js";

// 遡及レビュー2-19(指摘1・6)で足した、境界のテスト。偽の窓口を使う(DBは要らない)。
const asUser = (id: string) => ({ "x-test-user": id });
const future = new Date(TEST_NOW.getTime() + 10 * DAY_MS);

function lesson(over: Partial<LessonRecord> = {}): LessonRecord {
  return {
    id: "l-a1",
    userId: "user-a",
    unitName: "二次関数の授業",
    theme: null,
    schoolLevel: "MID",
    adjustSubjective: 0,
    adjustDialogic: 0,
    adjustDeep: 0,
    focusPerspectives: [],
    durationMin: 50,
    practiceSettings: {},
    status: "DRAFT",
    lessonStyle: "HANDOUT",
    presentation: "BOARD_ONLY",
    device: null,
    deviceNote: null,
    advancedTask: null,
    minimumLine: null,
    expiresAt: future,
    createdAt: new Date(TEST_NOW.getTime() - DAY_MS),
    updatedAt: new Date(TEST_NOW.getTime() - DAY_MS),
    ...over,
  };
}

const apps: FastifyInstance[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
});

async function setup(seed: LessonRecord[]) {
  const lessons = createFakeLessonStore(seed);
  const profiles = createFakeProfileStore();
  const app = await createLessonTestApp({
    lessonStore: lessons.store,
    profileStore: profiles.store,
  });
  apps.push(app);
  return { app, lessons, profiles };
}

describe("入力の境界(遡及レビュー2-19)", () => {
  it("PATCH で schoolLevel: null は400で、授業は変わらない", async () => {
    const { app, lessons } = await setup([lesson()]);
    const res = await app.inject({
      method: "PATCH",
      url: "/lessons/l-a1",
      headers: asUser("user-a"),
      payload: { schoolLevel: null },
    });
    expect(res.statusCode).toBe(400);
    expect(lessons.rows.get("l-a1")?.schoolLevel).toBe("MID");
  });

  it.each([
    [0, 400],
    [1, 200],
    [300, 200],
    [301, 400],
  ] as const)("PUT /profile の answerHeightSmall %i は %i", async (value, status) => {
    const { app } = await setup([]);
    const res = await app.inject({
      method: "PUT",
      url: "/profile",
      headers: asUser("user-a"),
      payload: { answerHeightSmall: value },
    });
    expect(res.statusCode).toBe(status);
  });
});

describe("期限の境目: 取得(遡及レビュー2-19)", () => {
  it.each([
    [0, 404],
    [1, 200],
  ] as const)("期限が今の %i ミリ秒後の授業は、GET で %i", async (ms, status) => {
    const { app } = await setup([
      lesson({ expiresAt: new Date(TEST_NOW.getTime() + ms) }),
    ]);
    const res = await app.inject({
      method: "GET",
      url: "/lessons/l-a1",
      headers: asUser("user-a"),
    });
    expect(res.statusCode).toBe(status);
  });
});

describe("期限の境目: 一覧(遡及レビュー2-19)", () => {
  it("期限がちょうど今の授業は、一覧に出ない。1ミリ秒後なら出る", async () => {
    const { app } = await setup([
      lesson({ id: "l-now", expiresAt: new Date(TEST_NOW.getTime()) }),
      lesson({ id: "l-next", expiresAt: new Date(TEST_NOW.getTime() + 1) }),
    ]);
    const res = await app.inject({
      method: "GET",
      url: "/lessons",
      headers: asUser("user-a"),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().lessons.map((l: { id: string }) => l.id)).toEqual([
      "l-next",
    ]);
  });
});
