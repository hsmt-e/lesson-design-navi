import type { FastifyInstance } from "fastify";
import type { LessonModuleDeps } from "./stores.js";

export type LessonRouteDeps = LessonModuleDeps & { now: () => Date };

// 骨組み: テストを先に書くため、いまは、ルートを1本も登録しない。
export function registerLessonRoutes(_scope: FastifyInstance, _deps: LessonRouteDeps): void {}
