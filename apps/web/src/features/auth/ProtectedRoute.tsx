import { useState } from "react";
import { Navigate, Outlet } from "react-router";
import { Spinner } from "../../components/ui/Spinner";
import { useMe } from "../../hooks/useMe";

export function ProtectedRoute() {
  const me = useMe();
  const [seen, setSeen] = useState(false);
  if (me.data && !seen) setSeen(true);

  if (me.data === null && !seen) return <Navigate to="/login" replace />;
  if (me.data || (me.data === null && seen)) {
    // ログインが切れても画面を残す。先に消すと、離脱の確認が出ない
    return (
      <>
        <Outlet />
        {me.data === null && <Navigate to="/login" replace />}
      </>
    );
  }
  if (me.isPending) {
    return (
      <main>
        <Spinner />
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
