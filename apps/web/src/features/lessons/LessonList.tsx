import { ErrorMessage } from "../../components/ui/ErrorMessage";
import { Spinner } from "../../components/ui/Spinner";
import type { Lesson } from "../../lib/types";
import { LessonListItem } from "./LessonListItem";

// 取り直しに失敗しても、取得済みの一覧は残す
export function LessonList({
  lessons,
  isPending,
  now,
}: {
  lessons: Lesson[] | undefined;
  isPending: boolean;
  now: number;
}) {
  if (isPending) return <Spinner />;
  if (!lessons) {
    return (
      <ErrorMessage>
        授業の一覧を読み込めませんでした。ページを再読み込みしてください
      </ErrorMessage>
    );
  }
  if (lessons.length === 0) return <p>まだ授業がありません。</p>;
  return (
    <ul>
      {lessons.map((lesson) => (
        <LessonListItem key={lesson.id} lesson={lesson} now={now} />
      ))}
    </ul>
  );
}
