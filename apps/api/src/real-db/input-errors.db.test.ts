// 遡及レビュー 2-21: 入力の検査・エラーの形・既定値の照合
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeRealApp } from "../test-support/real-app.js";
import { idOf, lessonBody, makeClient } from "../test-support/api.js";

let real: Awaited<ReturnType<typeof makeRealApp>>;
let client: ReturnType<typeof makeClient>;

beforeAll(async () => {
  real = await makeRealApp();
  client = makeClient(real.app, real.origin);
});
afterAll(async () => {
  await real.close();
});

describe("本物のDB: 入力とエラーの形(遡及レビュー2-21)", () => {
  it.each(["unitName", "theme", "deviceNote", "advancedTask", "minimumLine"])(
    "%s の NUL 文字は 400",
    async (key) => {
      const user = await client.signUp("nul");
      const res = await client.call({
        method: "POST",
        url: "/lessons",
        user,
        body: lessonBody({ [key]: "a\u0000b" }),
      });
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual({ error: "invalid_input" });
    },
  );

  it.each([
    { content: "a\u0000b", plannedMin: 5 },
    { content: "a", plannedMin: 5, boardPoint: "a\u0000b" },
  ])("活動の NUL 文字は 400: %o", async (body) => {
    const user = await client.signUp("nul-act");
    const id = await client.createLesson(user);
    const res = await client.call({
      method: "POST",
      url: `/lessons/${id}/activities`,
      user,
      body,
    });
    expect(res.statusCode).toBe(400);
  });

  it.each(["/lessons/%00", "/nothing?x=secret"])(
    "%s は 404 not_found",
    async (url) => {
      const user = await client.signUp("notfound");
      const res = await client.call({ method: "GET", url, user });
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual({ error: "not_found" });
    },
  );

  it("最小の本文で作った授業は、DB の既定値の行と同じになる", async () => {
    const user = await client.signUp("defaults");
    const res = await client.call({
      method: "POST",
      url: "/lessons",
      user,
      body: lessonBody(),
    });
    const viaApi = await real.prisma.lesson.findUniqueOrThrow({
      where: { id: idOf(res.json()) },
    });
    const viaDb = await real.prisma.lesson.create({
      data: {
        userId: viaApi.userId,
        schoolLevel: viaApi.schoolLevel,
        expiresAt: viaApi.expiresAt,
      },
    });
    const columns = (row: typeof viaApi) => ({
      ...row,
      id: null,
      createdAt: null,
      updatedAt: null,
    });
    expect(columns(viaApi)).toEqual(columns(viaDb));
  });
});
