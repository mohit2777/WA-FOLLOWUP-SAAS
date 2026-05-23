const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function loadLatencyTraceModule() {
  const sourcePath = path.join(
    __dirname,
    "..",
    "src",
    "lib",
    "latency-trace.ts"
  );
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
    Date,
    Math,
    Number,
    String,
  });

  return module.exports;
}

const { createLatencyTrace } = loadLatencyTraceModule();

test("latency trace records cumulative stage timings and counts", async () => {
  const trace = createLatencyTrace();

  trace.record("db", 12.4);
  trace.record("db", 2.2);
  trace.record("", 99);

  const syncResult = trace.measureSync("sync_work", () => "ok");
  const asyncResult = await trace.measure("async_work", async () => 42);
  const snapshot = trace.snapshot();

  assert.equal(syncResult, "ok");
  assert.equal(asyncResult, 42);
  assert.equal(snapshot.stages.db, 14);
  assert.equal(snapshot.counts.db, 2);
  assert.equal(snapshot.counts.sync_work, 1);
  assert.equal(snapshot.counts.async_work, 1);
  assert.ok(snapshot.totalMs >= 0);
});
