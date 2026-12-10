export type AccountStore = {
  /**
   * 利用者のデータを消す(DELETE /me/data)。
   * 授業(活動・要確認・改善提案・確定データは、外部キーの CASCADE で、一緒に消える)とプロファイルを消す。
   * ユーザー・セッション・UsageLog(AIの使用記録)は、消さない。
   */
  deleteUserData(userId: string): Promise<void>;
  /**
   * アカウントごと消す(DELETE /me)。
   * ユーザーを消すと、セッション・授業・プロファイル・UsageLog などが、CASCADE で、一緒に消える。
   */
  deleteAccount(userId: string): Promise<void>;
};
