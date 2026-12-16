import { Writable } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { makeClient, lessonBody } from "../test-support/api.js";
import { makeRealApp } from "../test-support/real-app.js";
import { truncateAll } from "../test-support/test-db.js";

vi.setConfig({ testTimeout: 30_000 });

const MARKER = "SECRET-BODY-2-9-4f1a";

// 授業の窓口のどのメソッドを呼んでも、本文(MARKER)を含む例外を投げる身代わり
function throwing(target: unknown, depth = 0): unknown {
  if (target === null || typeof target !== "object" || depth > 3) return target;
  return new Proxy(target, {
    get(obj, prop) {
      const value: unknown = Reflect.get(obj, prop);
      if (typeof value === "function") {
        return async () => {
          throw new Error(`DB error: ${MARKER}`);
        };
      }
      return throwing(value, depth + 1);
    },
  });
}

describe("本物のアプリ: ログに本文が出ない", () => {
  it("本文を含む例外が起きても、レスポンスにもログにも、本文が出ない", async () => {
    let logText = "";
    const logStream = new Writable({
      write(chunk, _encoding, callback) {
        logText += String(chunk);
        callback();
      },
    });
    const r = await makeRealApp({
      options: { logStream },
      mapDeps: (d) => ({ ...d, lessons: throwing(d["lessons"]) }),
    });
    try {
      // 対照確認: ログの集め方が、マーカーを拾えること(拾えなければ、下の not.toContain は、何も見ていない)
      r.app.log.error(`対照確認 ${MARKER}`);
      expect(logText).toContain(MARKER);
      logText = "";
      const c = makeClient(r.app, r.origin);
      await truncateAll(r.prisma);
      const a = await c.signUp("a");
      const res = await c.call({
        method: "POST",
        url: "/lessons",
        user: a,
        body: lessonBody({
          sourceText: `本文 ${MARKER}`,
          studentContext: `実情 ${MARKER}`,
        }),
      });
      expect(res.statusCode).toBe(500);
      expect(res.body).not.toContain(MARKER);
      expect(logText).toMatch(/"level":(40|50)/); // エラーが、実際にログへ出ている(空振りでない)
      expect(logText).not.toContain(MARKER);
    } finally {
      await r.close();
    }
  });
});
