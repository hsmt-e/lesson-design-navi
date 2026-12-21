/** 活動の窓口の約束。持ち主(授業の userId)を指定しない取得は、作らない。 */
export type ActivityRecord = {
  id: string;
  lessonId: string;
  position: number;
  content: string;
  plannedMin: number;
  boardPoint: string | null;
  editedByTeacher: boolean;
};

/** 変更できる項目だけ。lessonId・position は、型のうえでも入らない。 */
export type ActivityPatch = {
  content?: string | undefined;
  plannedMin?: number | undefined;
  boardPoint?: string | null | undefined;
};

export type NewActivity = {
  content: string;
  plannedMin: number;
  boardPoint?: string | undefined;
};

export type AddActivityResult =
  | { kind: "created"; activity: ActivityRecord }
  | { kind: "limit" }
  | { kind: "not_found" };

export interface ActivityStore {
  /** 持ち主の授業の活動を、位置の順に返す */
  list(userId: string, lessonId: string): Promise<ActivityRecord[]>;
  /** 活動のIDから探す。授業の持ち主で絞る(期限は、ルートが getOwnedLesson で確かめる) */
  findOwned(userId: string, id: string): Promise<ActivityRecord | null>;
  add(
    userId: string,
    lessonId: string,
    input: NewActivity,
    max: number,
  ): Promise<AddActivityResult>;
  updateOwned(
    userId: string,
    id: string,
    patch: ActivityPatch,
  ): Promise<ActivityRecord | null>;
  deleteOwned(userId: string, id: string): Promise<boolean>;
  /** 授業が無ければ null。ID の集合が合わなければ "mismatch"。成功なら、並べ替えたあとの一覧 */
  reorder(
    userId: string,
    lessonId: string,
    orderedIds: string[],
  ): Promise<ActivityRecord[] | "mismatch" | null>;
}
