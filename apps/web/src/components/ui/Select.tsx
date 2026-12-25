import type { ComponentProps } from "react";
import { Field } from "./Field";
import type { FieldProps } from "./Field";

type Props = Omit<ComponentProps<"select">, "className" | "children"> &
  FieldProps & { options: readonly { value: string; label: string }[] };

export function Select({ id, label, hint, error, options, ...props }: Props) {
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      {(control) => (
        <select {...props} {...control}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
