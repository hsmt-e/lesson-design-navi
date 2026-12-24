export function authErrorMessage(code: string | undefined): string {
  switch (code) {
    case "invalid_credentials":
      return "メールまたはパスワードが違います";
    case "email_taken":
      return "このメールアドレスは登録できません。ログインを試してください";
    case "rate_limited":
      return "回数の上限に達しました。時間をおいて、もう一度試してください";
    case "terms_version_mismatch":
      return "利用条件が更新されました。ページを再読み込みしてください";
    default:
      return "送信できませんでした。時間をおいて、もう一度試してください";
  }
}
