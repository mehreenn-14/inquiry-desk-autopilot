
const fs = require("fs");
const path = require("path");

const {
    classifyDuplicate
} = require("./duplicate-detector");

const specPath = path.join(__dirname, "duplicate-test-spec.json");
const spec = JSON.parse(fs.readFileSync(specPath, "utf8"));

const BASE_TIME = "2026-12-01T09:00:00+05:00";
const BASE_EMAIL = "customer@example.com";

let passed = 0;
let failed = 0;

function runCase(testCase) {
    const original = {
        email: BASE_EMAIL,
        message: testCase.original,
        submitted_at: BASE_TIME
    };

    const currentTime = new Date(BASE_TIME).getTime()
        + (testCase.hours_apart ?? 2) * 60 * 60 * 1000;

    const current = {
        email: testCase.same_sender === false
            ? "another@example.com"
            : BASE_EMAIL,
        message: testCase.current,
        submitted_at: testCase.hours_apart === null
            ? "not-a-valid-date"
            : new Date(currentTime).toISOString()
    };

    const actual = classifyDuplicate(current, [original]);
    const success = actual === testCase.expected;

    if (success) {
        passed++;
        console.log(`PASS ${testCase.case_id}: ${testCase.scenario}`);
    } else {
        failed++;
        console.log(`FAIL ${testCase.case_id}: ${testCase.scenario}`);
        console.log(`     Expected: ${testCase.expected}`);
        console.log(`     Actual:   ${actual}`);
    }
}

console.log("\n========== EXPANDED DUPLICATE TESTS ==========\n");

for (const testCase of spec.cases) {
    runCase(testCase);
}

console.log("\n==============================================");
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total:  ${passed + failed}`);
console.log("==============================================");

if (failed > 0) {
    process.exitCode = 1;
} else {
    console.log("\nALL EXPANDED TESTS PASSED.");
}
