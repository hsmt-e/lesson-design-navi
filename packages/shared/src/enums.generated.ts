// 自動生成: apps/api/prisma/schema.prisma の enum から作った。手で直さない。

export const SCHOOL_LEVEL_VALUES = ["TOP", "MID", "FOUNDATION"] as const;
export type SchoolLevelValue = (typeof SCHOOL_LEVEL_VALUES)[number];

export const LESSON_STYLE_VALUES = ["HANDOUT", "BOARD_NOTE"] as const;
export type LessonStyleValue = (typeof LESSON_STYLE_VALUES)[number];

export const PRESENTATION_VALUES = ["BOARD_ONLY", "WITH_PROJECTION"] as const;
export type PresentationValue = (typeof PRESENTATION_VALUES)[number];

export const PERSPECTIVE_VALUES = ["SUBJECTIVE", "DIALOGIC", "DEEP"] as const;
export type PerspectiveValue = (typeof PERSPECTIVE_VALUES)[number];

export const DEVICE_VALUES = [
  "ONE_PER_STUDENT_SCHOOL",
  "ONE_PER_STUDENT_PERSONAL",
  "PHONE_ONLY",
  "ONE_PER_GROUP",
  "NO_DEVICE",
  "OTHER",
] as const;
export type DeviceValue = (typeof DEVICE_VALUES)[number];

export const LESSON_STATUS_VALUES = [
  "DRAFT",
  "CONFIRMED",
  "GENERATING",
] as const;
export type LessonStatusValue = (typeof LESSON_STATUS_VALUES)[number];

export const PAPER_SIZE_VALUES = ["A4", "B4", "A3"] as const;
export type PaperSizeValue = (typeof PAPER_SIZE_VALUES)[number];

export const ORIENTATION_VALUES = ["LANDSCAPE", "PORTRAIT"] as const;
export type OrientationValue = (typeof ORIENTATION_VALUES)[number];
