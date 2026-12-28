import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api.ts";

/** 4xx は、やり直しても同じ結果なので、やり直さない。それ以外の失敗は、1回だけやり直す */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500)
    return false;
  return failureCount < 1;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      // 既定では、オフラインの間は通信を保留し、読み込み中のままになる。
      // すぐに実行して、失敗はエラーとして表示する
      queries: {
        retry: shouldRetry,
        staleTime: 30_000,
        networkMode: "always",
      },
      mutations: { networkMode: "always" },
    },
  });
}
