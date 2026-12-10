export class RetentionArgsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RetentionArgsError";
  }
}

/**
 * 引数を読む。既定は、確認だけ(dryRun)。削除は、--execute を付けたときだけ。
 * 知らない引数は、エラーで止める(確認だけのつもりが、削除に進まないように)。
 * 区切りの -- は、無視する(pnpm の引数の渡し方の違いに備える)。
 */
export function parseArgs(argv: readonly string[]): { dryRun: boolean } {
  let execute = false;
  let dryRunFlag = false;
  for (const arg of argv) {
    if (arg === "--") continue;
    if (arg === "--execute") {
      execute = true;
    } else if (arg === "--dry-run") {
      dryRunFlag = true;
    } else {
      throw new RetentionArgsError(`知らない引数があります: ${arg}`);
    }
  }
  if (execute && dryRunFlag) {
    throw new RetentionArgsError(
      "--execute と --dry-run は、同時に付けられません。",
    );
  }
  return { dryRun: !execute };
}
