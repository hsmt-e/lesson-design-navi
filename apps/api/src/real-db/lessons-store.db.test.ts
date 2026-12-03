import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { makeClient } from "../test-support/api.js";
import { makeRealApp } from "../test-support/real-app.js";
import { truncateAll } from "../test-support/test-db.js";

vi.setConfig({ testTimeout: 30_000 });

// 本物の窓口(Prisma)を、HTTPを通さずに、直接呼ぶ。窓口そのものが where で持ち主を守っているかを見る。
interface OwnedStore {
  findOwned(userId: string, id: string): Promise<unknown>;
  updateOwned(
    userId: string,
    id: string,
    patch: Record<string, unknown>,
  ): Promise<unknown>;
  deleteOwned(userId: string, id: string): Promise<boolean>;
}

function findStoreWith(root: unknown, method: string, depth = 0): unknown {
  if (root === null || typeof root !== "object" || depth > 3) return undefined;
  if (typeof (root as Record<string, unknown>)[method] === "function")
    return root;
  for (const v of Object.values(root)) {
    const found = findStoreWith(v, method, depth + 1);
    if (found) return found;
  }
  return undefined;
}

let real: Awaited<ReturnType<typeof makeRealApp>>;
let client: ReturnType<typeof makeClient>;
let store: OwnedStore;

beforeAll(async () => {
  real = await makeRealApp();
  client = makeClient(real.app, real.origin);
  const found = findStoreWith(real.deps, "findOwned");
  if (!found)
    throw new Error("授業の窓口(findOwned を持つ部品)が、見つかりません");
  store = found as OwnedStore;
});
afterAll(async () => {
  await real.close();
});
beforeEach(async () => {
  await truncateAll(real.prisma);
});

async function setup() {
  const a = await client.signUp("a");
  const b = await client.signUp("b");
  const aId = (
    await real.prisma.user.findUniqueOrThrow({ where: { email: a.email } })
  ).id;
  const bId = (
    await real.prisma.user.findUniqueOrThrow({ where: { email: b.email } })
  ).id;
  const lessonId = await client.createLesson(a, { unitName: "Aの単元" });
  return { aId, bId, lessonId };
}

describe("本物の窓口(Prisma): where で持ち主を守っている", () => {
  it("findOwned: 持ち主は取れて、他人は null", async () => {
    const { aId, bId, lessonId } = await setup();
    expect(await store.findOwned(aId, lessonId)).not.toBeNull();
    expect(await store.findOwned(bId, lessonId)).toBeNull();
  });

  it("updateOwned: 他人は null で、DBは変わらない。持ち主は変えられる", async () => {
    const { aId, bId, lessonId } = await setup();
    expect(
      await store.updateOwned(bId, lessonId, { unitName: "Bが書き換え" }),
    ).toBeNull();
    expect(
      (await real.prisma.lesson.findUniqueOrThrow({ where: { id: lessonId } }))
        .unitName,
    ).toBe("Aの単元");
    expect(
      await store.updateOwned(aId, lessonId, { unitName: "Aが変更" }),
    ).not.toBeNull();
    expect(
      (await real.prisma.lesson.findUniqueOrThrow({ where: { id: lessonId } }))
        .unitName,
    ).toBe("Aが変更");
  });

  it("deleteOwned: 他人は false で、消えない。持ち主は消せる", async () => {
    const { aId, bId, lessonId } = await setup();
    expect(await store.deleteOwned(bId, lessonId)).toBe(false);
    expect(await real.prisma.lesson.count()).toBe(1);
    expect(await store.deleteOwned(aId, lessonId)).toBe(true);
    expect(await real.prisma.lesson.count()).toBe(0);
  });
});
