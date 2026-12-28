import { DEFAULT_VALUES } from "./formValues";
import type { FormValues } from "./formValues";

// 保存した授業を、フォームの値にする。本文と生徒の実情は保存していないので空
export function toFormValues(lesson: Record<string, unknown>): FormValues {
  const text = (value: unknown, fallback = "") =>
    typeof value === "string" ? value : fallback;
  const level = (value: unknown) => String(value ?? 0);
  const practice = (lesson.practiceSettings ?? {}) as Record<string, unknown>;
  return {
    ...DEFAULT_VALUES,
    unitName: text(lesson.unitName),
    theme: text(lesson.theme),
    schoolLevel: text(lesson.schoolLevel, DEFAULT_VALUES.schoolLevel),
    durationMin: Number(lesson.durationMin ?? DEFAULT_VALUES.durationMin),
    adjustSubjective: level(lesson.adjustSubjective),
    adjustDialogic: level(lesson.adjustDialogic),
    adjustDeep: level(lesson.adjustDeep),
    focusPerspectives: (lesson.focusPerspectives ?? []) as string[],
    device: text(lesson.device),
    deviceNote: text(lesson.deviceNote),
    lessonStyle: text(lesson.lessonStyle, DEFAULT_VALUES.lessonStyle),
    presentation: text(lesson.presentation, DEFAULT_VALUES.presentation),
    advancedTask: text(lesson.advancedTask),
    minimumLine: text(lesson.minimumLine),
    pairOther: text(practice.pairOther),
    neriageOther: text(practice.neriageOther),
    limitOther: text(practice.limitOther),
  };
}
