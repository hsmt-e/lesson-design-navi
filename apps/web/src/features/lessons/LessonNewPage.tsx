import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { LoadError } from "../../components/ui/LoadError";
import { Spinner } from "../../components/ui/Spinner";
import { useCreateLesson } from "../../hooks/useLessons";
import { useProfile } from "../../hooks/useProfile";
import { ApiError } from "../../lib/api";
import { DEFAULT_VALUES } from "./formValues";
import { LessonForm } from "./LessonForm";

// 応答が { key: 値 } の形でも、値そのものでも受け取る
function unwrap(data: unknown, key: string) {
  const record = data as Record<string, unknown> | undefined;
  return (record?.[key] ?? record) as Record<string, string> | undefined;
}

export function LessonNewPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profileQuery = useProfile();
  const profile = unwrap(profileQuery.data, "profile");
  const create = useCreateLesson();
  const code = create.error instanceof ApiError ? create.error.code : undefined;
  const errorText = !create.error
    ? undefined
    : code === "terms_agreement_required"
      ? "利用条件が更新されています。同意の画面ができるまで、保存できません"
      : code === "unauthenticated"
        ? "ログインが切れました。ログインし直してから保存してください"
        : "保存できませんでした。時間をおいて、もう一度試してください";

  return (
    <main>
      <h2>授業を作る</h2>
      {/* 取得済みの値があれば、取り直しに失敗してもフォームを残す */}
      {!profile ? (
        profileQuery.isError ? (
          <LoadError onRetry={() => void profileQuery.refetch()}>
            設定を読み込めませんでした
          </LoadError>
        ) : (
          <Spinner />
        )
      ) : (
        <LessonForm
          warnTextLoss
          defaultValues={{
            ...DEFAULT_VALUES,
            lessonStyle: profile?.lessonStyle ?? DEFAULT_VALUES.lessonStyle,
            presentation: profile?.presentation ?? DEFAULT_VALUES.presentation,
          }}
          isSaving={create.isPending}
          errorText={errorText}
          onSave={(body, allowLeave) =>
            create.mutate(body, {
              onSuccess: (data) => {
                allowLeave();
                const id = unwrap(data, "lesson")?.id;
                void navigate(id ? `/lessons/${id}` : "/lessons");
              },
              onError: (error) => {
                // ログインの状態を取り直す。移動の確認は、ガードと離脱の確認が出す
                if (
                  error instanceof ApiError &&
                  error.code === "unauthenticated"
                ) {
                  void queryClient.invalidateQueries();
                }
              },
            })
          }
        />
      )}
    </main>
  );
}
