import { z } from "zod";
import {
  DEVICE_VALUES,
  LESSON_STYLE_VALUES,
  ORIENTATION_VALUES,
  PAPER_SIZE_VALUES,
  PERSPECTIVE_VALUES,
  PRESENTATION_VALUES,
  SCHOOL_LEVEL_VALUES,
} from "./enums.generated.js";

const practiceSettingsSchema = z.strictObject({
  pairOther: z
    .string()
    .max(200)
    .refine((v) => !v.includes("\u0000"))
    .optional(),
  neriageOther: z
    .string()
    .max(200)
    .refine((v) => !v.includes("\u0000"))
    .optional(),
  limitOther: z
    .string()
    .max(200)
    .refine((v) => !v.includes("\u0000"))
    .optional(),
});

/** NUL 文字は PostgreSQL の文字列に保存できない(500 になる)ので、入力の検査で断る */
const noNul = (s: string) => !s.includes("\u0000");
const adjust = z.number().int().min(-1).max(1);
/** null で空にできる欄(更新で空に戻せる) */
const clearableText = (max: number) =>
  z.string().max(max).refine(noNul).nullable().optional();

const createLessonSchemaBase = z.object({
  unitName: clearableText(100),
  theme: clearableText(30),
  schoolLevel: z.enum(SCHOOL_LEVEL_VALUES),
  adjustSubjective: adjust.optional(),
  adjustDialogic: adjust.optional(),
  adjustDeep: adjust.optional(),
  // 0〜2個。空は「おまかせ」(未決。decisions.md)
  focusPerspectives: z.array(z.enum(PERSPECTIVE_VALUES)).max(2).optional(),
  durationMin: z.number().int().min(1).max(180).optional(),
  // 中身の形が決まるまで、空のオブジェクトだけを受ける(授業の本文などが入らないように)
  practiceSettings: practiceSettingsSchema.optional(),
  lessonStyle: z.enum(LESSON_STYLE_VALUES).optional(),
  presentation: z.enum(PRESENTATION_VALUES).optional(),
  device: z.enum(DEVICE_VALUES).nullable().optional(),
  deviceNote: clearableText(100),
  advancedTask: clearableText(500),
  minimumLine: clearableText(500),
});

/** 知らない項目(userId・status・expiresAt など)は、捨てられる。 */
const updateLessonSchemaBase = createLessonSchemaBase.partial();

const height = z.number().int().min(1).max(300);
export const profileUpdateSchema = z.object({
  lessonStyle: z.enum(LESSON_STYLE_VALUES).optional(),
  presentation: z.enum(PRESENTATION_VALUES).optional(),
  paperSize: z.enum(PAPER_SIZE_VALUES).optional(),
  orientation: z.enum(ORIENTATION_VALUES).optional(),
  nameField: z.boolean().optional(),
  answerHeightSmall: height.optional(),
  answerHeightMedium: height.optional(),
  answerHeightLarge: height.optional(),
});

/** 活動の入力(2-13 のAPIで使う)。1授業あたりの活動数の上限は 30。 */
export const MAX_ACTIVITIES_PER_LESSON = 30;
export const activityInputSchema = z.object({
  content: z.string().min(1).max(500).refine(noNul),
  plannedMin: z.number().int().min(1).max(120),
  boardPoint: z.string().max(500).refine(noNul).optional(),
});

/** 活動の更新の入力。どの項目も省略できる。boardPoint は、null で空にできる。知らない項目は、捨てられる。 */
export const activityUpdateSchema = activityInputSchema.partial().extend({
  boardPoint: z.string().max(500).refine(noNul).nullable().optional(),
});

/** 活動の並べ替えの入力。上限は、授業あたりの活動数と同じ。 */
export const activityOrderSchema = z.object({
  activityIds: z.array(z.string().min(1)).max(MAX_ACTIVITIES_PER_LESSON),
});

/** 画面から API に送る値の型 */
export type CreateLessonInput = z.input<typeof createLessonSchemaBase>;
export type UpdateLessonInput = z.input<typeof updateLessonSchemaBase>;
export type ProfileUpdateInput = z.input<typeof profileUpdateSchema>;

// 端末が「その他」以外なのに、「その他」の入力があるものは拒む
type DeviceValue = { device?: string | null; deviceNote?: string | null };
type IssueContext = {
  addIssue: (issue: {
    code: "custom";
    path: string[];
    message: string;
  }) => void;
};
function rejectDeviceNote(ctx: IssueContext) {
  ctx.addIssue({
    code: "custom",
    path: ["deviceNote"],
    message: "端末が「その他」のときだけ入力できます",
  });
}
// 作成: 端末を省いた場合も「その他」ではない
function checkDeviceNote(value: DeviceValue, ctx: IssueContext) {
  if (value.device !== "OTHER" && value.deviceNote) rejectDeviceNote(ctx);
}
// 更新: 端末を省いた場合は、今の端末が分からないので調べない
function checkDeviceNoteOnUpdate(value: DeviceValue, ctx: IssueContext) {
  if (value.device !== undefined) checkDeviceNote(value, ctx);
}

export const createLessonSchema =
  createLessonSchemaBase.superRefine(checkDeviceNote);

export const updateLessonSchema = updateLessonSchemaBase.superRefine(
  checkDeviceNoteOnUpdate,
);
