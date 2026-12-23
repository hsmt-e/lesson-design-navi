import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <main>
      <h2>ページが見つかりません</h2>
      <p>
        <Link to="/lessons">授業の一覧へ</Link>
      </p>
    </main>
  );
}
