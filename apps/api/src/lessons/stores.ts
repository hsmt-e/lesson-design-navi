import type { ActivityStore } from "./activity-stores.js";
import type {
  DeviceValue,
  LessonStatusValue,
  LessonStyleValue,
  PerspectiveValue,
  PresentationValue,
  ProfileValues,
  SchoolLevelValue,
} from "@lesson/shared";

/** 一覧の上限(新しい順)。作成数の上限は未決(decisions.md)。 */
export const LESSON_LIST_LIMIT = 100;

export type LessonRecord = {
  id: string;
  userId: string;
  unitName: string | null;
  theme: string | null;
  schoolLevel: SchoolLevelValue;
  adjustSubjective: number;
  adjustDialogic: number;
  adjustDeep: number;
  focusPerspectives: PerspectiveValue[];
  durationMin: number;
  practiceSettings: unknown;
  status: LessonStatusValue;
  lessonStyle: LessonStyleValue;
  presentation: PresentationValue;
  device: DeviceValue | null;
  deviceNote: string | null;
  advancedTask: string | null;
  minimumLine: string | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type NewLesson = Omit<LessonRecord, "id" | "createdAt" | "updatedAt">;

/** 変更できる項目だけ。userId・status・expiresAt は、型のうえでも入らない。 */
export type LessonPatch = Partial<
  Omit<
    LessonRecord,
    "id" | "userId" | "status" | "expiresAt" | "createdAt" | "updatedAt"
  >
>;

/** 持ち主を指定しない取得は、作らない(必ず userId を取る)。 */
export interface LessonStore {
  list(userId: string, now: Date): Promise<LessonRecord[]>;
  findOwned(userId: string, id: string): Promise<LessonRecord | null>;
  create(data: NewLesson): Promise<LessonRecord>;
  updateOwned(
    userId: string,
    id: string,
    patch: LessonPatch,
  ): Promise<LessonRecord | null>;
  deleteOwned(userId: string, id: string): Promise<boolean>;
}

export interface ProfileStore {
  find(userId: string): Promise<ProfileValues | null>;
  upsert(userId: string, patch: Partial<ProfileValues>): Promise<ProfileValues>;
}

export type LessonModuleDeps = {
  lessonStore: LessonStore;
  profileStore: ProfileStore;
  /** 活動の窓口。渡さないと、活動のAPIは登録されない(偽の窓口のテスト用アプリは、渡さない) */
  activityStore?: ActivityStore;
};
