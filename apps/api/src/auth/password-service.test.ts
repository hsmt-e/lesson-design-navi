import { describe, expect, it } from "vitest";
import { OverloadedError } from "./limiter.js";
import {
  DEFAULT_MAX_CONCURRENT,
  DEFAULT_MAX_QUEUE,
  createPasswordService,
} from "./password-service.js";

describe("createPasswordService", () => {
  it("存在しないユーザー(ハッシュなし)でも、ダミーで検証を1回走らせ、必ず false", async () => {
    const calls: [string, string][] = [];
    const service = await createPasswordService({
      hash: (p) => Promise.resolve(`h:${p}`),
      verify: (h, p) => {
        calls.push([h, p]);
        return Promise.resolve(true); // 検証が true を返しても、結果は false になる
      },
    });
    expect(await service.verify(undefined, "whatever-password")).toBe(false);
    expect(calls).toEqual([
      ["h:dummy-password-for-timing", "whatever-password"],
    ]);
  });

  it("ハッシュがあれば、そのハッシュで検証した結果を返す", async () => {
    const calls: [string, string][] = [];
    const service = await createPasswordService({
      hash: (p) => Promise.resolve(`h:${p}`),
      verify: (h, p) => {
        calls.push([h, p]);
        return Promise.resolve(h === `h:${p}`);
      },
    });
    expect(await service.verify("h:secret-password", "secret-password")).toBe(
      true,
    );
    expect(await service.verify("h:secret-password", "other-password")).toBe(
      false,
    );
    expect(calls).toHaveLength(2);
  });

  it("ダミーのハッシュは、起動時に1回だけ作る", async () => {
    let hashCalls = 0;
    const service = await createPasswordService({
      hash: (p) => {
        hashCalls += 1;
        return Promise.resolve(`h:${p}`);
      },
      verify: () => Promise.resolve(false),
    });
    expect(hashCalls).toBe(1);
    await service.verify(undefined, "whatever-password");
    await service.verify(undefined, "whatever-password");
    expect(hashCalls).toBe(1);
  });
});

describe("createPasswordService の負荷の上限", () => {
  it("同時実行の上限は2、順番待ちは20", () => {
    expect(DEFAULT_MAX_CONCURRENT).toBe(2);
    expect(DEFAULT_MAX_QUEUE).toBe(20);
  });

  it("verify も同時実行2つと順番待ち20を超えたら断る", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let started = 0;
    const service = await createPasswordService({
      hash: () => Promise.resolve("h"),
      verify: async () => {
        started += 1;
        await gate;
        return true;
      },
    });

    const accepted = Array.from({ length: 22 }, () => service.verify("h", "p"));
    expect(started).toBe(2);
    await expect(service.verify("h", "p")).rejects.toBeInstanceOf(
      OverloadedError,
    );

    release();
    expect(await Promise.all(accepted)).toEqual(Array(22).fill(true));
  });
});
