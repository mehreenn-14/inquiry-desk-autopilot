# Inquiry Desk Autopilot — n8n Cloud Import Quick Reference

This repository provides three connected, credential-free workflow exports for the fictional **Bright Path Tutors** capstone. For full instructions and troubleshooting, see `documentation/setup-guide.md`.

## Workflow Files
- `workflows/01-main-intake.json` — `01 - Bright Path - Main Intake` (24 nodes): GET/POST form, validation, honeypot spam trap, feature-aware duplicate detection, Gemini classification & output validation, policy-safe deterministic replies, Gmail responses/alerts, and Google Sheets persistence.
- `workflows/02-error-handler.json` — `02 - Bright Path - Error Handler` (6 nodes): Error Trigger capture, secret redaction, deterministic severity assignment, `Errors` sheet logging (`continueRegularOutput`), and staff failure alert (`continueRegularOutput`, zero recursion).
- `workflows/03-daily-digest.json` — `03 - Bright Path - Weekday Daily Digest` (9 nodes): Weekday 10:00 AM `Asia/Karachi` schedule, checkpoint calculation from `Digest_Log`, duplicate-period guard, PII-safe summary generation, Gmail delivery, and `Digest_Log` persistence.

## Required n8n Credentials (Created in n8n Cloud UI)
No API keys, OAuth tokens, passwords, or credential IDs are embedded in the JSON exports. After importing, create and assign:
1. **Google Sheets OAuth2 API** — authorized for your Bright Path Tutors spreadsheet.
2. **Gmail OAuth2** — authorized for the sending Gmail account.
3. **HTTP Query Auth** (Generic Credential Type) — name it `Gemini API Key`, set query parameter **Name** = `key`, **Value** = your Gemini API key.

## Required n8n Variables
Set these in **n8n → Settings → Variables** (available on n8n Cloud Free Trial / Pro / Enterprise):
- `BPT_SPREADSHEET_ID` — the ID from your Google Sheet URL (`/d/<SPREADSHEET_ID>/edit`).
- `BPT_STAFF_EMAIL` — staff email address for complaints, urgent/review alerts, error notifications, and daily digests.
- `BPT_INITIAL_DIGEST_START` *(optional)* — ISO 8601 timestamp (e.g., `2026-12-01T05:00:00.000Z`) for the first-ever Daily Digest run (defaults to 24 hours prior if omitted).

> **Note for n8n Cloud Starter plan users**: If `$vars` is not included in your plan, replace `={{ $vars.BPT_SPREADSHEET_ID }}` with your spreadsheet ID directly in the Google Sheets nodes, and replace `={{ $vars.BPT_STAFF_EMAIL }}` with your staff email in the Gmail nodes.

## Exact Google Sheets Tab Names and Header Rows

Create these three tabs with the exact column names in Row 1:

- **`Inquiries`** (21 columns):
  `inquiry_id, submitted_at, name, email, phone, message, category, urgency, subject, course, deadline, ai_summary, needs_review, review_reason, status, response_status, response_sent_at, response_minutes, route_taken, duplicate_of, error_details`
- **`Errors`** (13 columns):
  `error_id, occurred_at, workflow_name, workflow_id, execution_id, execution_url, failed_node, inquiry_id, severity, error_message, error_stack, notification_status, status`
- **`Digest_Log`** (6 columns):
  `digest_id, period_start, period_end, sent_at, status, notes`

Keep your existing `Academy_Info` and `Test_Cases` tabs for reference.

## Import, Warning-Triangle Resolution, and Error Workflow Binding
1. Re-import all three updated JSON files from `workflows/` (or replace the previously imported versions) so all bug fixes and full Google Sheets `columns.schema` definitions are present.
2. Open **`02 - Bright Path - Error Handler`** first:
   - Open `Append Error Log` → select your Google Sheets OAuth2 credential (ensure `BPT_SPREADSHEET_ID` exists in Variables; click Refresh on columns if prompted).
   - Open `Notify Staff of Workflow Failure` → select your Gmail OAuth2 credential (ensure `BPT_STAFF_EMAIL` exists in Variables).
   - Click **Save**, then click **Publish** on `02 - Bright Path - Error Handler`. *(In n8n Cloud v3.4.4, Error Handler stays disabled in other workflows' Error Workflow dropdown until its warning triangles are cleared and it is Published.)*
3. Hard-refresh the n8n browser tab (`Ctrl + F5` / `Cmd + Shift + R`) if needed so the Error Workflow dropdown refreshes.
4. Open **`01 - Bright Path - Main Intake`**:
   - Select your credentials on all Google Sheets, Gmail, and Gemini HTTP Request nodes.
   - Open workflow menu (`⋮`) → **Settings** → **Error Workflow** → select **`02 - Bright Path - Error Handler`**.
   - Click **Save**.
5. Open **`03 - Bright Path - Weekday Daily Digest`**:
   - Select your credentials on all Google Sheets and Gmail nodes.
   - Open workflow menu (`⋮`) → **Settings** → **Error Workflow** → select **`02 - Bright Path - Error Handler`**.
   - Click **Save**.
6. Do **not** assign an Error Workflow inside `02 - Bright Path - Error Handler` itself.
7. Keep all workflows **inactive** while running manual test executions. Activate only after verifying end-to-end behavior with fictional test data.
