import { useId } from "react";
import type { ReactNode } from "react";
import { ErrorMessage } from "./ErrorMessage";
import styles from "./ui.module.css";

export type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
};

type ControlProps = {
  id: string;
  className: string | undefined;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
};

// ラベル、説明、エラーと、入力欄をひも付ける
export function Field({
  id,
  label,
  hint,
  error,
  children,
}: FieldProps & {
  id?: string;
  children: (control: ControlProps) => ReactNode;
}) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  return (
    <div className={styles.field}>
      <label htmlFor={fieldId}>{label}</label>
      {children({
        id: fieldId,
        className: styles.control,
        "aria-invalid": error ? true : undefined,
        "aria-describedby":
          [hintId, errorId].filter(Boolean).join(" ") || undefined,
      })}
      {hint && (
        <span id={hintId} className={styles.hint}>
          {hint}
        </span>
      )}
      <ErrorMessage id={errorId}>{error}</ErrorMessage>
    </div>
  );
}
