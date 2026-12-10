import { createPrismaClient } from "../db.js";
import { describeErrorForLog } from "../lessons/safe-error-log.js";
import { parseArgs, RetentionArgsError } from "./args.js";
import { deleteExpired } from "./delete-expired.js";

function say(line: string): void {
  process.stdout.write(`${line}\n`);
}

async function main(): Promise<void> {
  const { dryRun } = parseArgs(process.argv.slice(2));
  const { DATABASE_URL } = process.env;
  if (DATABASE_URL === undefined || DATABASE_URL === "") {
    process.stderr.write("DATABASE_URL がありません。\n");
    process.exitCode = 1;
    return;
  }
  const url = new URL(DATABASE_URL);
  say(`対象のDB: ${url.hostname}${url.pathname}`);
  say(
    dryRun
      ? "(確認だけ。削除するときは、--execute を付けます)"
      : "(--execute が付いているので、削除します)",
  );

  const prisma = createPrismaClient(DATABASE_URL);
  try {
    const result = await deleteExpired(prisma, { now: new Date(), dryRun });
    say(
      `${dryRun ? "【確認だけ。削除はしていません】" : "削除しました"}: 授業 ${result.lessons} 件 / セッション ${result.sessions} 件 / 使い捨てデモのアカウント ${result.demoUsers} 件(授業の件数に、デモのアカウントと一緒に消える授業は含みません)`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  if (error instanceof RetentionArgsError) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
    return;
  }
  process.stderr.write(
    `削除に失敗しました: ${JSON.stringify(describeErrorForLog(error))}\n`,
  );
  process.exitCode = 1;
});
