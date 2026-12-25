import { Spinner } from "../../components/ui/Spinner";
import { Navigate, Outlet } from "react-router";
import { useMe } from "../../hooks/useMe";

export function ProtectedRoute() {
  const me = useMe();

  if (me.data === null) return <Navigate to="/login" replace />;
  if (me.data) return <Outlet />;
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
