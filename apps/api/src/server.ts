import "./env.js";

import { createPrismaClient } from "./db.js";
import { createServerApp } from "./create-server-app.js";

// 設定が足りないときは、ここで例外になって起動が止まる(意図した動き)
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required");

const prisma = createPrismaClient(databaseUrl);
const { app } = await createServerApp(process.env, prisma);
app.addHook("onClose", async () => {
  await prisma.$disconnect();
});

try {
  await app.listen({ port: 3000 });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
