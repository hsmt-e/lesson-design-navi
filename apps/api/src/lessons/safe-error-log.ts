/**
 * ログに出してよいのは、エラーの種類(name)とコード(code)だけ。
 * message・meta・引数は出さない(Prismaのエラー文に、利用者の入力文が混ざることがあるため)。
 */
export function describeErrorForLog(error: unknown): {
  name: string;
  code?: string;
} {
  if (typeof error !== "object" || error === null)
    return { name: "UnknownError" };
  const e = error as { name?: unknown; code?: unknown };
  return {
    name: typeof e.name === "string" ? e.name : "UnknownError",
    ...(typeof e.code === "string" ? { code: e.code } : {}),
  };
}
