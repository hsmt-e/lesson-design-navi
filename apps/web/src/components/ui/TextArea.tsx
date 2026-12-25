import type { ComponentProps } from "react";
import { Field } from "./Field";
import type { FieldProps } from "./Field";

type Props = Omit<ComponentProps<"textarea">, "className"> & FieldProps;

export function TextArea({ id, label, hint, error, ...props }: Props) {
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      {(control) => <textarea rows={5} {...props} {...control} />}
    </Field>
  );
}
