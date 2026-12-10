// サーバー本体の組み立て(2-9 で、server.ts から切り出した)。
// server.ts と、本物のDBのテストが、この関数を共有する。組み立てを変えたときに、テストだけが古いまま緑になるのを防ぐため。
import { buildApp } from "./app.js";
import { createPasswordService } from "./auth/password-service.js";
import { createPrismaStores } from "./auth/prisma-stores.js";
import { loadTrustProxy } from "./auth/proxy.js";
import { loadSecurityConfig } from "./auth/security.js";
import { createPrismaLessonStores } from "./lessons/prisma-stores.js";
import { createPrismaAccountStore } from "./account/prisma-store.js";
import type { createPrismaClient } from "./db.js";

export interface ServerAppOverrides {
  /** buildApp のオプションの上書き(ログの出力先、ルートの記録など。テスト用) */
  options?: Partial<NonNullable<Parameters<typeof buildApp>[2]>>;
  /** 部品の一部を差し替える(失敗させる窓口など。テスト用) */
  mapDeps?: (deps: Record<string, unknown>) => Record<string, unknown>;
}

export async function createServerApp(
  env: NodeJS.ProcessEnv,
  prisma: ReturnType<typeof createPrismaClient>,
  overrides: ServerAppOverrides = {},
) {
  const passwords = await createPasswordService();
  const config = loadSecurityConfig(env);
  const baseDeps = {
    ...createPrismaStores(prisma),
    lessons: createPrismaLessonStores(prisma),
    account: createPrismaAccountStore(prisma),
    passwords,
  };
  const deps = (
    overrides.mapDeps ? overrides.mapDeps(baseDeps) : baseDeps
  ) as typeof baseDeps;
  const app = await buildApp(config, deps, {
    ...{ trustProxy: loadTrustProxy(env) },
    ...overrides.options,
  });
  return { app, config, deps: baseDeps };
}
