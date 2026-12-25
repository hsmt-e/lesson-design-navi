import type { ReactNode } from "react";
import styles from "./ui.module.css";

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "info" | "warning";
  children: ReactNode;
}) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}
