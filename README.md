# Inquiry Desk Autopilot

An automated inquiry intake, classification, safe-response, error-handling, and daily reporting system built with **n8n Cloud**, **Google Gemini**, **Google Sheets**, and **Gmail** for the fictional **Bright Path Tutors** academy (Islamabad, Pakistan).

---

## What This Project Does

Inquiry Desk Autopilot automates the full lifecycle of academy inquiries while enforcing strict AI safety guardrails and keeping uncertain cases, complaints, and high/critical urgency messages in human review:

1. **Workflow 1 — Main Intake (`workflows/01-main-intake.json`)**
   - Serves an accessible HTML inquiry form via `GET /webhook/bright-path-inquiry` (supporting English, Urdu, and Roman Urdu submissions, with a hidden honeypot spam trap).
   - Accepts form submissions via `POST /webhook/bright-path-inquiry`.
   - Normalizes and validates required fields (`name`, `email`, `message`), email format, optional explicit `category`, and honeypot spam signals.
   - Screens for duplicates within a rolling 24-hour window per normalized sender email using a feature-aware duplicate detector (preserving numbers, dates, weekday order, negations, courses, polite wording, and flagging ambiguous/cross-language Roman Urdu overlap for human review rather than silently discarding).
   - Classifies valid, non-duplicate inquiries with **Google Gemini (`gemini-3.5-flash-lite`)** using strict structured JSON output and untrusted-input prompt-injection guardrails.
   - Validates AI output (`category`, `urgency` including `critical`, `confidence`, `needs_review`, `summary`, `subject`, `course`, `deadline`) and deterministically flags low-confidence, invalid, or prompt-injection attempts for human review.
   - Sends deterministic, policy-safe replies grounded **only** in approved Bright Path Tutors facts (never allowing the LLM to invent discounts, refunds, timetables, seat counts, or guarantees).
   - Logs spam without sending customer emails, escalates complaints and high/critical urgency inquiries to staff, and persists every record to Google Sheets (`Inquiries`).

2. **Workflow 2 — Error Handler (`workflows/02-error-handler.json`)**
   - Triggered automatically by n8n's `Error Trigger` when `01 - Bright Path - Main Intake` or `03 - Bright Path - Weekday Daily Digest` fails after bounded retries.
   - Normalizes sparse or complete error payloads, extracts `inquiry_id` when available, assigns deterministic severity (`Critical`, `High`, `Medium`, `Low`), and redacts API keys/OAuth/Bearer tokens before logging.
   - Appends structured error records to the `Errors` sheet and sends a staff failure email, using `onError: "continueRegularOutput"` on both external nodes and **no** self-assigned Error Workflow to prevent recursive error loops.

3. **Workflow 3 — Weekday Daily Digest (`workflows/03-daily-digest.json`)**
   - Scheduled Monday–Friday at **10:00 AM `Asia/Karachi`** (`0 10 * * 1-5` with workflow timezone `Asia/Karachi`).
   - Computes the reporting window strictly after the last `Sent` digest in `Digest_Log` (exclusive start, inclusive end), so Monday's digest automatically includes weekend inquiries and failed digests never advance the checkpoint.
   - Guards against duplicate reporting periods (`IF Should Send Digest`), separates `Spam` and `Failed` counts from eligible totals, lists open `High`/`Critical` urgent inquiries without exposing customer email PII, lists unresolved complaints and the human-review queue, calculates accurate average response times (`Not available` when none exist), delivers the digest via Gmail, and logs the completed run to `Digest_Log`.

---

## Approved Fictional Academy Facts (Strictly Enforced)

| Item | Approved Policy / Value |
|---|---|
| Academy | Bright Path Tutors (Islamabad, Pakistan) |
| Mathematics Monthly Fee | **PKR 5,000** |
| English Monthly Fee | **PKR 4,500** |
| Physics Monthly Fee | **PKR 5,500** |
| Chemistry Monthly Fee | **PKR 5,500** |
| Admissions | Depends on available class capacity; a placement discussion may be arranged before enrolment |
| Guardrails | No discounts, refund terms, timetables, seat counts, or admission guarantees may be invented |

---

## Repository Structure

```text
inquiry-desk-autopilot/
├── README.md                              # Project overview and quick start
├── README-IMPORT.md                       # Concise n8n Cloud import reference
├── workflows/
│   ├── 01-main-intake.json                # Workflow 1: Main Intake (24 nodes)
│   ├── 02-error-handler.json              # Workflow 2: Error Handler (6 nodes)
│   └── 03-daily-digest.json               # Workflow 3: Weekday Daily Digest (9 nodes)
├── documentation/
│   ├── architecture.md                    # System architecture & data schemas
│   ├── setup-guide.md                     # Complete n8n Cloud setup, credentials & troubleshooting
│   ├── workflow-1-main-intake.md          # Main Intake specification
│   ├── workflow-2-error-handler.md        # Error Handler specification
│   └── workflow-3-daily-digest.md         # Daily Digest specification
├── test-data/
│   └── sample-inquiries.json              # 16 fictional sample inquiry records (T001–T016)
├── testing/
│   ├── run-all-tests.js                   # Master credential-independent test runner (68 tests)
│   ├── workflow-simulator.js              # In-memory n8n execution engine running workflows/*.json
│   ├── workflow-json-validator.js         # Structural, schema, expression & security validator
│   ├── mock-validator.js                  # Unit tests for validation, similarity & AI schema (21 tests)
│   ├── duplicate-detector.js              # Feature-aware duplicate detection module
│   ├── duplicate-test-runner.js           # Expanded duplicate test runner (16 tests)
│   ├── duplicate-test-spec.json           # Duplicate detection test specification (D001–D016)
│   ├── duplicate-diagnostics.js           # Baseline diagnostics showing naive-Jaccard weaknesses
│   ├── test-cases.xlsx                    # Submission test workbook with recorded results
│   ├── test-results.md                    # Latest automated test report (Markdown)
│   ├── test-results.json                  # Latest automated test report (JSON)
│   └── project-preparation.xlsx           # Original project preparation workbook (preserved)
└── screenshots/
    └── README.md                          # Required screenshots checklist & Loom demo outline
```

---

## Running Credential-Independent Mock Tests

All automated tests run locally with **Node.js** and require **zero external credentials, API keys, or cloud accounts**. The workflow simulator executes the actual JavaScript nodes, expressions, retry limits, and connections directly from `workflows/*.json`.

```bash
# 1. Run complete end-to-end workflow test suite (68 tests across all 3 workflows)
node testing/run-all-tests.js

# 2. Run workflow JSON structural & security validator
node testing/workflow-json-validator.js

# 3. Run unit validation & AI schema checks (21 tests)
node testing/mock-validator.js

# 4. Run expanded duplicate detection tests (16 tests)
node testing/duplicate-test-runner.js
```

Latest verified local test results are stored in `testing/test-results.md`, `testing/test-results.json`, and `testing/test-cases.xlsx`.

---

## Importing & Deploying to n8n Cloud

See the full step-by-step instructions in [`documentation/setup-guide.md`](documentation/setup-guide.md) (and quick reference in [`README-IMPORT.md`](README-IMPORT.md)):

1. Create/verify your Google Sheet with the exact headers for `Inquiries` (21 columns), `Errors` (13 columns), and `Digest_Log` (6 columns).
2. Import all three JSON files from `workflows/` into n8n Cloud and **click Save on each workflow**.
3. Create and select your three n8n credentials (**Google Sheets OAuth2**, **Gmail OAuth2**, and **HTTP Query Auth** named `Gemini API Key` with parameter `key`).
4. Configure n8n Variables `BPT_SPREADSHEET_ID` and `BPT_STAFF_EMAIL` (or substitute them directly if your n8n Cloud plan does not include `$vars`).
5. Save `02 - Bright Path - Error Handler`, refresh the browser tab if needed, then open **Settings → Error Workflow** inside both `01 - Bright Path - Main Intake` and `03 - Bright Path - Weekday Daily Digest` and select `02 - Bright Path - Error Handler`. Do **not** assign it to itself.
6. Keep workflows **inactive** while executing manual verification tests; activate only when ready.

---

## Visual Evidence (Live n8n Cloud & Google Sheets)

All screenshots below are genuine captures from the integrated n8n Cloud workspace and dedicated Google Sheets workbook, with zero exposed credentials, API keys, or private email addresses. Full catalog in [`screenshots/README.md`](screenshots/README.md).

### Main Intake Workflow (24 Nodes, 0 Warnings)
![Main Intake workflow overview in n8n Cloud](screenshots/01-main-intake-workflow.png)
*`01 - Bright Path - Main Intake` configured with Google Sheets, Gemini, and Gmail credentials, zero warning triangles, and linked to `02 - Bright Path - Error Handler` (kept unpublished during testing).*

### Error Handler Workflow (6 Nodes, Published) & Error Workflow Binding
![Error Handler workflow overview in n8n Cloud](screenshots/02-error-handler-workflow.png)
*`02 - Bright Path - Error Handler` published with `Workflow Error Trigger`, secret redaction, deterministic severity classification, and non-recursive `continueRegularOutput` protection.*

![Error Workflow selection in Main Intake settings](screenshots/04-error-workflow-settings.png)
*Main Intake workflow settings confirming `02 - Bright Path - Error Handler` selected as the Error Workflow.*

### Weekday Daily Digest Workflow (9 Nodes, 0 Warnings)
![Daily Digest workflow overview in n8n Cloud](screenshots/03-daily-digest-workflow.png)
*`03 - Bright Path - Weekday Daily Digest` scheduled Monday–Friday at 10:00 AM `Asia/Karachi`, with `executeOnce` on `Read Digest Log` and duplicate-period guard (`IF Should Send Digest`).*

### Live HTML Inquiry Form & Live Integration Execution
![Live HTML Inquiry Form served by n8n Cloud](screenshots/07-inquiry-submission-form.png)
*Bright Path Tutors HTML inquiry form rendered live from n8n Cloud (`GET /webhook-test/bright-path-inquiry`), supporting English, Urdu, and Roman Urdu submissions with a hidden honeypot trap.*

![Live Main Intake execution through Gemini and Google Sheets](screenshots/09-live-intake-gemini-sheets-execution.png)
*Live n8n Cloud execution of fictional Spam test case (`T006`): `Read Existing Inquiries` (Sheets read) → `Classify with Gemini` (`gemini-3.5-flash-lite`) → `IF Customer Reply Required` (FALSE — 0 emails sent) → `Append Final Inquiry Record` (Sheets write).*

### Integrated Google Sheets Workbook (`Inquiry Desk Autopilot — Bright Path Tutors`)
![Google Sheets Inquiries tab with live n8n-written rows](screenshots/11-gsheet-inquiries-tab.png)
*Live `Inquiries` tab showing the 21-column schema, two historical fictional baseline rows, and three live rows written by n8n Cloud (`Spam`, `Duplicate`, and `Incomplete`).*

![Google Sheets Inquiries status and routing columns](screenshots/12-gsheet-inquiries-status-columns.png)
*Columns N–U of `Inquiries` confirming live `Spam` routing, `Duplicate` linked via `duplicate_of`, and `Incomplete` validation details.*

---

## Current Status & Known Limitations

- **Verified via Automated Credential-Independent Tests**: 68/68 end-to-end simulated workflow tests (`testing/run-all-tests.js`), 21/21 unit tests (`testing/mock-validator.js`), and 16/16 duplicate detection tests (`testing/duplicate-test-runner.js`) pass locally against `workflows/*.json`.
- **Verified Live in n8n Cloud & Dedicated Google Account (Zero Unauthorized Emails Sent)**:
  - Dedicated Google Sheet **"Inquiry Desk Autopilot — Bright Path Tutors"** configured with all 5 tabs (`Inquiries`, `Digest_Log`, `Academy_Info`, `Test_Cases`, `Errors`).
  - All 3 n8n credentials connected (`Google Sheets OAuth2`, `Gmail OAuth2`, `Query Auth` for Gemini API key) and both global variables set (`BPT_SPREADSHEET_ID`, `BPT_STAFF_EMAIL`), clearing all warning triangles across all 39 nodes.
  - `02 - Bright Path - Error Handler` published and bound as Error Workflow for both Main Intake and Daily Digest.
  - Live executions verified with **0 emails sent**: `GET Inquiry Form` (`200 OK`), `POST` Spam (`T006` — live Sheets read + live `gemini-3.5-flash-lite` + live Sheets write), `POST` Duplicate (`T006` repeat — linked via `duplicate_of`), `POST` Incomplete (`T009` — validation gate), and `Calculate Digest from Live Sheet Data` on real sheet rows.
- **Pending Explicit User Authorization**:
  - Live Gmail outbound email delivery tests (customer replies, staff alerts, error emails, and daily digest email) were intentionally not triggered so no external emails are sent without explicit approval.
  - Production activation/publishing of `01 - Bright Path - Main Intake` and `03 - Bright Path - Weekday Daily Digest` awaits explicit user approval.
- **Google Sheets Concurrency**: Google Sheets is a lightweight capstone tracker, not a transactional database. Simultaneous duplicate submissions arriving within the same second can still race before the first write completes.
- **No Secrets Committed**: All exported JSON files, scripts, docs, and screenshots contain zero credential IDs, API keys, OAuth tokens, or private personal emails.
