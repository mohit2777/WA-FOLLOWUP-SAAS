const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("knowledge service owns search, edit, reprocess, delete, and readiness overview", () => {
  const service = read("src/lib/services/knowledge.ts");
  const rag = read("src/lib/ai/rag.ts");
  const priyaTools = read("src/lib/services/priya-whatsapp-tools.ts");
  const vapiRagRoute = read("src/app/api/vapi/tools/rag/route.ts");

  assert.match(service, /export async function listKnowledgeOperationsOverview/);
  assert.match(service, /export async function searchKnowledgeForOperations/);
  assert.match(service, /export async function updateKnowledgeDocument/);
  assert.match(service, /export async function reprocessKnowledgeDocument/);
  assert.match(service, /export async function deleteKnowledgeDocument/);
  assert.match(service, /KnowledgeOperationError/);
  assert.match(service, /isActive/);
  assert.match(service, /lastMatchedAt/);

  assert.match(rag, /readSearchableKnowledgeChunks/);
  assert.match(rag, /d\."isActive"\s*=\s*true/);
  assert.match(rag, /recordKnowledgeSearchUsage/);
  assert.match(rag, /lastMatchedAt/);
  assert.match(rag, /documentId/);
  assert.match(rag, /chunkId/);
  assert.match(rag, /Document ID:/);

  assert.match(priyaTools, /answerable/);
  assert.match(priyaTools, /noMatchPolicy/);
  assert.match(priyaTools, /documentId/);
  assert.match(priyaTools, /chunkId/);

  assert.match(vapiRagRoute, /answerable/);
  assert.match(vapiRagRoute, /noMatchPolicy/);
});

test("knowledge APIs delegate to the knowledge service and audit operator actions", () => {
  const listRoute = read("src/app/api/knowledge-base/route.ts");
  const uploadRoute = read("src/app/api/knowledge-base/upload/route.ts");
  const documentRoute = read("src/app/api/knowledge-base/documents/[documentId]/route.ts");
  const testRoute = read("src/app/api/knowledge-base/test/route.ts");
  const audit = read("src/lib/audit.ts");

  assert.match(listRoute, /listKnowledgeOperationsOverview/);
  assert.match(listRoute, /knowledge_base\.create/);

  assert.match(uploadRoute, /processKnowledgeDocument/);
  assert.match(uploadRoute, /knowledge_document\.create/);
  assert.doesNotMatch(uploadRoute, /services\/pipeline/);

  assert.match(documentRoute, /updateKnowledgeDocument/);
  assert.match(documentRoute, /reprocessKnowledgeDocument/);
  assert.match(documentRoute, /deleteKnowledgeDocument/);
  assert.match(documentRoute, /knowledge_document\.update/);
  assert.match(documentRoute, /knowledge_document\.reprocess/);
  assert.match(documentRoute, /knowledge_document\.delete/);

  assert.match(testRoute, /searchKnowledgeForOperations/);
  assert.match(testRoute, /knowledge\.search_test/);

  assert.match(audit, /"knowledge_base\.create"/);
  assert.match(audit, /"knowledge_document\.create"/);
  assert.match(audit, /"knowledge_document\.update"/);
  assert.match(audit, /"knowledge_document\.reprocess"/);
  assert.match(audit, /"knowledge_document\.delete"/);
  assert.match(audit, /"knowledge\.search_test"/);
});

test("knowledge dashboard exposes operator search, source attribution, and document lifecycle actions", () => {
  const page = read("src/app/(dashboard)/dashboard/knowledge-base/page.tsx");

  assert.match(page, /\/api\/knowledge-base\/test/);
  assert.match(page, /\/api\/knowledge-base\/documents\/\$\{documentId\}/);
  assert.match(page, /Source Matches/);
  assert.match(page, /Document ID/);
  assert.match(page, /Last matched:/);
  assert.match(page, /Reprocess/);
  assert.match(page, /Disable/);
  assert.match(page, /Enable/);
  assert.match(page, /Delete/);
});

test("asset service owns dashboard list, operations search, update, disable, and usage tracking", () => {
  const service = read("src/lib/business-assets.ts");
  const assetListRoute = read("src/app/api/assets/route.ts");
  const assetActionRoute = read("src/app/api/assets/[id]/route.ts");
  const assetTestRoute = read("src/app/api/assets/test/route.ts");
  const audit = read("src/lib/audit.ts");

  assert.match(service, /export async function listWorkspaceBusinessAssetsForDashboard/);
  assert.match(service, /export async function searchBusinessAssetsForOperations/);
  assert.match(service, /export async function updateBusinessAsset/);
  assert.match(service, /export async function disableBusinessAsset/);
  assert.match(service, /export async function deleteBusinessAsset/);
  assert.match(service, /deleteStoredBusinessAssetFile/);
  assert.match(service, /markBusinessAssetUsed/);
  assert.match(service, /lastUsedAt/);
  assert.match(service, /source:\s*"BUSINESS_ASSET"/);
  assert.match(service, /recordLeadTimelineEvent/);
  assert.match(service, /refreshLeadMemory/);

  assert.match(assetListRoute, /listWorkspaceBusinessAssetsForDashboard/);
  assert.match(assetListRoute, /business_asset\.create/);

  assert.match(assetActionRoute, /updateBusinessAsset/);
  assert.match(assetActionRoute, /disableBusinessAsset/);
  assert.match(assetActionRoute, /deleteBusinessAsset/);
  assert.match(assetActionRoute, /export async function DELETE/);
  assert.match(assetActionRoute, /business_asset\.update/);
  assert.match(assetActionRoute, /business_asset\.disable/);
  assert.match(assetActionRoute, /business_asset\.delete/);

  assert.match(assetTestRoute, /searchBusinessAssetsForOperations/);
  assert.match(assetTestRoute, /business_asset\.search_test/);
  assert.match(assetTestRoute, /noMatchPolicy/);

  assert.match(audit, /"business_asset\.create"/);
  assert.match(audit, /"business_asset\.update"/);
  assert.match(audit, /"business_asset\.disable"/);
  assert.match(audit, /"business_asset\.delete"/);
  assert.match(audit, /"business_asset\.search_test"/);
});

test("assets dashboard exposes search test, replacement, enablement, and usage visibility", () => {
  const page = read("src/app/(dashboard)/dashboard/assets/page.tsx");

  assert.match(page, /\/api\/assets\/test/);
  assert.match(page, /Replacement Image/);
  assert.match(page, /Last used:/);
  assert.match(page, /Disable/);
  assert.match(page, /Enable/);
  assert.match(page, /Delete/);
  assert.match(page, /previewUrl/);
  assert.match(page, /Search Assets/);
});
