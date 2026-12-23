import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { lessonBody, makeClient, type TestUser } from "../test-support/api.js";
import { makeRealApp } from "../test-support/real-app.js";
import type { UserStore } from "../auth/user-store.js";
import { truncateAll } from "../test-support/test-db.js";
import { PROFILE_DEFAULTS, TERMS_VERSION } from "@lesson/shared";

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

const REFUSED = { error: "terms_agreement_required" };

async function setVersion(user: TestUser, termsVersion: string | null) {
  await real.prisma.user.update({
    where: { email: user.email },
    data: { termsVersion },
  });
}

const create = (user: TestUser | null) =>
  client.call({ method: "POST", url: "/lessons", user, body: lessonBody() });
const patch = (user: TestUser | null, id: string) =>
  client.call({
    method: "PATCH",
    url: `/lessons/${id}`,
    user,
    body: { unitName: "変更後" },
  });

describe("同意していない利用者の制限(2-17)", () => {
  it("同意済みは、作成と更新ができる", async () => {
    const a = await client.signUp("a");
    const id = await client.createLesson(a);
    expect((await patch(a, id)).statusCode).toBe(200);
  });

  it.each([
    ["版が古い", "2000-01-01"],
    ["未同意(空)", null],
  ])("%s と、作成と更新は 403 で、DBは変わらない", async (_label, version) => {
    const a = await client.signUp("a");
    const id = await client.createLesson(a, { unitName: "変更前" });
    await setVersion(a, version);

    for (const res of [await create(a), await patch(a, id)]) {
      expect(res.statusCode).toBe(403);
      expect(res.json()).toEqual(REFUSED);
    }
    const rows = await real.prisma.lesson.findMany();
    expect(rows.map((r) => r.unitName)).toEqual(["変更前"]);
  });

  it("POST /auth/terms のあとは、通る", async () => {
    const a = await client.signUp("a");
    await setVersion(a, null);
    expect((await create(a)).statusCode).toBe(403);
    const agreed = await client.call({
      method: "POST",
      url: "/auth/terms",
      user: a,
      body: { termsAccepted: true, termsVersion: TERMS_VERSION },
    });
    expect(agreed.statusCode).toBe(204);
    expect((await create(a)).statusCode).toBe(201);
  });

  it("読み取り・削除・ログアウトは、同意がなくても使える", async () => {
    const a = await client.signUp("a");
    const id = await client.createLesson(a);
    await setVersion(a, null);

    for (const url of ["/auth/me", "/lessons", `/lessons/${id}`, "/profile"]) {
      const res = await client.call({ method: "GET", url, user: a });
      expect(res.statusCode, url).toBe(200);
    }
    const saved = await client.call({
      method: "PUT",
      url: "/profile",
      user: a,
      body: PROFILE_DEFAULTS,
    });
    expect(saved.statusCode, "PUT /profile").toBe(200);
    for (const url of [`/lessons/${id}`, "/me/data"]) {
      const res = await client.call({ method: "DELETE", url, user: a });
      expect(res.statusCode, url).toBe(204);
    }
    const out = await client.call({
      method: "POST",
      url: "/auth/logout",
      user: a,
    });
    expect(out.statusCode).toBe(204);
  });

  it("アカウントの削除は、同意がなくても使える", async () => {
    const a = await client.signUp("a");
    await setVersion(a, null);
    const res = await client.call({ method: "DELETE", url: "/me", user: a });
    expect(res.statusCode).toBe(204);
  });

  it("未ログインは、同意の確認より先に 401", async () => {
    expect((await create(null)).statusCode).toBe(401);
    expect((await patch(null, "x")).statusCode).toBe(401);
  });
});

describe("登録時の同意の記録(本物のDB)", () => {
  it("同意して登録すると、版と日時が保存される", async () => {
    const before = Date.now();
    const a = await client.signUp("a");
    const row = await real.prisma.user.findUniqueOrThrow({
      where: { email: a.email },
    });
    expect(row.termsVersion).toBe(TERMS_VERSION);
    const at = row.termsAcceptedAt?.getTime();
    expect(at).toBeGreaterThanOrEqual(before);
    expect(at).toBeLessThanOrEqual(Date.now());
  });

  it("同意しないと、400 で、ユーザーは作られない", async () => {
    const res = await client.call({
      method: "POST",
      url: "/auth/register",
      body: {
        email: "no-consent@example.test",
        password: `pw-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        termsAccepted: false,
        termsVersion: TERMS_VERSION,
      },
    });
    expect(res.statusCode).toBe(400);
    expect(await real.prisma.user.count()).toBe(0);
  });
});

describe("同意の確認で、DBが失敗したとき(2-17)", () => {
  it("通さずに 500 で、授業は作られない", async () => {
    let armed = false;
    let calls = 0;
    const failing = await makeRealApp({
      mapDeps: (d) => {
        const base = d["userStore"] as UserStore;
        return {
          ...d,
          userStore: {
            ...base,
            findById: async (id: string) => {
              // 1回目は requireAuth(本物)、2回目が requireTermsAgreement(失敗させる)
              if (armed && ++calls >= 2) throw new Error("db down");
              return base.findById(id);
            },
          },
        };
      },
    });
    try {
      const c = makeClient(failing.app, failing.origin);
      const a = await c.signUp("a");
      armed = true;
      const res = await c.call({
        method: "POST",
        url: "/lessons",
        user: a,
        body: lessonBody(),
      });
      expect(res.statusCode).toBe(500);
      expect(calls).toBe(2); // 同意の確認まで届いて、そこで失敗した
      expect(await failing.prisma.lesson.count()).toBe(0);
    } finally {
      await failing.close();
    }
  });
});
