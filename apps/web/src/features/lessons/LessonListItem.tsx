import { Link } from "react-router";
import { Badge } from "../../components/ui/Badge";
import type { Lesson } from "../../lib/types";
import { expiryWarning } from "./expiry";

const monthDay = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "numeric",
  day: "numeric",
});

export function LessonListItem({
  lesson,
  now,
}: {
  lesson: Lesson;
  now: number;
}) {
  const warning = expiryWarning(lesson.expiresAt, now);
  return (
    <li>
      <Link to={`/lessons/${lesson.id}`}>
        {lesson.theme || lesson.unitName || "単元未設定"}
      </Link>
      {lesson.theme && lesson.unitName && <p>{lesson.unitName}</p>}
      <p>
        保存期限 {monthDay.format(new Date(lesson.expiresAt))}{" "}
        {warning && <Badge tone="warning">{warning}</Badge>}
      </p>
    </li>
  );
}
