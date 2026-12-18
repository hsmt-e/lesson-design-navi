import { needsTermsAgreement } from "@lesson/shared";
import type { FastifyReply, FastifyRequest } from "fastify";
import { UNAUTHENTICATED } from "./require-auth.js";
import type { UserStore } from "./user-store.js";

export const TERMS_AGREEMENT_REQUIRED = {
  error: "terms_agreement_required",
} as const;

// requireAuth のあとに置く。授業の作成・更新と、AIを呼ぶAPIに付ける。
// 読み取り・削除・ログアウト・同意の記録には付けない。
// DB の失敗は握りつぶさず、例外のまま投げる(通さない)。
export function createRequireTermsAgreement(userStore: UserStore) {
  return async function requireTermsAgreement(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const user = request.user
      ? await userStore.findById(request.user.id)
      : null;
    if (!user) return reply.code(401).send(UNAUTHENTICATED);
    if (needsTermsAgreement(user.termsVersion))
      return reply.code(403).send(TERMS_AGREEMENT_REQUIRED);
  };
}

export type RequireTermsAgreement = ReturnType<
  typeof createRequireTermsAgreement
>;
