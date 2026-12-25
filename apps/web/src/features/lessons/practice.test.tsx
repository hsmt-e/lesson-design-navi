import { createLessonSchema } from "@lesson/shared";
import { describe, expect, it } from "vitest";
import { DEFAULT_VALUES, toRequestBody } from "./formValues";
import { toFormValues } from "./toFormValues";

const values = {
  ...DEFAULT_VALUES,
  unitName: "二次関数",
  adjustSubjective: "-1",
  adjustDialogic: "1",
  adjustDeep: "1",
  focusPerspectives: ["DEEP"],
  device: "OTHER",
  deviceNote: "共用PC",
  pairOther: "隣の席と2分",
  neriageOther: "4人班",
  limitOther: "5分",
};

describe("活動の進め方と編集", () => {
  it("保存した値を、フォームに戻せる", () => {
    expect(toFormValues(toRequestBody(values))).toEqual(values);
  });

  it("空の進め方は、送らない", () => {
    expect(toRequestBody(DEFAULT_VALUES).practiceSettings).toEqual({});
  });

  it.each([
    [{ pairOther: "a".repeat(200) }, true],
    [{ pairOther: "a".repeat(201) }, false],
    [{ neriageOther: "a".repeat(201) }, false],
    [{ limitOther: "a".repeat(201) }, false],
    [{ pairOther: "a\u0000b" }, false],
    [{ neriageOther: "a\u0000b" }, false],
    [{ limitOther: "a\u0000b" }, false],
    [{ sourceText: "本文" }, false],
  ])("practiceSettings の形を検査する(%#)", (practiceSettings, ok) => {
    const body = { schoolLevel: "MID", practiceSettings };
    expect(createLessonSchema.safeParse(body).success).toBe(ok);
  });
});
