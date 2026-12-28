const DAY_MS = 24 * 60 * 60 * 1000;
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

const jstDay = (time: number) => Math.floor((time + JST_OFFSET_MS) / DAY_MS);

// 日本時間の日付で数えて、3日前から警告する(2-11)
export function expiryWarning(expiresAt: string, now: number) {
  const days = jstDay(new Date(expiresAt).getTime()) - jstDay(now);
  if (days > 3) return null;
  if (days <= 0) return "今日削除";
  if (days === 1) return "明日削除";
  return `あと${days}日で削除`;
}
