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

// 列が列挙型(配列も可)なら、その先頭の値と型名を、DBから読む(名前を推測しない)
async function firstEnum(column: string) {
  const rows = await real.prisma.$queryRawUnsafe<
    { label: string; tname: string }[]
  >(
    `SELECT e.enumlabel AS label, ty.typname AS tname
     FROM pg_attribute a
     JOIN pg_type aty ON aty.oid = a.atttypid
     JOIN pg_type ty ON ty.oid = CASE WHEN aty.typelem <> 0 THEN aty.typelem ELSE aty.oid END
     JOIN pg_enum e ON e.enumtypid = ty.oid
     WHERE a.attrelid = '"Lesson"'::regclass AND a.attname = $1
     ORDER BY e.enumsortorder LIMIT 1`,
    column,
  );
  return rows[0] ?? null;
}

describe("本物のDB: PATCH で空にする・更新する(遡及レビュー2-19)", () => {
  it("null と空配列を送ると、DBの値が空になる。practiceSettings は更新される", async () => {
    const a = await client.signUp("a");
    const id = await client.createLesson(a);
    const device = await firstEnum("device");
    const focus = await firstEnum("focusPerspectives");
    const deviceSql = device ? `'${device.label}'::"${device.tname}"` : `'x'`;
    const focusSql = focus
      ? `ARRAY['${focus.label}']::"${focus.tname}"[]`
      : `ARRAY['x']`;
    await real.prisma.$executeRawUnsafe(
      `UPDATE "Lesson" SET "device" = ${deviceSql}, "deviceNote" = 'メモ', "focusPerspectives" = ${focusSql}, "practiceSettings" = '{"memo":"前"}'::jsonb WHERE "id" = $1`,
      id,
    );
    const before = await real.prisma.lesson.findUniqueOrThrow({
      where: { id },
    });
    expect(before.device).not.toBeNull();
    expect(before.deviceNote).toBe("メモ");
    expect(before.focusPerspectives).toHaveLength(1);

    const res = await client.call({
      method: "PATCH",
      url: `/lessons/${id}`,
      user: a,
      body: {
        device: null,
        deviceNote: null,
        focusPerspectives: [],
        practiceSettings: {},
      },
    });
    expect(res.statusCode).toBe(200);

    const after = await real.prisma.lesson.findUniqueOrThrow({ where: { id } });
    expect(after.device).toBeNull();
    expect(after.deviceNote).toBeNull();
    expect(after.focusPerspectives).toEqual([]);
    expect(after.practiceSettings).toEqual({});
  });
});
