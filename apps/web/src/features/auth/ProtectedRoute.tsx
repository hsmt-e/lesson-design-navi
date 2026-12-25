import { Navigate, Outlet } from "react-router";
import { useMe } from "../../hooks/useMe";

export function ProtectedRoute() {
  const me = useMe();

  if (me.data === null) return <Navigate to="/login" replace />;
  if (me.data) return <Outlet />;
  if (me.isPending) {
    return (
      <main>
        <p role="status">
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 3a9 9 0 1 1-9 9"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
            >
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="0 12 12"
                to="360 12 12"
                dur="1s"
                repeatCount="indefinite"
              />
            </path>
          </svg>{" "}
          読み込み中
        </p>
      </main>
    );
  }
  return (
    <main>
      <p role="alert">ログインの状態を確認できませんでした。</p>
      <button type="button" onClick={() => void me.refetch()}>
        もう一度試す
      </button>
    </main>
  );
}
