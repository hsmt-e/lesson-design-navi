import type { FastifyInstance, FastifyRequest } from "fastify";
import {
  PROFILE_DEFAULTS,
  createLessonSchema,
  profileUpdateSchema,
  updateLessonSchema,
  type ProfileValues,
} from "@lesson/shared";
import type { RequireTermsAgreement } from "../auth/require-terms.js";
import { getOwnedLesson } from "./lesson-access.js";
import type { LessonModuleDeps, LessonRecord } from "./stores.js";

export type LessonRouteDeps = LessonModuleDeps & {
  now: () => Date;
  requireTermsAgreement: RequireTermsAgreement;
};

/** 保存期限(日)。decisions.md の D-2 に合わせる。更新しても延長しない。 */
export const LESSON_TTL_DAYS = 30;
const LESSON_TTL_MS = LESSON_TTL_DAYS * 24 * 60 * 60 * 1000;
const NOT_FOUND = { error: "not_found" } as const;
const INVALID_INPUT = { error: "invalid_input" } as const;

function currentUserId(request: FastifyRequest): string {
  const user = request.user;
  if (!user) throw new Error("protected route reached without a user");
  return user.id;
}

function toLessonResponse(l: LessonRecord) {
  return {
    id: l.id,
    unitName: l.unitName,
    theme: l.theme,
    schoolLevel: l.schoolLevel,
    adjustSubjective: l.adjustSubjective,
    adjustDialogic: l.adjustDialogic,
    adjustDeep: l.adjustDeep,
    focusPerspectives: l.focusPerspectives,
    durationMin: l.durationMin,
    practiceSettings: l.practiceSettings,
    status: l.status,
    lessonStyle: l.lessonStyle,
    presentation: l.presentation,
    device: l.device,
    deviceNote: l.deviceNote,
    advancedTask: l.advancedTask,
    minimumLine: l.minimumLine,
    expiresAt: l.expiresAt,
    createdAt: l.createdAt,
    updatedAt: l.updatedAt,
  };
}

function toProfileResponse(p: ProfileValues) {
  return {
    lessonStyle: p.lessonStyle,
    presentation: p.presentation,
    paperSize: p.paperSize,
    orientation: p.orientation,
    nameField: p.nameField,
    answerHeightSmall: p.answerHeightSmall,
    answerHeightMedium: p.answerHeightMedium,
    answerHeightLarge: p.answerHeightLarge,
  };
}

export function registerLessonRoutes(
  scope: FastifyInstance,
  deps: LessonRouteDeps,
): void {
  const { lessonStore, profileStore, now } = deps;
  const agreed = { onRequest: deps.requireTermsAgreement };

  scope.get("/lessons", async (request) => {
    const lessons = await lessonStore.list(currentUserId(request), now());
    return { lessons: lessons.map(toLessonResponse) };
  });

  scope.post("/lessons", agreed, async (request, reply) => {
    const parsed = createLessonSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send(INVALID_INPUT);
    const userId = currentUserId(request);
    const input = parsed.data;
    const profile = (await profileStore.find(userId)) ?? PROFILE_DEFAULTS;
    const created = await lessonStore.create({
      userId,
      unitName: input.unitName ?? null,
      theme: input.theme ?? null,
      schoolLevel: input.schoolLevel,
      adjustSubjective: input.adjustSubjective ?? 0,
      adjustDialogic: input.adjustDialogic ?? 0,
      adjustDeep: input.adjustDeep ?? 0,
      focusPerspectives: input.focusPerspectives ?? [],
      durationMin: input.durationMin ?? 50,
      practiceSettings: input.practiceSettings ?? {},
      status: "DRAFT",
      lessonStyle: input.lessonStyle ?? profile.lessonStyle,
      presentation: input.presentation ?? profile.presentation,
      device: input.device ?? null,
      deviceNote: input.deviceNote ?? null,
      advancedTask: input.advancedTask ?? null,
      minimumLine: input.minimumLine ?? null,
      expiresAt: new Date(now().getTime() + LESSON_TTL_MS),
    });
    return reply.code(201).send({ lesson: toLessonResponse(created) });
  });

  scope.get("/lessons/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const lesson = await getOwnedLesson(
      lessonStore,
      currentUserId(request),
      id,
      now(),
    );
    if (!lesson) return reply.code(404).send(NOT_FOUND);
    return { lesson: toLessonResponse(lesson) };
  });

  scope.patch("/lessons/:id", agreed, async (request, reply) => {
    const userId = currentUserId(request);
    const { id } = request.params as { id: string };
    // 持ち主の確認を先に行う(400と404の違いで、授業の存在が分からないようにする)
    const owned = await getOwnedLesson(lessonStore, userId, id, now());
    if (!owned) return reply.code(404).send(NOT_FOUND);
    const parsed = updateLessonSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send(INVALID_INPUT);
    const updated = await lessonStore.updateOwned(userId, id, parsed.data);
    if (!updated) return reply.code(404).send(NOT_FOUND);
    return { lesson: toLessonResponse(updated) };
  });

  scope.delete("/lessons/:id", async (request, reply) => {
    const userId = currentUserId(request);
    const { id } = request.params as { id: string };
    const owned = await getOwnedLesson(lessonStore, userId, id, now());
    if (!owned) return reply.code(404).send(NOT_FOUND);
    const deleted = await lessonStore.deleteOwned(userId, id);
    if (!deleted) return reply.code(404).send(NOT_FOUND);
    return reply.code(204).send();
  });

  scope.get("/profile", async (request) => {
    const profile = await profileStore.find(currentUserId(request));
    return { profile: toProfileResponse(profile ?? PROFILE_DEFAULTS) };
  });

  scope.put("/profile", async (request, reply) => {
    const parsed = profileUpdateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send(INVALID_INPUT);
    const saved = await profileStore.upsert(
      currentUserId(request),
      parsed.data,
    );
    return { profile: toProfileResponse(saved) };
  });
}
