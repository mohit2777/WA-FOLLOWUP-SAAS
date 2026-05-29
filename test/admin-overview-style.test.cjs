const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const pagePath = path.join(root, "src/app/(admin)/admin/overview/page.tsx");
const cssPath = path.join(root, "src/app/(admin)/admin/overview/overview.module.css");
const loadingPath = path.join(root, "src/app/(admin)/admin/loading.tsx");

function read(relativePath) {
  return fs.readFileSync(relativePath, "utf8");
}

test("admin overview uses the black and white operating theme", () => {
  const page = read(pagePath);
  const css = read(cssPath);
  const loading = read(loadingPath);
  const combined = `${page}\n${css}\n${loading}`;

  assert.match(page, /fetch\("\/api\/admin\/metrics"/);
  assert.match(page, /fetch\("\/api\/admin\/expenditure"/);
  assert.match(page, /href="\/admin\/customers"/);
  assert.match(page, /href="\/admin\/expenditure"/);

  assert.match(css, /--ops-ink:\s*#000;/);
  assert.match(css, /--ops-paper:\s*#fff;/);
  assert.match(css, /\.headerPanel/);
  assert.match(loading, /border-b-black/);

  assert.doesNotMatch(combined, /type StatTone/);
  assert.doesNotMatch(combined, /toneColor\(/);
  assert.doesNotMatch(combined, /styles\.(cyan|amber|emerald|rose)/);
  assert.doesNotMatch(combined, /--ops-(cyan|amber|rose|emerald)/);
  assert.doesNotMatch(
    combined,
    /\b(?:bg|text|border)-(?:red|rose|amber|emerald|cyan|green|blue|purple|orange|yellow)-/
  );
});
