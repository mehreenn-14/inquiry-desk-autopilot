# System Architecture — Inquiry Desk Autopilot

## 1. Project Purpose

Inquiry Desk Autopilot is an automated inquiry management system for the fictional **Bright Path Tutors** academy (Islamabad, Pakistan). It receives inquiries through an HTTP webhook form, validates submissions, detects duplicates without suppressing genuinely changed requests, classifies messages using Google Gemini with strict schema validation, routes inquiries safely using deterministic policy-grounded replies, records failures without recursive loops, and sends a weekday operational digest.

The project includes a complete **credential-independent local workflow simulator** (`testing/workflow-simulator.js`) that executes the actual JavaScript nodes, expressions, and routing graph from `workflows/*.json` so all core logic can be verified without connecting live Google or Gemini accounts.

---

## 2. System Components

### Workflow 1: Main Intake (`workflows/01-main-intake.json` — 24 nodes)

Handles both form rendering (`GET`) and inquiry processing (`POST`) on webhook path `bright-path-inquiry`:

1. **GET Inquiry Form → Build HTML Form → Return HTML Form**: Serves a styled HTML form supporting English, Urdu, and Roman Urdu, including a hidden honeypot field (`website`).
2. **POST Inquiry Submission → Normalize and Validate**:
   - Trims whitespace, normalizes email to lowercase, preserves original message text, generates a unique `BPT-YYYYMMDDHHMMSS-XXXXX` inquiry ID, and captures an ISO timestamp.
   - Screens the hidden honeypot field (`website`); populated honeypots are immediately marked `Spam` (`route_taken: "honeypot_spam"`) and bypass Gemini and Gmail.
   - Validates `name`, `email` format, meaningful `message` content, and optional explicit `category`.
3. **IF Inquiry Valid**:
   - Invalid/honeypot submissions → `Append Incomplete Inquiry` → `Return Incomplete Result` (never call Gemini or send customer email).
   - Valid submissions → `Read Existing Inquiries` (`Inquiries` sheet, 3 bounded retries).
4. **Detect Duplicate → IF Confirmed Duplicate**:
   - Compares against prior valid (non-`Incomplete`, non-`Duplicate`) rows from the same normalized email within a 24-hour window.
   - Classifies each comparison into `DUPLICATE`, `REVIEW`, or `NEW` using exact match, polite-wording canonicalization, feature difference detection (numbers, weekday order, months, negations including Roman Urdu `nahi`/`nahin`/`mat`, and courses), Roman Urdu/Urdu script safety fallback (`REVIEW`), and Jaccard similarity thresholds (`>= 0.85` → `DUPLICATE`, `0.50–0.85` → `REVIEW`, `< 0.50` → `NEW`).
   - Confirmed duplicates → `Append Duplicate Inquiry` (`status: "Duplicate"`, `duplicate_of` linked to original ID) → `Return Duplicate Result` (no Gemini call, no duplicate email).
5. **Classify with Gemini → Parse and Validate AI Result**:
   - Calls `gemini-3.5-flash-lite:generateContent` with a strict `responseSchema` requiring `category`, `urgency`, `summary`, `subject`, `course`, `deadline`, `language`, `confidence`, `needs_review`, and `review_reason`.
   - Validates every required key and value range; runs deterministic prompt-injection screening; forces `needs_review = true` on invalid JSON, confidence `< 0.70`, prompt injection, complaints, `other` category, or possible duplicate matches.
6. **Prepare Safe Route and Reply**:
   - Generates deterministic, policy-grounded replies using **only** approved Bright Path Tutors facts.
   - Appends a safe Urdu or Roman Urdu acknowledgement line for Urdu/Roman Urdu inquiries without inventing facts.
   - Routes unverified policy questions (timings, discounts, seats, refunds, unlisted courses) to `Awaiting review` with staff escalation.
7. **IF Customer Reply Required → Send Customer Reply → Restore Inquiry After Customer Email**:
   - Skips customer email for `Spam`.
   - Sends customer email via Gmail (3 bounded retries), then restores the full inquiry object from `Prepare Safe Route and Reply`, setting `response_status = "Sent"`, `response_sent_at`, and `response_minutes`.
8. **IF Staff Alert Required → Send Staff Alert → Restore Inquiry After Staff Alert**:
   - Triggers for complaints, `high` or `critical` urgency, partnerships, and any `needs_review = true` inquiry.
9. **Append Final Inquiry Record → Return Processed Result**:
   - Persists the final 21-column record to Google Sheets (`Inquiries`) and returns a structured JSON response.

---

### Workflow 2: Error Handler (`workflows/02-error-handler.json` — 6 nodes)

Captures unexpected execution failures from Main Intake and Daily Digest:

1. **Workflow Error Trigger** (`n8n-nodes-base.errorTrigger` v1).
2. **Normalize Error Details**:
   - Tolerates missing/sparse fields (`execution`, `workflow`, `lastNodeExecuted`, `inquiry_id`).
   - Extracts `inquiry_id` from error context when available.
   - Redacts API keys (`AIza...`), OAuth tokens (`ya29...`), `Bearer` tokens, and `key=`/`token=`/`password=` query parameters.
   - Assigns deterministic severity (`Critical`, `High`, `Medium`, `Low`) based on workflow, failed node, and error context.
3. **Append Error Log** (`Errors` sheet, `onError: "continueRegularOutput"`, 3 retries): Logs the 13-column error record; if Sheets fails, execution continues so staff are still alerted.
4. **Prepare Staff Failure Alert**: Reads directly from `Normalize Error Details` (never relying on Google Sheets output) and flags whether error logging succeeded or failed.
5. **Notify Staff of Workflow Failure** (Gmail, `onError: "continueRegularOutput"`, 3 retries): Sends staff failure alert without throwing recursively if Gmail is unavailable.
6. **Finalize Error Handling**: Records accurate `notification_status` (`Sent` or `Failed`) and `manual_recovery_required` in n8n execution history. The Error Handler has **no** `errorWorkflow` configured on itself.

---

### Workflow 3: Weekday Daily Digest (`workflows/03-daily-digest.json` — 9 nodes)

Generates and emails the weekday staff operational report:

1. **Weekday 10 AM Asia Karachi** (`scheduleTrigger` v1.2, cron `0 10 * * 1-5`, workflow `settings.timezone: "Asia/Karachi"`).
2. **Read Inquiries for Digest** & **Read Digest Log** (`Inquiries` and `Digest_Log`, 3 retries each, `alwaysOutputData: true`).
3. **Calculate Digest from Live Sheet Data**:
   - Determines `period_start` from the most recent `status = "Sent"` row's `period_end` (or `sent_at`) in `Digest_Log`. Failed digests are ignored so the checkpoint never advances prematurely.
   - On first run, uses `$vars.BPT_INITIAL_DIGEST_START` if configured, or defaults to 24 hours before run time.
   - Uses strict `(period_start, period_end]` boundaries to prevent double-counting.
   - Checks for duplicate/overlapping periods and sets `should_send = false` when already covered.
   - Computes category counts, reports `Spam` and `Failed` separately from ordinary eligible totals, identifies open `High`/`Critical` urgent items (without customer email PII), lists unresolved complaints and human-review items, and calculates average first-response time solely from eligible rows with `response_status === "Sent"` (outputting `"Not available"` when none exist).
4. **IF Should Send Digest**:
   - `true` → `Send Daily Digest` (Gmail) → `Prepare Digest Log Record` (restores digest metadata from `Calculate Digest from Live Sheet Data` after Gmail overwrites `$json`) → `Record Successful Digest` (`Digest_Log`).
   - `false` → `Return Skipped Digest` (no duplicate email or log entry).

---

## 3. Classification & Status Model

- **Allowed Categories**: `admission`, `fees`, `complaint`, `partnership`, `spam`, `other`
- **Allowed Urgency Levels**: `low`, `normal`, `high`, `critical` (`high` and `critical` always trigger staff alert for non-spam inquiries)
- **Status Lifecycle**:
  - Standard: `New` → `Processing` → `In progress` → `Resolved` *(staff-only)*
  - Human review: `New` → `Processing` → `Awaiting review` → `In progress` → `Resolved` *(staff-only)*
  - Terminal / Exception: `Incomplete`, `Duplicate`, `Failed`, `Spam`

---

## 4. Data Storage Schemas (Google Sheets)

### `Inquiries` (21 columns)
`inquiry_id`, `submitted_at`, `name`, `email`, `phone`, `message`, `category`, `urgency`, `subject`, `course`, `deadline`, `ai_summary`, `needs_review`, `review_reason`, `status`, `response_status`, `response_sent_at`, `response_minutes`, `route_taken`, `duplicate_of`, `error_details`

### `Errors` (13 columns)
`error_id`, `occurred_at`, `workflow_name`, `workflow_id`, `execution_id`, `execution_url`, `failed_node`, `inquiry_id`, `severity`, `error_message`, `error_stack`, `notification_status`, `status`

### `Digest_Log` (6 columns)
`digest_id`, `period_start`, `period_end`, `sent_at`, `status`, `notes`

---

## 5. AI Safety, Security & Known Limitations

- **Untrusted Input Isolation**: Customer messages are serialized as JSON data inside the Gemini prompt and screened deterministically for prompt-injection patterns.
- **Zero Free-Form LLM Customer Replies**: All outbound customer emails use deterministic templates grounded strictly in approved Bright Path Tutors facts.
- **Secret Hygiene**: No credentials or API keys are committed to Git or embedded in workflow exports; Error Handler redacts keys/tokens from error messages and stack traces.
- **Known Limitations**:
  - Local simulation verifies workflow logic and schemas without credentials, but cannot prove live OAuth2, Gmail, Sheets API, or Gemini API behavior until credentials are connected in n8n Cloud.
  - Google Sheets is not a transactional database; concurrent submissions within milliseconds can bypass read-before-write duplicate checks.
  - Scheduled digest execution requires the n8n Cloud workflow to be explicitly activated and running.
