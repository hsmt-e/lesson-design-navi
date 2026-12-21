import type { PrismaClient } from "../../generated/prisma/client.js";
import { createPrismaActivityStore } from "./prisma-activity-stores.js";
import { LESSON_LIST_LIMIT, type LessonModuleDeps } from "./stores.js";

// Json 列へ渡すため、素のJSONに直す
const toJson = (v: unknown) => JSON.parse(JSON.stringify(v ?? {}));

export function createPrismaLessonStores(
  prisma: PrismaClient,
): LessonModuleDeps {
  return {
    lessonStore: {
      list: (userId, now) =>
        prisma.lesson.findMany({
          where: { userId, expiresAt: { gt: now } },
          orderBy: { createdAt: "desc" },
          take: LESSON_LIST_LIMIT,
        }),
      findOwned: (userId, id) =>
        prisma.lesson.findFirst({ where: { id, userId } }),
      create: (data) => {
        const { practiceSettings, ...rest } = data;
        return prisma.lesson.create({
          data: { ...rest, practiceSettings: toJson(practiceSettings) },
        });
      },
      updateOwned: async (userId, id, patch) => {
        const { practiceSettings, ...rest } = patch;
        const { count } = await prisma.lesson.updateMany({
          where: { id, userId },
          data: {
            ...rest,
            ...(practiceSettings !== undefined
              ? { practiceSettings: toJson(practiceSettings) }
              : {}),
          },
        });
        if (count === 0) return null;
        return prisma.lesson.findFirst({ where: { id, userId } });
      },
      deleteOwned: async (userId, id) =>
        (await prisma.lesson.deleteMany({ where: { id, userId } })).count > 0,
    },
    activityStore: createPrismaActivityStore(prisma),
    profileStore: {
      find: (userId) =>
        prisma.classroomProfile.findUnique({ where: { userId } }),
      upsert: (userId, patch) =>
        prisma.classroomProfile.upsert({
          where: { userId },
          create: { ...patch, userId },
          update: patch,
        }),
    },
  };
}
