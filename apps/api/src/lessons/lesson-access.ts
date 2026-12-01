import type { LessonRecord, LessonStore } from "./stores.js";

/** 持ち主の確認と、期限の確認は、ここ1か所。期限切れは「存在しない」として返す。 */
export async function getOwnedLesson(
  store: Pick<LessonStore, "findOwned">,
  userId: string,
  lessonId: string,
  now: Date,
): Promise<LessonRecord | null> {
  const lesson = await store.findOwned(userId, lessonId);
  if (!lesson) return null;
  if (lesson.expiresAt.getTime() <= now.getTime()) return null;
  return lesson;
}
