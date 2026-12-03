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
  idOf,
  listOf,
  makeClient,
  profileOf,
  lessonBody,
} from "../test-support/api.js";
import { makeRealApp } from "../test-support/real-app.js";
import {
  LESSON_STATUSES,
  PAPER_SIZES,
  PAPER_SIZE_DEFAULT,
  pickOther,
} from "../test-support/schema-values.js";
import { truncateAll } from "../test-support/test-db.js";

vi.setConfig({ testTimeout: 30_000 });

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

describe("本物のDB: 登録から授業まで", () => {
  it("登録→ログイン→授業作成→取得ができる", async () => {
    const a = await client.signUp("a");
    const me = await client.call({ method: "GET", url: "/auth/me", user: a });
    expect(me.statusCode).toBe(200);
    const id = await client.createLesson(a);
    const got = await client.call({
      method: "GET",
      url: `/lessons/${id}`,
      user: a,
    });
    expect(got.statusCode).toBe(200);
    expect(idOf(got.json())).toBe(id);
  });
});

describe("本物のDB: 授業の認可(持ち主はできる / 他人はできない)", () => {
  it("持ち主は、自分の授業を取得・変更・削除できる", async () => {
    const a = await client.signUp("a");
    const id = await client.createLesson(a);
    expect(
      (await client.call({ method: "GET", url: `/lessons/${id}`, user: a }))
        .statusCode,
    ).toBe(200);
    const patched = await client.call({
      method: "PATCH",
      url: `/lessons/${id}`,
      user: a,
      body: { unitName: "自分で変更" },
    });
    expect(patched.statusCode).toBe(200);
    expect(
      (await real.prisma.lesson.findUniqueOrThrow({ where: { id } })).unitName,
    ).toBe("自分で変更");
    const del = await client.call({
      method: "DELETE",
      url: `/lessons/${id}`,
      user: a,
    });
    expect(del.statusCode).toBeLessThan(300);
    expect(await real.prisma.lesson.count()).toBe(0);
  });

  it("他人の授業は、取得・変更・削除が404で、DBは変わらない。本文は、存在しないIDと同じ", async () => {
    const a = await client.signUp("a");
    const b = await client.signUp("b");
    const id = await client.createLesson(a, { unitName: "Aの単元" });
    const goneId = await client.createLesson(a);
    await client.call({ method: "DELETE", url: `/lessons/${goneId}`, user: a });
    const missing = await client.call({
      method: "GET",
      url: `/lessons/${goneId}`,
      user: b,
    });
    expect(missing.statusCode).toBe(404);
    const attempts = [
      { method: "GET", body: undefined },
      { method: "PATCH", body: { unitName: "Bが書き換え" } },
      { method: "DELETE", body: undefined },
    ] as const;
    for (const t of attempts) {
      const res = await client.call({
        method: t.method,
        url: `/lessons/${id}`,
        user: b,
        ...(t.body ? { body: t.body } : {}),
      });
      expect(res.statusCode, t.method).toBe(404);
      expect(res.body, t.method).toBe(missing.body);
    }
    const row = await real.prisma.lesson.findUniqueOrThrow({ where: { id } });
    expect(row.unitName).toBe("Aの単元");
  });

  it("一覧に、他人の授業は出ない(自分のは出る)", async () => {
    const a = await client.signUp("a");
    const b = await client.signUp("b");
    const idA = await client.createLesson(a);
    const idB = await client.createLesson(b);
    const listA = listOf(
      (await client.call({ method: "GET", url: "/lessons", user: a })).json(),
    ).map((l) => l.id);
    const listB = listOf(
      (await client.call({ method: "GET", url: "/lessons", user: b })).json(),
    ).map((l) => l.id);
    expect(listA).toEqual([idA]);
    expect(listB).toEqual([idB]);
  });

  it("本文の userId は使われず、PATCH では expiresAt と status は変わらない", async () => {
    const a = await client.signUp("a");
    const b = await client.signUp("b");
    const aRow = await real.prisma.user.findUniqueOrThrow({
      where: { email: a.email },
    });
    const bRow = await real.prisma.user.findUniqueOrThrow({
      where: { email: b.email },
    });
    const created = await client.call({
      method: "POST",
      url: "/lessons",
      user: a,
      body: lessonBody({ sourceText: "本文", userId: bRow.id }),
    });
    expect(created.statusCode).toBe(201);
    const id = idOf(created.json());
    const before = await real.prisma.lesson.findUniqueOrThrow({
      where: { id },
    });
    expect(before.userId).toBe(aRow.id);
    // status は、取りうる値の中の「いまと違う値」を送る(存在しない値だと、入力の検査で弾かれるだけで、守りを見ていない)
    const otherStatus = pickOther(LESSON_STATUSES, before.status, "GENERATING");
    await client.call({
      method: "PATCH",
      url: `/lessons/${id}`,
      user: a,
      body: { expiresAt: "2099-01-01T00:00:00.000Z", status: otherStatus },
    });
    const after = await real.prisma.lesson.findUniqueOrThrow({ where: { id } });
    expect(after.expiresAt.getTime()).toBe(before.expiresAt.getTime());
    expect(after.status).toBe(before.status);
  });

  it("プロファイルは、本人の行だけ。他人には見えず、他人の変更も受けない", async () => {
    const a = await client.signUp("a");
    const b = await client.signUp("b");
    const changed = pickOther(PAPER_SIZES, PAPER_SIZE_DEFAULT);
    const putA = await client.call({
      method: "PUT",
      url: "/profile",
      user: a,
      body: { paperSize: changed },
    });
    expect(putA.statusCode).toBe(200);
    const aView = await client.call({
      method: "GET",
      url: "/profile",
      user: a,
    });
    expect(profileOf(aView.json())["paperSize"]).toBe(changed);
    const bView = await client.call({
      method: "GET",
      url: "/profile",
      user: b,
    });
    expect(bView.statusCode).toBe(200);
    expect(profileOf(bView.json())["paperSize"]).toBe(PAPER_SIZE_DEFAULT);
    expect(await real.prisma.classroomProfile.count()).toBe(1); // B の GET は、行を作らない
    const putB = await client.call({
      method: "PUT",
      url: "/profile",
      user: b,
      body: { nameField: false },
    });
    expect(putB.statusCode).toBe(200);
    const aAfter = profileOf(
      (await client.call({ method: "GET", url: "/profile", user: a })).json(),
    );
    expect(aAfter["paperSize"]).toBe(changed);
    expect(aAfter["nameField"]).toBe(true);
    expect(await real.prisma.classroomProfile.count()).toBe(2);
  });
});

describe("本物のアプリ: Origin", () => {
  it("ログイン済みでも、Origin なしの POST・PATCH・DELETE は403(授業は作られず、消えない)", async () => {
    const a = await client.signUp("a");
    const id = await client.createLesson(a);
    const post = await client.call({
      method: "POST",
      url: "/lessons",
      user: a,
      origin: null,
      body: { sourceText: "x" },
    });
    const patch = await client.call({
      method: "PATCH",
      url: `/lessons/${id}`,
      user: a,
      origin: null,
      body: { unitName: "x" },
    });
    const del = await client.call({
      method: "DELETE",
      url: `/lessons/${id}`,
      user: a,
      origin: null,
    });
    expect([post.statusCode, patch.statusCode, del.statusCode]).toEqual([
      403, 403, 403,
    ]);
    expect(await real.prisma.lesson.count()).toBe(1);
  });
});
