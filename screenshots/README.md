# Screenshots & Visual Gallery

All **16 screenshots** in this folder are live captures from **n8n Cloud** and **Google Sheets** (`Inquiry Desk Autopilot — Bright Path Tutors`), with zero exposed passwords, API keys, OAuth tokens, or private email addresses.

---

## Screenshot Catalog

| # | File | Category | What It Shows |
|---|---|---|---|
| 1 | `01-main-intake-workflow.png` | n8n Cloud | Complete 24-node `01 - Bright Path - Main Intake` workflow configured with zero warnings |
| 2 | `02-error-handler-workflow.png` | n8n Cloud | Complete 6-node `02 - Bright Path - Error Handler` workflow (published, zero warnings) |
| 3 | `03-daily-digest-workflow.png` | n8n Cloud | Complete 9-node `03 - Bright Path - Weekday Daily Digest` workflow configured with zero warnings |
| 4 | `04-error-workflow-settings.png` | n8n Cloud | Main Intake Workflow Settings showing `02 - Bright Path - Error Handler` bound as Error Workflow |
| 5 | `05-gemini-node-configuration.png` | n8n Cloud | `Classify with Gemini` HTTP Request node bound to Query Auth credential (no key value exposed) |
| 6 | `06-gmail-node-configuration.png` | n8n Cloud | `Send Customer Reply` Gmail node parameter mappings (`reply_subject`, `reply_body`, bounded retries) |
| 7 | `07-inquiry-submission-form.png` | Live Webhook | Bright Path Tutors HTML inquiry form rendered live from n8n Cloud (`GET /webhook-test/bright-path-inquiry`) |
| 8 | `08-get-form-live-execution.png` | Live Execution | Successful execution of `GET Inquiry Form → Build HTML Form → Return HTML Form` |
| 9 | `09-live-intake-gemini-sheets-execution.png` | Live Execution | End-to-end live execution of a spam inquiry: Sheets read → Gemini `gemini-3.5-flash-lite` → `IF Customer Reply Required = FALSE` (0 emails) → Sheets write |
| 10 | `10-live-daily-digest-calculation.png` | Live Execution | Live `Calculate Digest from Live Sheet Data` execution against real Google Sheet rows |
| 11 | `11-gsheet-inquiries-tab.png` | Google Sheets | `Inquiries` tab (cols A–H) showing the 21-column schema, sample rows, and live n8n-written `Spam`, `Duplicate`, and `Incomplete` rows |
| 12 | `12-gsheet-inquiries-status-columns.png` | Google Sheets | `Inquiries` tab (cols N–U) showing live `status`, `response_status`, `route_taken`, `duplicate_of`, and `error_details` |
| 13 | `13-gsheet-digest-log-tab.png` | Google Sheets | `Digest_Log` tab (6 exact columns + baseline sample checkpoint) |
| 14 | `14-gsheet-academy-info-tab.png` | Google Sheets | `Academy_Info` tab with approved fictional Bright Path Tutors fees (`PKR 5,000 / 4,500 / 5,500 / 5,500`) and policy guardrails |
| 15 | `15-gsheet-test-cases-tab.png` | Google Sheets | `Test_Cases` tab with baseline and operational test scenarios |
| 16 | `16-gsheet-errors-tab.png` | Google Sheets | `Errors` tab with all 13 exact schema columns aligned to `02 - Bright Path - Error Handler` |
