import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { hashSessionToken } from "../auth/session.js";
import { makeClient, type TestUser } from "../test-support/api.js";
import { makeRealApp } from "../test-support/real-app.js";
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

const rowOf = (user: TestUser) =>
  real.prisma.session.findUnique({
    where: { id: hashSessionToken(user.cookie.replace("session=", "")) },
  });
const me = async (user: TestUser) =>
  (await client.call({ method: "GET", url: "/auth/me", user })).statusCode;

describe("ログアウト(本物のDB)", () => {
  it("ログアウトした端末のセッションだけが消える", async () => {
    const a = await client.signUp("a");
    const b = await client.signUp("b");
    expect(await rowOf(a)).not.toBeNull();
    expect(await me(a)).toBe(200);

    const out = await client.call({
      method: "POST",
      url: "/auth/logout",
      user: a,
    });

    expect(out.statusCode).toBe(204);
    expect(await rowOf(a)).toBeNull();
    expect(await me(a)).toBe(401);
    expect(await rowOf(b)).not.toBeNull();
    expect(await me(b)).toBe(200);
  });
});
