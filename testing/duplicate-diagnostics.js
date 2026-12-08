
const BASE_TIME = "2026-12-01T09:00:00+05:00";

function normalizeMessage(message) {
    return message
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, "")
        .replace(/\s+/g, " ")
        .trim();
}

function calculateSimilarity(first, second) {
    const wordsA = new Set(
        normalizeMessage(first).split(" ").filter(Boolean)
    );

    const wordsB = new Set(
        normalizeMessage(second).split(" ").filter(Boolean)
    );

    if (wordsA.size === 0 || wordsB.size === 0) {
        return 0;
    }

    const intersection = [...wordsA].filter(
        word => wordsB.has(word)
    ).length;

    const union = new Set([...wordsA, ...wordsB]).size;

    return intersection / union;
}

function isDuplicate(current, previous) {
    const currentEmail = current.email?.trim().toLowerCase();
    const currentTime = new Date(current.submitted_at).getTime();

    if (!currentEmail || !Number.isFinite(currentTime)) {
        return false;
    }

    return previous.some(item => {
        const previousEmail = item.email?.trim().toLowerCase();
        const previousTime = new Date(item.submitted_at).getTime();

        if (!previousEmail || !Number.isFinite(previousTime)) {
            return false;
        }

        const hoursApart =
            Math.abs(currentTime - previousTime) /
            (1000 * 60 * 60);

        return (
            currentEmail === previousEmail &&
            hoursApart <= 24 &&
            calculateSimilarity(
                current.message,
                item.message
            ) >= 0.85
        );
    });
}

const scenarios = [
    {
        name: "Changed appointment availability",
        original: "I can attend Monday but not Tuesday",
        current: "I can attend Tuesday but not Monday",
        expected: "NEW",
        reason: "The availability has changed."
    },
    {
        name: "Changed meaning through negation",
        original: "I want to cancel my Mathematics class",
        current: "I do not want to cancel my Mathematics class",
        expected: "NEW",
        reason: "The second message expresses the opposite intention."
    },
    {
        name: "Punctuation and capitalization changes",
        original: "Hello, I need information about Mathematics classes.",
        current: "HELLO I NEED INFORMATION ABOUT MATHEMATICS CLASSES",
        expected: "DUPLICATE",
        reason: "Only formatting has changed."
    },
    {
        name: "Roman Urdu spelling variation",
        original: "Mujhe Mathematics ki fees batayein",
        current: "Mujhay Mathematics ki fees bata dein",
        expected: "REVIEW",
        reason: "Similar meaning may be expressed using different spellings."
    },
    {
        name: "English and Roman Urdu variation",
        original: "Please tell me the Mathematics fees",
        current: "Mathematics ki fees bata dein please",
        expected: "REVIEW",
        reason: "The wording and language structure differ."
    }
];

console.log("\n========== DUPLICATE QUALITY DIAGNOSTICS ==========");

for (const scenario of scenarios) {
    const original = {
        email: "customer@example.com",
        message: scenario.original,
        submitted_at: BASE_TIME
    };

    const current = {
        email: "customer@example.com",
        message: scenario.current,
        submitted_at: "2026-12-01T11:00:00+05:00"
    };

    const similarity = calculateSimilarity(
        original.message,
        current.message
    );

    const actual = isDuplicate(current, [original])
        ? "DUPLICATE"
        : "NEW";

    console.log(`\nScenario: ${scenario.name}`);
    console.log(`Original: ${scenario.original}`);
    console.log(`Current:  ${scenario.current}`);
    console.log(`Similarity: ${(similarity * 100).toFixed(2)}%`);
    console.log(`Expected: ${scenario.expected}`);
    console.log(`Actual: ${actual}`);
    console.log(`Reason: ${scenario.reason}`);

    if (scenario.expected === "REVIEW") {
        console.log("Assessment: Requires human judgement.");
    } else if (actual === scenario.expected) {
        console.log("Assessment: Matches expected behavior.");
    } else {
        console.log("Assessment: POTENTIAL ALGORITHM WEAKNESS.");
    }
}

console.log("\n========== DIAGNOSTICS COMPLETE ==========");
