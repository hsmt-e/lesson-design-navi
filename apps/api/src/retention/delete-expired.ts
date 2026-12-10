import type { createPrismaClient } from "../db.js";

type RetentionDb = ReturnType<typeof createPrismaClient>;

export type RetentionResult = {
  lessons: number;
  sessions: number;
  demoUsers: number;
};

/**
 * 期限切れのデータを消す(保存期限30日の、実際の削除)。
 * - 期限切れの授業(活動などの子データは、外部キーの CASCADE で、一緒に消える)
 * - 期限切れのセッション
 * - 期限切れの使い捨てデモのアカウント(授業・セッションなども、CASCADE で消える)
 * 境目は、getOwnedLesson と同じ(期限と同じ時刻も、期限切れ)。
 * dryRun が true のときは、件数だけ数えて、何も消さない。
 * 授業の件数には、使い捨てデモのアカウントと一緒に消える授業(期限内のもの)は含まない(dry-run も同じ数え方)。
 * 期限が無い(null)使い捨てデモは、対象外(消えない)。
 */
export async function deleteExpired(
  prisma: RetentionDb,
  options: { now: Date; dryRun: boolean },
): Promise<RetentionResult> {
  const { now, dryRun } = options;
  const lessonWhere = { expiresAt: { lte: now } };
  const sessionWhere = { expiresAt: { lte: now } };
  const demoWhere = { isDemo: true, expiresAt: { lte: now } };

  if (dryRun) {
    const lessons = await prisma.lesson.count({ where: lessonWhere });
    const sessions = await prisma.session.count({ where: sessionWhere });
    const demoUsers = await prisma.user.count({ where: demoWhere });
    return { lessons, sessions, demoUsers };
  }

  // 配列形式のトランザクション(3つの削除を、1つにまとめる)。
  // 対話形式(async (tx) => …)は、既定で5秒を超えると打ち切られ、溜まった状態では毎回失敗するため、使わない。
  const [lessons, sessions, demoUsers] = await prisma.$transaction([
    prisma.lesson.deleteMany({ where: lessonWhere }),
    prisma.session.deleteMany({ where: sessionWhere }),
    prisma.user.deleteMany({ where: demoWhere }),
  ]);
  return {
    lessons: lessons.count,
    sessions: sessions.count,
    demoUsers: demoUsers.count,
  };
}
