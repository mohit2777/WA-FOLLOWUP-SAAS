import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __filename = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(__filename), "..");
const auditRoot = path.join(root, "docs", "dead-code-audit");
const artifactsRoot = path.join(auditRoot, "artifacts");

const ignoredDirs = new Set([
  ".git",
  ".gitnexus",
  ".next",
  ".temp",
  ".tmp",
  ".turbo",
  ".vercel",
  "coverage",
  "dist",
  "node_modules",
  "tmp",
]);

const ignoredFiles = new Set([
  "tsconfig.tsbuildinfo",
]);

const codeExtensions = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const textExtensions = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".css",
  ".scss",
  ".sql",
  ".json",
  ".yaml",
  ".yml",
  ".md",
  ".prisma",
  ".txt",
  ".html",
  ".svg",
]);

const sourceFiles = new Map();
const fileRecords = [];
const fileSet = new Set();

function toRel(absPath) {
  return path.relative(root, absPath).split(path.sep).join("/");
}

function toAbs(relPath) {
  return path.join(root, ...relPath.split("/"));
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readText(relPath) {
  const absPath = toAbs(relPath);
  return fs.readFileSync(absPath, "utf8");
}

function tryReadText(relPath) {
  try {
    return readText(relPath);
  } catch {
    return "";
  }
}

function detectLanguage(relPath) {
  const ext = path.extname(relPath).toLowerCase();
  if (relPath === "package.json") return "package-json";
  if (ext === ".ts") return "typescript";
  if (ext === ".tsx") return "tsx";
  if (ext === ".js" || ext === ".mjs" || ext === ".cjs") return "javascript";
  if (ext === ".jsx") return "jsx";
  if (ext === ".css" || ext === ".scss") return "style";
  if (ext === ".sql") return "sql";
  if (ext === ".json") return "json";
  if (ext === ".yaml" || ext === ".yml") return "yaml";
  if (ext === ".md") return "markdown";
  if (ext === ".prisma") return "prisma";
  if (ext === ".svg") return "svg";
  if (ext === ".txt") return "text";
  return ext ? ext.slice(1) : "unknown";
}

function isBinaryLikely(relPath) {
  return !textExtensions.has(path.extname(relPath).toLowerCase());
}

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignoredDirs.has(entry.name)) continue;
    const absPath = path.join(dir, entry.name);
    const relPath = toRel(absPath);
    if (ignoredFiles.has(relPath)) continue;
    if (relPath.startsWith("docs/dead-code-audit/")) continue;
    if (entry.isDirectory()) {
      walk(absPath);
      continue;
    }
    if (!entry.isFile()) continue;
    const stat = fs.statSync(absPath);
    let lineCount = 0;
    let byteCount = stat.size;
    if (!isBinaryLikely(relPath)) {
      const text = fs.readFileSync(absPath, "utf8");
      lineCount = text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length;
    }
    const record = {
      path: relPath,
      lineCount,
      byteCount,
      lastModified: stat.mtime.toISOString(),
      language: detectLanguage(relPath),
      isCode: codeExtensions.has(path.extname(relPath).toLowerCase()),
    };
    fileRecords.push(record);
    fileSet.add(relPath);
  }
}

function scriptKind(relPath) {
  const ext = path.extname(relPath).toLowerCase();
  if (ext === ".tsx") return ts.ScriptKind.TSX;
  if (ext === ".jsx") return ts.ScriptKind.JSX;
  if (ext === ".js" || ext === ".mjs" || ext === ".cjs") return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

function getSourceFile(relPath) {
  if (sourceFiles.has(relPath)) return sourceFiles.get(relPath);
  const source = ts.createSourceFile(relPath, readText(relPath), ts.ScriptTarget.Latest, true, scriptKind(relPath));
  sourceFiles.set(relPath, source);
  return source;
}

function lineOf(source, pos) {
  return source.getLineAndCharacterOfPosition(pos).line + 1;
}

function lineRange(source, node) {
  return `${lineOf(source, node.getStart(source))}-${lineOf(source, node.getEnd())}`;
}

function nodeText(source, node) {
  return source.text.slice(node.getStart(source), node.getEnd());
}

function isNextEntry(relPath) {
  return /^src\/app\/(?:.*\/)?(page|layout|route|template|loading|error|global-error|not-found|default)\.(ts|tsx|js|jsx)$/.test(relPath);
}

function isConfigEntry(relPath) {
  return /(^|\/)(next|eslint|postcss|tailwind|vitest|playwright|instrumentation|middleware|next-env)\.config\.(js|mjs|cjs|ts)$/.test(relPath)
    || /^(middleware|instrumentation|next-env)\.(ts|js|tsx)$/.test(relPath)
    || /^src\/(middleware|instrumentation)\.(ts|js|tsx)$/.test(relPath)
    || relPath === "next-env.d.ts"
    || relPath === "package.json"
    || relPath === "tsconfig.json"
    || relPath === "next.config.ts"
    || relPath === "eslint.config.mjs";
}

function isMigrationOrSchema(relPath) {
  return relPath === "prisma/schema.prisma"
    || relPath.startsWith("prisma/migrations/")
    || /^prisma\/seed\.(ts|js|cjs|mjs)$/.test(relPath);
}

function isTestEntry(relPath) {
  return /(^|\/)(test|tests|__tests__)\/.*\.(test|spec)\.(ts|tsx|js|jsx|cjs|mjs)$/.test(relPath)
    || /\.(test|spec)\.(ts|tsx|js|jsx|cjs|mjs)$/.test(relPath);
}

function isScriptEntry(relPath, packageScriptsText) {
  if (!/^scripts\/.*\.(js|cjs|mjs|ts)$/.test(relPath)) return false;
  return packageScriptsText.includes(relPath) || packageScriptsText.includes(relPath.replace(/^scripts\//, "scripts\\"));
}

function classifyEntryPoint(relPath, packageScriptsText) {
  if (isNextEntry(relPath)) return "Next.js app route/page/layout entrypoint";
  if (isConfigEntry(relPath)) return "framework/tooling configuration entrypoint";
  if (isMigrationOrSchema(relPath)) return "Prisma schema/migration/seed implicit entrypoint";
  if (isTestEntry(relPath)) return "test runner entrypoint";
  if (isScriptEntry(relPath, packageScriptsText)) return "package script entrypoint";
  if (relPath.startsWith("public/")) return "static public asset";
  return "";
}

function isConditionalScanFile(relPath) {
  const ext = path.extname(relPath).toLowerCase();
  if (codeExtensions.has(ext)) return true;
  if (ext === ".prisma" || ext === ".sql") return true;
  if (relPath === "package.json") return true;
  if (relPath.startsWith(".github/") && (ext === ".yml" || ext === ".yaml")) return true;
  return false;
}

function resolveCandidate(base) {
  const extensions = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".css", ".scss"];
  for (const ext of extensions) {
    const candidate = normalizeRel(base + ext);
    if (fileSet.has(candidate)) return candidate;
  }
  for (const ext of extensions.filter(Boolean)) {
    const candidate = normalizeRel(path.join(base, `index${ext}`));
    if (fileSet.has(candidate)) return candidate;
  }
  return "";
}

function normalizeRel(value) {
  return value.split(path.sep).join("/").replace(/^\.\//, "");
}

function resolveSpecifier(fromRel, specifier) {
  if (specifier.startsWith("@/")) {
    return resolveCandidate(`src/${specifier.slice(2)}`) || `unresolved:${specifier}`;
  }
  if (specifier.startsWith(".")) {
    const base = path.dirname(fromRel);
    return resolveCandidate(path.join(base, specifier)) || `unresolved:${specifier}`;
  }
  return `external:${specifier}`;
}

function walkAst(node, cb) {
  cb(node);
  ts.forEachChild(node, (child) => walkAst(child, cb));
}

function getModuleRelations(relPath) {
  const source = getSourceFile(relPath);
  const imports = [];
  const importBindings = [];
  const dynamicAccess = [];
  walkAst(source, (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const specifier = node.moduleSpecifier.text;
      const target = resolveSpecifier(relPath, specifier);
      imports.push({ kind: "import", specifier, target, line: lineOf(source, node.getStart(source)) });
      const clause = node.importClause;
      if (clause?.name) {
        importBindings.push({ target, imported: "default", local: clause.name.text, line: lineOf(source, clause.name.getStart(source)) });
      }
      if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const element of clause.namedBindings.elements) {
          importBindings.push({
            target,
            imported: element.propertyName ? element.propertyName.text : element.name.text,
            local: element.name.text,
            line: lineOf(source, element.name.getStart(source)),
          });
        }
      }
      if (clause?.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
        importBindings.push({ target, imported: "*", local: clause.namedBindings.name.text, line: lineOf(source, clause.namedBindings.name.getStart(source)) });
      }
      return;
    }
    if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const specifier = node.moduleSpecifier.text;
      const target = resolveSpecifier(relPath, specifier);
      imports.push({ kind: "re-export", specifier, target, line: lineOf(source, node.getStart(source)) });
      if (node.exportClause && ts.isNamedExports(node.exportClause)) {
        for (const element of node.exportClause.elements) {
          importBindings.push({
            target,
            imported: element.propertyName ? element.propertyName.text : element.name.text,
            local: element.name.text,
            line: lineOf(source, element.name.getStart(source)),
            reExport: true,
          });
        }
      } else {
        importBindings.push({ target, imported: "*", local: "*", line: lineOf(source, node.getStart(source)), reExport: true });
      }
      return;
    }
    if (ts.isCallExpression(node)) {
      const expr = node.expression;
      const first = node.arguments[0];
      if (ts.isIdentifier(expr) && expr.text === "require" && first && ts.isStringLiteral(first)) {
        const specifier = first.text;
        imports.push({ kind: "require", specifier, target: resolveSpecifier(relPath, specifier), line: lineOf(source, node.getStart(source)) });
      }
      if (expr.kind === ts.SyntaxKind.ImportKeyword && first && ts.isStringLiteral(first)) {
        const specifier = first.text;
        imports.push({ kind: "dynamic-import", specifier, target: resolveSpecifier(relPath, specifier), line: lineOf(source, node.getStart(source)) });
      }
      if (ts.isIdentifier(expr) && (expr.text === "eval" || expr.text === "Function")) {
        dynamicAccess.push({ kind: expr.text, line: lineOf(source, node.getStart(source)) });
      }
      if (ts.isIdentifier(expr) && expr.text === "require" && first && !ts.isStringLiteral(first)) {
        dynamicAccess.push({ kind: "dynamic require", line: lineOf(source, node.getStart(source)) });
      }
    }
  });
  return { imports, importBindings, dynamicAccess };
}

function hasExportModifier(node) {
  return Boolean(node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword));
}

function hasDefaultModifier(node) {
  return Boolean(node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword));
}

function bindingNames(name) {
  if (ts.isIdentifier(name)) return [name.text];
  const names = [];
  walkAst(name, (node) => {
    if (ts.isIdentifier(node)) names.push(node.text);
  });
  return names;
}

function extractSymbols(relPath) {
  const source = getSourceFile(relPath);
  const symbols = [];
  const functionsForDuplicateScan = [];

  function addSymbol(node, name, kind, exported = false, parentName = "") {
    if (!name) return;
    symbols.push({
      id: `${relPath}#${parentName ? `${parentName}.` : ""}${name}@${lineOf(source, node.getStart(source))}`,
      file: relPath,
      symbol: name,
      fullName: parentName ? `${parentName}.${name}` : name,
      type: kind,
      lines: lineRange(source, node),
      lineStart: lineOf(source, node.getStart(source)),
      lineEnd: lineOf(source, node.getEnd()),
      exported,
      defaultExport: hasDefaultModifier(node),
    });
  }

  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement)) {
      const name = statement.name?.text || (hasDefaultModifier(statement) ? "default" : "");
      addSymbol(statement, name, "function", hasExportModifier(statement));
      if (statement.body) functionsForDuplicateScan.push({ file: relPath, name, type: "function", lines: lineRange(source, statement), body: nodeText(source, statement.body) });
    } else if (ts.isClassDeclaration(statement)) {
      const className = statement.name?.text || (hasDefaultModifier(statement) ? "default" : "");
      addSymbol(statement, className, "class", hasExportModifier(statement));
      for (const member of statement.members) {
        if ((ts.isMethodDeclaration(member) || ts.isGetAccessor(member) || ts.isSetAccessor(member)) && member.name) {
          const memberName = ts.isIdentifier(member.name) || ts.isStringLiteral(member.name) ? member.name.text : member.name.getText(source);
          addSymbol(member, memberName, "method", false, className);
          if (member.body) functionsForDuplicateScan.push({ file: relPath, name: `${className}.${memberName}`, type: "method", lines: lineRange(source, member), body: nodeText(source, member.body) });
        }
      }
    } else if (ts.isInterfaceDeclaration(statement)) {
      addSymbol(statement, statement.name.text, "interface", hasExportModifier(statement));
    } else if (ts.isTypeAliasDeclaration(statement)) {
      addSymbol(statement, statement.name.text, "type", hasExportModifier(statement));
    } else if (ts.isEnumDeclaration(statement)) {
      addSymbol(statement, statement.name.text, "enum", hasExportModifier(statement));
    } else if (ts.isVariableStatement(statement)) {
      const exported = hasExportModifier(statement);
      for (const declaration of statement.declarationList.declarations) {
        for (const name of bindingNames(declaration.name)) {
          addSymbol(declaration, name, "variable", exported);
          if (declaration.initializer && (ts.isArrowFunction(declaration.initializer) || ts.isFunctionExpression(declaration.initializer))) {
            const body = declaration.initializer.body ? nodeText(source, declaration.initializer.body) : "";
            functionsForDuplicateScan.push({ file: relPath, name, type: "function-variable", lines: lineRange(source, declaration), body });
          }
        }
      }
    }
  }
  return { symbols, functionsForDuplicateScan };
}

function isDeclarationIdentifier(node) {
  const parent = node.parent;
  if (!parent) return false;
  if ((ts.isFunctionDeclaration(parent) || ts.isClassDeclaration(parent) || ts.isInterfaceDeclaration(parent) || ts.isTypeAliasDeclaration(parent) || ts.isEnumDeclaration(parent)) && parent.name === node) return true;
  if (ts.isVariableDeclaration(parent) && parent.name === node) return true;
  if ((ts.isMethodDeclaration(parent) || ts.isPropertyDeclaration(parent) || ts.isParameter(parent) || ts.isPropertySignature(parent) || ts.isMethodSignature(parent)) && parent.name === node) return true;
  if ((ts.isImportClause(parent) || ts.isImportSpecifier(parent) || ts.isNamespaceImport(parent) || ts.isExportSpecifier(parent)) && parent.name === node) return true;
  if (ts.isBindingElement(parent) && parent.name === node) return true;
  if (ts.isPropertyAccessExpression(parent) && parent.name === node) return false;
  return false;
}

function collectReferences(relPath) {
  const source = getSourceFile(relPath);
  const identifierRefs = new Map();
  const propertyRefs = new Map();
  const stringRefs = new Map();
  const namespacePropertyRefs = [];

  function push(map, key, line, kind = "identifier") {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push({ file: relPath, line, kind });
  }

  walkAst(source, (node) => {
    if (ts.isIdentifier(node) && !isDeclarationIdentifier(node)) {
      push(identifierRefs, node.text, lineOf(source, node.getStart(source)));
    }
    if (ts.isPropertyAccessExpression(node)) {
      const propertyName = node.name.text;
      push(propertyRefs, propertyName, lineOf(source, node.name.getStart(source)), "property");
      if (ts.isIdentifier(node.expression)) {
        namespacePropertyRefs.push({
          namespace: node.expression.text,
          property: propertyName,
          line: lineOf(source, node.name.getStart(source)),
          file: relPath,
        });
      }
    }
    if (ts.isElementAccessExpression(node) && node.argumentExpression && ts.isStringLiteral(node.argumentExpression)) {
      push(stringRefs, node.argumentExpression.text, lineOf(source, node.argumentExpression.getStart(source)), "dynamic-property-string");
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const value = node.text;
      if (/^[A-Za-z_$][A-Za-z0-9_$.-]*$/.test(value)) {
        push(stringRefs, value, lineOf(source, node.getStart(source)), "string-literal");
      }
    }
  });

  return { identifierRefs, propertyRefs, stringRefs, namespacePropertyRefs };
}

function refCount(refs) {
  return refs.reduce((count, ref) => count + (ref.sites?.length || 0), 0);
}

function mergeSites(...siteLists) {
  const merged = [];
  const seen = new Set();
  for (const sites of siteLists) {
    for (const site of sites || []) {
      const key = `${site.file}:${site.line}:${site.kind || ""}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(site);
      }
    }
  }
  return merged.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

function normalizeBody(body) {
  return body
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/(["'`])(?:\\.|(?!\1).)*\1/g, "STR")
    .replace(/\b\d+(?:\.\d+)?\b/g, "NUM")
    .replace(/\b[A-Za-z_$][A-Za-z0-9_$]*\b/g, "ID")
    .replace(/\s+/g, "")
    .trim();
}

function rawNormalizedBody(body) {
  return body
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/\s+/g, "")
    .trim();
}

function lineSpan(lines) {
  const match = /^(\d+)-(\d+)$/.exec(lines);
  if (!match) return 1;
  return Math.max(1, Number(match[2]) - Number(match[1]) + 1);
}

function ngramSet(value, size = 8) {
  const output = new Set();
  if (value.length < size) {
    if (value) output.add(value);
    return output;
  }
  for (let i = 0; i <= value.length - size; i += 1) {
    output.add(value.slice(i, i + size));
  }
  return output;
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const item of a) if (b.has(item)) intersection += 1;
  return intersection / (a.size + b.size - intersection);
}

function findCommentedOutCode(relPath) {
  if (!textExtensions.has(path.extname(relPath).toLowerCase())) return [];
  const text = tryReadText(relPath);
  const lines = text.split(/\r\n|\r|\n/);
  const blocks = [];
  let start = null;
  let buffer = [];
  const codeLike = /^\s*(\/\/|#|\*)\s*(const|let|var|function|class|if|for|while|return|import|export|await|async|try|catch|public|private|protected|\{|\}|<\w+)/;
  for (let i = 0; i < lines.length; i += 1) {
    if (codeLike.test(lines[i])) {
      if (start === null) start = i + 1;
      buffer.push(lines[i]);
    } else {
      if (start !== null && buffer.length >= 4) {
        blocks.push({ file: relPath, lines: `${start}-${i}`, notes: "Consecutive commented lines resemble disabled code." });
      }
      start = null;
      buffer = [];
    }
  }
  if (start !== null && buffer.length >= 4) {
    blocks.push({ file: relPath, lines: `${start}-${lines.length}`, notes: "Consecutive commented lines resemble disabled code." });
  }
  return blocks;
}

function scanConditionals(relPath) {
  const text = tryReadText(relPath);
  const findings = [];
  const lines = text.split(/\r\n|\r|\n/);
  lines.forEach((line, idx) => {
    const lineNumber = idx + 1;
    if (/\bif\s*\(\s*(false|0|null|undefined)\s*\)/.test(line) || /\bwhile\s*\(\s*false\s*\)/.test(line)) {
      findings.push({ file: relPath, line: lineNumber, kind: "always-false-condition", evidence: line.trim() });
    }
    if (/process\.env\.[A-Z0-9_]+/.test(line) || /\b(FEATURE_[A-Z0-9_]+|ENABLE_[A-Z0-9_]+|DISABLE_[A-Z0-9_]+|LEGACY_[A-Z0-9_]+)\b/.test(line)) {
      findings.push({ file: relPath, line: lineNumber, kind: "environment-or-feature-gated", evidence: line.trim() });
    }
    if (/^\s*(\/\/|#|\/\*|\*|--)/.test(line) && /TODO:\s*remove|DEPRECATED|no longer used|legacy/i.test(line)) {
      findings.push({ file: relPath, line: lineNumber, kind: "deprecation-comment", evidence: line.trim() });
    }
  });
  if (codeExtensions.has(path.extname(relPath).toLowerCase())) {
    const source = getSourceFile(relPath);
    walkAst(source, (node) => {
      if (!ts.isBlock(node)) return;
      let terminatedAt = 0;
      for (const statement of node.statements) {
        const statementLine = lineOf(source, statement.getStart(source));
        if (terminatedAt && statementLine > terminatedAt) {
          findings.push({ file: relPath, line: statementLine, kind: "unreachable-after-terminator", evidence: statement.getText(source).slice(0, 140).replace(/\s+/g, " ") });
          break;
        }
        if (ts.isReturnStatement(statement) || ts.isThrowStatement(statement)) {
          terminatedAt = lineOf(source, statement.getEnd());
        }
      }
    });
  }
  return findings;
}

function markdownTable(headers, rows) {
  if (!rows.length) return "_None found._\n";
  const clean = (value) => String(value ?? "").replace(/\r?\n/g, " ").replace(/\|/g, "\\|");
  const lines = [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
  ];
  for (const row of rows) lines.push(`| ${row.map(clean).join(" | ")} |`);
  return `${lines.join("\n")}\n`;
}

function writeJson(name, data) {
  fs.writeFileSync(path.join(artifactsRoot, name), `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function writeDoc(name, content) {
  fs.writeFileSync(path.join(auditRoot, name), content, "utf8");
}

function siteSummary(sites, max = 6) {
  if (!sites.length) return "";
  const shown = sites.slice(0, max).map((site) => `${site.file}:${site.line}`).join(", ");
  return sites.length > max ? `${shown}, ... ${sites.length - max} more` : shown;
}

function riskForItem(item) {
  if (item.kind === "orphan-file") {
    if (isMigrationOrSchema(item.file)) return { risk: "RED", label: "Do not auto-remove", reason: "Prisma schema, migration, or seed file has implicit runtime dependency." };
    if (item.entryPoint) return { risk: "RED", label: "Do not auto-remove", reason: "File is an identified entrypoint." };
    if (item.file.startsWith("scripts/") || item.file.endsWith(".md") || item.file.endsWith(".json") || item.file.endsWith(".sql")) {
      return { risk: "YELLOW", label: "Review required", reason: "Zero inbound import, but file type/path may be invoked outside static imports." };
    }
    if (/\/route\.(ts|js)$|\/page\.(tsx|jsx)$/.test(item.file)) return { risk: "RED", label: "Do not auto-remove", reason: "Framework route/page entrypoint." };
    return { risk: "YELLOW", label: "Review required", reason: "Zero inbound import; needs human confirmation before file deletion." };
  }
  if (item.dynamicAccess) return { risk: "RED", label: "Do not auto-remove", reason: "Dynamic/string access exists for this name." };
  if (item.entryPoint) return { risk: "RED", label: "Do not auto-remove", reason: "Defined in an entrypoint file." };
  if (item.exported) return { risk: "YELLOW", label: "Review required", reason: "Exported symbol may be public API or imported dynamically." };
  if (item.type === "method") return { risk: "YELLOW", label: "Review required", reason: "Methods can be invoked through object shape or framework callbacks." };
  return { risk: "GREEN", label: "Safe candidate", reason: "No static references found, not exported, not in entrypoint, no dynamic string evidence." };
}

function main() {
  ensureDir(auditRoot);
  ensureDir(artifactsRoot);
  walk(root);
  fileRecords.sort((a, b) => a.path.localeCompare(b.path));
  const packageJsonText = tryReadText("package.json");
  const packageJson = packageJsonText ? JSON.parse(packageJsonText) : {};
  const packageScriptsText = JSON.stringify(packageJson.scripts || {});
  const entrypoints = new Map();
  for (const record of fileRecords) {
    const reason = classifyEntryPoint(record.path, packageScriptsText);
    if (reason) entrypoints.set(record.path, reason);
  }

  const codeFiles = fileRecords.filter((record) => record.isCode).map((record) => record.path);
  const moduleRelations = new Map();
  const importsByFile = new Map();
  const inbound = new Map(fileRecords.map((record) => [record.path, []]));
  const dynamicAccessByFile = new Map();
  const importBindingsByFile = new Map();

  for (const relPath of codeFiles) {
    const relations = getModuleRelations(relPath);
    moduleRelations.set(relPath, relations.imports);
    importBindingsByFile.set(relPath, relations.importBindings);
    dynamicAccessByFile.set(relPath, relations.dynamicAccess);
    importsByFile.set(relPath, relations.imports);
    for (const item of relations.imports) {
      if (fileSet.has(item.target)) {
        inbound.get(item.target)?.push({ from: relPath, line: item.line, kind: item.kind, specifier: item.specifier });
      }
    }
  }

  const orphanFiles = fileRecords
    .filter((record) => !entrypoints.has(record.path) && !(inbound.get(record.path) || []).length)
    .map((record) => ({
      file: record.path,
      language: record.language,
      lines: record.lineCount,
      reason: "Zero inbound imports and not an identified entrypoint.",
    }));

  const moduleSystem = {
    packageType: packageJson.type || "commonjs-default package with Next/TypeScript ESM source transpilation",
    tsModule: "esnext",
    tsModuleResolution: "bundler",
    importStyles: {
      esmImports: codeFiles.filter((file) => (importsByFile.get(file) || []).some((item) => item.kind === "import" || item.kind === "re-export")).length,
      commonJsRequire: codeFiles.filter((file) => (importsByFile.get(file) || []).some((item) => item.kind === "require")).length,
      dynamicImports: codeFiles.filter((file) => (importsByFile.get(file) || []).some((item) => item.kind === "dynamic-import")).length,
    },
  };

  writeJson("phase-0-repo-index.json", { ignoredDirs: [...ignoredDirs], files: fileRecords, entrypoints: [...entrypoints].map(([file, reason]) => ({ file, reason })), orphanFiles, moduleSystem });
  writeJson("phase-0-dependency-graph.json", {
    importsByFile: Object.fromEntries([...importsByFile].map(([file, imports]) => [file, imports])),
    inboundByFile: Object.fromEntries([...inbound].map(([file, imports]) => [file, imports])),
  });

  const languageCounts = Object.entries(fileRecords.reduce((acc, file) => {
    acc[file.language] = (acc[file.language] || 0) + 1;
    return acc;
  }, {})).sort((a, b) => a[0].localeCompare(b[0]));

  writeDoc("00-phase-0-repo-index.md", [
    "# Phase 0 - Repository Index",
    "",
    `Scope note: this audit scans repository-owned files and excludes generated/vendor/runtime output directories: ${[...ignoredDirs].map((item) => `\`${item}\``).join(", ")}, generated files ${[...ignoredFiles].map((item) => `\`${item}\``).join(", ")}, and \`docs/dead-code-audit\`. Those excluded paths are not app-owned source and are not used for deletion recommendations.`,
    "",
    `Total repository files scanned: ${fileRecords.length}`,
    `Code files parsed for imports/symbols: ${codeFiles.length}`,
    `Candidate orphan files with zero inbound imports and no identified entrypoint: ${orphanFiles.length}`,
    "",
    "## Module System",
    "",
    markdownTable(["Property", "Value"], [
      ["Package module mode", moduleSystem.packageType],
      ["TypeScript module", moduleSystem.tsModule],
      ["TypeScript module resolution", moduleSystem.tsModuleResolution],
      ["Files using ESM imports/re-exports", moduleSystem.importStyles.esmImports],
      ["Files using CommonJS require", moduleSystem.importStyles.commonJsRequire],
      ["Files using dynamic import", moduleSystem.importStyles.dynamicImports],
    ]),
    "## File Type Counts",
    "",
    markdownTable(["Language/Type", "Files"], languageCounts),
    "## Entrypoints Identified",
    "",
    markdownTable(["File", "Reason"], [...entrypoints].map(([file, reason]) => [file, reason])),
    "## Candidate Orphan Files",
    "",
    markdownTable(["File", "Type", "Lines", "Reason"], orphanFiles.map((item) => [item.file, item.language, item.lines, item.reason])),
    "## Every File Scanned",
    "",
    markdownTable(["File", "Type", "Lines", "Last Modified"], fileRecords.map((file) => [file.path, file.language, file.lineCount, file.lastModified])),
    "",
    "Evidence artifacts: `artifacts/phase-0-repo-index.json`, `artifacts/phase-0-dependency-graph.json`.",
    "",
  ].join("\n"));

  const allSymbols = [];
  const functionBodies = [];
  for (const relPath of codeFiles) {
    const extracted = extractSymbols(relPath);
    allSymbols.push(...extracted.symbols);
    functionBodies.push(...extracted.functionsForDuplicateScan.filter((item) => item.body && normalizeBody(item.body).length > 25));
  }

  const refsByFile = new Map();
  for (const relPath of codeFiles) refsByFile.set(relPath, collectReferences(relPath));

  const symbolAnalyses = [];
  for (const symbol of allSymbols) {
    const isEntry = entrypoints.has(symbol.file);
    const localRefs = refsByFile.get(symbol.file);
    let staticSites = [];
    if (localRefs) {
      staticSites = mergeSites(localRefs.identifierRefs.get(symbol.symbol) || [], localRefs.propertyRefs.get(symbol.symbol) || []);
    }
    const importSites = [];
    const namespaceSites = [];
    for (const [importer, bindings] of importBindingsByFile) {
      for (const binding of bindings) {
        if (binding.target !== symbol.file) continue;
        if (binding.reExport && (binding.imported === symbol.symbol || binding.imported === "*" || symbol.defaultExport)) {
          importSites.push({ file: importer, line: binding.line, kind: "re-export" });
        }
        if (binding.imported === symbol.symbol || (binding.imported === "default" && symbol.defaultExport)) {
          const importerRefs = refsByFile.get(importer);
          const sites = importerRefs?.identifierRefs.get(binding.local) || [];
          importSites.push(...sites.map((site) => ({ ...site, kind: "imported-symbol-use" })));
          if (!sites.length) importSites.push({ file: importer, line: binding.line, kind: "imported-but-no-local-use" });
        }
        if (binding.imported === "*") {
          const importerRefs = refsByFile.get(importer);
          const sites = (importerRefs?.namespacePropertyRefs || []).filter((site) => site.namespace === binding.local && site.property === symbol.symbol);
          namespaceSites.push(...sites.map((site) => ({ ...site, kind: "namespace-property-use" })));
        }
      }
    }
    const dynamicSites = [];
    for (const [file, refs] of refsByFile) {
      const sites = refs.stringRefs.get(symbol.symbol) || [];
      dynamicSites.push(...sites);
    }
    const allSites = mergeSites(staticSites, importSites, namespaceSites);
    const dynamicAccess = dynamicSites.length > 0;
    const deadCandidate = allSites.length === 0 && !symbol.exported && !symbol.defaultExport && !isEntry && !dynamicAccess;
    const risk = riskForItem({ ...symbol, entryPoint: isEntry, dynamicAccess });
    symbolAnalyses.push({
      ...symbol,
      entryPoint: isEntry ? entrypoints.get(symbol.file) : "",
      referenceCount: allSites.length,
      referenceSites: allSites,
      dynamicStringSites: dynamicSites,
      deadCandidate,
      risk: deadCandidate ? risk.risk : "",
      riskLabel: deadCandidate ? risk.label : "",
      riskReason: deadCandidate ? risk.reason : "",
    });
  }

  const deadSymbols = symbolAnalyses.filter((item) => item.deadCandidate);
  writeJson("phase-1-symbols.json", { symbols: symbolAnalyses });
  writeDoc("01-phase-1-symbol-analysis.md", [
    "# Phase 1 - Symbol-Level Dead Code Detection",
    "",
    `Total code files parsed: ${codeFiles.length}`,
    `Total symbols extracted: ${allSymbols.length}`,
    `Dead symbol candidates found: ${deadSymbols.length}`,
    "",
    "Reference evidence is static lexical evidence from imports, identifiers, properties, re-exports, and string-keyed access. Dynamic/reflection evidence downgrades removal confidence.",
    "",
    "## Dead Symbol Candidates",
    "",
    markdownTable(["File", "Symbol", "Type", "Lines", "Risk", "Reason"], deadSymbols.map((item) => [item.file, item.fullName, item.type, item.lines, item.riskLabel, item.riskReason])),
    "## Full Symbol Index",
    "",
    markdownTable(["File", "Symbol", "Type", "Lines", "Exported", "Entry Point", "Reference Count", "Reference Evidence"], symbolAnalyses.map((item) => [item.file, item.fullName, item.type, item.lines, item.exported || item.defaultExport ? "yes" : "no", item.entryPoint || "", item.referenceCount, siteSummary(item.referenceSites)])),
    "",
    "Evidence artifact: `artifacts/phase-1-symbols.json`.",
    "",
  ].join("\n"));

  const exactGroupsMap = new Map();
  for (const body of functionBodies) {
    const normalized = rawNormalizedBody(body.body);
    if (normalized.length < 120 || lineSpan(body.lines) < 6) continue;
    if (!exactGroupsMap.has(normalized)) exactGroupsMap.set(normalized, []);
    exactGroupsMap.get(normalized).push(body);
  }
  const exactDuplicates = [...exactGroupsMap.values()].filter((group) => group.length > 1);
  const nearDuplicates = [];
  const normalizedCache = new Map();
  const ngramCache = new Map();
  for (let i = 0; i < functionBodies.length; i += 1) {
    const a = functionBodies[i];
    if (lineSpan(a.lines) < 12) continue;
    const keyA = `${a.file}#${a.name}`;
    if (!normalizedCache.has(keyA)) normalizedCache.set(keyA, normalizeBody(a.body));
    if (normalizedCache.get(keyA).length < 300) continue;
    if (!ngramCache.has(keyA)) ngramCache.set(keyA, ngramSet(normalizedCache.get(keyA)));
    for (let j = i + 1; j < functionBodies.length; j += 1) {
      const b = functionBodies[j];
      if (a.file === b.file && a.name === b.name) continue;
      if (lineSpan(b.lines) < 12) continue;
      const keyB = `${b.file}#${b.name}`;
      if (!normalizedCache.has(keyB)) normalizedCache.set(keyB, normalizeBody(b.body));
      if (normalizedCache.get(keyB).length < 300) continue;
      const sizeRatio = Math.min(normalizedCache.get(keyA).length, normalizedCache.get(keyB).length) / Math.max(normalizedCache.get(keyA).length, normalizedCache.get(keyB).length);
      if (sizeRatio < 0.82) continue;
      if (!ngramCache.has(keyB)) ngramCache.set(keyB, ngramSet(normalizedCache.get(keyB)));
      const similarity = jaccard(ngramCache.get(keyA), ngramCache.get(keyB));
      if (similarity >= 0.94 && rawNormalizedBody(a.body) !== rawNormalizedBody(b.body)) {
        nearDuplicates.push({ a, b, similarity: Math.round(similarity * 100) });
      }
    }
  }
  const versionPattern = /(^|[_\-.])(v\d+|old|new|legacy|deprecated|backup|copy|bak|temp|todo|unused|wip|refactored)([_\-.]|$)/i;
  const versionedCandidates = [
    ...fileRecords.filter((file) => versionPattern.test(file.path)).map((file) => ({ kind: "file", file: file.path, name: path.basename(file.path), evidence: "Version/history naming pattern in file path." })),
    ...allSymbols.filter((symbol) => versionPattern.test(symbol.fullName)).map((symbol) => ({ kind: "symbol", file: symbol.file, name: symbol.fullName, evidence: "Version/history naming pattern in symbol name." })),
  ];
  const commentedBlocks = fileRecords.flatMap((file) => findCommentedOutCode(file.path));
  const duplicateRows = [];
  for (const group of exactDuplicates) {
    const canonical = group[0];
    for (const duplicate of group.slice(1)) {
      duplicateRows.push({
        deadVersion: `${duplicate.file}#${duplicate.name} (${duplicate.lines})`,
        canonicalVersion: `${canonical.file}#${canonical.name} (${canonical.lines})`,
        similarity: "100%",
        action: "Review raw exact duplicate; canonical ownership is not proven by static scan.",
      });
    }
  }
  for (const duplicate of nearDuplicates) {
    duplicateRows.push({
      deadVersion: `${duplicate.b.file}#${duplicate.b.name} (${duplicate.b.lines})`,
      canonicalVersion: `${duplicate.a.file}#${duplicate.a.name} (${duplicate.a.lines})`,
      similarity: `${duplicate.similarity}%`,
      action: "Review large structural near-duplicate; not a drop-in deletion without semantic check.",
    });
  }
  writeJson("phase-2-duplicates.json", { exactDuplicates, nearDuplicates, versionedCandidates, commentedBlocks });
  writeDoc("02-phase-2-duplicates.md", [
    "# Phase 2 - Duplicate And Superseded Code Detection",
    "",
    `Function-like bodies compared: ${functionBodies.length}`,
    `Exact duplicate groups found: ${exactDuplicates.length}`,
    `Near duplicate pairs found: ${nearDuplicates.length}`,
    `Versioned/superseded naming candidates found: ${versionedCandidates.length}`,
    `Commented-out code candidates found: ${commentedBlocks.length}`,
    "",
    "## Duplicate Code Table",
    "",
    markdownTable(["Dead Version", "Canonical Version", "Similarity", "Action"], duplicateRows.map((item) => [item.deadVersion, item.canonicalVersion, item.similarity, item.action])),
    "## Versioned Or Superseded Naming Candidates",
    "",
    markdownTable(["Kind", "File", "Name", "Evidence"], versionedCandidates.map((item) => [item.kind, item.file, item.name, item.evidence])),
    "## Commented-Out Code",
    "",
    markdownTable(["File", "Lines", "Notes"], commentedBlocks.map((item) => [item.file, item.lines, item.notes])),
    "",
    "Evidence artifact: `artifacts/phase-2-duplicates.json`.",
    "",
  ].join("\n"));

  const conditionalScanFiles = fileRecords.filter((file) => isConditionalScanFile(file.path));
  const conditionalFindings = conditionalScanFiles
    .flatMap((file) => scanConditionals(file.path));
  writeJson("phase-3-conditionals.json", { findings: conditionalFindings });
  writeDoc("03-phase-3-feature-conditional.md", [
    "# Phase 3 - Feature Flag And Conditional Dead Code",
    "",
    `Files scanned for conditional/deprecation evidence: ${conditionalScanFiles.length}`,
    `Conditional/flag/unreachable findings: ${conditionalFindings.length}`,
    "",
    "These are review-only findings. Environment-gated code is not dead just because it is gated.",
    "",
    markdownTable(["File", "Line", "Kind", "Evidence"], conditionalFindings.map((item) => [item.file, item.line, item.kind, item.evidence])),
    "",
    "Evidence artifact: `artifacts/phase-3-conditionals.json`.",
    "",
  ].join("\n"));

  const importHygiene = [];
  for (const relPath of codeFiles) {
    const source = getSourceFile(relPath);
    const refs = refsByFile.get(relPath);
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) || !statement.importClause || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
      const specifier = statement.moduleSpecifier.text;
      const bindings = [];
      const clause = statement.importClause;
      if (clause.name) bindings.push({ imported: "default", local: clause.name.text });
      if (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)) bindings.push({ imported: "*", local: clause.namedBindings.name.text });
      if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const element of clause.namedBindings.elements) {
          bindings.push({ imported: element.propertyName ? element.propertyName.text : element.name.text, local: element.name.text });
        }
      }
      const unused = bindings.filter((binding) => !(refs?.identifierRefs.get(binding.local) || []).length);
      if (unused.length === bindings.length && bindings.length) {
        importHygiene.push({ file: relPath, specifier, line: lineOf(source, statement.getStart(source)), status: "all-unused", unusedSymbols: unused.map((item) => item.local) });
      } else if (unused.length) {
        importHygiene.push({ file: relPath, specifier, line: lineOf(source, statement.getStart(source)), status: "partially-unused", unusedSymbols: unused.map((item) => item.local) });
      }
    }
  }
  writeJson("phase-4-import-hygiene.json", { findings: importHygiene });
  writeDoc("04-phase-4-import-hygiene.md", [
    "# Phase 4 - Import Hygiene",
    "",
    `Files checked: ${codeFiles.length}`,
    `Unused import findings: ${importHygiene.length}`,
    "",
    "Type-only usage is counted when the identifier appears in the parsed file. Side-effect imports are not flagged.",
    "",
    markdownTable(["File", "Import", "Status", "Unused Symbols"], importHygiene.map((item) => [item.file, `${item.specifier}:${item.line}`, item.status, item.unusedSymbols.join(", ")])),
    "",
    "Evidence artifact: `artifacts/phase-4-import-hygiene.json`.",
    "",
  ].join("\n"));

  const riskItems = [
    ...deadSymbols.map((item) => ({ kind: "dead-symbol", file: item.file, name: item.fullName, type: item.type, lines: item.lines, ...riskForItem(item) })),
    ...orphanFiles.map((item) => {
      const risk = riskForItem({ kind: "orphan-file", file: item.file, entryPoint: entrypoints.get(item.file) || "" });
      return { kind: "orphan-file", file: item.file, name: path.basename(item.file), type: item.language, lines: item.lines, ...risk };
    }),
    ...importHygiene.map((item) => ({ kind: "unused-import", file: item.file, name: item.specifier, type: item.status, lines: String(item.line), risk: "GREEN", label: "Safe candidate", reason: "Static import binding has no in-file identifier references; remove only through normal lint/type validation." })),
    ...commentedBlocks.map((item) => ({ kind: "commented-out-code", file: item.file, name: "commented block", type: "comment", lines: item.lines, risk: "YELLOW", label: "Review required", reason: "Looks like disabled code; confirm it is not documentation/example before removal." })),
  ];
  writeJson("phase-5-risk-classification.json", { items: riskItems });
  writeDoc("05-phase-5-risk-classification.md", [
    "# Phase 5 - Risk Classification",
    "",
    `Items classified: ${riskItems.length}`,
    `Green safe candidates: ${riskItems.filter((item) => item.risk === "GREEN").length}`,
    `Yellow review required: ${riskItems.filter((item) => item.risk === "YELLOW").length}`,
    `Red do-not-auto-remove: ${riskItems.filter((item) => item.risk === "RED").length}`,
    "",
    markdownTable(["Kind", "File", "Name", "Type", "Lines", "Risk", "Reason"], riskItems.map((item) => [item.kind, item.file, item.name, item.type, item.lines, item.label, item.reason])),
    "",
    "Evidence artifact: `artifacts/phase-5-risk-classification.json`.",
    "",
  ].join("\n"));

  const safeDeletionOrder = riskItems
    .filter((item) => item.risk === "GREEN")
    .sort((a, b) => {
      const kindOrder = { "unused-import": 0, "dead-symbol": 1, "commented-out-code": 2, "orphan-file": 3 };
      return (kindOrder[a.kind] ?? 9) - (kindOrder[b.kind] ?? 9) || a.file.localeCompare(b.file);
    });

  const finalSummary = {
    totalFilesScanned: fileRecords.length,
    totalSymbolsAnalyzed: allSymbols.length,
    deadSymbolsFound: deadSymbols.length,
    duplicateCodeBlocksFound: duplicateRows.length,
    unusedImportsFound: importHygiene.length,
    estimatedLinesRemovable: safeDeletionOrder.reduce((sum, item) => {
      if (/^\d+-\d+$/.test(String(item.lines))) {
        const [start, end] = String(item.lines).split("-").map(Number);
        return sum + Math.max(0, end - start + 1);
      }
      return sum + 1;
    }, 0),
  };

  writeJson("phase-6-final-report-data.json", { summary: finalSummary, deadSymbols, duplicateRows, importHygiene, commentedBlocks, recommendedDeletionOrder: safeDeletionOrder });
  writeDoc("06-final-removal-report.md", [
    "# Phase 6 - Structured Removal Report",
    "",
    "This report reflects the current tree after any approved cleanup already performed. It does not authorize deletion of review-required items.",
    "",
    "## Summary",
    "",
    markdownTable(["Metric", "Count"], [
      ["Total files scanned", finalSummary.totalFilesScanned],
      ["Total symbols analyzed", finalSummary.totalSymbolsAnalyzed],
      ["Dead symbols found", finalSummary.deadSymbolsFound],
      ["Duplicate code blocks found", finalSummary.duplicateCodeBlocksFound],
      ["Unused imports found", finalSummary.unusedImportsFound],
      ["Estimated lines removable from green candidates", finalSummary.estimatedLinesRemovable],
    ]),
    "## Dead Symbols Table",
    "",
    markdownTable(["File", "Symbol", "Type", "Lines", "Risk", "Reason"], deadSymbols.map((item) => [item.file, item.fullName, item.type, item.lines, item.riskLabel, item.riskReason])),
    "## Duplicate Code Table",
    "",
    markdownTable(["Dead Version", "Canonical Version", "Similarity", "Action"], duplicateRows.map((item) => [item.deadVersion, item.canonicalVersion, item.similarity, item.action])),
    "## Unused Imports Table",
    "",
    markdownTable(["File", "Import", "Unused Symbols"], importHygiene.map((item) => [item.file, `${item.specifier}:${item.line}`, item.unusedSymbols.join(", ")])),
    "## Commented-Out Code",
    "",
    markdownTable(["File", "Lines", "Notes"], commentedBlocks.map((item) => [item.file, item.lines, item.notes])),
    "## Recommended Deletion Order",
    "",
    markdownTable(["Order", "Kind", "File", "Name", "Lines", "Risk"], safeDeletionOrder.map((item, index) => [index + 1, item.kind, item.file, item.name, item.lines, item.label])),
    "",
    "## Safety Notes",
    "",
    "- Green items, when present, are candidate removals only until explicitly approved.",
    "- Yellow items require human review because static imports alone cannot prove runtime use.",
    "- Red items are not deletion candidates without explicit confirmation.",
    "- Migrations, seed files, schema definitions, framework entrypoints, and provider/config surfaces are protected even when static inbound imports are zero.",
    "",
    "Evidence artifact: `artifacts/phase-6-final-report-data.json`.",
    "",
  ].join("\n"));

  console.log(JSON.stringify(finalSummary, null, 2));
}

main();
