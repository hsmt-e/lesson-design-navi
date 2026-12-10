import type { createPrismaClient } from "../db.js";
import type { AccountStore } from "./store.js";

type AccountDb = ReturnType<typeof createPrismaClient>;

export function createPrismaAccountStore(prisma: AccountDb): AccountStore {
  return {
    async deleteUserData(userId) {
      // 配列形式のトランザクション(2つの削除を、1つにまとめる)。userId で絞る
      await prisma.$transaction([
        prisma.lesson.deleteMany({ where: { userId } }),
        prisma.classroomProfile.deleteMany({ where: { userId } }),
      ]);
    },
    async deleteAccount(userId) {
      // deleteMany: すでに無くても、エラーにしない(何度実行しても同じ)
      await prisma.user.deleteMany({ where: { id: userId } });
    },
  };
}
