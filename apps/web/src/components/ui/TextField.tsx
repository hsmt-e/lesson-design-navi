import type { ComponentProps } from "react";
import { Field } from "./Field";
import type { FieldProps } from "./Field";

type Props = Omit<ComponentProps<"input">, "className"> & FieldProps;

export function TextField({ id, label, hint, error, ...props }: Props) {
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      {(control) => <input {...props} {...control} />}
    </Field>
  );
}
