import { describe, expect, it } from "vitest";
import { parseArgs } from "./args.js";

describe("削除ジョブの引数", () => {
  it("引数なしは、確認だけ(dryRun)", () => {
    expect(parseArgs([])).toEqual({ dryRun: true });
  });

  it("--dry-run は、確認だけ", () => {
    expect(parseArgs(["--dry-run"])).toEqual({ dryRun: true });
  });

  it("--execute のときだけ、削除する(dryRun が false)", () => {
    expect(parseArgs(["--execute"])).toEqual({ dryRun: false });
  });

  it("--execute と --dry-run を同時に付けると、止まる", () => {
    expect(() => parseArgs(["--execute", "--dry-run"])).toThrow();
    expect(() => parseArgs(["--dry-run", "--execute"])).toThrow();
  });

  it("知らない引数は、止まる(確認だけのつもりで、削除に進まない)", () => {
    expect(() => parseArgs(["--exec"])).toThrow();
    expect(() => parseArgs(["--delete"])).toThrow();
    expect(() => parseArgs(["execute"])).toThrow();
  });

  it("区切りの -- は、無視する", () => {
    expect(parseArgs(["--", "--dry-run"])).toEqual({ dryRun: true });
    expect(parseArgs(["--", "--execute"])).toEqual({ dryRun: false });
  });
});
