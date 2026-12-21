import type { FastifyInstance, FastifyRequest } from "fastify";
import {
  MAX_ACTIVITIES_PER_LESSON,
  activityInputSchema,
  activityOrderSchema,
  activityUpdateSchema,
} from "@lesson/shared";
import type { RequireTermsAgreement } from "../auth/require-terms.js";
import type { ActivityRecord, ActivityStore } from "./activity-stores.js";
import { getOwnedLesson } from "./lesson-access.js";
import type { LessonStore } from "./stores.js";

export type ActivityRouteDeps = {
  lessonStore: LessonStore;
  activityStore: ActivityStore;
  now: () => Date;
  requireTermsAgreement: RequireTermsAgreement;
};

const NOT_FOUND = { error: "not_found" } as const;
const INVALID_INPUT = { error: "invalid_input" } as const;
const ACTIVITY_LIMIT_REACHED = { error: "activity_limit_reached" } as const;

function currentUserId(request: FastifyRequest): string {
  const user = request.user;
  if (!user) throw new Error("protected route reached without a user");
  return user.id;
}

function toActivityResponse(a: ActivityRecord) {
  return {
    id: a.id,
    position: a.position,
    content: a.content,
    plannedMin: a.plannedMin,
    boardPoint: a.boardPoint,
    editedByTeacher: a.editedByTeacher,
  };
}

export function registerActivityRoutes(
  scope: FastifyInstance,
  deps: ActivityRouteDeps,
): void {
  const { lessonStore, activityStore, now } = deps;
  const agreed = { onRequest: deps.requireTermsAgreement };
  // 活動の操作は、必ず、ここ(持ち主と期限の確認)を通す
  const ownedLesson = (userId: string, lessonId: string) =>
    getOwnedLesson(lessonStore, userId, lessonId, now());

  scope.get("/lessons/:id/activities", async (request, reply) => {
    const userId = currentUserId(request);
    const { id } = request.params as { id: string };
    if (!(await ownedLesson(userId, id)))
      return reply.code(404).send(NOT_FOUND);
    const activities = await activityStore.list(userId, id);
    return { activities: activities.map(toActivityResponse) };
  });

  scope.post("/lessons/:id/activities", agreed, async (request, reply) => {
    const userId = currentUserId(request);
    const { id } = request.params as { id: string };
    // 持ち主と期限の確認を先に行う(400と404の違いで、授業の存在が分からないようにする)
    if (!(await ownedLesson(userId, id)))
      return reply.code(404).send(NOT_FOUND);
    const parsed = activityInputSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send(INVALID_INPUT);
    const result = await activityStore.add(
      userId,
      id,
      parsed.data,
      MAX_ACTIVITIES_PER_LESSON,
    );
    if (result.kind === "not_found") return reply.code(404).send(NOT_FOUND);
    if (result.kind === "limit")
      return reply.code(400).send(ACTIVITY_LIMIT_REACHED);
    return reply
      .code(201)
      .send({ activity: toActivityResponse(result.activity) });
  });

  scope.patch("/activities/:id", agreed, async (request, reply) => {
    const userId = currentUserId(request);
    const { id } = request.params as { id: string };
    const activity = await activityStore.findOwned(userId, id);
    if (!activity) return reply.code(404).send(NOT_FOUND);
    if (!(await ownedLesson(userId, activity.lessonId)))
      return reply.code(404).send(NOT_FOUND);
    const parsed = activityUpdateSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send(INVALID_INPUT);
    const updated = await activityStore.updateOwned(userId, id, parsed.data);
    if (!updated) return reply.code(404).send(NOT_FOUND);
    return { activity: toActivityResponse(updated) };
  });

  scope.delete("/activities/:id", async (request, reply) => {
    const userId = currentUserId(request);
    const { id } = request.params as { id: string };
    const activity = await activityStore.findOwned(userId, id);
    if (!activity) return reply.code(404).send(NOT_FOUND);
    if (!(await ownedLesson(userId, activity.lessonId)))
      return reply.code(404).send(NOT_FOUND);
    const deleted = await activityStore.deleteOwned(userId, id);
    if (!deleted) return reply.code(404).send(NOT_FOUND);
    return reply.code(204).send();
  });

  scope.put("/lessons/:id/activities/order", async (request, reply) => {
    const userId = currentUserId(request);
    const { id } = request.params as { id: string };
    if (!(await ownedLesson(userId, id)))
      return reply.code(404).send(NOT_FOUND);
    const parsed = activityOrderSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send(INVALID_INPUT);
    const result = await activityStore.reorder(
      userId,
      id,
      parsed.data.activityIds,
    );
    if (result === null) return reply.code(404).send(NOT_FOUND);
    if (result === "mismatch") return reply.code(400).send(INVALID_INPUT);
    return { activities: result.map(toActivityResponse) };
  });
}
