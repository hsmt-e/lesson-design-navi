import {
  mutationOptions,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { UpdateLessonInput } from "@lesson/shared";
import { api } from "../lib/api.ts";
import type { Lesson } from "../lib/types.ts";
import { lessonKeys, refreshList } from "./useLessons.ts";

const path = (id: string) => `/lessons/${encodeURIComponent(id)}` as const;

export const lessonQuery = (id: string) =>
  queryOptions({
    queryKey: lessonKeys.detail(id),
    queryFn: async ({ signal }) =>
      (await api<{ lesson: Lesson }>(path(id), { signal })).lesson,
  });

export const updateLessonMutation = (client: QueryClient, id: string) =>
  mutationOptions({
    mutationFn: async (input: UpdateLessonInput) =>
      (
        await api<{ lesson: Lesson }>(path(id), {
          method: "PATCH",
          body: input,
        })
      ).lesson,
    onSuccess: async (lesson) => {
      // 取得中の古い応答が、新しい値を上書きしないように、先に取り消す
      await client.cancelQueries({ queryKey: lessonKeys.detail(id) });
      client.setQueryData(lessonKeys.detail(id), lesson);
      await refreshList(client);
    },
  });

export const deleteLessonMutation = (client: QueryClient, id: string) =>
  mutationOptions({
    mutationFn: () => api(path(id), { method: "DELETE" }),
    onSuccess: async () => {
      // removeQueries は、取得中の問い合わせも一緒に捨てる
      client.removeQueries({ queryKey: lessonKeys.detail(id) });
      await refreshList(client);
    },
  });

export const useLesson = (id: string) => useQuery(lessonQuery(id));
export const useUpdateLesson = (id: string) =>
  useMutation(updateLessonMutation(useQueryClient(), id));
export const useDeleteLesson = (id: string) =>
  useMutation(deleteLessonMutation(useQueryClient(), id));
