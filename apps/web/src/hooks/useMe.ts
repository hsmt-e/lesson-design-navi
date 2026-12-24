import { queryOptions, useQuery } from "@tanstack/react-query";
import { ApiError, api } from "../lib/api.ts";
import type { Me } from "../lib/types.ts";

/** ログインしていないときは null(エラーにしない)。それ以外の失敗は、エラーのまま */
export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async ({ signal }): Promise<Me | null> => {
    try {
      return await api<Me>("/auth/me", { signal });
    } catch (error) {
      if (error instanceof ApiError && error.code === "unauthenticated")
        return null;
      throw error;
    }
  },
});

export const useMe = () => useQuery(meQuery);
