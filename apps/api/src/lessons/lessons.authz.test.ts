import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { PAPER_SIZE_VALUES, PROFILE_DEFAULTS } from "@lesson/shared";
import {
  createFakeLessonStore,
  createFakeProfileStore,
} from "../testing/fake-lesson-stores.js";
import {
  createLessonTestApp,
  DAY_MS,
  TEST_NOW,
} from "../testing/lesson-test-app.js";
import { LESSON_LIST_LIMIT, type LessonRecord } from "./stores.js";

const NOT_FOUND = { error: "not_found" };
const ORIGINAL_TEXT = "二次関数の授業";
const future = new Date(TEST_NOW.getTime() + 10 * DAY_MS);
const past = new Date(TEST_NOW.getTime() - 1000);
const NON_DEFAULT_PAPER =
  PAPER_SIZE_VALUES.find((v) => v !== PROFILE_DEFAULTS.paperSize) ?? "A4";
const asUser = (id: string) => ({ "x-test-user": id });

function lesson(over: Partial<LessonRecord> = {}): LessonRecord {
  return {
    id: "l-a1",
    userId: "user-a",
    sourceText: ORIGINAL_TEXT,
    unitName: null,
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
    studentContext: null,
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

describe("授業の認可 (2-8)", () => {
  it("持ち主は、自分の授業を取得できる", async () => {
    const { app } = await setup([lesson()]);
    const res = await app.inject({
      method: "GET",
      url: "/lessons/l-a1",
      headers: asUser("user-a"),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().lesson.id).toBe("l-a1");
  });

  it("持ち主は、自分の授業を変更できる", async () => {
    const { app, lessons } = await setup([lesson()]);
    const res = await app.inject({
      method: "PATCH",
      url: "/lessons/l-a1",
      headers: asUser("user-a"),
      payload: { sourceText: "書き換えた本文" },
    });
    expect(res.statusCode).toBe(200);
    expect(lessons.rows.get("l-a1")?.sourceText).toBe("書き換えた本文");
  });

  it("持ち主は、自分の授業を削除できる", async () => {
    const { app, lessons } = await setup([lesson()]);
    const res = await app.inject({
      method: "DELETE",
      url: "/lessons/l-a1",
      headers: asUser("user-a"),
    });
    expect(res.statusCode).toBe(204);
    expect(lessons.rows.has("l-a1")).toBe(false);
  });

  it.each(["GET", "PATCH", "DELETE"] as const)(
    "他人の授業は %s で404で、変わらず、消えない",
    async (method) => {
      const { app, lessons } = await setup([
        lesson({ id: "l-a1", userId: "user-a" }),
        lesson({ id: "l-b1", userId: "user-b" }),
      ]);
      for (const [actor, target] of [
        ["user-a", "l-b1"],
        ["user-b", "l-a1"],
      ] as const) {
        const res = await app.inject({
          method,
          url: `/lessons/${target}`,
          headers: asUser(actor),
          payload: method === "PATCH" ? { sourceText: "乗っ取り" } : undefined,
        });
        expect(res.statusCode).toBe(404);
        expect(res.json()).toEqual(NOT_FOUND);
      }
      expect(lessons.rows.get("l-a1")?.sourceText).toBe(ORIGINAL_TEXT);
      expect(lessons.rows.get("l-b1")?.sourceText).toBe(ORIGINAL_TEXT);
    },
  );

  it("一覧には、自分の授業だけが出る", async () => {
    const { app } = await setup([
      lesson({ id: "l-a1" }),
      lesson({ id: "l-b1", userId: "user-b" }),
    ]);
    const ids = async (user: string) => {
      const res = await app.inject({
        method: "GET",
        url: "/lessons",
        headers: asUser(user),
      });
      expect(res.statusCode).toBe(200);
      return res.json().lessons.map((l: { id: string }) => l.id);
    };
    expect(await ids("user-a")).toEqual(["l-a1"]);
    expect(await ids("user-b")).toEqual(["l-b1"]);
  });

  it("一覧は、新しい順に、最大100件まで", async () => {
    const total = LESSON_LIST_LIMIT + 1;
    const seed = Array.from({ length: total }, (_, i) =>
      lesson({
        id: `l-${i}`,
        createdAt: new Date(TEST_NOW.getTime() - (total - i) * 1000),
      }),
    );
    const { app } = await setup(seed);
    const res = await app.inject({
      method: "GET",
      url: "/lessons",
      headers: asUser("user-a"),
    });
    expect(res.statusCode).toBe(200);
    const ids = res.json().lessons.map((l: { id: string }) => l.id);
    expect(ids).toHaveLength(LESSON_LIST_LIMIT);
    expect(ids[0]).toBe(`l-${total - 1}`);
    expect(ids).not.toContain("l-0");
  });

  it("期限内の授業は、持ち主が取得できる", async () => {
    const { app } = await setup([
      lesson({ expiresAt: new Date(TEST_NOW.getTime() + 1000) }),
    ]);
    const res = await app.inject({
      method: "GET",
      url: "/lessons/l-a1",
      headers: asUser("user-a"),
    });
    expect(res.statusCode).toBe(200);
  });

  it.each(["GET", "PATCH", "DELETE"] as const)(
    "期限切れの授業は、持ち主でも %s で404で、消えない",
    async (method) => {
      const { app, lessons } = await setup([lesson({ expiresAt: past })]);
      const res = await app.inject({
        method,
        url: "/lessons/l-a1",
        headers: asUser("user-a"),
        payload:
          method === "PATCH" ? { sourceText: "期限切れの書き換え" } : undefined,
      });
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual(NOT_FOUND);
      expect(lessons.rows.get("l-a1")?.sourceText).toBe(ORIGINAL_TEXT);
    },
  );

  it("期限切れの授業は、一覧に出ない", async () => {
    const { app } = await setup([
      lesson({ id: "l-a1", expiresAt: past }),
      lesson({ id: "l-a2", expiresAt: future }),
    ]);
    const res = await app.inject({
      method: "GET",
      url: "/lessons",
      headers: asUser("user-a"),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().lessons.map((l: { id: string }) => l.id)).toEqual([
      "l-a2",
    ]);
  });

  it.each(["GET", "PATCH", "DELETE"] as const)(
    "存在しないIDと他人のIDは、%s で同じ404(本文も同じ)",
    async (method) => {
      const { app } = await setup([lesson({ id: "l-b1", userId: "user-b" })]);
      const send = (id: string) =>
        app.inject({
          method,
          url: `/lessons/${id}`,
          headers: asUser("user-a"),
          payload: method === "PATCH" ? { adjustDeep: 9 } : undefined,
        });
      const others = await send("l-b1");
      const missing = await send("no-such-id");
      expect(others.statusCode).toBe(404);
      expect(missing.statusCode).toBe(404);
      expect(others.json()).toEqual(NOT_FOUND);
      expect(missing.body).toBe(others.body);
    },
  );

  const PROTECTED: [string, string][] = [
    ["GET", "/lessons"],
    ["POST", "/lessons"],
    ["GET", "/lessons/l-a1"],
    ["PATCH", "/lessons/l-a1"],
    ["DELETE", "/lessons/l-a1"],
    ["GET", "/profile"],
    ["PUT", "/profile"],
  ];
  it.each(PROTECTED)(
    "未ログインは %s %s で401。ログインしていれば401ではない",
    async (method, url) => {
      const { app, lessons, profiles } = await setup([lesson()]);
      const payload = ["POST", "PATCH", "PUT"].includes(method)
        ? {}
        : undefined;
      const anon = await app.inject({ method: method as "GET", url, payload });
      expect(anon.statusCode).toBe(401);
      expect(anon.json()).toEqual({ error: "unauthenticated" });
      expect(lessons.rows.size).toBe(1);
      expect(profiles.rows.size).toBe(0);
      const authed = await app.inject({
        method: method as "GET",
        url,
        payload,
        headers: asUser("user-a"),
      });
      expect(authed.statusCode).not.toBe(401);
    },
  );

  it("プロファイルは、ログイン中のユーザーの行だけを、読み書きする", async () => {
    const { app, profiles } = await setup([]);
    const put = await app.inject({
      method: "PUT",
      url: "/profile",
      headers: asUser("user-a"),
      payload: { paperSize: NON_DEFAULT_PAPER },
    });
    expect(put.statusCode).toBe(200);
    const get = await app.inject({
      method: "GET",
      url: "/profile",
      headers: asUser("user-a"),
    });
    expect(get.statusCode).toBe(200);
    expect(get.json().profile.paperSize).toBe(NON_DEFAULT_PAPER);
    expect([...profiles.rows.keys()]).toEqual(["user-a"]);
  });

  it("他人のプロファイルは、読めず、変わらない", async () => {
    const { app, profiles } = await setup([]);
    await app.inject({
      method: "PUT",
      url: "/profile",
      headers: asUser("user-a"),
      payload: { paperSize: NON_DEFAULT_PAPER },
    });
    const bGet = await app.inject({
      method: "GET",
      url: "/profile",
      headers: asUser("user-b"),
    });
    expect(bGet.statusCode).toBe(200);
    expect(bGet.json().profile.paperSize).toBe(PROFILE_DEFAULTS.paperSize);
    const bPut = await app.inject({
      method: "PUT",
      url: "/profile",
      headers: asUser("user-b"),
      payload: { userId: "user-a", nameField: false },
    });
    expect(bPut.statusCode).toBe(200);
    expect(profiles.rows.get("user-a")?.paperSize).toBe(NON_DEFAULT_PAPER);
    expect(profiles.rows.get("user-a")?.nameField).toBe(true);
    expect(profiles.rows.get("user-b")?.nameField).toBe(false);
  });

  it("授業の本文に userId を入れても、使われない", async () => {
    const { app, lessons } = await setup([]);
    const res = await app.inject({
      method: "POST",
      url: "/lessons",
      headers: asUser("user-a"),
      payload: { userId: "user-b", sourceText: "本文", schoolLevel: "MID" },
    });
    expect(res.statusCode).toBe(201);
    expect(lessons.rows.get(res.json().lesson.id)?.userId).toBe("user-a");
    expect(res.json().lesson).not.toHaveProperty("userId");
    const bList = await app.inject({
      method: "GET",
      url: "/lessons",
      headers: asUser("user-b"),
    });
    expect(bList.json().lessons).toEqual([]);
  });

  it("PATCH で expiresAt・status・userId は、変えられない(延長もされない)", async () => {
    const { app, lessons } = await setup([lesson()]);
    const res = await app.inject({
      method: "PATCH",
      url: "/lessons/l-a1",
      headers: asUser("user-a"),
      payload: {
        status: "CONFIRMED",
        expiresAt: "2099-01-01T00:00:00.000Z",
        userId: "user-b",
      },
    });
    expect(res.statusCode).toBe(200);
    const row = lessons.rows.get("l-a1");
    expect(row?.status).toBe("DRAFT");
    expect(row?.userId).toBe("user-a");
    expect(row?.expiresAt.getTime()).toBe(future.getTime());
  });
});
