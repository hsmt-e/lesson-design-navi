import {
  MutationObserver,
  QueryObserver,
  type MutationOptions,
} from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../lib/api.ts";
import { createQueryClient, shouldRetry } from "../lib/queryClient.ts";
import {
  deleteLessonMutation,
  lessonQuery,
  updateLessonMutation,
} from "./useLesson.ts";
import {
  createLessonMutation,
  lessonKeys,
  lessonsQuery,
} from "./useLessons.ts";
import { meQuery } from "./useMe.ts";
import { profileQuery, updateProfileMutation } from "./useProfile.ts";

const respond = (status: number, body: unknown) => {
  const fetchMock = vi.fn<typeof fetch>(
    async () =>
      new Response(status === 204 ? null : JSON.stringify(body), { status }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

type Client = ReturnType<typeof createQueryClient>;

const run = <D, V>(
  client: ReturnType<typeof createQueryClient>,
  options: MutationOptions<D, Error, V>,
  input: V,
) => new MutationObserver(client, options).mutate(input);

const stale = (client: ReturnType<typeof createQueryClient>) =>
  client.getQueryState(lessonKeys.list)?.isInvalidated;

/** 一覧を取得済みにした QueryClient */
const withList = () => {
  const client = createQueryClient();
  client.setQueryData(lessonKeys.list, []);
  return client;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("取得", () => {
  it.each([
    ["/api/lessons", lessonsQuery, { lessons: [{ id: "a" }] }, [{ id: "a" }]],
    ["/api/profile", profileQuery, { profile: { x: 1 } }, { x: 1 }],
    ["/api/lessons/a%2Fb", lessonQuery("a/b"), { lesson: 1 }, 1],
    ["/api/auth/me", meQuery, { user: 1 }, { user: 1 }],
  ])("%s の中身を取り出す", async (url, options, body, expected) => {
    const fetchMock = respond(200, body);
    const client = createQueryClient();
    await expect(client.fetchQuery(options as typeof meQuery)).resolves.toEqual(
      expected,
    );
    expect(fetchMock.mock.calls[0]![0]).toBe(url);
    // 画面を離れたら通信を取り消せるように、signal を渡す
    expect(fetchMock.mock.calls[0]![1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("me は、未ログインなら null", async () => {
    respond(401, { error: "unauthenticated" });
    await expect(createQueryClient().fetchQuery(meQuery)).resolves.toBeNull();
  });

  it("me は、ほかの失敗はエラーのまま", async () => {
    respond(403, { error: "forbidden_origin" });
    await expect(createQueryClient().fetchQuery(meQuery)).rejects.toMatchObject(
      { code: "forbidden_origin" },
    );
  });
});

describe("更新と削除", () => {
  it("作成すると、詳細を入れて、一覧を古い扱いにする", async () => {
    const fetchMock = respond(201, { lesson: { id: "a" } });
    const client = withList();
    await run(client, createLessonMutation(client), { schoolLevel: "TOP" });
    expect(fetchMock.mock.calls[0]![1]?.method).toBe("POST");
    expect(client.getQueryData(lessonKeys.detail("a"))).toEqual({ id: "a" });
    expect(stale(client)).toBe(true);
  });

  it("更新すると、詳細を差し替えて、一覧を古い扱いにする", async () => {
    const fetchMock = respond(200, { lesson: { id: "a", unitName: "新" } });
    const client = withList();
    await run(client, updateLessonMutation(client, "a"), { unitName: "新" });
    expect(fetchMock.mock.calls[0]![1]?.method).toBe("PATCH");
    expect(client.getQueryData(lessonKeys.detail("a"))).toMatchObject({
      unitName: "新",
    });
    expect(stale(client)).toBe(true);
  });

  it("削除すると、詳細を捨てて、一覧を古い扱いにする", async () => {
    const fetchMock = respond(204, null);
    const client = withList();
    client.setQueryData(lessonKeys.detail("a"), { id: "a" });
    await run(client, deleteLessonMutation(client, "a"), undefined);
    expect(fetchMock.mock.calls[0]![1]?.method).toBe("DELETE");
    expect(client.getQueryData(lessonKeys.detail("a"))).toBeUndefined();
    expect(stale(client)).toBe(true);
  });

  it("失敗したら、何も書き換えない", async () => {
    respond(404, { error: "not_found" });
    const client = withList();
    client.setQueryData(lessonKeys.detail("a"), { id: "a" });
    await expect(
      run(client, deleteLessonMutation(client, "a"), undefined),
    ).rejects.toBeInstanceOf(ApiError);
    expect(client.getQueryData(lessonKeys.detail("a"))).toEqual({ id: "a" });
    expect(stale(client)).toBe(false);
  });

  it("プロフィールを更新すると、返ってきた値にする", async () => {
    const fetchMock = respond(200, { profile: { nameField: false } });
    const client = createQueryClient();
    await run(client, updateProfileMutation(client), { nameField: false });
    expect(fetchMock.mock.calls[0]![1]?.method).toBe("PUT");
    expect(client.getQueryData(profileQuery.queryKey)).toEqual({
      nameField: false,
    });
  });
});

describe("取得中の古い応答は、更新した値を上書きしない", () => {
  /** GET は、release を呼ぶまで返さない。それ以外は、すぐに新しい値を返す */
  const slowGet = (oldBody: unknown, newBody: unknown) => {
    let release = () => {};
    vi.stubGlobal("fetch", (_url: string, init: RequestInit) => {
      if (init.method !== "GET")
        return Promise.resolve(new Response(JSON.stringify(newBody)));
      return new Promise<Response>((resolve) => {
        release = () => resolve(new Response(JSON.stringify(oldBody)));
      });
    });
    return () => release();
  };

  it.each([
    ["作成", createLessonMutation, { schoolLevel: "TOP" }],
    ["更新", (c: Client) => updateLessonMutation(c, "a"), {}],
    ["削除", (c: Client) => deleteLessonMutation(c, "a"), undefined],
  ])(
    "一覧の初回の取得中に%sしても、古い一覧が残らない",
    async (_name, mutation, input) => {
      const release = slowGet({ lessons: [] }, { lesson: { id: "a" } });
      const client = createQueryClient();
      const pending = client.fetchQuery(lessonsQuery).catch(() => {});
      await run(
        client,
        mutation(client) as MutationOptions<unknown, Error, unknown>,
        input,
      );
      release();
      await pending;
      expect(client.getQueryData(lessonKeys.list)).toBeUndefined();
    },
  );

  it("表示中の一覧は、初回の取得中に作成すると、取り直す", async () => {
    let gets = 0;
    vi.stubGlobal("fetch", (_url: string, init: RequestInit) => {
      if (init.method !== "GET")
        return Promise.resolve(new Response('{"lesson":{"id":"a"}}'));
      // 1回目の取得は返さない。2回目で、新しい一覧を返す
      return ++gets === 1
        ? new Promise<Response>(() => {})
        : Promise.resolve(new Response('{"lessons":[{"id":"a"}]}'));
    });
    const client = createQueryClient();
    const unsubscribe = new QueryObserver(client, lessonsQuery).subscribe(
      () => {},
    );
    await run(client, createLessonMutation(client), { schoolLevel: "TOP" });
    expect(client.getQueryData(lessonKeys.list)).toEqual([{ id: "a" }]);
    unsubscribe();
  });

  it("授業の更新", async () => {
    const release = slowGet({ lesson: "古い" }, { lesson: { id: "a" } });
    const client = createQueryClient();
    const pending = client.fetchQuery(lessonQuery("a")).catch(() => {});
    await run(client, updateLessonMutation(client, "a"), {});
    release();
    await pending;
    expect(client.getQueryData(lessonKeys.detail("a"))).toEqual({ id: "a" });
  });

  it("プロフィールの更新", async () => {
    const release = slowGet({ profile: "古い" }, { profile: "新しい" });
    const client = createQueryClient();
    const pending = client.fetchQuery(profileQuery).catch(() => {});
    await run(client, updateProfileMutation(client), {});
    release();
    await pending;
    expect(client.getQueryData(profileQuery.queryKey)).toBe("新しい");
  });
});

describe("やり直し", () => {
  it.each([
    [new ApiError(404, "not_found"), 0, false],
    [new ApiError(429, "rate_limited"), 0, false],
    [new ApiError(500, "internal_error"), 0, true],
    [new ApiError(0, "network_error"), 0, true],
    [new ApiError(500, "internal_error"), 1, false],
  ])("%s の %i 回目の失敗は %s", (error, count, expected) => {
    expect(shouldRetry(count, error)).toBe(expected);
  });
});
