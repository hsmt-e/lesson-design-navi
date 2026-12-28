import { createLessonSchema } from "@lesson/shared";
import { Controller, useForm } from "react-hook-form";
import type { Control } from "react-hook-form";
import { Button } from "../../components/ui/Button";
import { ErrorMessage } from "../../components/ui/ErrorMessage";
import { Notice } from "../../components/ui/Notice";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { Select } from "../../components/ui/Select";
import { TextArea } from "../../components/ui/TextArea";
import { TextField } from "../../components/ui/TextField";
import { NOTICE, toRequestBody } from "./formValues";
import type { FormValues } from "./formValues";
import { useLeaveGuard } from "./useLeaveGuard";

const SCHOOL_LEVELS = [
  { value: "TOP", label: "進学校" },
  { value: "MID", label: "中堅校" },
  { value: "FOUNDATION", label: "基礎定着重視校" },
];
const DEVICES = [
  { value: "", label: "未選択" },
  { value: "ONE_PER_STUDENT_SCHOOL", label: "1人1台(学校貸与)" },
  { value: "ONE_PER_STUDENT_PERSONAL", label: "1人1台(個人所有)" },
  { value: "PHONE_ONLY", label: "スマホのみ" },
  { value: "ONE_PER_GROUP", label: "班で1台" },
  { value: "NO_DEVICE", label: "なし" },
  { value: "OTHER", label: "その他" },
];
const LEVELS = [
  { value: "-1", label: "1段下" },
  { value: "0", label: "標準" },
  { value: "1", label: "1段上" },
];
const PERSPECTIVES = [
  { value: "SUBJECTIVE", label: "主体的" },
  { value: "DIALOGIC", label: "対話的" },
  { value: "DEEP", label: "深い" },
];
const STYLES = [
  { value: "HANDOUT", label: "プリント中心" },
  { value: "BOARD_NOTE", label: "板書・ノート中心" },
];
const PRESENTATIONS = [
  { value: "BOARD_ONLY", label: "黒板・ホワイトボードのみ" },
  { value: "WITH_PROJECTION", label: "投影も使う" },
];

type ChoiceName =
  | "adjustSubjective"
  | "adjustDialogic"
  | "adjustDeep"
  | "lessonStyle"
  | "presentation";

function Choice({
  control,
  name,
  legend,
  options,
}: {
  control: Control<FormValues>;
  name: ChoiceName;
  legend: string;
  options: { value: string; label: string }[];
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <SegmentedControl
          legend={legend}
          name={name}
          options={options}
          value={field.value}
          onChange={field.onChange}
        />
      )}
    />
  );
}

export function LessonForm({
  defaultValues,
  onSave,
  isSaving,
  saved,
  warnTextLoss,
  errorText,
}: {
  defaultValues: FormValues;
  onSave: (
    body: ReturnType<typeof createLessonSchema.parse>,
    done: () => void,
    markSaved: () => void,
  ) => void;
  isSaving: boolean;
  saved?: boolean;
  warnTextLoss?: boolean;
  errorText?: string;
}) {
  const {
    register,
    handleSubmit,
    control,
    watch,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({ defaultValues });
  const [sourceText, device, lessonStyle] = watch([
    "sourceText",
    "device",
    "lessonStyle",
  ]);
  const studentContext = watch("studentContext");
  const allowLeave = useLeaveGuard(
    isDirty || sourceText !== "" || studentContext !== "",
  );

  const onSubmit = handleSubmit((values) => {
    const body = toRequestBody(values);
    const result = createLessonSchema.safeParse(body);
    if (!result.success) {
      for (const issue of result.error.issues) {
        setError(issue.path[0] as keyof FormValues, {
          message: "入力の内容を確認してください",
        });
      }
      return;
    }
    const hasText = values.sourceText !== "" || values.studentContext !== "";
    if (
      warnTextLoss &&
      hasText &&
      !window.confirm("保存すると、本文と生徒の実情は消えます。保存しますか?")
    ) {
      return;
    }
    onSave(result.data, allowLeave, () => reset(values, { keepValues: true }));
  });

  return (
    <form noValidate onSubmit={(e) => void onSubmit(e)}>
      <TextArea
        label="授業資産のテキスト"
        hint={`${sourceText.length} / 8000文字`}
        error={errors.sourceText?.message}
        {...register("sourceText", {
          maxLength: { value: 8000, message: "8000文字以内にしてください" },
        })}
      />
      <Notice tone="warning">{NOTICE}</Notice>
      <TextArea
        label="生徒の実情(任意)"
        hint="例: 前回は時間が足りなかった。記述が苦手な生徒が多い"
        error={errors.studentContext?.message}
        {...register("studentContext", {
          maxLength: { value: 1000, message: "1000文字以内にしてください" },
        })}
      />
      <Notice tone="warning">{NOTICE}</Notice>

      <TextField
        label="授業のテーマ(任意・30文字まで)"
        maxLength={30}
        error={errors.theme?.message}
        {...register("theme")}
      />
      <Notice tone="warning">{NOTICE}</Notice>
      <TextField
        label="単元(任意)"
        error={errors.unitName?.message}
        {...register("unitName")}
      />
      <Select
        label="学校レベル"
        options={SCHOOL_LEVELS}
        {...register("schoolLevel")}
      />
      <TextField
        label="授業時間(分)"
        type="number"
        error={errors.durationMin?.message}
        {...register("durationMin", { valueAsNumber: true })}
      />

      <Choice
        control={control}
        name="adjustSubjective"
        legend="主体的"
        options={LEVELS}
      />
      <Choice
        control={control}
        name="adjustDialogic"
        legend="対話的"
        options={LEVELS}
      />
      <Choice
        control={control}
        name="adjustDeep"
        legend="深い"
        options={LEVELS}
      />

      <fieldset>
        <legend>重点の観点(2つまで。選ばなければ「おまかせ」)</legend>
        {PERSPECTIVES.map((p) => (
          <label key={p.value}>
            <input
              type="checkbox"
              value={p.value}
              {...register("focusPerspectives")}
            />
            {p.label}
          </label>
        ))}
        <ErrorMessage>{errors.focusPerspectives?.message}</ErrorMessage>
      </fieldset>

      <Select label="端末" options={DEVICES} {...register("device")} />
      {device === "OTHER" && (
        <>
          <TextField
            label="端末の「その他」"
            error={errors.deviceNote?.message}
            {...register("deviceNote")}
          />
          <Notice tone="warning">{NOTICE}</Notice>
        </>
      )}

      <Choice
        control={control}
        name="lessonStyle"
        legend="授業の形"
        options={STYLES}
      />
      <p>
        {lessonStyle === "HANDOUT"
          ? "プリントを作ります。確認画面では「解答欄の区分」を選びます。"
          : "板書計画を作ります。確認画面では「ノートに書く量」を選びます。"}
      </p>
      <Choice
        control={control}
        name="presentation"
        legend="提示設備"
        options={PRESENTATIONS}
      />

      <fieldset>
        <legend>活動の進め方(任意)</legend>
        <TextField
          label="ペア学習の進め方(その他)"
          maxLength={200}
          {...register("pairOther")}
        />
        <Notice tone="warning">{NOTICE}</Notice>
        <TextField
          label="練り上げの進め方(その他)"
          maxLength={200}
          {...register("neriageOther")}
        />
        <Notice tone="warning">{NOTICE}</Notice>
        <TextField
          label="1回の上限(その他)"
          maxLength={200}
          {...register("limitOther")}
        />
        <Notice tone="warning">{NOTICE}</Notice>
      </fieldset>

      <TextArea
        label="発展課題(任意)"
        error={errors.advancedTask?.message}
        {...register("advancedTask")}
      />
      <Notice tone="warning">{NOTICE}</Notice>
      <TextArea
        label="最低ライン(任意)"
        error={errors.minimumLine?.message}
        {...register("minimumLine")}
      />
      <Notice tone="warning">{NOTICE}</Notice>

      <ErrorMessage>{errorText}</ErrorMessage>
      {saved && !isDirty && <p role="status">保存しました</p>}
      <Notice tone="warning">{NOTICE}</Notice>
      <Button type="submit" disabled={isSaving}>
        保存する
      </Button>
    </form>
  );
}
