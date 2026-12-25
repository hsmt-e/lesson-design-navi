import type { ReactNode } from "react";
import styles from "./ui.module.css";

export function ErrorMessage({
  id,
  children,
}: {
  id?: string;
  children?: ReactNode;
}) {
  if (!children) return null;
  return (
    <span id={id} role="alert" className={styles.error}>
      {children}
    </span>
  );
}
