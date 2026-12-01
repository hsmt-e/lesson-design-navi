// 自動生成: schema.prisma の ClassroomProfile の @default から作った。手で直さない。
import type {
  LessonStyleValue,
  OrientationValue,
  PaperSizeValue,
  PresentationValue,
} from "./enums.generated.js";

export type ProfileValues = {
  lessonStyle: LessonStyleValue;
  presentation: PresentationValue;
  paperSize: PaperSizeValue;
  orientation: OrientationValue;
  nameField: boolean;
  answerHeightSmall: number;
  answerHeightMedium: number;
  answerHeightLarge: number;
};

export const PROFILE_DEFAULTS: ProfileValues = {
  lessonStyle: "HANDOUT",
  presentation: "BOARD_ONLY",
  paperSize: "A4",
  orientation: "LANDSCAPE",
  nameField: true,
  answerHeightSmall: 25,
  answerHeightMedium: 45,
  answerHeightLarge: 80,
};
