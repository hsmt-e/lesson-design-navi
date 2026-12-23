import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
/** 正規化する前の上限(極端に長い入力を、正規化の前に断る) */
const PASSWORD_RAW_MAX_LENGTH = 1024;

/** 長さは、ハッシュ化するときと同じ NFKC 正規化のあとで数える */
export const normalizedPassword = (checked: z.ZodString) =>
  z
    .string()
    .max(PASSWORD_RAW_MAX_LENGTH)
    .transform((s) => s.normalize("NFKC"))
    .pipe(checked);

export const passwordSchema = normalizedPassword(
  z
    .string()
    .min(
      PASSWORD_MIN_LENGTH,
      `パスワードは${PASSWORD_MIN_LENGTH}文字以上にしてください`,
    )
    .max(
      PASSWORD_MAX_LENGTH,
      `パスワードは${PASSWORD_MAX_LENGTH}文字以内にしてください`,
    ),
);
