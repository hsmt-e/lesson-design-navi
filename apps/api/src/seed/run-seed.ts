import type { createPrismaClient } from "../db.js";
import {
  DEMO_ACTIVITIES,
  DEMO_EMAIL,
  DEMO_LESSON_BODY,
  DEMO_LESSON_TTL_DAYS,
} from "./demo-data.js";

type SeedDb = ReturnType<typeof createPrismaClient>;

const DAY_MS = 24 * 60 * 60 * 1000;

export type SeedResult = {
  userId: string;
  lessonId: string;
  activityCount: number;
  expiresAt: Date;
};

/**
 * デモ用ユーザー1人と、授業1件(活動つき)を作る。何度実行しても、同じ形になる。
 * デモ用ユーザーの授業は、そのたびに作り直す。他のユーザーには、触れない。
 */
export async function runSeed(
  prisma: SeedDb,
  options: { passwordHash: string; now: Date },
): Promise<SeedResult> {
  const expiresAt = new Date(
    options.now.getTime() + DEMO_LESSON_TTL_DAYS * DAY_MS,
  );
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where: { email: DEMO_EMAIL },
      create: { email: DEMO_EMAIL, passwordHash: options.passwordHash },
      update: { passwordHash: options.passwordHash },
    });
    await tx.lesson.deleteMany({ where: { userId: user.id } });
    const lesson = await tx.lesson.create({
      data: {
        ...DEMO_LESSON_BODY,
        userId: user.id,
        expiresAt,
        activities: {
          create: DEMO_ACTIVITIES.map((activity) => ({
            position: activity.position,
            content: activity.content,
            plannedMin: activity.plannedMin,
          })),
        },
      },
    });
    return {
      userId: user.id,
      lessonId: lesson.id,
      activityCount: DEMO_ACTIVITIES.length,
      expiresAt,
    };
  });
}
