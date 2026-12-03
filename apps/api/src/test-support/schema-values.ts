// schema.prisma から、自動で作った(2-9)。手で直さない。
export const PAPER_SIZES = ["A4", "B4", "A3"] as const;
export const PAPER_SIZE_DEFAULT = "A4";
export const SCHOOL_LEVELS = ["TOP", "MID", "FOUNDATION"] as const;
export const LESSON_STATUSES = ["DRAFT", "CONFIRMED", "GENERATING"] as const;

/** 候補から、除く値を除いた最初の値を返す(「既定値と違う値」を選ぶ用) */
export function pickOther(
  values: readonly string[],
  ...excluded: string[]
): string {
  const found = values.find((v) => !excluded.includes(v));
  if (!found) throw new Error("別の値を選べません");
  return found;
}
