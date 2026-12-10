import type { FastifyInstance, FastifyRequest } from "fastify";
import { sessionCookieClearOptions } from "../auth/cookie.js";
import { SESSION_COOKIE_NAME } from "../auth/session.js";
import type { AccountStore } from "./store.js";

export type AccountRouteDeps = {
  account: AccountStore;
  isProduction: boolean;
};

function currentUserId(request: FastifyRequest): string {
  const user = request.user;
  if (!user) throw new Error("protected route reached without a user");
  return user.id;
}

/**
 * 利用者が自分でデータを消す操作。保護されたルートの中(ログイン中だけ)に登録する。
 * 利用条件への同意がなくても、使える(消す権利を、同意に結びつけない)。
 */
export function registerAccountRoutes(
  scope: FastifyInstance,
  deps: AccountRouteDeps,
): void {
  scope.delete("/me/data", async (request, reply) => {
    await deps.account.deleteUserData(currentUserId(request));
    return reply.code(204).send();
  });

  scope.delete("/me", async (request, reply) => {
    await deps.account.deleteAccount(currentUserId(request));
    reply.clearCookie(
      SESSION_COOKIE_NAME,
      sessionCookieClearOptions(deps.isProduction),
    );
    return reply.code(204).send();
  });
}
