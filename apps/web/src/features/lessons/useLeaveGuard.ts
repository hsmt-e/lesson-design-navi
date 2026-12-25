import { useEffect, useRef } from "react";
import { useBlocker } from "react-router";

// 未保存の入力があるときは、確認してから画面を離れる
export function useLeaveGuard(isDirty: boolean) {
  const allowed = useRef(false);

  useBlocker(
    () =>
      isDirty &&
      !allowed.current &&
      !window.confirm("入力した内容は消えます。移動しますか?"),
  );

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  return () => {
    allowed.current = true;
  };
}
