import { useState } from "react";
import { Link } from "react-router";
import { useLessons } from "../../hooks/useLessons";
import { LessonList } from "./LessonList";

export function LessonListPage() {
  const { data, isPending, refetch } = useLessons();
  const [now] = useState(() => Date.now());
  return (
    <main>
      <h2>授業の一覧</h2>
      <p>
        <Link to="/lessons/new">授業を作る</Link>
      </p>
      <LessonList
        lessons={data}
        isPending={isPending}
        now={now}
        onRetry={() => void refetch()}
      />
    </main>
  );
}
