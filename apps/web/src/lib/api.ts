// API を呼ぶ窓口。画面からは fetch を直接呼ばず、必ずこの関数を使う(eslint でも止める)

/** API が返すエラーコード。API にコードを足したら、ここにも足す */
const SERVER_ERROR_CODES = [
  "activity_limit_reached",
  "bad_request",
  "email_taken",
  "forbidden_origin",
  "internal_error",
  "invalid_credentials",
  "invalid_input",
  "not_found",
  "payload_too_large",
  "rate_limited",
  "server_busy",
  "terms_agreement_required",
  "terms_version_mismatch",
  "unauthenticated",
  "unsupported_media_type",
] as const;

export type ApiErrorCode =
  | (typeof SERVER_ERROR_CODES)[number]
  | "network_error" // 通信できなかった
  | "unknown_error"; // 応答の形が、想定と違う

export class ApiError extends Error {
  readonly status: number; // 通信できなかったときは 0
  readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string = code) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
};

function toApiError(status: number, body: unknown): ApiError {
  const { error, message } = (body ?? {}) as {
    error?: unknown;
    message?: unknown;
  };
  const code = SERVER_ERROR_CODES.find((c) => c === error) ?? "unknown_error";
  return new ApiError(
    status,
    code,
    typeof message === "string" ? message : code,
  );
}

/**
 * path は、API のパス(例: "/lessons")。本文の無い応答(204)は undefined を返す。
 * 失敗は ApiError を投げる。signal で取り消したときは、取り消しの例外をそのまま投げる。
 * 応答の型 T は、呼ぶ側の指定をそのまま信じる(実行時には確かめない)。
 */
export async function api<T = void>(
  path: `/${string}`,
  { method = "GET", body, signal }: Options = {},
): Promise<T> {
  const init: RequestInit = { method, credentials: "include", signal };
  // 本文が無いのに Content-Type を付けると、API が 400 を返す
  if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await fetch(`/api${path}`, init);
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, "network_error");
  }

  if (res.status === 204) return undefined as T;

  let data: unknown;
  try {
    data = await res.json();
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(res.status, "unknown_error");
  }

  if (!res.ok) throw toApiError(res.status, data);
  return data as T;
}
