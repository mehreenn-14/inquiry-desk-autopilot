# Inquiry Desk Autopilot

An automated customer inquiry intake, AI triage, policy-safe response, error-handling, and daily reporting system built with **n8n Cloud**, **Google Gemini**, **Google Sheets**, and **Gmail**—demonstrated using the fictional **Bright Path Tutors** academy (Islamabad, Pakistan).

Inquiry Desk Autopilot combines LLM-powered classification across **English, Urdu, and Roman Urdu** with strict deterministic guardrails: the model classifies and extracts structured metadata, while customer replies are generated strictly from approved facts so the system can never hallucinate fees, discounts, timetables, seat counts, or guarantees.

---

## Key Capabilities

- **Hallucination-Proof Policy Guardrails** — Uses **Google Gemini (`gemini-3.5-flash-lite`)** with strict JSON schema output for classification only. Outbound replies are built deterministically from approved academy policies; questions about unverified details (timings, discounts, refunds, seat availability, unlisted courses) automatically escalate to staff.
- **Human-in-the-Loop Escalation** — Complaints, `high`/`critical` urgency messages, low-confidence classifications (`< 0.70`), malformed AI output, and prompt-injection attempts are routed to `Awaiting review` with an immediate staff email alert.
- **Feature-Aware Duplicate Detection** — Screens repeat submissions from the same sender within a rolling 24-hour window. Catches formatting, punctuation, and minor wording changes without suppressing genuinely distinct requests (changed numbers, dates, reversed weekdays, English/Roman Urdu negations, or different courses), and flags ambiguous cross-language overlap for human review.
- **Multilingual Form & Spam Filtering** — Serves an accessible HTML intake form directly from an n8n webhook with a hidden honeypot trap plus AI spam classification. Spam is logged silently with zero customer replies or staff alerts.
- **Non-Recursive Error Handling** — A dedicated Error Trigger workflow captures failures after bounded retries, assigns deterministic severity (`Critical` / `High` / `Medium` / `Low`), redacts API keys and OAuth/Bearer tokens, logs to Google Sheets, and notifies staff without risking recursive error loops.
- **Checkpointed Weekday Reporting** — Delivers a Monday–Friday **10:00 AM (`Asia/Karachi`)** operational digest backed by a `Digest_Log` checkpoint (rolling weekend inquiries into Monday's report), separating `Spam` and `Failed` records, redacting customer email PII from urgent summaries, and guarding against duplicate runs.
- **Credential-Free Local Test Harness** — Includes an in-memory n8n workflow simulator that executes the actual JavaScript nodes, expressions, and routing graph from `workflows/*.json` locally with Node.js—zero API keys or cloud accounts required.

---

## Architecture Overview

```mermaid
flowchart LR
    User["Prospective Student / Parent"] -->|"GET / POST Form"| WF1["01 · Main Intake<br/>(24 nodes)"]
    WF1 -->|"Classify JSON"| Gemini["Google Gemini<br/>(gemini-3.5-flash-lite)"]
    WF1 -->|"Read / Append"| Sheets[("Google Sheets<br/>Inquiries · Errors · Digest_Log")]
    WF1 -->|"Policy-Safe Reply / Staff Alert"| Gmail["Gmail"]

    Schedule["Weekday 10:00 AM<br/>Asia/Karachi"] --> WF3["03 · Daily Digest<br/>(9 nodes)"]
    WF3 <-->|"Read Inquiries & Checkpoint"| Sheets
    WF3 -->|"Operational Digest"| Gmail

    WF1 -. "Unhandled Failure" .-> WF2["02 · Error Handler<br/>(6 nodes)"]
    WF3 -. "Unhandled Failure" .-> WF2
    WF2 -->|"Redacted Error Log"| Sheets
    WF2 -->|"Failure Alert"| Gmail
```

### Workflows at a Glance

| Workflow | File | Nodes | Responsibility |
|---|---|---:|---|
| **01 · Main Intake** | [`workflows/01-main-intake.json`](workflows/01-main-intake.json) | 24 | Serves the HTML form (`GET /webhook/bright-path-inquiry`), validates `POST` submissions, traps honeypot spam, screens 24h duplicates, classifies via Gemini, enforces output & prompt-injection checks, sends policy-safe replies/staff alerts, and writes 21-column records to `Inquiries`. |
| **02 · Error Handler** | [`workflows/02-error-handler.json`](workflows/02-error-handler.json) | 6 | Triggered automatically by n8n's Error Trigger on Main Intake or Daily Digest failures. Normalizes sparse payloads, extracts `inquiry_id`, redacts secrets, assigns deterministic severity, logs to `Errors`, and notifies staff with non-recursive fault isolation. |
| **03 · Weekday Daily Digest** | [`workflows/03-daily-digest.json`](workflows/03-daily-digest.json) | 9 | Runs Mon–Fri at 10:00 AM `Asia/Karachi`. Computes strict `(last_sent, now]` windows from `Digest_Log`, prevents duplicate periods, aggregates eligible totals separately from `Spam`/`Failed`, reports open `High`/`Critical` items (PII-free), unresolved complaints, review queues, and average response time, then emails staff and updates `Digest_Log`. |

---

## Demo Domain & Enforced Policy Facts

All automated replies are grounded strictly in the following fictional academy policy table:

| Item | Approved Policy / Value |
|---|---|
| **Academy** | Bright Path Tutors (Islamabad, Pakistan) |
| **Mathematics** | **PKR 5,000** / month |
| **English** | **PKR 4,500** / month |
| **Physics** | **PKR 5,500** / month |
| **Chemistry** | **PKR 5,500** / month |
| **Admissions** | Subject to class capacity; a placement discussion may be arranged prior to enrolment |
| **Hard Guardrails** | Never invent discounts, refund terms, class timetables, seat counts, unlisted course fees, or admission guarantees |

---

## Visual Walkthrough

### Main Intake Workflow (24 Nodes)
![Main Intake workflow in n8n Cloud](screenshots/01-main-intake-workflow.png)
*End-to-end intake pipeline connecting webhook form rendering, validation, 24-hour duplicate screening, Gemini classification, deterministic reply routing, Gmail notifications, and Google Sheets persistence.*

### Live Multilingual Inquiry Form
![Live HTML inquiry form served by n8n Cloud](screenshots/07-inquiry-submission-form.png)
*Accessible HTML inquiry form served directly from n8n (`GET /webhook/bright-path-inquiry`), supporting English, Urdu, and Roman Urdu submissions with a hidden honeypot field.*

### Live Execution: Gemini Classification & Safe Routing
![Live Main Intake execution through Gemini and Google Sheets](screenshots/09-live-intake-gemini-sheets-execution.png)
*Live n8n Cloud execution of a spam inquiry: reads existing rows from Google Sheets, classifies with `gemini-3.5-flash-lite`, suppresses outbound email (`IF Customer Reply Required = FALSE`), and logs the record to `Inquiries`.*

### Google Sheets Operational Tracker
![Google Sheets Inquiries tab with live n8n-written rows](screenshots/11-gsheet-inquiries-tab.png)
*The `Inquiries` tab showing the 21-column operational schema populated live by n8n Cloud.*

<details>
<summary><strong>More screenshots (Error Handler, Daily Digest, and routing columns)</strong></summary>

#### Error Handler Workflow (6 Nodes) & Workflow Binding
![Error Handler workflow in n8n Cloud](screenshots/02-error-handler-workflow.png)
*Centralized Error Trigger pipeline with secret redaction, deterministic severity classification, and non-recursive error isolation.*

![Error Workflow selection in Main Intake settings](screenshots/04-error-workflow-settings.png)
*Main Intake workflow settings bound to `02 - Bright Path - Error Handler`.*

#### Weekday Daily Digest Workflow (9 Nodes)
![Daily Digest workflow in n8n Cloud](screenshots/03-daily-digest-workflow.png)
*Scheduled Mon–Fri at 10:00 AM `Asia/Karachi` with `Digest_Log` checkpointing and duplicate-period protection.*

#### Status, Routing & Duplicate Linkage Columns
![Google Sheets Inquiries status and routing columns](screenshots/12-gsheet-inquiries-status-columns.png)
*Columns N–U of `Inquiries` tracking `status`, `response_status`, `route_taken`, `duplicate_of`, and `error_details`.*

For the complete 16-screenshot gallery, see [`screenshots/README.md`](screenshots/README.md).

</details>

---

## Quick Start

### 1. Run the Local Test Suite (No Credentials Required)

**Prerequisite:** Node.js 18+

All automated suites run locally against the actual workflow definitions in `workflows/*.json` using an in-memory simulator for Google Sheets, Gmail, and Gemini:

```bash
# End-to-end workflow test suite (68 tests across all 3 workflows)
node testing/run-all-tests.js

# Workflow JSON structural, expression, schema & secret-hygiene validator
node testing/workflow-json-validator.js

# Unit tests for validation, similarity & AI output schema (21 tests)
node testing/mock-validator.js

# Feature-aware duplicate detection suite (16 scenarios, D001–D016)
node testing/duplicate-test-runner.js
```

Latest verified local test reports are available in [`testing/test-results.md`](testing/test-results.md), [`testing/test-results.json`](testing/test-results.json), and [`testing/test-cases.xlsx`](testing/test-cases.xlsx).

### 2. Deploy to n8n Cloud

Follow the quick import checklist and complete troubleshooting guide in [`documentation/setup-guide.md`](documentation/setup-guide.md):

1. **Create the Google Sheet** — Import [`testing/google-sheets-template.xlsx`](testing/google-sheets-template.xlsx) into Google Sheets (or manually create the `Inquiries` [21 cols], `Errors` [13 cols], and `Digest_Log` [6 cols] tabs with exact headers).
2. **Import the workflows** — Import all three JSON files from `workflows/` into n8n Cloud and save each workflow.
3. **Configure credentials** — Create and attach three n8n credentials:
   - **Google Sheets OAuth2 API**
   - **Gmail OAuth2**
   - **HTTP Query Auth** named `Gemini API Key` (query parameter `key`)
4. **Set n8n Variables** — Configure `BPT_SPREADSHEET_ID` and `BPT_STAFF_EMAIL` (plus optional `BPT_INITIAL_DIGEST_START`) in **Settings → Variables** *(or paste them directly into the nodes on plans without `$vars`)*.
5. **Bind the Error Workflow** — Publish `02 - Bright Path - Error Handler`, then select it under **Settings → Error Workflow** in both `01 - Bright Path - Main Intake` and `03 - Bright Path - Weekday Daily Digest` (never assign it to itself).
6. **Verify & Activate** — Test with sample inputs from [`test-data/sample-inquiries.json`](test-data/sample-inquiries.json) before activating Main Intake and Daily Digest for live email delivery.

---

## Repository Structure

```text
inquiry-desk-autopilot/
├── README.md                              # Project overview, architecture & quick start
├── workflows/
│   ├── 01-main-intake.json                # Workflow 1: Main Intake (24 nodes)
│   ├── 02-error-handler.json              # Workflow 2: Error Handler (6 nodes)
│   └── 03-daily-digest.json               # Workflow 3: Weekday Daily Digest (9 nodes)
├── documentation/
│   ├── architecture.md                    # System architecture, status lifecycle & schemas
│   ├── setup-guide.md                     # Step-by-step n8n Cloud setup & troubleshooting
│   ├── workflow-1-main-intake.md          # Main Intake node-by-node specification
│   ├── workflow-2-error-handler.md        # Error Handler specification
│   └── workflow-3-daily-digest.md         # Daily Digest specification
├── test-data/
│   └── sample-inquiries.json              # 16 fictional sample inquiry payloads (T001–T016)
├── testing/
│   ├── run-all-tests.js                   # Master end-to-end test runner (68 tests)
│   ├── workflow-simulator.js              # In-memory n8n execution engine for workflows/*.json
│   ├── workflow-json-validator.js         # JSON structure, expression & security validator
│   ├── mock-validator.js                  # Unit tests for validation & AI schema (21 tests)
│   ├── duplicate-detector.js              # Feature-aware duplicate detection module
│   ├── duplicate-test-runner.js           # Duplicate detection test runner (16 tests)
│   ├── duplicate-test-spec.json           # Duplicate detection test specification (D001–D016)
│   ├── duplicate-diagnostics.js           # Diagnostics comparing naive Jaccard vs. feature-aware matching
│   ├── google-sheets-template.xlsx        # Ready-to-import Google Sheets workbook template
│   ├── test-cases.xlsx                    # Test case matrix and recorded verification results
│   ├── test-results.md                    # Latest automated test report (Markdown)
│   ├── test-results.json                  # Latest automated test report (JSON)
│   └── project-preparation.xlsx           # Initial domain & test-planning workbook
└── screenshots/
    └── README.md                          # Complete catalog of 16 n8n Cloud & Google Sheets screenshots
```

---

## Documentation

- [`documentation/architecture.md`](documentation/architecture.md) — End-to-end architecture, classification taxonomy, status lifecycle, and Google Sheets schemas
- [`documentation/setup-guide.md`](documentation/setup-guide.md) — Quick import checklist, full n8n Cloud deployment, credential setup, and troubleshooting guide
- [`documentation/workflow-1-main-intake.md`](documentation/workflow-1-main-intake.md) · [`workflow-2-error-handler.md`](documentation/workflow-2-error-handler.md) · [`workflow-3-daily-digest.md`](documentation/workflow-3-daily-digest.md) — Detailed per-workflow specifications

---

## Design Trade-offs & Security

- **Zero Embedded Secrets**: All workflow JSON exports, scripts, documentation, and screenshots contain no credential IDs, API keys, OAuth tokens, or personal email addresses. Runtime error logs automatically redact keys and bearer tokens before persistence or notification.
- **Google Sheets Concurrency**: Google Sheets is ideal for lightweight, transparent operational tracking, but it is not a transactional database. Simultaneous duplicate submissions arriving within the same second can race before the first write completes. High-concurrency deployments should replace the Sheets read/write nodes with a relational database or Redis-backed deduplication store.
- **Safe-by-Default Exports**: Workflows are exported inactive so anyone importing the repository can connect credentials and run dry tests before enabling live Gmail replies or scheduled digests.
