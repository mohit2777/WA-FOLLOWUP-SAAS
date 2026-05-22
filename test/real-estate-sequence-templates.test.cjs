const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function createSrcLoader() {
  const cache = new Map();

  function loadModule(sourcePath) {
    const resolvedPath = sourcePath.endsWith(".ts")
      ? sourcePath
      : `${sourcePath}.ts`;
    if (cache.has(resolvedPath)) {
      return cache.get(resolvedPath).exports;
    }

    const source = fs.readFileSync(resolvedPath, "utf8");
    const output = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    });
    const module = { exports: {} };
    cache.set(resolvedPath, module);

    function localRequire(request) {
      if (request.startsWith(".")) {
        return loadModule(path.resolve(path.dirname(resolvedPath), request));
      }
      if (request.startsWith("@/")) {
        return loadModule(path.join(__dirname, "..", "src", request.slice(2)));
      }
      return require(request);
    }

    vm.runInNewContext(
      output.outputText,
      {
        exports: module.exports,
        module,
        require: localRequire,
        Array,
        Boolean,
        Map,
        Number,
        Object,
        Set,
        String,
      },
      { filename: resolvedPath }
    );

    return module.exports;
  }

  return (relativePath) => loadModule(path.join(__dirname, "..", "src", relativePath));
}

const loadSrcModule = createSrcLoader();
const { REAL_ESTATE_SEQUENCE_TEMPLATES, BLANK_SEQUENCE_TEMPLATE } = loadSrcModule(
  "lib/real-estate/sequence-templates"
);
const { validateSequenceDefinition } = loadSrcModule("lib/sequences/validation");

test("real-estate sequence templates are valid for the current runtime", () => {
  for (const template of REAL_ESTATE_SEQUENCE_TEMPLATES) {
    const validation = validateSequenceDefinition({ flowData: template.flowData });
    assert.equal(
      validation.isValid,
      true,
      `${template.name} should validate: ${validation.errors
        .map((issue) => issue.message)
        .join("; ")}`
    );
  }
});

test("blank sequence template remains an intentionally inactive draft", () => {
  const validation = validateSequenceDefinition({
    flowData: BLANK_SEQUENCE_TEMPLATE.flowData,
  });
  assert.equal(validation.isValid, false);
  assert.equal(
    validation.errors.some((issue) => issue.code === "missing-follow-up-step"),
    true
  );
});

test("starter sequence templates do not expose unsupported branch nodes", () => {
  const supportedTypes = new Set([
    "trigger",
    "wait",
    "sendMessage",
    "scheduledMessage",
    "aiCall",
    "end",
  ]);

  for (const template of REAL_ESTATE_SEQUENCE_TEMPLATES) {
    for (const node of template.flowData.nodes) {
      assert.equal(
        supportedTypes.has(node.type),
        true,
        `${template.name} contains unsupported node type ${node.type}`
      );
    }
  }
});
