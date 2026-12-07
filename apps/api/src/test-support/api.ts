import { randomUUID } from "node:crypto";
import { SCHOOL_LEVELS } from "./schema-values.js";
import type { FastifyInstance } from "fastify";

const TERMS_VERSION = "2026-11-21";
const PASSWORD = `pw-${randomUUID()}`;

// 登録は、IPごとに1時間5回までの制限がある。リクエストごとに送り元のIPを変えて、制限に当たらないようにする。
let ipSeq = 0;
function nextIp(): string {
  ipSeq += 1;
  return `10.${(ipSeq >> 16) & 255}.${(ipSeq >> 8) & 255}.${ipSeq & 255}`;
}

export interface TestUser {
  email: string;
  cookie: string;
}

export interface Req {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  url: string;
  body?: unknown;
  /** ログイン中のユーザー。省略か null なら、未ログイン */
  user?: TestUser | null;
  /** 省略なら、正しい Origin。null なら、Origin なし */
  origin?: string | null;
}

// レスポンスの形は、2-8 の仕様に固定する(形が変わったら、テストを赤にして気づく)
export function idOf(body: unknown): string {
  const id = (body as { lesson?: { id?: string } }).lesson?.id;
  if (!id)
    throw new Error(
      `レスポンスが { lesson: { id } } の形ではありません: ${JSON.stringify(body)}`,
    );
  return id;
}

export function listOf(body: unknown): { id: string }[] {
  const list = (body as { lessons?: unknown }).lessons;
  if (!Array.isArray(list))
    throw new Error(
      `レスポンスが { lessons: [...] } の形ではありません: ${JSON.stringify(body)}`,
    );
  return list as { id: string }[];
}

export function profileOf(body: unknown): Record<string, unknown> {
  const profile = (body as { profile?: Record<string, unknown> }).profile;
  if (!profile)
    throw new Error(
      `レスポンスが { profile: {...} } の形ではありません: ${JSON.stringify(body)}`,
    );
  return profile;
}

/** 授業を作るときの、正しい本文(schoolLevel は必須)。extra で、項目を足したり、上書きしたりする */
export function lessonBody(
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    sourceText: "二次関数のグラフの頂点を、式から読み取る練習。",
    schoolLevel: SCHOOL_LEVELS[0],
    ...extra,
  };
}

export function makeClient(
  app: Pick<FastifyInstance, "inject">,
  origin: string,
) {
  async function call(r: Req) {
    const headers: Record<string, string> = {};
    const o = r.origin === undefined ? origin : r.origin;
    if (o !== null) headers["origin"] = o;
    if (r.user) headers["cookie"] = r.user.cookie;
    return app.inject({
      method: r.method,
      url: r.url,
      headers,
      remoteAddress: nextIp(),
      ...(r.body !== undefined ? { payload: r.body as object } : {}),
    });
  }

  /** 登録→ログインして、Cookie を持つテスト用ユーザーを返す */
  async function signUp(label: string): Promise<TestUser> {
    const email = `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
    const reg = await call({
      method: "POST",
      url: "/auth/register",
      body: {
        email,
        password: PASSWORD,
        termsAccepted: true,
        termsVersion: TERMS_VERSION,
      },
    });
    if (reg.statusCode >= 300)
      throw new Error(`register が ${reg.statusCode}: ${reg.body}`);
    const login = await call({
      method: "POST",
      url: "/auth/login",
      body: { email, password: PASSWORD },
    });
    if (login.statusCode >= 300)
      throw new Error(`login が ${login.statusCode}: ${login.body}`);
    const c = login.cookies[0];
    if (!c) throw new Error("login のレスポンスに Cookie がありません");
    return { email, cookie: `${c.name}=${c.value}` };
  }

  async function createLesson(
    user: TestUser,
    extra: Record<string, unknown> = {},
  ): Promise<string> {
    const res = await call({
      method: "POST",
      url: "/lessons",
      user,
      body: lessonBody(extra),
    });
    if (res.statusCode !== 201)
      throw new Error(`POST /lessons が ${res.statusCode}: ${res.body}`);
    return idOf(res.json());
  }

  return { call, signUp, createLesson };
}
