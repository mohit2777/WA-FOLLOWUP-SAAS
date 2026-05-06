import { PrismaClient } from "@prisma/client";

import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "prismaDb" });
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

function resolveRuntimeDatabaseUrl() {
  const configuredUrl =
    process.env.PRISMA_RUNTIME_DATABASE_URL || process.env.DATABASE_URL;

  if (!configuredUrl) {
    return undefined;
  }

  if (process.env.PRISMA_DISABLE_RUNTIME_DB_REWRITE === "true") {
    return configuredUrl;
  }

  try {
    const parsed = new URL(configuredUrl);
    const isSupabasePoolerHost = parsed.hostname.endsWith(".pooler.supabase.com");
    const isSessionModePooler = parsed.port === "5432";
    const isTransactionModePooler = parsed.port === "6543";

    if (isSupabasePoolerHost && (isSessionModePooler || isTransactionModePooler)) {
      parsed.port = "6543";

      if (!parsed.searchParams.has("pgbouncer")) {
        parsed.searchParams.set("pgbouncer", "true");
      }

      if (!parsed.searchParams.has("connection_limit")) {
        parsed.searchParams.set(
          "connection_limit",
          process.env.PRISMA_CONNECTION_LIMIT || "10"
        );
      }

      if (!parsed.searchParams.has("pool_timeout")) {
        parsed.searchParams.set(
          "pool_timeout",
          process.env.PRISMA_POOL_TIMEOUT || "20"
        );
      }

      logger.debug("prisma.runtimeUrlRewrittenForSupabasePooler", {
        hostname: parsed.hostname,
        port: parsed.port,
        connectionLimit: parsed.searchParams.get("connection_limit"),
        hasPgbouncerFlag: parsed.searchParams.get("pgbouncer") === "true",
      });
      return parsed.toString();
    }
  } catch (error) {
    logger.warn("prisma.runtimeUrlRewriteFailed", {
      error,
    });
  }

  return configuredUrl;
}

const runtimeDatabaseUrl = resolveRuntimeDatabaseUrl();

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
