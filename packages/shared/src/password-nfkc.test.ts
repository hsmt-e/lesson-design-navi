import { describe, expect, it } from "vitest";
import { passwordSchema } from "./password.js";

describe("パスワードの長さは、NFKC 正規化のあとで数える", () => {
  it("正規化で短くなる入力は、短いと断る", () => {
    // 半角の「ｶﾞ」2文字は、正規化すると「ガ」1文字になる(12文字 → 6文字)
    expect(passwordSchema.safeParse("ｶﾞ".repeat(6)).success).toBe(false);
  });
  it("正規化で長くなる入力は、長さを満たせば通る", () => {
    // 「㍿」は、正規化すると「株式会社」の4文字になる
    expect(passwordSchema.safeParse("㍿".repeat(3)).success).toBe(true);
  });
});
