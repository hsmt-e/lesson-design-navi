import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { createPrismaLessonStores } from "../lessons/prisma-stores.js";
import { makeClient, type TestUser } from "../test-support/api.js";
import { makeRealApp } from "../test-support/real-app.js";
import { SCHOOL_LEVELS } from "../test-support/schema-values.js";
import { truncateAll } from "../test-support/test-db.js";

vi.setConfig({ testTimeout: 30_000 });

/** 活動の位置の起点(シードに合わせる。D-14) */
const FIRST = 1;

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

const NOT_FOUND = { error: "not_found" };
const INVALID = { error: "invalid_input" };
const REFUSED = { error: "terms_agreement_required" };
const LIMIT = { error: "activity_limit_reached" };

type Res = Awaited<ReturnType<ReturnType<typeof makeClient>["call"]>>;
type Act = {
  id: string;
  position: number;
  content: string;
  plannedMin: number;
  boardPoint: string | null;
  editedByTeacher: boolean;
};
type Ctx = { lessonId: string; id0: string; id1: string };

const actOf = (res: Res): Act => (res.json() as { activity: Act }).activity;
const actsOf = (res: Res): Act[] =>
  (res.json() as { activities: Act[] }).activities;
const idsOfRes = (res: Res): string[] => actsOf(res).map((x) => x.id);

const act = (over: Record<string, unknown> = {}) => ({
  content: "活動",
  plannedMin: 5,
  ...over,
});
const orderBody = (activityIds: string[]) => ({ activityIds });

const post = (user: TestUser | null, lessonId: string, body: unknown = act()) =>
  client.call({
    method: "POST",
    url: `/lessons/${lessonId}/activities`,
    user,
    body,
  });
const list = (user: TestUser | null, lessonId: string) =>
  client.call({
    method: "GET",
    url: `/lessons/${lessonId}/activities`,
    user,
  });
const patch = (user: TestUser | null, id: string, body: unknown) =>
  client.call({ method: "PATCH", url: `/activities/${id}`, user, body });
const del = (user: TestUser | null, id: string) =>
  client.call({ method: "DELETE", url: `/activities/${id}`, user });
const order = (user: TestUser | null, lessonId: string, body: unknown) =>
  client.call({
    method: "PUT",
    url: `/lessons/${lessonId}/activities/order`,
    user,
    body,
  });

async function seed(lessonId: string, n: number): Promise<string[]> {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = await real.prisma.activity.create({
      data: {
        lessonId,
        position: FIRST + i,
        content: `活動${i}`,
        plannedMin: 5,
      },
    });
    out.push(a.id);
  }
  return out;
}

/** 持ち主の a と、活動2つ(id0, id1)がある授業 */
async function setup() {
  const a = await client.signUp("a");
  const lessonId = await client.createLesson(a);
  const [id0, id1] = await seed(lessonId, 2);
  if (!id0 || !id1) throw new Error("活動を作れませんでした");
  return { a, lessonId, id0, id1 };
}

const snapshot = () =>
  real.prisma.activity.findMany({
    orderBy: [{ lessonId: "asc" }, { position: "asc" }],
    select: {
      id: true,
      lessonId: true,
      position: true,
      content: true,
      plannedMin: true,
      boardPoint: true,
    },
  });

const expire = (lessonId: string) =>
  real.prisma.lesson.update({
    where: { id: lessonId },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
const statusOf = async (lessonId: string) =>
  (await real.prisma.lesson.findUniqueOrThrow({ where: { id: lessonId } }))
    .status;
const userIdOf = async (user: TestUser) =>
  (await real.prisma.user.findUniqueOrThrow({ where: { email: user.email } }))
    .id;
const setVersion = (user: TestUser, termsVersion: string | null) =>
  real.prisma.user.update({
    where: { email: user.email },
    data: { termsVersion },
  });

const fiveOps = async (user: TestUser | null, c: Ctx) => [
  await post(user, c.lessonId),
  await list(user, c.lessonId),
  await patch(user, c.id0, { content: "書き換え" }),
  await del(user, c.id0),
  await order(user, c.lessonId, orderBody([c.id1, c.id0])),
];
const badBodyOps = async (user: TestUser | null, c: Ctx) => [
  await post(user, c.lessonId, { content: "" }),
  await patch(user, c.id0, { plannedMin: 0 }),
  await order(user, c.lessonId, {}),
];

describe("活動のAPI: 持ち主 (2-13)", () => {
  it("持ち主は、追加・取得・更新・並べ替え・削除ができる", async () => {
    const a = await client.signUp("a");
    const lessonId = await client.createLesson(a);

    const c1 = await post(
      a,
      lessonId,
      act({ content: "導入", boardPoint: "要点" }),
    );
    expect(c1.statusCode).toBe(201);
    expect(actOf(c1)).toMatchObject({
      content: "導入",
      plannedMin: 5,
      boardPoint: "要点",
      position: FIRST,
    });
    const c2 = await post(a, lessonId, act({ content: "演習" }));
    expect(c2.statusCode).toBe(201);
    expect(actOf(c2).position).toBe(FIRST + 1);
    const first = actOf(c1).id;
    const second = actOf(c2).id;

    const listed = await list(a, lessonId);
    expect(listed.statusCode).toBe(200);
    expect(idsOfRes(listed)).toEqual([first, second]);

    const p = await patch(a, first, {
      content: "導入(改)",
      plannedMin: 10,
      boardPoint: null,
    });
    expect(p.statusCode).toBe(200);
    expect(actOf(p)).toMatchObject({
      content: "導入(改)",
      plannedMin: 10,
      boardPoint: null,
    });

    const o = await order(a, lessonId, orderBody([second, first]));
    expect(o.statusCode).toBe(200);
    expect(idsOfRes(o)).toEqual([second, first]);

    const d = await del(a, first);
    expect(d.statusCode).toBe(204);
    expect((await snapshot()).map((r) => r.id)).toEqual([second]);
  });

  it("本文の position・lessonId・editedByTeacher は使われず、位置は、サーバーが決める", async () => {
    const { a, lessonId } = await setup();
    const res = await post(
      a,
      lessonId,
      act({ position: 99, lessonId: "x", editedByTeacher: true }),
    );
    expect(res.statusCode).toBe(201);
    expect(actOf(res).position).toBe(FIRST + 2);
    const row = await real.prisma.activity.findUniqueOrThrow({
      where: { id: actOf(res).id },
    });
    expect(row.lessonId).toBe(lessonId);
    expect(row.editedByTeacher).toBe(false);
  });
});

describe("活動のAPI: 認可・期限 (2-13)", () => {
  it("他人の授業・活動は、5つの操作すべてで404で、DBは変わらない", async () => {
    const c = await setup();
    const b = await client.signUp("b");
    const before = await snapshot();
    for (const res of await fiveOps(b, c)) {
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual(NOT_FOUND);
    }
    expect(await snapshot()).toEqual(before);
  });

  it("窓口は、授業の userId で絞っている(他人の userId では、何もしない)", async () => {
    const c = await setup();
    const b = await client.signUp("b");
    const bId = await userIdOf(b);
    const { createPrismaActivityStore } =
      await import("../lessons/prisma-activity-stores.js");
    const store = createPrismaActivityStore(real.prisma);
    const before = await snapshot();
    expect(await store.list(bId, c.lessonId)).toEqual([]);
    expect(await store.findOwned(bId, c.id0)).toBeNull();
    expect(await store.updateOwned(bId, c.id0, { content: "x" })).toBeNull();
    expect(await store.deleteOwned(bId, c.id0)).toBe(false);
    expect(
      await store.add(bId, c.lessonId, { content: "x", plannedMin: 5 }, 30),
    ).toEqual({ kind: "not_found" });
    expect(await store.reorder(bId, c.lessonId, [c.id1, c.id0])).toBeNull();
    expect(await snapshot()).toEqual(before);
  });

  it("存在しないIDは、他人のIDと同じ404", async () => {
    const { a } = await setup();
    const ghost = {
      lessonId: "no-such-lesson",
      id0: "no-such-a",
      id1: "no-such-b",
    };
    for (const res of await fiveOps(a, ghost)) {
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual(NOT_FOUND);
    }
  });

  it("期限切れの授業の活動は、持ち主でも5つの操作すべてで404で、DBは変わらない", async () => {
    const c = await setup();
    await expire(c.lessonId);
    const before = await snapshot();
    for (const res of await fiveOps(c.a, c)) {
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual(NOT_FOUND);
    }
    expect(await snapshot()).toEqual(before);
    expect(await real.prisma.lesson.count()).toBe(1);
  });

  it("不正な本文でも、他人と期限切れは、400ではなく404", async () => {
    const c = await setup();
    const b = await client.signUp("b");
    for (const res of await badBodyOps(b, c)) expect(res.statusCode).toBe(404);
    await expire(c.lessonId);
    for (const res of await badBodyOps(c.a, c))
      expect(res.statusCode).toBe(404);
  });

  it("未ログインは、5つの操作すべてで401", async () => {
    const c = await setup();
    for (const res of await fiveOps(null, c)) expect(res.statusCode).toBe(401);
  });
});

describe("活動のAPI: 入力の検査 (2-13)", () => {
  it.each([[0], [121], [1.5], [-1]])(
    "追加: 範囲外の plannedMin(%s)は400で、増えない",
    async (plannedMin) => {
      const { a, lessonId } = await setup();
      const res = await post(a, lessonId, act({ plannedMin }));
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual(INVALID);
      expect(await real.prisma.activity.count()).toBe(2);
    },
  );

  it.each([
    ["content が空", { content: "" }],
    ["content が501文字", { content: "あ".repeat(501) }],
    ["boardPoint が501文字", { boardPoint: "あ".repeat(501) }],
    ["content が無い", { content: undefined }],
    ["plannedMin が無い", { plannedMin: undefined }],
  ])("追加: %s は400", async (_label, over) => {
    const { a, lessonId } = await setup();
    const res = await post(a, lessonId, act(over));
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual(INVALID);
  });

  it("追加: 境界の値(plannedMin 1 と 120、content 500文字)は201", async () => {
    const { a, lessonId } = await setup();
    for (const body of [
      act({ plannedMin: 1 }),
      act({ plannedMin: 120 }),
      act({ content: "あ".repeat(500), boardPoint: "あ".repeat(500) }),
    ]) {
      expect((await post(a, lessonId, body)).statusCode).toBe(201);
    }
  });

  it.each([
    ["plannedMin が0", { plannedMin: 0 }],
    ["plannedMin が121", { plannedMin: 121 }],
    ["content が空", { content: "" }],
    ["boardPoint が501文字", { boardPoint: "あ".repeat(501) }],
  ])("更新: %s は400で、DBは変わらない", async (_label, body) => {
    const { a, id0 } = await setup();
    const before = await snapshot();
    const res = await patch(a, id0, body);
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual(INVALID);
    expect(await snapshot()).toEqual(before);
  });
});

describe("活動のAPI: 活動数の上限 (2-13)", () => {
  it("30件目は201、31件目は400で、30件のまま", async () => {
    const a = await client.signUp("a");
    const lessonId = await client.createLesson(a);
    await seed(lessonId, 29);
    expect((await post(a, lessonId)).statusCode).toBe(201);
    expect(await real.prisma.activity.count()).toBe(30);
    const over = await post(a, lessonId);
    expect(over.statusCode).toBe(400);
    expect(over.json()).toEqual(LIMIT);
    expect(await real.prisma.activity.count()).toBe(30);
  });

  it("上限は、授業ごと(別の授業の活動は、数えない)", async () => {
    const a = await client.signUp("a");
    const full = await client.createLesson(a);
    const other = await client.createLesson(a);
    await seed(full, 30);
    expect((await post(a, full)).statusCode).toBe(400);
    expect((await post(a, other)).statusCode).toBe(201);
  });

  it("同時に追加しても、上限を超えず、位置は重複しない", async () => {
    const a = await client.signUp("a");
    const lessonId = await client.createLesson(a);
    await seed(lessonId, 26);
    const rs = await Promise.all(
      Array.from({ length: 8 }, () => post(a, lessonId)),
    );
    expect(rs.map((r) => r.statusCode).sort()).toEqual([
      201, 201, 201, 201, 400, 400, 400, 400,
    ]);
    const rows = await snapshot();
    expect(rows).toHaveLength(30);
    expect(new Set(rows.map((r) => r.position)).size).toBe(30);
  });
});

describe("活動のAPI: 並べ替え (2-13)", () => {
  it("並べ替えると、順序が変わり、位置の集合は同じ", async () => {
    const a = await client.signUp("a");
    const lessonId = await client.createLesson(a);
    const [i0, i1, i2] = await seed(lessonId, 3);
    if (!i0 || !i1 || !i2) throw new Error("seed");
    const res = await order(a, lessonId, orderBody([i2, i0, i1]));
    expect(res.statusCode).toBe(200);
    expect(idsOfRes(res)).toEqual([i2, i0, i1]);
    expect(actsOf(res).map((x) => x.position)).toEqual([
      FIRST,
      FIRST + 1,
      FIRST + 2,
    ]);
    expect((await snapshot()).map((r) => r.id)).toEqual([i2, i0, i1]);
  });

  it("集合が合わない本文(不足・重複・他の授業のID・数の違い・形の違い)は400で、順序は変わらない", async () => {
    const a = await client.signUp("a");
    const lessonId = await client.createLesson(a);
    const otherLesson = await client.createLesson(a);
    const [i0, i1, i2] = await seed(lessonId, 3);
    const [o0] = await seed(otherLesson, 1);
    if (!i0 || !i1 || !i2 || !o0) throw new Error("seed");
    const before = await snapshot();
    const bodies: unknown[] = [
      orderBody([i0, i1]),
      orderBody([i0, i1, i2, i2]),
      orderBody([i0, i1, o0]),
      orderBody([i0, i1, i2, o0]),
      orderBody([]),
      {},
      { activityIds: "x" },
      { activityIds: [1, 2, 3] },
    ];
    for (const body of bodies) {
      const res = await order(a, lessonId, body);
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual(INVALID);
    }
    expect(await snapshot()).toEqual(before);
  });

  it("並べ替えの途中で失敗したら、元の順序のまま(トランザクション)", async () => {
    const { a, lessonId, id0, id1 } = await setup();
    const userId = await userIdOf(a);
    const { createPrismaActivityStore } =
      await import("../lessons/prisma-activity-stores.js");
    const before = await snapshot();

    // 活動2件: 1〜2回目の updateMany が1段階目。3回目(2段階目の最初)で失敗させる
    const failing = createPrismaActivityStore(
      failOnNthActivityUpdate(real.prisma, 3),
    );
    await expect(failing.reorder(userId, lessonId, [id1, id0])).rejects.toThrow(
      "boom",
    );
    expect(await snapshot()).toEqual(before);

    // 対照確認: 失敗させなければ、同じ呼び出しで入れ替わる(上の確認が、空振りでないこと)
    const normal = createPrismaActivityStore(
      failOnNthActivityUpdate(real.prisma, 0),
    );
    const done = await normal.reorder(userId, lessonId, [id1, id0]);
    expect(Array.isArray(done)).toBe(true);
    expect((await snapshot()).map((r) => r.id)).toEqual([id1, id0]);
  });
});

type Fn = (...x: unknown[]) => unknown;

/** n 回目の activity.updateMany で例外を投げる身代わり(n=0 は、投げない) */
function failOnNthActivityUpdate(
  prisma: PrismaClient,
  n: number,
): PrismaClient {
  return new Proxy(prisma, {
    get(target, prop) {
      const v = Reflect.get(target, prop, target) as unknown;
      if (prop !== "$transaction")
        return typeof v === "function" ? (v as Fn).bind(target) : v;
      return (fn: (tx: unknown) => Promise<unknown>, options?: unknown) =>
        target.$transaction((tx) => {
          let calls = 0;
          const wrapped = new Proxy(tx, {
            get(t, p) {
              const x = Reflect.get(t, p, t) as unknown;
              if (p !== "activity")
                return typeof x === "function" ? (x as Fn).bind(t) : x;
              return new Proxy(x as object, {
                get(a, m) {
                  const f = Reflect.get(a, m, a) as unknown;
                  if (m !== "updateMany" || typeof f !== "function") return f;
                  return (...args: unknown[]) => {
                    calls += 1;
                    if (calls === n) throw new Error("boom");
                    return (f as Fn).apply(a, args);
                  };
                },
              });
            },
          });
          return fn(wrapped);
        }, options as never);
    },
  });
}

describe("活動のAPI: 確定済みの授業は、編集で下書きに戻る (2-13)", () => {
  it.each([
    ["追加", (a: TestUser, c: Ctx) => post(a, c.lessonId)],
    ["更新", (a: TestUser, c: Ctx) => patch(a, c.id0, { content: "変更" })],
    ["削除", (a: TestUser, c: Ctx) => del(a, c.id0)],
    [
      "並べ替え",
      (a: TestUser, c: Ctx) => order(a, c.lessonId, orderBody([c.id1, c.id0])),
    ],
  ])("%s で、下書きに戻る", async (_label, op) => {
    const c = await setup();
    await real.prisma.lesson.update({
      where: { id: c.lessonId },
      data: { status: "CONFIRMED" },
    });
    const res = await op(c.a, c);
    expect(res.statusCode).toBeLessThan(300);
    expect(await statusOf(c.lessonId)).toBe("DRAFT");
  });

  it("取得(読み取り)では、確定済みのまま", async () => {
    const c = await setup();
    await real.prisma.lesson.update({
      where: { id: c.lessonId },
      data: { status: "CONFIRMED" },
    });
    expect((await list(c.a, c.lessonId)).statusCode).toBe(200);
    expect(await statusOf(c.lessonId)).toBe("CONFIRMED");
  });
});

describe("活動のAPI: 同意していない利用者 (2-13。2-17と同じ形)", () => {
  it.each([
    ["版が古い", "2000-01-01"],
    ["未同意(空)", null],
  ])(
    "%s と、追加と更新は403で、DBは変わらない。読み取り・並べ替え・削除は使える",
    async (_label, version) => {
      const c = await setup();
      const before = await snapshot();
      await setVersion(c.a, version);
      for (const res of [
        await post(c.a, c.lessonId),
        await patch(c.a, c.id0, { content: "変更" }),
      ]) {
        expect(res.statusCode).toBe(403);
        expect(res.json()).toEqual(REFUSED);
      }
      expect(await snapshot()).toEqual(before);
      expect((await list(c.a, c.lessonId)).statusCode).toBe(200);
      expect(
        (await order(c.a, c.lessonId, orderBody([c.id1, c.id0]))).statusCode,
      ).toBe(200);
      expect((await del(c.a, c.id0)).statusCode).toBe(204);
    },
  );
});

describe("授業の一覧の期限の境目(2-19 の引き継ぎ。本物のDBで固定)", () => {
  it("期限がちょうどの授業は出ず、1ミリ秒後の授業は出る", async () => {
    const a = await client.signUp("a");
    const userId = await userIdOf(a);
    const T = new Date("2030-01-01T00:00:00.000Z");
    const atT = await real.prisma.lesson.create({
      data: { userId, schoolLevel: SCHOOL_LEVELS[0], expiresAt: T },
    });
    const afterT = await real.prisma.lesson.create({
      data: {
        userId,
        schoolLevel: SCHOOL_LEVELS[0],
        expiresAt: new Date(T.getTime() + 1),
      },
    });
    const store = createPrismaLessonStores(real.prisma).lessonStore;
    const ids = (await store.list(userId, T)).map((l) => l.id);
    expect(ids).toEqual([afterT.id]);
    const earlier = (await store.list(userId, new Date(T.getTime() - 1))).map(
      (l) => l.id,
    );
    expect(earlier.sort()).toEqual([atT.id, afterT.id].sort());
  });
});

describe("活動のAPI: 更新で送っても変わらない項目 (2-13)", () => {
  it("更新: position・lessonId・editedByTeacher を送っても、変わらない", async () => {
    const c = await setup();
    const other = await client.createLesson(c.a);
    const before = await snapshot();
    const res = await patch(c.a, c.id0, {
      content: "変更",
      position: 99,
      lessonId: other,
      editedByTeacher: true,
    });
    expect(res.statusCode).toBe(200);
    const row = await real.prisma.activity.findUniqueOrThrow({
      where: { id: c.id0 },
    });
    expect(row.content).toBe("変更");
    expect(row.lessonId).toBe(c.lessonId);
    expect(row.position).toBe(before.find((r) => r.id === c.id0)?.position);
    expect(row.editedByTeacher).toBe(false);
  });
});

describe("活動のAPI: 何も変えない操作では、下書きに戻さない (2-13)", () => {
  it("何も変えない更新・並べ替えでは、確定済みのまま。実際に変えると、下書きに戻る", async () => {
    const c = await setup();
    await real.prisma.lesson.update({
      where: { id: c.lessonId },
      data: { status: "CONFIRMED" },
    });
    const noops = [
      await patch(c.a, c.id0, {}),
      // 知らない項目だけ(スキーマが捨てるので、中身は空と同じ)
      await patch(c.a, c.id0, { lessonId: "x", position: 9 }),
      // いまと同じ順序
      await order(c.a, c.lessonId, orderBody([c.id0, c.id1])),
    ];
    for (const r of noops) expect(r.statusCode).toBe(200);
    expect(await statusOf(c.lessonId)).toBe("CONFIRMED");

    // 対照確認: 実際に変える更新では、下書きに戻る(上の確認が、空振りでないこと)
    expect((await patch(c.a, c.id0, { content: "変更" })).statusCode).toBe(200);
    expect(await statusOf(c.lessonId)).toBe("DRAFT");
  });
});

describe("活動のAPI: 同時の更新・削除・追加・並べ替え (2-13。ロックの順序)", () => {
  it("確定済みの授業で、同時に走っても 500 にならず、位置は重複しない", async () => {
    const a = await client.signUp("a");
    const lessonId = await client.createLesson(a);
    const ids = await seed(lessonId, 6);
    await real.prisma.lesson.update({
      where: { id: lessonId },
      data: { status: "CONFIRMED" },
    });
    const at = (i: number) => ids[i] ?? "";
    const rs = await Promise.all([
      patch(a, at(0), { content: "変更0" }),
      patch(a, at(1), { content: "変更1" }),
      order(a, lessonId, orderBody([...ids].reverse())),
      order(a, lessonId, orderBody([at(1), at(0), ...ids.slice(2)])),
      del(a, at(5)),
      post(a, lessonId),
    ]);
    for (const r of rs) expect(r.statusCode).toBeLessThan(500);
    const positions = (await snapshot()).map((r) => r.position);
    expect(new Set(positions).size).toBe(positions.length);
    expect(Math.min(...positions)).toBeGreaterThanOrEqual(FIRST);
  });
});
