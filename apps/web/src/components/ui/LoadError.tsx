import { Button } from "./Button";
import { ErrorMessage } from "./ErrorMessage";

// 取得に失敗したときの表示。文言と再試行の中身は、呼ぶ側が渡す
export function LoadError({
  children,
  onRetry,
  busy = false,
}: {
  children: string;
  onRetry: () => void;
  busy?: boolean;
}) {
  return (
    <div>
      <p>
        <ErrorMessage>{children}</ErrorMessage>
      </p>
      <Button variant="secondary" onClick={onRetry} disabled={busy}>
        もう一度試す
      </Button>
    </div>
  );
}
