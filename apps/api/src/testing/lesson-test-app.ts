import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import { registerProtectedRoutes } from "../auth/require-auth.js";
import { registerLessonRoutes } from "../lessons/routes.js";
import type { LessonModuleDeps } from "../lessons/stores.js";

export const TEST_NOW = new Date("2026-12-01T00:00:00.000Z");
export const DAY_MS = 24 * 60 * 60 * 1000;

/** ログインは、ヘッダー x-test-user で代用する(認証そのものは、2-5〜2-7 のテストが見ている)。 */
export async function createLessonTestApp(stores: LessonModuleDeps) {
  const app = Fastify();
  app.decorateRequest("user", null);
  const requireAuth = async (request: FastifyRequest, reply: FastifyReply) => {
    const id = request.headers["x-test-user"];
    if (typeof id !== "string" || id === "") {
      return reply.code(401).send({ error: "unauthenticated" });
    }
    request.user = { id, email: `${id}@example.test` };
  };
  await registerProtectedRoutes(app, requireAuth, async (scope) => {
    registerLessonRoutes(scope, {
      ...stores,
      now: () => TEST_NOW,
      // 同意の確認は real-db/terms-gate.db.test.ts で見る。ここでは通す
      requireTermsAgreement: async () => {},
    });
  });
  await app.ready();
  return app;
}
