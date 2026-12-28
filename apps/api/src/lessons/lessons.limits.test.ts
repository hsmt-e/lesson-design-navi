import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import {
  createFakeLessonStore,
  createFakeProfileStore,
} from "../testing/fake-lesson-stores.js";
import { createLessonTestApp } from "../testing/lesson-test-app.js";

// 遡及レビュー2-19(指摘1): 決めた上限の境界。数字は、定数を共有せず、直接書く。
const asUser = (id: string) => ({ "x-test-user": id });
const BODY = { unitName: "単元", schoolLevel: "MID" };

const apps: FastifyInstance[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
});

async function setup() {
  const lessons = createFakeLessonStore([]);
  const profiles = createFakeProfileStore();
  const app = await createLessonTestApp({
    lessonStore: lessons.store,
    profileStore: profiles.store,
  });
  apps.push(app);
  return { app, lessons };
}
const post = (app: FastifyInstance, payload: Record<string, unknown>) =>
  app.inject({
    method: "POST",
    url: "/lessons",
    headers: asUser("user-a"),
    payload,
  });

describe("入力の上限の境界(遡及レビュー2-19)", () => {
  it.each([
    ["unitName", 100],
    ["theme", 30],
    ["deviceNote", 100],
    ["advancedTask", 500],
    ["minimumLine", 500],
  ] as const)("%s は %i 文字まで(1文字超えると400)", async (key, max) => {
    const { app, lessons } = await setup();
    expect(
      (
        await post(app, {
          ...BODY,
          ...((key as string) === "deviceNote" ? { device: "OTHER" } : {}),
          [key]: "あ".repeat(max),
        })
      ).statusCode,
    ).toBe(201);
    const before = lessons.rows.size;
    expect(
      (
        await post(app, {
          ...BODY,
          ...((key as string) === "deviceNote" ? { device: "OTHER" } : {}),
          [key]: "あ".repeat(max + 1),
        })
      ).statusCode,
    ).toBe(400);
    expect(lessons.rows.size).toBe(before);
  });

  it.each([
    [1, 201],
    [180, 201],
    [0, 400],
    [181, 400],
  ] as const)("durationMin %i は %i", async (value, status) => {
    const { app } = await setup();
    expect((await post(app, { ...BODY, durationMin: value })).statusCode).toBe(
      status,
    );
  });

  it.each([
    [{}, 201],
    [{ memo: "本文" }, 400],
  ] as const)("practiceSettings が %o のとき %i", async (value, status) => {
    const { app } = await setup();
    expect(
      (await post(app, { ...BODY, practiceSettings: value })).statusCode,
    ).toBe(status);
  });
});
