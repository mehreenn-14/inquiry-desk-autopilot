# Setup, Deployment & Troubleshooting Guide — Inquiry Desk Autopilot

This guide covers local credential-independent testing, Google Sheets preparation, importing and configuring all three workflows in **n8n Cloud**, binding the Error Handler, and troubleshooting common issues.

---

## Quick Import Reference

This repository provides three connected, credential-free workflow exports in `workflows/`:

| Workflow File | Name in n8n | Nodes | Summary |
|---|---|---:|---|
| `workflows/01-main-intake.json` | `01 - Bright Path - Main Intake` | 24 | GET/POST form, validation, honeypot spam trap, feature-aware duplicate detection, Gemini classification & output validation, policy-safe replies, Gmail responses/alerts, and Google Sheets persistence. |
| `workflows/02-error-handler.json` | `02 - Bright Path - Error Handler` | 6 | Error Trigger capture, secret redaction, deterministic severity assignment, `Errors` sheet logging (`continueRegularOutput`), and staff failure alert (`continueRegularOutput`, zero recursion). |
| `workflows/03-daily-digest.json` | `03 - Bright Path - Weekday Daily Digest` | 9 | Weekday 10:00 AM `Asia/Karachi` schedule, checkpoint calculation from `Digest_Log`, duplicate-period guard, PII-safe summary generation, Gmail delivery, and `Digest_Log` persistence. |

**Fast-path checklist:**
1. Import `testing/google-sheets-template.xlsx` into Google Sheets (or create `Inquiries`, `Errors`, and `Digest_Log` with exact Row 1 headers below).
2. Create 3 n8n credentials: **Google Sheets OAuth2 API**, **Gmail OAuth2**, and **HTTP Query Auth** (`Gemini API Key`, parameter name `key`).
3. Create n8n Variables: `BPT_SPREADSHEET_ID`, `BPT_STAFF_EMAIL`, and optional `BPT_INITIAL_DIGEST_START` *(or substitute directly on plans without `$vars`)*.
4. Import `02-error-handler.json` first, attach credentials, **Save**, and **Publish** it.
5. Import `01-main-intake.json` and `03-daily-digest.json`, attach credentials, set **Settings → Error Workflow** to `02 - Bright Path - Error Handler`, and **Save**. (Never assign an Error Workflow to the Error Handler itself.)
6. Run manual verification tests before activating Main Intake and Daily Digest.

---

## Part 1: Local Credential-Independent Testing (No Accounts Needed)

**Prerequisite:** Node.js 18+

From the repository root:

```bash
# Run all 68 end-to-end simulated workflow tests (executes actual code from workflows/*.json)
node testing/run-all-tests.js

# Validate workflow JSON structure, expressions, Sheets schemas, and secret hygiene
node testing/workflow-json-validator.js

# Run unit tests for inquiry validation, similarity, boundaries, and AI schema
node testing/mock-validator.js

# Run expanded duplicate detection tests (D001–D016)
node testing/duplicate-test-runner.js
```

Generated reports:
- `testing/test-results.md` — Markdown report of all 68 workflow tests.
- `testing/test-results.json` — Machine-readable test results.
- `testing/test-cases.xlsx` — Excel test workbook containing Summary, Baseline 20 Cases, All 68 Automated Results, and Sheet Schemas.

---

## Part 2: Prepare the Google Spreadsheet

1. Create a Google Spreadsheet by importing `testing/google-sheets-template.xlsx` (which includes all required tabs and exact headers), or create a blank spreadsheet manually.
2. Verify these three operational worksheet tabs exist with **exact** Row 1 headers (case-sensitive):

### Tab 1: `Inquiries` (21 columns)
```text
inquiry_id	submitted_at	name	email	phone	message	category	urgency	subject	course	deadline	ai_summary	needs_review	review_reason	status	response_status	response_sent_at	response_minutes	route_taken	duplicate_of	error_details
```

### Tab 2: `Errors` (13 columns)
```text
error_id	occurred_at	workflow_name	workflow_id	execution_id	execution_url	failed_node	inquiry_id	severity	error_message	error_stack	notification_status	status
```

### Tab 3: `Digest_Log` (6 columns)
```text
digest_id	period_start	period_end	sent_at	status	notes
```

*(Optional reference tabs included in the template: `Academy_Info` and `Test_Cases`.)*

3. Copy the **Spreadsheet ID** from the browser URL:
   `https://docs.google.com/spreadsheets/d/<THIS_IS_YOUR_SPREADSHEET_ID>/edit`

---

## Part 3: Configure Credentials and Variables in n8n Cloud

No API keys, OAuth tokens, passwords, or credential IDs are embedded in the exported JSON files.

### A. Create the Three Credentials
In n8n Cloud, open **Credentials → Add Credential**:

1. **Google Sheets OAuth2 API**
   - Sign in with the Google account that owns your spreadsheet.
   - Verify the connection succeeds.
2. **Gmail OAuth2**
   - Sign in with the Gmail account that will send customer acknowledgements, staff alerts, error alerts, and daily digests.
   - Verify the connection succeeds.
3. **Query Auth** *(under Generic Credential Types → HTTP Query Auth)*
   - Name: `Gemini API Key`
   - **Name** (query parameter): `key`
   - **Value**: Your Google AI Studio Gemini API key.
   - *(Never store this key in workflow JSON files, `$vars`, or Git.)*

### B. Create n8n Variables
In n8n Cloud, open **Settings → Variables** and create:

| Variable Name | Value | Required |
|---|---|---|
| `BPT_SPREADSHEET_ID` | Your Google Spreadsheet ID | Yes |
| `BPT_STAFF_EMAIL` | Staff inbox email for alerts and digests | Yes |
| `BPT_INITIAL_DIGEST_START` | ISO 8601 timestamp (e.g., `2026-12-01T05:00:00.000Z`) for the first digest run (defaults to 24h prior if omitted) | Optional |

> **If your n8n Cloud plan does not support `$vars` (e.g., Starter plan):**
> Open each Google Sheets node and paste your Spreadsheet ID directly into **Document → By ID** (switched from Expression to Fixed), and open each Gmail staff-alert/digest node and enter your staff email directly in **To**.

---

## Part 4: Import Workflows & Bind the Error Handler

1. Import **`workflows/02-error-handler.json`** first:
   - Open `Append Error Log` → select your **Google Sheets OAuth2** credential.
     - Ensure `BPT_SPREADSHEET_ID` exists in Variables (otherwise `Document` evaluates to `undefined`), and verify the `Errors` tab has all 13 columns. If a refresh icon appears on the column mapping, click **Refresh**.
   - Open `Notify Staff of Workflow Failure` → select your **Gmail OAuth2** credential (and ensure `BPT_STAFF_EMAIL` exists in Variables).
   - Confirm all warning triangles disappear.
   - Click **Save**, then click **Publish** on `02 - Bright Path - Error Handler`.
     > **n8n Cloud note:** An Error Trigger workflow stays disabled in other workflows' **Settings → Error Workflow** dropdown until its credentials/variables are valid and the Error Handler itself is **Published**. Publishing `02 - Bright Path - Error Handler` unlocks it in the dropdown without activating Main Intake or Daily Digest.

2. **Hard-refresh your browser** (`Ctrl + F5` on Windows, `Cmd + Shift + R` on Mac) if the Error Workflow dropdown does not immediately reflect the published Error Handler.

3. Import **`workflows/01-main-intake.json`**:
   - Select your **Google Sheets OAuth2** credential on: `Append Incomplete Inquiry`, `Read Existing Inquiries`, `Append Duplicate Inquiry`, `Append Final Inquiry Record`.
   - Select your **HTTP Query Auth (`Gemini API Key`)** credential on: `Classify with Gemini`.
   - Select your **Gmail OAuth2** credential on: `Send Customer Reply`, `Send Staff Alert`.
   - Open workflow menu (`⋮`) → **Settings**:
     - Verify **Timezone** = `Asia/Karachi`.
     - Under **Error Workflow**, select **`02 - Bright Path - Error Handler`**.
   - Click **Save** (keep inactive while running manual verification tests).

4. Import **`workflows/03-daily-digest.json`**:
   - Select your **Google Sheets OAuth2** credential on: `Read Inquiries for Digest`, `Read Digest Log`, `Record Successful Digest`.
   - Select your **Gmail OAuth2** credential on: `Send Daily Digest`.
   - Open workflow menu (`⋮`) → **Settings**:
     - Verify **Timezone** = `Asia/Karachi`.
     - Under **Error Workflow**, select **`02 - Bright Path - Error Handler`**.
   - Click **Save** (keep inactive while running manual verification tests).

5. **Do NOT assign an Error Workflow inside `02 - Bright Path - Error Handler`** (leaving it blank prevents recursive error loops).

---

## Part 5: Safe Live Verification & Activation Sequence

Keep Main Intake and Daily Digest **Inactive** while testing:

1. **Test Main Intake GET Form**: Click **Execute Workflow** on `01 - Bright Path - Main Intake`, open the **Test URL** of `GET Inquiry Form` in a browser, and verify the HTML form renders cleanly.
2. **Test Main Intake POST Submissions**: Submit sample inquiries from `test-data/sample-inquiries.json` (`T001` admission, `T002` Math fee, `T004` complaint, `T006` spam, `T008` duplicate, `T009` empty message, `T012` Roman Urdu, `T015` prompt injection) using a test email inbox you control. Verify `Inquiries` sheet rows and outgoing emails.
3. **Test Error Handler**: Temporarily point a test run at a non-existent sheet name to confirm `02 - Bright Path - Error Handler` appends a row to `Errors` and emails staff, then restore the valid sheet name.
4. **Test Daily Digest**: Click **Execute Workflow** on `03 - Bright Path - Weekday Daily Digest`. Verify the summary email arrives, displays accurate counts and average response time (or `Not available`), and writes one row to `Digest_Log`. Immediately run it a second time to verify `IF Should Send Digest` skips the duplicate period.
5. **Production Activation**:
   - Ensure `02 - Bright Path - Error Handler` is published/active.
   - Activate `01 - Bright Path - Main Intake` (use the webhook's **Production URL** for public form access).
   - Activate `03 - Bright Path - Weekday Daily Digest` (runs Mon–Fri at 10:00 AM `Asia/Karachi`).

---

## Part 6: Troubleshooting

| Symptom | Root Cause | Fix |
|---|---|---|
| Warning triangle on `Append Error Log` (Google Sheets) | Missing Google Sheets OAuth2 credential selection, missing `BPT_SPREADSHEET_ID`, or mismatched `Errors` tab headers | Select your Google Sheets OAuth2 credential, verify `BPT_SPREADSHEET_ID` and all 13 `Errors` headers exist, and click Refresh on columns if prompted |
| Warning triangle on `Notify Staff of Workflow Failure` (Gmail) | Missing Gmail OAuth2 credential selection | Open node, select your connected Gmail OAuth2 credential, and save |
| `02 - Bright Path - Error Handler` is disabled/greyed out in Error Workflow dropdown | Error Handler must be **Published** before it can be selected in n8n Cloud, and **Publish** stays disabled while nodes have missing credentials or unresolved `$vars` | Create credentials & variables first, select them in `Append Error Log` and `Notify Staff of Workflow Failure`, Save & **Publish** `02 - Bright Path - Error Handler`, then refresh and select it in Main Intake & Daily Digest **Settings → Error Workflow** |
| `$vars.BPT_SPREADSHEET_ID` resolves to `undefined` | Variables not created yet, or n8n Cloud plan does not include `$vars` | Create variables in **Settings → Variables**, or switch Document/To fields from Expression to Fixed and enter values directly |
| Gemini returns `400` or `403` | Query Auth parameter name is not `key`, or Gemini API key lacks Generative Language API access | Verify `Gemini API Key` credential uses query param name `key` and a valid Google AI Studio key |
| Daily Digest fires at the wrong hour | Workflow timezone not set to `Asia/Karachi` | Open Daily Digest **Settings → Timezone**, set `Asia/Karachi`, save, and re-activate |
| Duplicate inquiries created during simultaneous bursts | Google Sheets has no row-level locking | Known Google Sheets trade-off; review duplicates in the `Inquiries` sheet or migrate to a transactional database for high-concurrency workloads |
