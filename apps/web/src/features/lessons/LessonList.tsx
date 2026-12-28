import { Link } from "react-router";
import { LoadError } from "../../components/ui/LoadError";
import { Spinner } from "../../components/ui/Spinner";
import type { Lesson } from "../../lib/types";
import { LessonListItem } from "./LessonListItem";

// 取り直しに失敗しても、取得済みの一覧は残す
export function LessonList({
  lessons,
  isPending,
  now,
  onRetry,
}: {
  lessons: Lesson[] | undefined;
  isPending: boolean;
  now: number;
  onRetry: () => void;
}) {
  if (isPending) return <Spinner />;
  if (!lessons) {
    return (
      <LoadError onRetry={onRetry}>授業の一覧を読み込めませんでした</LoadError>
    );
  }
  if (lessons.length === 0) {
    return (
      <p>
        まだ授業がありません。<Link to="/lessons/new">最初の授業を作る</Link>
      </p>
    );
  }
  return (
    <ul>
      {lessons.map((lesson) => (
        <LessonListItem key={lesson.id} lesson={lesson} now={now} />
      ))}
    </ul>
  );
}
