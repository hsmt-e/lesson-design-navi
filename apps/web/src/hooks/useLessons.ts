import {
  mutationOptions,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { CreateLessonInput } from "@lesson/shared";
import { api } from "../lib/api.ts";
import type { Lesson } from "../lib/types.ts";

export const lessonKeys = {
  list: ["lessons", "list"] as const,
  detail: (id: string) => ["lessons", "detail", id] as const,
};

export const lessonsQuery = queryOptions({
  queryKey: lessonKeys.list,
  queryFn: async ({ signal }) =>
    (await api<{ lessons: Lesson[] }>("/lessons", { signal })).lessons,
});

/**
 * 更新のあとに、一覧を取り直す。
 * 初回の取得中(データがまだ無い)の問い合わせは、invalidateQueries では取り消されず、
 * 更新前の応答が残るので、先に取り消す。
 */
export const refreshList = async (client: QueryClient) => {
  await client.cancelQueries({ queryKey: lessonKeys.list });
  await client.invalidateQueries({ queryKey: lessonKeys.list });
};

export const createLessonMutation = (client: QueryClient) =>
  mutationOptions({
    mutationFn: async (input: CreateLessonInput) =>
      (
        await api<{ lesson: Lesson }>("/lessons", {
          method: "POST",
          body: input,
        })
      ).lesson,
    onSuccess: (lesson) => {
      client.setQueryData(lessonKeys.detail(lesson.id), lesson);
      return refreshList(client);
    },
  });

export const useLessons = () => useQuery(lessonsQuery);
export const useCreateLesson = () =>
  useMutation(createLessonMutation(useQueryClient()));
