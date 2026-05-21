const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function loadDatabaseUrlModule() {
  const sourcePath = path.join(__dirname, "..", "src", "lib", "database-url.ts");
  const source = fs.readFileSync(sourcePath, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const module = { exports: {} };

  vm.runInNewContext(output.outputText, {
    exports: module.exports,
    module,
    process: { env: {} },
    URL,
    Number,
    Math,
    String,
    Boolean,
  });

  return module.exports;
}

const { resolvePrismaRuntimeDatabaseUrl } = loadDatabaseUrlModule();

function poolerUrl(query = "") {
  return `postgresql://postgres.ref:password@aws-0-ap-south-1.pooler.supabase.com:5432/postgres${query}`;
}

test("Supabase pooler URL defaults to serverless-safe connection limit", () => {
  const resolved = resolvePrismaRuntimeDatabaseUrl({
    DATABASE_URL: poolerUrl(),
  });
  const url = new URL(resolved);

  assert.equal(url.port, "6543");
  assert.equal(url.searchParams.get("pgbouncer"), "true");
  assert.equal(url.searchParams.get("connection_limit"), "1");
  assert.equal(url.searchParams.get("pool_timeout"), "30");
});

test("explicit URL connection_limit is preserved unless env override is set", () => {
  const resolved = resolvePrismaRuntimeDatabaseUrl({
    DATABASE_URL: poolerUrl("?pgbouncer=true&connection_limit=1"),
  });
  assert.equal(new URL(resolved).searchParams.get("connection_limit"), "1");

  const overridden = resolvePrismaRuntimeDatabaseUrl({
    DATABASE_URL: poolerUrl("?pgbouncer=true&connection_limit=1"),
    PRISMA_CONNECTION_LIMIT: "5",
  });
  assert.equal(new URL(overridden).searchParams.get("connection_limit"), "5");
});

test("runtime DB rewrite can be disabled for diagnostics", () => {
  const original = poolerUrl("?connection_limit=1");
  const resolved = resolvePrismaRuntimeDatabaseUrl({
    DATABASE_URL: original,
    PRISMA_DISABLE_RUNTIME_DB_REWRITE: "true",
  });

  assert.equal(resolved, original);
});
