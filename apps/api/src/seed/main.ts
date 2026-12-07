import { createPrismaClient } from "../db.js";
import { describeErrorForLog } from "../lessons/safe-error-log.js";
import { hashPassword } from "../auth/password.js";
import {
  assertSafeSeedTarget,
  DEMO_EMAIL,
  resolveDemoPassword,
  SeedSetupError,
} from "./demo-data.js";
import { runSeed } from "./run-seed.js";

function say(line: string): void {
  process.stdout.write(`${line}\n`);
}

async function main(): Promise<void> {
  const { DATABASE_URL, NODE_ENV, SEED_DEMO_PASSWORD } = process.env;
  const databaseUrl = assertSafeSeedTarget(DATABASE_URL, NODE_ENV);
  const { password, generated } = resolveDemoPassword(SEED_DEMO_PASSWORD);

  const prisma = createPrismaClient(databaseUrl);
  try {
    const passwordHash = await hashPassword(password);
    const result = await runSeed(prisma, { passwordHash, now: new Date() });

    const users = await prisma.user.count({ where: { email: DEMO_EMAIL } });
    const lessons = await prisma.lesson.count({
      where: { userId: result.userId },
    });
    const activities = await prisma.activity.count({
      where: { lesson: { userId: result.userId } },
    });

    say(
      `シード完了: ユーザー ${users} 人 / 授業 ${lessons} 件 / 活動 ${activities} 件`,
    );
    say(`ログイン用のメール: ${DEMO_EMAIL}`);
    say(
      generated
        ? `パスワード(今回だけ表示): ${password}`
        : "パスワード: SEED_DEMO_PASSWORD で指定した値",
    );
    say(`授業の期限: ${result.expiresAt.toISOString()}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  if (error instanceof SeedSetupError) {
    process.stderr.write(`シードを止めました: ${error.message}\n`);
  } else {
    process.stderr.write(
      `シード失敗: ${JSON.stringify(describeErrorForLog(error))}\n`,
    );
  }
  process.exitCode = 1;
});
