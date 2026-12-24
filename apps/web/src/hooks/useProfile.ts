import {
  mutationOptions,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { ProfileUpdateInput, ProfileValues } from "@lesson/shared";
import { api } from "../lib/api.ts";

export const profileQuery = queryOptions({
  queryKey: ["profile"],
  queryFn: async ({ signal }) =>
    (await api<{ profile: ProfileValues }>("/profile", { signal })).profile,
});

export const updateProfileMutation = (client: QueryClient) =>
  mutationOptions({
    mutationFn: async (input: ProfileUpdateInput) =>
      (
        await api<{ profile: ProfileValues }>("/profile", {
          method: "PUT",
          body: input,
        })
      ).profile,
    onSuccess: async (profile) => {
      await client.cancelQueries({ queryKey: profileQuery.queryKey });
      client.setQueryData(profileQuery.queryKey, profile);
    },
  });

export const useProfile = () => useQuery(profileQuery);
export const useUpdateProfile = () =>
  useMutation(updateProfileMutation(useQueryClient()));
