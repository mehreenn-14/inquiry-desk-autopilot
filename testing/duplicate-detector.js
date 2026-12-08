
const NEGATIONS = new Set([
    "not", "no", "never", "dont", "doesnt", "isnt",
    "cant", "cannot", "wont", "without",
    "nahi", "nahin", "mat"
]);

const ROMAN_URDU_MARKERS = new Set([
    "mujhe", "mujhay", "mujhy", "ki", "ka", "ke",
    "kya", "hai", "hain", "batayein", "bata",
    "batain", "dein", "day", "chahiye", "nahin",
    "nahi", "karna", "karen", "mein", "mera",
    "meri", "ap", "aap", "fees"
]);

const WEEKDAYS = new Set([
    "monday", "tuesday", "wednesday", "thursday",
    "friday", "saturday", "sunday"
]);

const MONTHS = new Set([
    "january", "february", "march", "april", "may",
    "june", "july", "august", "september", "october",
    "november", "december"
]);

const COURSES = new Set([
    "mathematics", "math", "english", "physics", "chemistry"
]);

const POLITE_FILLERS = new Set([
    "please", "could", "would", "can", "you"
]);

function normalizeMessage(message) {
    if (typeof message !== "string") return "";

    return message
        .toLowerCase()
        .replace(/[’']/g, "")
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function tokenize(message) {
    return normalizeMessage(message).split(" ").filter(Boolean);
}

function canonicalizePoliteWording(message) {
    const words = tokenize(message);

    while (
        words.length &&
        POLITE_FILLERS.has(words[0])
    ) {
        words.shift();
    }

    return words.join(" ");
}

function calculateSimilarity(first, second) {
    const wordsA = new Set(tokenize(first));
    const wordsB = new Set(tokenize(second));

    if (!wordsA.size || !wordsB.size) return 0;

    const intersection = [...wordsA].filter(
        word => wordsB.has(word)
    ).length;

    const union = new Set([...wordsA, ...wordsB]).size;

    return intersection / union;
}

function extractFeatures(message) {
    const words = tokenize(message);

    return {
        numbers: words.filter(word => /^\d+(?:\.\d+)?$/.test(word)),
        weekdays: words.filter(word => WEEKDAYS.has(word)),
        months: words.filter(word => MONTHS.has(word)),
        negations: words.filter(word => NEGATIONS.has(word)),
        courses: [...new Set(words.filter(word => COURSES.has(word)))],
        hasRomanUrdu: words.some(word => ROMAN_URDU_MARKERS.has(word))
    };
}

function hasMeaningfulDifference(first, second) {
    // A changed number can represent a different date, time, or fee.
    if (JSON.stringify(first.numbers) !== JSON.stringify(second.numbers)) {
        return true;
    }

    // Preserve weekday order: Monday then Tuesday is not Tuesday then Monday.
    if (JSON.stringify(first.weekdays) !== JSON.stringify(second.weekdays)) {
        return true;
    }

    if (JSON.stringify(first.months) !== JSON.stringify(second.months)) {
        return true;
    }

    // A change in negation can reverse the meaning.
    if (JSON.stringify(first.negations) !== JSON.stringify(second.negations)) {
        return true;
    }

    // Different identified courses are different inquiries.
    if (
        first.courses.length &&
        second.courses.length &&
        JSON.stringify(first.courses) !== JSON.stringify(second.courses)
    ) {
        return true;
    }

    return false;
}

function classifyPair(current, previous) {
    const currentEmail = current.email?.trim().toLowerCase();
    const previousEmail = previous.email?.trim().toLowerCase();

    if (!currentEmail || !previousEmail || currentEmail !== previousEmail) {
        return "NEW";
    }

    const currentTime = new Date(current.submitted_at).getTime();
    const previousTime = new Date(previous.submitted_at).getTime();

    if (!Number.isFinite(currentTime) || !Number.isFinite(previousTime)) {
        return "NEW";
    }

    const hoursApart = Math.abs(currentTime - previousTime) / 3600000;

    if (hoursApart > 24) return "NEW";

    const currentMessage = normalizeMessage(current.message);
    const previousMessage = normalizeMessage(previous.message);

    if (!currentMessage || !previousMessage) return "NEW";

    // Exact normalized wording is a strong duplicate signal.
    if (currentMessage === previousMessage) return "DUPLICATE";

    // Harmless polite wording differences.
    if (
        canonicalizePoliteWording(currentMessage) ===
        canonicalizePoliteWording(previousMessage)
    ) {
        return "DUPLICATE";
    }

    const currentFeatures = extractFeatures(currentMessage);
    const previousFeatures = extractFeatures(previousMessage);

    if (hasMeaningfulDifference(currentFeatures, previousFeatures)) {
        return "NEW";
    }

    // Do not guess across Roman Urdu or mixed-language variations.
    if (currentFeatures.hasRomanUrdu || previousFeatures.hasRomanUrdu) {
        return "REVIEW";
    }

    const similarity = calculateSimilarity(
        currentMessage,
        previousMessage
    );

    if (similarity >= 0.85) return "DUPLICATE";

    // Moderate overlap is ambiguous; very low overlap is treated as new.
    if (similarity >= 0.50) return "REVIEW";

    return "NEW";
}

function classifyDuplicate(current, previousInquiries) {
    if (!Array.isArray(previousInquiries) || !previousInquiries.length) {
        return "NEW";
    }

    const outcomes = previousInquiries.map(previous =>
        classifyPair(current, previous)
    );

    // A confident match takes priority over uncertain comparisons.
    if (outcomes.includes("DUPLICATE")) return "DUPLICATE";

    if (outcomes.includes("REVIEW")) return "REVIEW";

    return "NEW";
}

// Compatibility helper for code that still expects a boolean.
function isDuplicate(current, previousInquiries) {
    return classifyDuplicate(current, previousInquiries) === "DUPLICATE";
}

module.exports = {
    normalizeMessage,
    calculateSimilarity,
    classifyDuplicate,
    isDuplicate
};
