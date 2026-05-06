const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const source = fs.readFileSync(
  path.join(__dirname, "..", "src", "lib", "workspace-admin.ts"),
  "utf8"
);

test("workspace admin cascade explicitly clears workspace-owned runtime tables", () => {
  const requiredDeletes = [
    "agentTurnTrace.deleteMany",
    "automationJob.deleteMany",
    "businessAsset.deleteMany",
    "callLog.deleteMany",
    "crmSyncLog.deleteMany",
    "leadAutomationState.deleteMany",
    "leadMemory.deleteMany",
    "leadTimelineEvent.deleteMany",
    "outboundMessage.deleteMany",
    "providerEvent.deleteMany",
    "whatsAppTemplateLearning.deleteMany",
    "whatsAppTokenRenewalLog.deleteMany",
  ];

  for (const deleteCall of requiredDeletes) {
    assert.match(
      source,
      new RegExp(`db\\.${deleteCall.replace(".", "\\.")}\\(`),
      `${deleteCall} should be part of deleteWorkspaceCascade`
    );
  }
});

test("workspace itself is deleted after dependent runtime tables", () => {
  const workspaceDeleteIndex = source.indexOf("db.workspace.delete");
  assert.notEqual(workspaceDeleteIndex, -1, "workspace delete should exist");

  for (const dependency of [
    "db.agentTurnTrace.deleteMany",
    "db.leadMemory.deleteMany",
    "db.whatsAppTokenRenewalLog.deleteMany",
    "db.businessAsset.deleteMany",
  ]) {
    const dependencyIndex = source.indexOf(dependency);
    assert.notEqual(dependencyIndex, -1, `${dependency} should exist`);
    assert.ok(
      dependencyIndex < workspaceDeleteIndex,
      `${dependency} should run before db.workspace.delete`
    );
  }
});
