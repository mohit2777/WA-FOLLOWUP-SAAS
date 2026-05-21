import { PrismaClient } from "@prisma/client";

import { resolvePrismaRuntimeDatabaseUrl } from "@/lib/database-url";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "prismaDb" });
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

const runtimeDatabaseUrl = resolvePrismaRuntimeDatabaseUrl(process.env, logger);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query"] : [],
    ...(runtimeDatabaseUrl
      ? {
          datasources: {
            db: {
              url: runtimeDatabaseUrl,
            },
          },
        }
      : {}),
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
