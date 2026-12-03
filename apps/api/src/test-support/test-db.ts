import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readEnvFileValue(key: string): string | undefined {
  for (const rel of ["../../.env", "./.env"]) {
    try {
      const text = readFileSync(resolve(process.cwd(), rel), "utf8");
      const found = text.match(new RegExp(`^${key}=(.*)$`, "m"))?.[1];
      if (found !== undefined) return found.trim().replace(/^["']|["']$/g, "");
    } catch {
      // ファイルが無ければ、次の候補へ
    }
  }
  return undefined;
}

/** テスト用DBの接続先。無いとき、名前が _test で終わらないときは、止める(静かに飛ばさない)。 */
export function testDatabaseUrl(): string {
  const url =
    process.env["TEST_DATABASE_URL"] ?? readEnvFileValue("TEST_DATABASE_URL");
  if (!url) {
    throw new Error(
      "TEST_DATABASE_URL がありません。.env か CI の env に書いてください(静かに飛ばさず、止めます)",
    );
  }
  const name = new URL(url).pathname.replace(/^\//, "");
  if (!name.endsWith("_test")) {
    throw new Error(
      `テスト用DBの名前は _test で終わる必要があります(いまは ${name})。開発用DBを空にしないための安全装置です`,
    );
  }
  return url;
}

interface RawClient {
  $queryRawUnsafe<T = unknown>(query: string): Promise<T>;
  $executeRawUnsafe(query: string): Promise<number>;
}

/** テスト用DBの全テーブルを空にする。接続先のDB名が _test で終わらないときは、何もせず止める。 */
export async function truncateAll(prisma: RawClient): Promise<void> {
  const [db] = await prisma.$queryRawUnsafe<{ name: string }[]>(
    "SELECT current_database() AS name",
  );
  if (!db || !db.name.endsWith("_test")) {
    throw new Error(
      `接続先のDB(${db?.name ?? "不明"})が _test で終わらないので、空にしません`,
    );
  }
  const rows = await prisma.$queryRawUnsafe<{ tablename: string }[]>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'",
  );
  if (rows.length === 0) return;
  const names = rows.map((r) => `"${r.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${names} RESTART IDENTITY CASCADE`,
  );
}
