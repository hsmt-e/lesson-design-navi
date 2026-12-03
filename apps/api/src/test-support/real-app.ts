// 本物のDBをつないだ、本物のアプリ(2-9)。組み立ては、server.ts と同じ createServerApp を使う。
import {
  createServerApp,
  type ServerAppOverrides,
} from "../create-server-app.js";
import { createPrismaClient } from "../db.js";
import { testDatabaseUrl } from "./test-db.js";

export async function makeRealApp(overrides: ServerAppOverrides = {}) {
  const prisma = createPrismaClient(testDatabaseUrl());
  const { app, config, deps } = await createServerApp(
    { NODE_ENV: "test" },
    prisma,
    overrides,
  );
  return {
    app,
    prisma,
    deps,
    origin: config.appOrigin as string,
    close: async () => {
      await app.close();
      await prisma.$disconnect();
    },
  };
}
