import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import {
  DEVICE_VALUES,
  LESSON_STYLE_VALUES,
  PERSPECTIVE_VALUES,
  PRESENTATION_VALUES,
  PROFILE_DEFAULTS,
} from "@lesson/shared";
import {
  createFakeLessonStore,
  createFakeProfileStore,
} from "../testing/fake-lesson-stores.js";
import {
  createLessonTestApp,
  DAY_MS,
  TEST_NOW,
} from "../testing/lesson-test-app.js";

// 本文の項目を、わざと送る(消さない)
const NO_BODY_MARKER = "T216-NOBODY-MARKER";

const INVALID = { error: "invalid_input" };
const BODY = { schoolLevel: "MID" };
const asUser = (id: string) => ({ "x-test-user": id });

function other<T extends string>(values: readonly T[], current: T): T {
  const v = values.find((x) => x !== current);
  if (!v) throw new Error("no other enum value");
  return v;
}
const OTHER_STYLE = other(LESSON_STYLE_VALUES, PROFILE_DEFAULTS.lessonStyle);
const OTHER_PRESENTATION = other(
  PRESENTATION_VALUES,
  PROFILE_DEFAULTS.presentation,
);

const apps: FastifyInstance[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
});

async function setup() {
  const lessons = createFakeLessonStore();
  const profiles = createFakeProfileStore();
  const app = await createLessonTestApp({
    lessonStore: lessons.store,
    profileStore: profiles.store,
  });
  apps.push(app);
  return { app, lessons, profiles };
}
const post = (app: FastifyInstance, payload: unknown, user = "user-a") =>
  app.inject({
    method: "POST",
    url: "/lessons",
    headers: asUser(user),
    payload: payload as object,
  });
const patch = (app: FastifyInstance, id: string, payload: unknown) =>
  app.inject({
    method: "PATCH",
    url: `/lessons/${id}`,
    headers: asUser("user-a"),
    payload: payload as object,
  });

describe("授業の作成と入力の検査 (2-8)", () => {
  it("作成でき、expiresAt が30日後になる", async () => {
    const { app, lessons } = await setup();
    const res = await post(app, BODY);
    expect(res.statusCode).toBe(201);
    const expected = TEST_NOW.getTime() + 30 * DAY_MS;
    expect(new Date(res.json().lesson.expiresAt).getTime()).toBe(expected);
    expect(lessons.rows.get(res.json().lesson.id)?.expiresAt.getTime()).toBe(
      expected,
    );
    expect(res.json().lesson.status).toBe("DRAFT");
  });

  it("lessonStyle と presentation が省略されたら、プロファイルの値が写る", async () => {
    const { app } = await setup();
    await app.inject({
      method: "PUT",
      url: "/profile",
      headers: asUser("user-a"),
      payload: { lessonStyle: OTHER_STYLE, presentation: OTHER_PRESENTATION },
    });
    const res = await post(app, BODY);
    expect(res.statusCode).toBe(201);
    expect(res.json().lesson.lessonStyle).toBe(OTHER_STYLE);
    expect(res.json().lesson.presentation).toBe(OTHER_PRESENTATION);
  });

  it("省略され、プロファイルも無いときは、初期値になる", async () => {
    const { app } = await setup();
    const res = await post(app, BODY, "user-b");
    expect(res.json().lesson.lessonStyle).toBe(PROFILE_DEFAULTS.lessonStyle);
    expect(res.json().lesson.presentation).toBe(PROFILE_DEFAULTS.presentation);
  });

  it("授業で指定した値は、プロファイルより優先される", async () => {
    const { app } = await setup();
    await app.inject({
      method: "PUT",
      url: "/profile",
      headers: asUser("user-a"),
      payload: { lessonStyle: OTHER_STYLE },
    });
    const res = await post(app, {
      ...BODY,
      lessonStyle: PROFILE_DEFAULTS.lessonStyle,
    });
    expect(res.json().lesson.lessonStyle).toBe(PROFILE_DEFAULTS.lessonStyle);
  });

  it.each(["adjustSubjective", "adjustDialogic", "adjustDeep"] as const)(
    "%s が範囲外(-2, 2)なら400",
    async (key) => {
      const { app } = await setup();
      expect((await post(app, { ...BODY, [key]: -2 })).statusCode).toBe(400);
      expect((await post(app, { ...BODY, [key]: 2 })).statusCode).toBe(400);
    },
  );

  it("3観点が範囲内(-1, 0, 1)なら201", async () => {
    const { app } = await setup();
    const res = await post(app, {
      ...BODY,
      adjustSubjective: -1,
      adjustDialogic: 0,
      adjustDeep: 1,
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().lesson.adjustSubjective).toBe(-1);
    expect(res.json().lesson.adjustDeep).toBe(1);
  });

  it.each(["lessonStyle", "presentation"] as const)(
    "%s の不正な値は400",
    async (key) => {
      const { app } = await setup();
      expect((await post(app, { ...BODY, [key]: "NOPE" })).statusCode).toBe(
        400,
      );
    },
  );

  it("400の本文は invalid_input だけで、何も保存されない", async () => {
    const { app, lessons } = await setup();
    const res = await post(app, { ...BODY, durationMin: 0 });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual(INVALID);
    const noBody = await app.inject({
      method: "POST",
      url: "/lessons",
      headers: asUser("user-a"),
    });
    expect(noBody.statusCode).toBe(400);
    expect(lessons.rows.size).toBe(0);
  });

  it("持ち主でも、PATCH で範囲外の値は400で、変わらない", async () => {
    const { app, lessons } = await setup();
    const id = (await post(app, BODY)).json().lesson.id as string;
    const bad = await patch(app, id, { adjustDeep: 2 });
    expect(bad.statusCode).toBe(400);
    expect(bad.json()).toEqual(INVALID);
    expect(lessons.rows.get(id)?.adjustDeep).toBe(0);
  });

  it("空にできる欄は、PATCH で null を送ると空になる", async () => {
    const { app, lessons } = await setup();
    const id = (
      await post(app, {
        ...BODY,
        unitName: "単元",
        device: DEVICE_VALUES[0],
        deviceNote: "メモ",
        advancedTask: "発展",
        minimumLine: "最低ライン",
      })
    ).json().lesson.id as string;
    const res = await patch(app, id, {
      unitName: null,
      device: null,
      deviceNote: null,
      advancedTask: null,
      minimumLine: null,
    });
    expect(res.statusCode).toBe(200);
    const row = lessons.rows.get(id);
    expect([
      row?.unitName,
      row?.device,
      row?.deviceNote,
      row?.advancedTask,
      row?.minimumLine,
    ]).toEqual([null, null, null, null, null]);
  });

  it("本文の項目を送っても、使われず、保存されず、返らない(POST・一覧・詳細)", async () => {
    const { app, lessons } = await setup();
    const res = await post(app, {
      ...BODY,
      sourceText: `本文 ${NO_BODY_MARKER}`,
      studentContext: `実情 ${NO_BODY_MARKER}`,
    });
    expect(res.statusCode).toBe(201);
    expect(res.body).not.toContain(NO_BODY_MARKER);
    const id = res.json().lesson.id as string;
    expect(id).toBeTruthy();
    for (const url of [`/lessons/${id}`, "/lessons"]) {
      const got = await app.inject({
        method: "GET",
        url,
        headers: asUser("user-a"),
      });
      expect(got.statusCode).toBe(200);
      expect(got.body).toContain(id);
      expect(got.body).not.toContain(NO_BODY_MARKER);
    }
    expect(lessons.rows.size).toBeGreaterThan(0);
    expect(JSON.stringify([...lessons.rows.values()])).not.toContain(
      NO_BODY_MARKER,
    );
  });

  it("本文の項目をPATCHで送っても、使われず、保存されず、返らない", async () => {
    const { app, lessons } = await setup();
    const first = await post(app, { ...BODY });
    const id = first.json().lesson.id as string;
    const res = await patch(app, id, {
      unitName: "更新後",
      sourceText: `本文 ${NO_BODY_MARKER}`,
      studentContext: `実情 ${NO_BODY_MARKER}`,
    });
    expect(res.statusCode).toBe(200);
    expect(lessons.rows.get(id)?.unitName).toBe("更新後");
    expect(res.body).not.toContain(NO_BODY_MARKER);
    expect(lessons.rows.size).toBeGreaterThan(0);
    expect(JSON.stringify([...lessons.rows.values()])).not.toContain(
      NO_BODY_MARKER,
    );
  });

  it("重点の観点は0〜2個(空は、おまかせ)。3個は400", async () => {
    const { app } = await setup();
    expect(
      (await post(app, { ...BODY, focusPerspectives: [] })).statusCode,
    ).toBe(201);
    const three = [...PERSPECTIVE_VALUES, ...PERSPECTIVE_VALUES].slice(0, 3);
    expect(
      (await post(app, { ...BODY, focusPerspectives: three })).statusCode,
    ).toBe(400);
  });

  it("重点の観点は、PATCH で、おまかせ(空)に戻せる", async () => {
    const { app, lessons } = await setup();
    const id = (
      await post(app, { ...BODY, focusPerspectives: [PERSPECTIVE_VALUES[0]] })
    ).json().lesson.id as string;
    expect(lessons.rows.get(id)?.focusPerspectives).toHaveLength(1);
    const res = await patch(app, id, { focusPerspectives: [] });
    expect(res.statusCode).toBe(200);
    expect(lessons.rows.get(id)?.focusPerspectives).toEqual([]);
  });
});

// 遡及レビュー2-19: 上限の境界。数字は、定数を共有せず、直接書く
it.each([["unitName", 100], ["deviceNote", 100], ["advancedTask", 500], ["minimumLine", 500]] as const)(
  "%s は %i 文字まで(1文字超えると400)",
  async (key, max) => {
    const { app } = await setup();
    expect((await post(app, { ...BODY, [key]: "あ".repeat(max) })).statusCode).toBe(201);
    expect((await post(app, { ...BODY, [key]: "あ".repeat(max + 1) })).statusCode).toBe(400);
  },
);

it.each([[1, 201], [180, 201], [0, 400], [181, 400]] as const)(
  "durationMin %i は %i",
  async (value, status) => {
    const { app } = await setup();
    expect((await post(app, { ...BODY, durationMin: value })).statusCode).toBe(status);
  },
);

// 遡及レビュー2-19: practiceSettings は JSON の長さ 2000 まで
it.each([[2000, 201], [2001, 400]] as const)(
  "practiceSettings は JSON で %i 文字のとき %i",
  async (len, status) => {
    const { app } = await setup();
    const practiceSettings = { k: "あ".repeat(len - JSON.stringify({ k: "" }).length) };
    expect((await post(app, { ...BODY, practiceSettings })).statusCode).toBe(status);
  },
);
