import { ApiError } from "../../lib/api";

export function saveErrorText(error: unknown) {
  if (!error) return undefined;
  const code = error instanceof ApiError ? error.code : undefined;
  if (code === "terms_agreement_required") {
    return "利用条件が更新されています。同意の画面ができるまで、保存できません";
  }
  if (code === "unauthenticated") {
    return "ログインが切れました。ログインし直してから保存してください";
  }
  if (code === "not_found") {
    return "授業が見つかりません(期限が切れた可能性があります)";
  }
  return "保存できませんでした。時間をおいて、もう一度試してください";
}
