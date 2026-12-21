import type { PrismaClient } from "../../generated/prisma/client.js";
import type { ActivityStore } from "./activity-stores.js";

/** 空の授業に、最初に入れる活動の位置(シードの起点にそろえた。D-14) */
const FIRST_POSITION = 1;

const SELECT = {
  id: true,
  lessonId: true,
  position: true,
  content: true,
  plannedMin: true,
  boardPoint: true,
  editedByTeacher: true,
} as const;

/** 確定済みの授業を編集したら、下書きに戻す(6-7)。編集と同じトランザクションの中で呼ぶ。 */
async function resetToDraft(
  tx: Pick<PrismaClient, "lesson">,
  userId: string,
  lessonId: string,
) {
  await tx.lesson.updateMany({
    where: { id: lessonId, userId, status: "CONFIRMED" },
    data: { status: "DRAFT" },
  });
}

/** 並べ替えの1回分。確かめた授業の中の活動だけを、ちょうど1件、動かす。 */
async function moveTo(
  tx: Pick<PrismaClient, "activity">,
  id: string,
  lessonId: string,
  position: number,
) {
  const { count } = await tx.activity.updateMany({
    where: { id, lessonId },
    data: { position },
  });
  if (count !== 1) throw new Error("reorder: unexpected update count");
}

/**
 * 書き込みは、持ち主の確認(授業の userId での絞り)を済ませた授業の範囲に限る。
 * IDだけで書き込む処理は、置かない。
 */
export function createPrismaActivityStore(prisma: PrismaClient): ActivityStore {
  return {
    list: (userId, lessonId) =>
      prisma.activity.findMany({
        where: { lessonId, lesson: { userId } },
        orderBy: { position: "asc" },
        select: SELECT,
      }),

    findOwned: (userId, id) =>
      prisma.activity.findFirst({
        where: { id, lesson: { userId } },
        select: SELECT,
      }),

    add: (userId, lessonId, input, max) =>
      prisma.$transaction(async (tx) => {
        const lesson = await tx.lesson.findFirst({
          where: { id: lessonId, userId },
          select: { id: true },
        });
        if (!lesson) return { kind: "not_found" as const };
        // 同時の追加で、数え間違い・位置の重複が起きないよう、授業の行をロックする
        await tx.$queryRaw`SELECT "id" FROM "Lesson" WHERE "id" = ${lessonId} FOR UPDATE`;
        const agg = await tx.activity.aggregate({
          where: { lessonId },
          _count: { _all: true },
          _max: { position: true },
        });
        if (agg._count._all >= max) return { kind: "limit" as const };
        const activity = await tx.activity.create({
          data: {
            lessonId,
            position:
              agg._max.position === null
                ? FIRST_POSITION
                : agg._max.position + 1,
            content: input.content,
            plannedMin: input.plannedMin,
            boardPoint: input.boardPoint ?? null,
          },
          select: SELECT,
        });
        await resetToDraft(tx, userId, lessonId);
        return { kind: "created" as const, activity };
      }),

    updateOwned: (userId, id, patch) =>
      prisma.$transaction(async (tx) => {
        const found = await tx.activity.findFirst({
          where: { id, lesson: { userId } },
          select: { lessonId: true },
        });
        if (!found) return null;
        await tx.activity.updateMany({
          where: { id, lessonId: found.lessonId },
          data: patch,
        });
        const activity = await tx.activity.findFirst({
          where: { id, lessonId: found.lessonId },
          select: SELECT,
        });
        if (!activity) return null;
        await resetToDraft(tx, userId, found.lessonId);
        return activity;
      }),

    deleteOwned: (userId, id) =>
      prisma.$transaction(async (tx) => {
        const found = await tx.activity.findFirst({
          where: { id, lesson: { userId } },
          select: { lessonId: true },
        });
        if (!found) return false;
        const { count } = await tx.activity.deleteMany({
          where: { id, lessonId: found.lessonId },
        });
        if (count === 0) return false;
        await resetToDraft(tx, userId, found.lessonId);
        return true;
      }),

    reorder: (userId, lessonId, orderedIds) =>
      prisma.$transaction(
        async (tx) => {
          const lesson = await tx.lesson.findFirst({
            where: { id: lessonId, userId },
            select: { id: true },
          });
          if (!lesson) return null;
          await tx.$queryRaw`SELECT "id" FROM "Lesson" WHERE "id" = ${lessonId} FOR UPDATE`;
          const current = await tx.activity.findMany({
            where: { lessonId },
            orderBy: { position: "asc" },
            select: { id: true, position: true },
          });
          const ids = new Set(orderedIds);
          if (
            ids.size !== orderedIds.length ||
            orderedIds.length !== current.length ||
            current.some((c) => !ids.has(c.id))
          ) {
            return "mismatch" as const;
          }
          // (lessonId, position) は一意。1段階目で、いったん負の位置に退避してから、2段階目で、元の位置の集合へ割り当てる
          for (const [i, c] of current.entries()) {
            await moveTo(tx, c.id, lessonId, -(i + 1));
          }
          for (const [i, id] of orderedIds.entries()) {
            const slot = current[i];
            if (!slot) throw new Error("unreachable: slot");
            await moveTo(tx, id, lessonId, slot.position);
          }
          await resetToDraft(tx, userId, lessonId);
          return tx.activity.findMany({
            where: { lessonId },
            orderBy: { position: "asc" },
            select: SELECT,
          });
        },
        // 対話形式のトランザクションは、既定で5秒で打ち切られる。30件の並べ替えは、約65本のクエリ
        { timeout: 15_000 },
      ),
  };
}
