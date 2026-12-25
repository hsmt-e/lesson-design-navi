import type { ComponentProps } from "react";
import styles from "./ui.module.css";

type Props = Omit<ComponentProps<"button">, "className"> & {
  variant?: "primary" | "secondary" | "danger";
};

export function Button({
  variant = "primary",
  type = "button",
  ...props
}: Props) {
  return (
    <button
      {...props}
      type={type}
      className={`${styles.button} ${styles[variant]}`}
    />
  );
}
