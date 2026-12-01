import { PROFILE_DEFAULTS, type ProfileValues } from "@lesson/shared";
import {
  LESSON_LIST_LIMIT,
  type LessonPatch,
  type LessonRecord,
  type LessonStore,
  type NewLesson,
  type ProfileStore,
} from "../lessons/stores.js";

function definedOnly<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined),
  ) as Partial<T>;
}

export function createFakeLessonStore(seed: LessonRecord[] = []) {
  const rows = new Map<string, LessonRecord>(seed.map((r) => [r.id, { ...r }]));
  let seq = 0;
  const store: LessonStore = {
    async list(userId, now) {
      return [...rows.values()]
        .filter((r) => r.userId === userId && r.expiresAt > now)
        .sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime())
        .slice(0, LESSON_LIST_LIMIT)
        .map((r) => ({ ...r }));
    },
    async findOwned(userId, id) {
      const r = rows.get(id);
      return r && r.userId === userId ? { ...r } : null;
    },
    async create(data: NewLesson) {
      seq += 1;
      const rec: LessonRecord = {
        ...data,
        id: `new-${seq}`,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      rows.set(rec.id, rec);
      return { ...rec };
    },
    async updateOwned(userId, id, patch: LessonPatch) {
      const r = rows.get(id);
      if (!r || r.userId !== userId) return null;
      const next = { ...r, ...definedOnly(patch), updatedAt: new Date() };
      rows.set(id, next);
      return { ...next };
    },
    async deleteOwned(userId, id) {
      const r = rows.get(id);
      if (!r || r.userId !== userId) return false;
      rows.delete(id);
      return true;
    },
  };
  return { store, rows };
}

export function createFakeProfileStore() {
  const rows = new Map<string, ProfileValues>();
  const store: ProfileStore = {
    async find(userId) {
      const r = rows.get(userId);
      return r ? { ...r } : null;
    },
    async upsert(userId, patch) {
      const next = {
        ...(rows.get(userId) ?? PROFILE_DEFAULTS),
        ...definedOnly(patch),
      };
      rows.set(userId, next);
      return { ...next };
    },
  };
  return { store, rows };
}
