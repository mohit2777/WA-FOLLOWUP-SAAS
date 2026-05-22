const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function createTsLoader() {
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
      return require(request);
    }

    vm.runInNewContext(
      output.outputText,
      {
        exports: module.exports,
        module,
        require: localRequire,
        Array,
        Math,
        Number,
        Object,
        Set,
        String,
      },
      { filename: resolvedPath }
    );

    return module.exports;
  }

  return (relativePath) =>
    loadModule(path.join(__dirname, "..", "src", "lib", "real-estate", relativePath));
}

const loadRealEstateModule = createTsLoader();
const profile = loadRealEstateModule("profile");
const scoring = loadRealEstateModule("scoring");
const nextAction = loadRealEstateModule("next-action");
const leadUpdate = loadRealEstateModule("lead-update");
const qualificationContract = loadRealEstateModule("qualification-contract");
const workspaceTemplate = loadRealEstateModule("workspace-template");

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

test("empty or malformed metadata returns an empty real-estate profile", () => {
  assert.deepEqual(plain(profile.getRealEstateProfile(null)), {});
  assert.deepEqual(plain(profile.getRealEstateProfile({})), {});
  assert.deepEqual(
    plain(profile.getRealEstateProfile({ realEstateProfile: "bad" })),
    {}
  );
});

test("metadata merge preserves unrelated fields and normalizes profile values", () => {
  const metadata = {
    existing: true,
    realEstateProfile: {
      leadType: "buyer",
      preferredLocations: ["Kokapet", "", "Kokapet"],
      budgetMin: "10000000",
      urgencyScore: 142,
    },
  };

  const merged = profile.mergeRealEstateProfile(metadata, {
    purpose: "INVESTMENT",
    configuration: "3BHK",
    budgetMax: 15000000,
    timeline: "ONE_TO_THREE_MONTHS",
  });

  assert.equal(merged.existing, true);
  assert.deepEqual(plain(merged.realEstateProfile), {
    leadType: "BUYER",
    purpose: "INVESTMENT",
    configuration: "3BHK",
    budgetMin: 10000000,
    budgetMax: 15000000,
    preferredLocations: ["Kokapet"],
    timeline: "ONE_TO_THREE_MONTHS",
    urgencyScore: 100,
  });
});

test("minimum qualification reports only missing real-estate fields", () => {
  assert.deepEqual(plain(profile.getRealEstateMissingFields({})), [
    "leadTypeOrPurpose",
    "budget",
    "preferredLocations",
    "propertyTypeOrConfiguration",
    "timeline",
    "financing",
  ]);

  const completeProfile = {
    purpose: "SELF_USE",
    budgetMax: 15000000,
    preferredLocations: ["West Hyderabad"],
    configuration: "3BHK",
    timeline: "THIS_MONTH",
    financing: "LOAN_PRE_APPROVED",
  };

  assert.equal(profile.hasMinimumRealEstateQualification(completeProfile), true);
  assert.deepEqual(plain(profile.getRealEstateMissingFields(completeProfile)), []);
});

test("real-estate scoring creates stable bands and reasons", () => {
  const hot = scoring.calculateRealEstateLeadScore({
    profile: {
      budgetMin: 12000000,
      budgetMax: 15000000,
      preferredLocations: ["Kokapet"],
      configuration: "3BHK",
      timeline: "THIS_MONTH",
      siteVisitInterest: "YES",
      financing: "LOAN_PRE_APPROVED",
    },
    askedPriceOrAssetQuestion: true,
  });

  assert.equal(hot.score, 100);
  assert.equal(hot.band, "HOT");
  assert.ok(hot.reasons.some((reason) => /Budget/.test(reason)));

  const browsing = scoring.calculateRealEstateLeadScore({
    profile: {
      budgetMax: 10000000,
      preferredLocations: ["Gachibowli"],
      configuration: "2BHK",
      timeline: "BROWSING",
    },
    daysSinceLastInteraction: 3,
  });

  assert.equal(browsing.band, "LOW");
  assert.ok(browsing.score < 40);

  const notInterested = scoring.calculateRealEstateLeadScore({
    profile: hot,
    explicitlyNotInterested: true,
  });
  assert.equal(notInterested.score, 0);
  assert.equal(notInterested.band, "LOW");
});

test("next-best-action helper prioritizes bookings, hot leads, gaps, and voicemail", () => {
  assert.deepEqual(
    plain(nextAction.recommendRealEstateNextAction({
      profile: {},
      score: 85,
      hasFutureBooking: true,
    })),
    {
      action: "Prepare for site visit/call",
      priority: "HIGH",
      reason: "Lead already has a future booking.",
    }
  );

  assert.equal(
    nextAction.recommendRealEstateNextAction({
      profile: { configuration: "3BHK" },
      score: 20,
    }).action,
    "Ask budget range"
  );

  assert.equal(
    nextAction.recommendRealEstateNextAction({
      profile: {
        budgetMax: 15000000,
        preferredLocations: ["Kokapet"],
        configuration: "3BHK",
        timeline: "THIS_MONTH",
      },
      score: 85,
    }).action,
    "Call now / book site visit"
  );

  assert.equal(
    nextAction.recommendRealEstateNextAction({
      profile: {},
      score: 60,
      lastCallOutcome: "VOICEMAIL",
    }).action,
    "Send WhatsApp callback follow-up"
  );
});

test("structured qualification contract normalizes data points and call decision", () => {
  const structured = qualificationContract.buildStructuredQualificationFields({
    source: {
      intent: "BUY",
      dataPoints: {
        budget: "1.2 Cr",
        timeline: "this month",
        location: "Kokapet",
        propertyType: "3BHK",
        purpose: "self use",
        loanApproval: null,
      },
      askedFor: ["loanApproval"],
      consultantNextBestAction: "Confirm loan approval status before calling.",
    },
    message: "Do you already have loan approval, or are you planning a home loan?",
    status: "NEEDS_MORE_INFO",
    nextAction: "ASK_MORE",
    reasoning: "Loan approval is the only missing data point.",
    extractedInfo: {},
  });

  assert.equal(structured.message, "Do you already have loan approval, or are you planning a home loan?");
  assert.equal(structured.intent, "BUY");
  assert.deepEqual(plain(structured.missingDataPoints), ["loanApproval"]);
  assert.deepEqual(plain(structured.askedFor), ["loanApproval"]);
  assert.equal(structured.shouldTriggerCall, true);

  const patch = qualificationContract.profilePatchFromStructuredDataPoints(
    structured.dataPoints
  );
  assert.equal(patch.budgetMax, 12000000);
  assert.equal(patch.timeline, "THIS_MONTH");
  assert.deepEqual(plain(patch.preferredLocations), ["Kokapet"]);
  assert.equal(patch.configuration, "3BHK");
  assert.equal(patch.financing, undefined);
});

test("workspace template exposes real-estate labels without secrets", () => {
  assert.equal(
    workspaceTemplate.realEstateWorkspaceBusinessProfile.businessType,
    "Real-estate sales and advisory agency"
  );
  assert.ok(
    workspaceTemplate.realEstateKnowledgeDocumentLabels.includes(
      "project_inventory"
    )
  );
  assert.ok(workspaceTemplate.realEstateAssetTags.includes("floor_plan"));
  assert.equal(
    JSON.stringify(plain(workspaceTemplate)).includes("replace-with"),
    false
  );
});

test("lead update preserves metadata and stores deterministic real-estate score", () => {
  const result = leadUpdate.buildRealEstateLeadUpdate({
    existingMetadata: {
      source: "facebook",
      realEstateProfile: {
        preferredLocations: ["Kokapet"],
        budgetMax: 15000000,
      },
    },
    qualification: {
      score: 55,
      status: "QUALIFIED",
      reasoning: "Lead gave a clear requirement.",
      extractedInfo: {
        budget: "1.5 Cr",
        needs: ["3BHK"],
      },
      nextAction: "BOOK_CALL",
      suggestedResponse: "Would you prefer a call or a site visit?",
      realEstateProfilePatch: {
        leadType: "BUYER",
        purpose: "SELF_USE",
        configuration: "3BHK",
        timeline: "THIS_MONTH",
        siteVisitInterest: "YES",
      },
    },
    latestMessage:
      "Looking for 3BHK in Kokapet, budget 1.5 Cr, can visit this month",
    nowIso: "2026-05-18T10:00:00.000Z",
  });

  assert.equal(result.realEstateApplied, true);
  assert.equal(result.score, 90);
  assert.equal(result.realEstateScoreBand, "HOT");
  assert.equal(result.metadata.source, "facebook");
  assert.deepEqual(plain(result.metadata.realEstateProfile), {
    leadType: "BUYER",
    purpose: "SELF_USE",
    configuration: "3BHK",
    budgetMax: 15000000,
    preferredLocations: ["Kokapet"],
    timeline: "THIS_MONTH",
    siteVisitInterest: "YES",
    nextBestAction: "Call now / book site visit",
    lastQualificationUpdatedAt: "2026-05-18T10:00:00.000Z",
  });
});

test("lead update keeps generic leads on the generic score path", () => {
  const result = leadUpdate.buildRealEstateLeadUpdate({
    existingMetadata: { source: "manual" },
    qualification: {
      score: 42,
      status: "NEEDS_MORE_INFO",
      reasoning: "Generic lead.",
      extractedInfo: { company: "Acme" },
      nextAction: "ASK_MORE",
      suggestedResponse: "How can I help?",
    },
    latestMessage: "hello, need support",
    nowIso: "2026-05-18T10:00:00.000Z",
  });

  assert.equal(result.realEstateApplied, false);
  assert.equal(result.score, 42);
  assert.equal(result.metadata.source, "manual");
  assert.equal(result.metadata.company, "Acme");
  assert.equal(result.metadata.realEstateQualification.message, "How can I help?");
  assert.deepEqual(
    plain(result.metadata.realEstateQualification.missingDataPoints),
    ["budget", "timeline", "location", "propertyType", "purpose", "loanApproval"]
  );
});
