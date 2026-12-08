# Setup, Deployment & Troubleshooting Guide — Inquiry Desk Autopilot

This guide explains how to run local credential-independent tests, prepare the Google Spreadsheet, import and configure all three workflows in **n8n Cloud**, resolve Error Handler warning triangles and dropdown issues, and troubleshoot common problems.

---

## Part 1: Local Credential-Independent Testing (No Accounts Needed)

Prerequisites: **Node.js 18+** (tested on Node v26.13.1).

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

Outputs generated:
- `testing/test-results.md` — Markdown report of all 68 workflow tests.
- `testing/test-results.json` — Machine-readable test results.
- `testing/test-cases.xlsx` — Submission Excel workbook containing Summary, Baseline 20 Cases, All 68 Automated Results, and Sheet Schemas.

---

## Part 2: Prepare the Google Spreadsheet

1. Create a private Google Spreadsheet (or import `testing/project-preparation.xlsx` into Google Sheets and update its headers).
2. Ensure these three worksheet tabs exist with **exact** Row 1 headers (case-sensitive):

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

3. Copy the **Spreadsheet ID** from the browser URL:
   `https://docs.google.com/spreadsheets/d/<THIS_IS_YOUR_SPREADSHEET_ID>/edit`

---

## Part 3: Configure Credentials and Variables in n8n Cloud

### A. Create the Three Credentials
In n8n Cloud, open **Credentials → Add Credential**:

1. **Google Sheets OAuth2 API**
   - Sign in with the Google account that owns your Bright Path Tutors spreadsheet.
   - Verify the connection succeeds.
2. **Gmail OAuth2**
   - Sign in with the Gmail account that will send customer acknowledgements, staff alerts, error alerts, and daily digests.
   - Verify the connection succeeds.
3. **Query Auth** *(under Generic Credential Types → HTTP Query Auth)*
   - Name it: `Gemini API Key`
   - **Name** (query parameter): `key`
   - **Value**: Your Google AI Studio Gemini API key.
   - *(Never paste this key into workflow JSON files, `$vars`, or Git.)*

### B. Create n8n Variables
In n8n Cloud, open **Settings → Variables** and create:

| Variable Name | Value | Required |
|---|---|---|
| `BPT_SPREADSHEET_ID` | Your Google Spreadsheet ID | Yes |
| `BPT_STAFF_EMAIL` | Staff inbox email (e.g., your test email address) | Yes |
| `BPT_INITIAL_DIGEST_START` | Optional ISO timestamp (e.g., `2026-12-01T05:00:00.000Z`) | Optional |

> **If your n8n Cloud plan does not support `$vars` (e.g., Starter plan):**
> Instead of using `$vars`, open each Google Sheets node and paste your Spreadsheet ID directly into **Document → By ID** (switched from Expression to Fixed), and open each Gmail staff-alert/digest node and enter your staff email directly in **To**.

---

## Part 4: Import Workflows & Fix Warning Triangles

> **Important:** Re-import the updated files from `workflows/` so you have all critical bug fixes (broken node names fixed, complete Google Sheets column schemas populated, Gmail `$json` overwrite fixed, Error Handler non-recursive `continueRegularOutput` enabled).

1. Import **`workflows/02-error-handler.json`** first (replacing the earlier 4-node import with the fixed 6-node version):
   - Open `Append Error Log` → select your **Google Sheets OAuth2** credential.
     - Ensure your `BPT_SPREADSHEET_ID` variable exists (otherwise `Document` evaluates to `undefined`), and verify the `Errors` tab has all 13 columns. If a refresh icon appears on the column mapping, click **Refresh**.
   - Open `Notify Staff of Workflow Failure` → select your **Gmail OAuth2** credential (and ensure `BPT_STAFF_EMAIL` is created in Variables).
   - Confirm both red warning triangles disappear.
   - Click **Save**, then click **Publish** on `02 - Bright Path - Error Handler`.
     > **n8n Cloud v3.4.4 requirement:** In n8n v3.4.4, an Error Trigger workflow appears in other workflows' **Settings → Error Workflow** dropdown as disabled (`"Not published. Can be used for manual testing, but must be published before running in production."`) until its credentials/variables are valid and the Error Handler itself is **Published**. Publishing `02 - Bright Path - Error Handler` unlocks it in the dropdown without activating Main Intake or Daily Digest.

2. **Hard-refresh your browser** (`Ctrl + F5` on Windows, `Cmd + Shift + R` on Mac) if the dropdown still shows the old disabled state.

3. Import **`workflows/01-main-intake.json`** (replacing the earlier import with the fixed 24-node export):
   - Select your **Google Sheets OAuth2** credential on: `Append Incomplete Inquiry`, `Read Existing Inquiries`, `Append Duplicate Inquiry`, `Append Final Inquiry Record`.
   - Select your **HTTP Query Auth (`Gemini API Key`)** credential on: `Classify with Gemini`.
   - Select your **Gmail OAuth2** credential on: `Send Customer Reply`, `Send Staff Alert`.
   - Open workflow menu (`⋮`) → **Settings**:
     - Verify **Timezone** = `Asia/Karachi`.
     - Under **Error Workflow**, select **`02 - Bright Path - Error Handler`**.
   - Click **Save** (leave unpublished/inactive while running manual tests).

4. Import **`workflows/03-daily-digest.json`** (replacing the earlier 6-node import with the fixed 9-node export):
   - Select your **Google Sheets OAuth2** credential on: `Read Inquiries for Digest`, `Read Digest Log`, `Record Successful Digest`.
   - Select your **Gmail OAuth2** credential on: `Send Daily Digest`.
   - Open workflow menu (`⋮`) → **Settings**:
     - Verify **Timezone** = `Asia/Karachi`.
     - Under **Error Workflow**, select **`02 - Bright Path - Error Handler`**.
   - Click **Save** (leave unpublished/inactive while running manual tests).

5. **Do NOT assign an Error Workflow inside `02 - Bright Path - Error Handler`** (leaving it blank prevents infinite recursive error loops).

---

## Part 5: Safe Live Verification & Activation Sequence

Keep all workflows **Inactive** while testing:

1. **Test Main Intake GET Form**: Click **Execute Workflow** on `01 - Bright Path - Main Intake`, open the **Test URL** of `GET Inquiry Form` in a browser, and verify the Bright Path Tutors HTML form renders.
2. **Test Main Intake POST Submissions**: Submit fictional inquiries from `test-data/sample-inquiries.json` (`T001` admission, `T002` Math fee, `T004` complaint, `T006` spam, `T008` duplicate, `T009` empty message, `T012` Roman Urdu, `T015` prompt injection) using a test email inbox you control. Verify `Inquiries` sheet rows and emails.
3. **Test Error Handler**: Temporarily point a test copy (or temporarily enter a bad sheet name on a test run) to verify `02 - Bright Path - Error Handler` appends a row to `Errors` and emails staff, then restore the valid sheet name.
4. **Test Daily Digest**: Click **Execute Workflow** on `03 - Bright Path - Weekday Daily Digest`. Verify the summary email arrives, contains accurate counts and `Not available` or accurate average minutes, and writes one row to `Digest_Log`. Immediately run it a second time to verify `IF Should Send Digest` skips the duplicate period.
5. **Activation** *(only when you explicitly decide to deploy)*:
   - Activate `02 - Bright Path - Error Handler` (note: Error Trigger workflows do not need to be toggled Active in older n8n versions, and activating/saving makes them ready in all versions).
   - Activate `01 - Bright Path - Main Intake` (use the **Production URL** of the webhook for form access).
   - Activate `03 - Bright Path - Weekday Daily Digest` (runs Mon–Fri 10:00 AM `Asia/Karachi`).

---

## Part 6: Troubleshooting

| Symptom | Root Cause | Fix |
|---|---|---|
| Warning triangle on `Append Error Log` (Google Sheets) | Missing Google Sheets OAuth2 credential selection and/or empty `columns.schema` in older JSON export | Re-import updated `02-error-handler.json`, select your Google Sheets OAuth2 credential, verify `Errors` tab exists with all 13 columns, and click Refresh on columns if prompted |
| Warning triangle on `Notify Staff of Workflow Failure` (Gmail) | Missing Gmail OAuth2 credential selection | Open node, select your connected Gmail OAuth2 credential, and save |
| `02 - Bright Path - Error Handler` is disabled/greyed out in Error Workflow dropdown | In n8n Cloud v3.4.4, Error Handler must be **Published** before it can be selected (tooltip: *"Not published. Can be used for manual testing, but must be published before running in production."*), and **Publish** stays disabled while nodes have missing credentials or unresolved `$vars` | Create credentials & variables first, select them in `Append Error Log` and `Notify Staff of Workflow Failure`, Save & **Publish** `02 - Bright Path - Error Handler`, then select it in Main Intake & Daily Digest **Settings → Error Workflow** |
| `$vars.BPT_SPREADSHEET_ID` resolves to `undefined` | Variables not created yet, or n8n Cloud Starter plan does not include `$vars` | Create variables in **Settings → Variables**, or switch Document/To fields from Expression to Fixed and enter values directly |
| Gemini returns `400` or `403` | Query Auth parameter name is not `key`, or Gemini API key lacks Generative Language API access | Verify `Gemini API Key` credential uses query param name `key` and a valid Google AI Studio key |
| Daily Digest fires at wrong hour | Workflow timezone not set to `Asia/Karachi` | Open Daily Digest **Settings → Timezone** and set `Asia/Karachi`, save, and re-activate |
| Duplicate inquiries created during simultaneous bursts | Google Sheets has no row-level locking | Known capstone limitation; document and review in `Inquiries` sheet |
