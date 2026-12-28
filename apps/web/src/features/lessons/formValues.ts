export const NOTICE =
  "生徒の氏名・学校名・連絡先など、個人を特定できる情報は入力しないでください。成績・出欠・健康・障害や特性・家庭状況・生活指導・相談内容なども、入力しないでください。入力した内容は、AIの処理のため、外部のAIサービスへ送られます。入力した本文は、サーバーに保存されません(画面を閉じると消えます)。";

export type FormValues = {
  sourceText: string;
  studentContext: string;
  unitName: string;
  theme: string;
  schoolLevel: string;
  durationMin: number;
  adjustSubjective: string;
  adjustDialogic: string;
  adjustDeep: string;
  focusPerspectives: string[];
  device: string;
  deviceNote: string;
  lessonStyle: string;
  presentation: string;
  advancedTask: string;
  minimumLine: string;
  pairOther: string;
  neriageOther: string;
  limitOther: string;
};

export const DEFAULT_VALUES: FormValues = {
  sourceText: "",
  studentContext: "",
  unitName: "",
  theme: "",
  schoolLevel: "MID",
  durationMin: 50,
  adjustSubjective: "0",
  adjustDialogic: "0",
  adjustDeep: "0",
  focusPerspectives: [],
  device: "",
  deviceNote: "",
  lessonStyle: "HANDOUT",
  presentation: "BOARD_ONLY",
  advancedTask: "",
  minimumLine: "",
  pairOther: "",
  neriageOther: "",
  limitOther: "",
};

const orNull = (text: string) => (text.trim() === "" ? null : text);

// 本文(sourceText)と生徒の実情(studentContext)は、ここに入れない
export function toRequestBody(values: FormValues) {
  return {
    unitName: orNull(values.unitName),
    theme: orNull(values.theme),
    schoolLevel: values.schoolLevel,
    durationMin: values.durationMin,
    adjustSubjective: Number(values.adjustSubjective),
    adjustDialogic: Number(values.adjustDialogic),
    adjustDeep: Number(values.adjustDeep),
    focusPerspectives: values.focusPerspectives,
    device: orNull(values.device),
    deviceNote: values.device === "OTHER" ? orNull(values.deviceNote) : null,
    lessonStyle: values.lessonStyle,
    presentation: values.presentation,
    practiceSettings: Object.fromEntries(
      (["pairOther", "neriageOther", "limitOther"] as const)
        .filter((key) => values[key].trim() !== "")
        .map((key) => [key, values[key]]),
    ),
    advancedTask: orNull(values.advancedTask),
    minimumLine: orNull(values.minimumLine),
  };
}
