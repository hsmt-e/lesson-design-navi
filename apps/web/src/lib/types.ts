// API の応答の形。apps/api の toLessonResponse などと合わせる(日時は、JSON では文字列)
import type {
  DeviceValue,
  LessonStatusValue,
  LessonStyleValue,
  PerspectiveValue,
  PresentationValue,
  SchoolLevelValue,
} from "@lesson/shared";

export type Lesson = {
  id: string;
  unitName: string | null;
  theme: string | null;
  schoolLevel: SchoolLevelValue;
  adjustSubjective: number;
  adjustDialogic: number;
  adjustDeep: number;
  focusPerspectives: PerspectiveValue[];
  durationMin: number;
  practiceSettings: {
    pairOther?: string;
    neriageOther?: string;
    limitOther?: string;
  };
  status: LessonStatusValue;
  lessonStyle: LessonStyleValue;
  presentation: PresentationValue;
  device: DeviceValue | null;
  deviceNote: string | null;
  advancedTask: string | null;
  minimumLine: string | null;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
};

export type Me = {
  user: { id: string; email: string };
  needsTermsAgreement: boolean;
};
