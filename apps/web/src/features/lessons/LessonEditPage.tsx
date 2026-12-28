import { createLessonSchema } from "@lesson/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ErrorMessage } from "../../components/ui/ErrorMessage";
import { LoadError } from "../../components/ui/LoadError";
import { Spinner } from "../../components/ui/Spinner";
import { useLesson } from "../../hooks/useLesson";
import { useUpdateLesson } from "../../hooks/useLesson";
import { ApiError } from "../../lib/api";
import type { FormValues } from "./formValues";
import { LessonForm } from "./LessonForm";
import { saveErrorText } from "./saveError";
import { toFormValues } from "./toFormValues";

function EditLesson({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const query = useLesson(id);
  const update = useUpdateLesson(id);
  const data = query.data as Record<string, unknown> | undefined;
  const lesson = (data?.lesson ?? data) as Record<string, unknown> | undefined;

  const [initial, setInitial] = useState<FormValues>();
  const { refetch } = query;

  // キャッシュがあっても、開いたときに必ず取り直す
  useEffect(() => {
    void refetch();
  }, [refetch]);

  // 初期値は、取り直しに成功した1回だけ決める。
  // あとで取り直しに失敗しても(ログイン切れなど)、フォームは消さない
  if (!initial && query.isFetchedAfterMount && !query.isError && lesson) {
    setInitial(toFormValues(lesson));
  }

  if (!initial) {
    if (!query.isFetchedAfterMount || !query.isError) return <Spinner />;
    // 見つからないときは、やり直しても同じなので、再試行は出さない
    if (query.error instanceof ApiError && query.error.code === "not_found") {
      return (
        <ErrorMessage>
          授業が見つかりません(期限が切れた可能性があります)
        </ErrorMessage>
      );
    }
    return (
      <LoadError onRetry={() => void refetch()} busy={query.isFetching}>
        授業を読み込めませんでした
      </LoadError>
    );
  }
  return (
    <LessonForm
      defaultValues={initial}
      isSaving={update.isPending}
      saved={update.isSuccess}
      errorText={saveErrorText(update.error)}
      onSave={(
        body: ReturnType<typeof createLessonSchema.parse>,
        _allowLeave,
        markSaved,
      ) =>
        update.mutate(body as Parameters<typeof update.mutate>[0], {
          onSuccess: () => markSaved(),
          onError: (error) => {
            if (error instanceof ApiError && error.code === "unauthenticated") {
              void queryClient.invalidateQueries();
            }
          },
        })
      }
    />
  );
}

export function LessonEditPage() {
  const { id = "" } = useParams();
  return (
    <main>
      <h2>授業の編集</h2>
      <p>
        <Link to="/lessons">授業の一覧へ</Link>
      </p>
      <EditLesson key={id} id={id} />
    </main>
  );
}
