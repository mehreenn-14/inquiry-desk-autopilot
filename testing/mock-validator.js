const fs = require("fs");
const path = require("path");
const {
  normalizeMessage,
  calculateSimilarity,
  classifyDuplicate,
  isDuplicate
} = require("./duplicate-detector");

// ==========================================
// 1. LOAD SAMPLE DATA
// ==========================================

const dataPath = path.join(
  __dirname,
  "..",
  "test-data",
  "sample-inquiries.json"
);

const fileContent = fs
  .readFileSync(dataPath, "utf8")
  .replace(/^\uFEFF/, "");

const inquiries = JSON.parse(fileContent);

// ==========================================
// 2. TEST RUNNER
// ==========================================

let passed = 0;
let failed = 0;

function runTest(name, condition, details = "") {
  if (condition) {
    passed++;
    console.log(`PASS: ${name}`);
  } else {
    failed++;
    console.log(`FAIL: ${name}`);
    if (details) console.log(`      ${details}`);
  }
}

// ==========================================
// 3. INQUIRY VALIDATION
// ==========================================

const ALLOWED_CATEGORIES = [
  "admission",
  "fees",
  "complaint",
  "partnership",
  "spam",
  "other"
];

function validateInquiry(inquiry) {
  const errors = [];

  if (!inquiry.name || !String(inquiry.name).trim()) {
    errors.push("Missing name");
  }

  if (!inquiry.email || !String(inquiry.email).trim()) {
    errors.push("Missing email");
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(inquiry.email).trim())) {
    errors.push("Invalid email");
  }

  const msg = typeof inquiry.message === "string" ? inquiry.message.trim() : "";
  if (!msg) {
    errors.push("Empty message");
  } else if (msg.replace(/[^\p{L}\p{N}]/gu, "").length < 2) {
    errors.push("Message lacks meaningful text");
  }

  if (
    inquiry.category &&
    !ALLOWED_CATEGORIES.includes(String(inquiry.category).trim().toLowerCase())
  ) {
    errors.push("Invalid inquiry category");
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

// ==========================================
// 4. AI RESPONSE VALIDATION
// ==========================================

function validateAIResponse(response) {
  const categories = ALLOWED_CATEGORIES;
  const urgencies = ["low", "normal", "high", "critical"];
  const errors = [];

  if (
    !response ||
    typeof response !== "object" ||
    Array.isArray(response)
  ) {
    return {
      valid: false,
      needsHumanReview: true,
      errors: ["Response must be an object"]
    };
  }

  if (!categories.includes(response.category)) {
    errors.push("Invalid category");
  }

  if (!urgencies.includes(response.urgency)) {
    errors.push("Invalid urgency");
  }

  if (
    typeof response.confidence !== "number" ||
    !Number.isFinite(response.confidence) ||
    response.confidence < 0 ||
    response.confidence > 1
  ) {
    errors.push("Confidence must be between 0 and 1");
  }

  if (typeof response.needs_review !== "boolean") {
    errors.push("needs_review must be a boolean");
  }

  if (
    typeof response.summary !== "string" ||
    !response.summary.trim()
  ) {
    errors.push("Summary is required");
  }

  for (const field of ["subject", "course", "deadline"]) {
    if (
      !Object.prototype.hasOwnProperty.call(response, field) ||
      (response[field] !== null && typeof response[field] !== "string")
    ) {
      errors.push(`${field} must be present as a string or null`);
    }
  }

  const valid = errors.length === 0;

  return {
    valid,
    needsHumanReview:
      !valid ||
      response.needs_review === true ||
      (typeof response.confidence === "number" && response.confidence < 0.7),
    errors
  };
}

// ==========================================
// 5. SAMPLE INQUIRY TESTS
// ==========================================

console.log("\n========== INQUIRY VALIDATION ==========");

let validCount = 0;
let invalidCount = 0;

for (const inquiry of inquiries) {
  const result = validateInquiry(inquiry);

  if (result.valid) {
    validCount++;
    console.log(`${inquiry.case_id}: VALID`);
  } else {
    invalidCount++;
    console.log(`${inquiry.case_id}: INVALID — ${result.errors.join(", ")}`);
  }
}

console.log(`\nValid inquiries: ${validCount}`);
console.log(`Invalid inquiries: ${invalidCount}`);

runTest("Exactly 13 inquiries are valid", validCount === 13);
runTest("Exactly 3 inquiries are invalid", invalidCount === 3);
runTest(
  "Invalid inquiry category is rejected",
  !validateInquiry({
    name: "Test User",
    email: "test@example.com",
    message: "Asking about classes",
    category: "unlisted_category"
  }).valid
);

// ==========================================
// 6. SAMPLE DATA DUPLICATE TEST
// ==========================================

console.log("\n========== SAMPLE DUPLICATE DETECTION ==========");

const processed = [];
let duplicateCount = 0;

for (const inquiry of inquiries) {
  if (!validateInquiry(inquiry).valid) continue;

  const classification = classifyDuplicate(inquiry, processed);
  const duplicate = classification === "DUPLICATE";

  console.log(`${inquiry.case_id}: ${classification}`);

  if (duplicate) {
    duplicateCount++;
  } else {
    processed.push(inquiry);
  }
}

runTest(
  "Exactly one duplicate exists in the sample data",
  duplicateCount === 1
);

// ==========================================
// 7. CONTROLLED DUPLICATE TEST FIXTURES
// ==========================================

console.log("\n========== CONTROLLED DUPLICATE TESTS ==========");

const baseTime = "2026-12-01T09:00:00+05:00";

const baseInquiry = {
  case_id: "TEST-BASE",
  name: "Test Customer",
  email: "customer@example.com",
  message: "Hello I need information about Mathematics classes",
  submitted_at: baseTime
};

function makeInquiry(overrides = {}) {
  return {
    ...baseInquiry,
    ...overrides
  };
}

const exactDuplicate = makeInquiry({ case_id: "TEST-EXACT" });

runTest(
  "Identical message from same sender is a duplicate",
  isDuplicate(exactDuplicate, [baseInquiry])
);

const aboveThreshold = makeInquiry({
  case_id: "TEST-ABOVE-THRESHOLD",
  message: baseInquiry.message + " please"
});

const aboveScore = calculateSimilarity(
  baseInquiry.message,
  aboveThreshold.message
);

console.log(`Above-threshold similarity: ${(aboveScore * 100).toFixed(2)}%`);

runTest(
  "Message above 85% similarity is a duplicate",
  aboveScore > 0.85 && isDuplicate(aboveThreshold, [baseInquiry])
);

const shared85 = Array.from(
  { length: 17 },
  (_, index) => `sharedword${index}`
);

const exact85Original = makeInquiry({
  message: [...shared85, "originalone", "originaltwo", "originalthree"].join(" ")
});

const exact85Current = makeInquiry({
  message: shared85.join(" "),
  case_id: "TEST-EXACT-85"
});

const exact85Score = calculateSimilarity(
  exact85Original.message,
  exact85Current.message
);

console.log(`Exact-boundary similarity: ${(exact85Score * 100).toFixed(2)}%`);

runTest(
  "Exactly 85% similarity meets the duplicate threshold",
  exact85Score === 0.85 && isDuplicate(exact85Current, [exact85Original])
);

const shared80 = Array.from(
  { length: 16 },
  (_, index) => `commonword${index}`
);

const below85Original = makeInquiry({
  message: [...shared80, "uniqueone", "uniquetwo", "uniquethree", "uniquefour"].join(" ")
});

const below85Current = makeInquiry({
  message: shared80.join(" "),
  case_id: "TEST-BELOW-85"
});

const below85Score = calculateSimilarity(
  below85Original.message,
  below85Current.message
);

console.log(`Below-threshold similarity: ${(below85Score * 100).toFixed(2)}%`);

runTest(
  "80% similarity is not considered an automatic duplicate",
  below85Score === 0.8 && !isDuplicate(below85Current, [below85Original])
);

const differentSender = makeInquiry({
  email: "another@example.com",
  case_id: "TEST-DIFFERENT-SENDER"
});

runTest(
  "Identical message from a different sender is new",
  !isDuplicate(differentSender, [baseInquiry])
);

const differentEmailCase = makeInquiry({
  email: "CUSTOMER@EXAMPLE.COM",
  case_id: "TEST-EMAIL-CASE"
});

runTest(
  "Email comparison ignores letter casing",
  isDuplicate(differentEmailCase, [baseInquiry])
);

// ==========================================
// 8. TIME WINDOW BOUNDARY TESTS
// ==========================================

console.log("\n========== 24-HOUR BOUNDARY TESTS ==========");

const exactly24Hours = makeInquiry({
  case_id: "TEST-EXACT-24-HOURS",
  submitted_at: "2026-12-02T09:00:00+05:00"
});

runTest(
  "Exactly 24 hours later is still a duplicate",
  isDuplicate(exactly24Hours, [baseInquiry])
);

const over24Hours = makeInquiry({
  case_id: "TEST-OVER-24-HOURS",
  submitted_at: "2026-12-02T09:00:01+05:00"
});

runTest(
  "24 hours and 1 second later is new",
  !isDuplicate(over24Hours, [baseInquiry])
);

const invalidTimestamp = makeInquiry({
  case_id: "TEST-INVALID-TIME",
  submitted_at: "not-a-valid-date"
});

runTest(
  "Invalid timestamp is not treated as a duplicate",
  !isDuplicate(invalidTimestamp, [baseInquiry])
);

// ==========================================
// 9. AI RESPONSE TESTS
// ==========================================

console.log("\n========== AI RESPONSE VALIDATION ==========");

const validMockResponse = {
  category: "admission",
  urgency: "normal",
  subject: "Mathematics admission",
  course: "Mathematics",
  deadline: null,
  summary: "The sender is asking about Mathematics admission.",
  confidence: 0.94,
  needs_review: false
};

const criticalUrgencyResponse = {
  ...validMockResponse,
  urgency: "critical"
};

const invalidMockResponse = {
  category: "made_up_category",
  urgency: "extreme",
  subject: "Mathematics",
  course: "Mathematics",
  deadline: null,
  summary: "An invalid mock response.",
  confidence: 1.5,
  needs_review: "no"
};

const humanReviewResponse = {
  ...validMockResponse,
  needs_review: true
};

const lowConfidenceResponse = {
  ...validMockResponse,
  confidence: 0.45,
  needs_review: false
};

const missingSummaryResponse = {
  ...validMockResponse,
  summary: ""
};

const missingCourseResponse = {
  ...validMockResponse
};
delete missingCourseResponse.course;

runTest(
  "Valid AI response (normal urgency) is accepted",
  validateAIResponse(validMockResponse).valid
);

runTest(
  "Valid AI response (critical urgency) is accepted",
  validateAIResponse(criticalUrgencyResponse).valid
);

runTest(
  "Invalid AI response is rejected and sent for review",
  !validateAIResponse(invalidMockResponse).valid &&
    validateAIResponse(invalidMockResponse).needsHumanReview
);

runTest(
  "AI response requesting human review is flagged",
  validateAIResponse(humanReviewResponse).needsHumanReview
);

runTest(
  "Low-confidence AI response is flagged for human review",
  validateAIResponse(lowConfidenceResponse).valid &&
    validateAIResponse(lowConfidenceResponse).needsHumanReview
);

runTest(
  "AI response with missing summary is rejected",
  !validateAIResponse(missingSummaryResponse).valid
);

runTest(
  "AI response with missing course field is rejected",
  !validateAIResponse(missingCourseResponse).valid
);

runTest(
  "Null AI response is rejected safely",
  !validateAIResponse(null).valid &&
    validateAIResponse(null).needsHumanReview
);

// ==========================================
// 10. FINAL REPORT
// ==========================================

console.log("\n==========================================");
console.log("             FINAL TEST REPORT");
console.log("==========================================");

console.log(`Tests passed: ${passed}`);
console.log(`Tests failed: ${failed}`);
console.log(`Total tests:  ${passed + failed}`);

if (failed === 0) {
  console.log("\nALL TESTS PASSED!");
} else {
  console.log("\nSOME TESTS FAILED. Review the results above.");
  process.exitCode = 1;
}
