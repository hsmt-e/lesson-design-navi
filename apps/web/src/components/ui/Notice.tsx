import type { ReactNode } from "react";
import styles from "./ui.module.css";

// 閉じるボタンは持たない(常に表示する注意に使うため)
export function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "warning";
  children: ReactNode;
}) {
  return (
    <div role="note" className={`${styles.notice} ${styles[tone]}`}>
      {children}
    </div>
  );
}
