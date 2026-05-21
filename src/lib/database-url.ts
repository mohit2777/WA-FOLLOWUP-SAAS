type RuntimeDatabaseUrlEnv = Record<string, string | undefined>;

type RuntimeDatabaseUrlLogger = {
  debug?: (message: string, details?: Record<string, unknown>) => void;
  warn?: (message: string, details?: Record<string, unknown>) => void;
};

function readBoundedNumber(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number
) {
  const parsed = Number(value);
  const next = Number.isFinite(parsed) ? parsed : fallback;
  return Math.max(min, Math.min(max, Math.round(next)));
}

function readUrlNumber(value: string | null) {
  if (!value?.trim()) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function resolvePrismaRuntimeDatabaseUrl(
  env: RuntimeDatabaseUrlEnv = process.env,
  logger?: RuntimeDatabaseUrlLogger
) {
  const configuredUrl = env.PRISMA_RUNTIME_DATABASE_URL || env.DATABASE_URL;

  if (!configuredUrl) {
    return undefined;
  }

  if (env.PRISMA_DISABLE_RUNTIME_DB_REWRITE === "true") {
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

      const hasExplicitConnectionLimit = Boolean(env.PRISMA_CONNECTION_LIMIT?.trim());
      const desiredConnectionLimit = readBoundedNumber(
        env.PRISMA_CONNECTION_LIMIT,
        1,
        1,
        50
      );
      const currentConnectionLimit = readUrlNumber(
        parsed.searchParams.get("connection_limit")
      );

      if (
        currentConnectionLimit === null ||
        currentConnectionLimit < 1 ||
        hasExplicitConnectionLimit
      ) {
        parsed.searchParams.set(
          "connection_limit",
          String(desiredConnectionLimit)
        );
      }

      const desiredPoolTimeout = readBoundedNumber(
        env.PRISMA_POOL_TIMEOUT,
        30,
        5,
        120
      );
      const currentPoolTimeout = readUrlNumber(parsed.searchParams.get("pool_timeout"));
      if (currentPoolTimeout === null || currentPoolTimeout < desiredPoolTimeout) {
        parsed.searchParams.set("pool_timeout", String(desiredPoolTimeout));
      }

      logger?.debug?.("prisma.runtimeUrlRewrittenForSupabasePooler", {
        hostname: parsed.hostname,
        port: parsed.port,
        connectionLimit: parsed.searchParams.get("connection_limit"),
        hasPgbouncerFlag: parsed.searchParams.get("pgbouncer") === "true",
      });
      return parsed.toString();
    }
  } catch (error) {
    logger?.warn?.("prisma.runtimeUrlRewriteFailed", {
      error,
    });
  }

  return configuredUrl;
}
