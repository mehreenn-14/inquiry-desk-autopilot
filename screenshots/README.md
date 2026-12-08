# Screenshots & Visual Evidence Catalog

All **16 screenshots** in this folder are genuine, unedited captures (with only one truncated workspace-owner email snippet masked in `04-error-workflow-settings.png`) taken from the integrated n8n Cloud workspace and the dedicated Google Sheets workbook **"Inquiry Desk Autopilot — Bright Path Tutors"**. No passwords, API keys, OAuth tokens, or private email addresses are exposed.

---

## Captured Visual Evidence

| # | File | Category | What It Demonstrates |
|---|---|---|---|
| 1 | `01-main-intake-workflow.png` | n8n Cloud | Complete 24-node `01 - Bright Path - Main Intake` workflow with 0 warning triangles (unpublished draft) |
| 2 | `02-error-handler-workflow.png` | n8n Cloud | Complete 6-node `02 - Bright Path - Error Handler` workflow (`Published`, 0 warning triangles) |
| 3 | `03-daily-digest-workflow.png` | n8n Cloud | Complete 9-node `03 - Bright Path - Weekday Daily Digest` workflow with 0 warning triangles (unpublished draft) |
| 4 | `04-error-workflow-settings.png` | n8n Cloud | Main Intake Workflow Settings showing `02 - Bright Path - Error Handler` selected as Error Workflow |
| 5 | `05-gemini-node-configuration.png` | n8n Cloud | `Classify with Gemini` HTTP Request node bound to Query Auth credential (no key value exposed) |
| 6 | `06-gmail-node-configuration.png` | n8n Cloud | `Send Customer Reply` Gmail node parameter mappings (`reply_subject`, `reply_body`, bounded retries) |
| 7 | `07-inquiry-submission-form.png` | Live Webhook | Bright Path Tutors HTML inquiry form rendered live from n8n Cloud (`GET /webhook-test/bright-path-inquiry`) |
| 8 | `08-get-form-live-execution.png` | Live Execution | Successful green execution of `GET Inquiry Form → Build HTML Form → Return HTML Form` |
| 9 | `09-live-intake-gemini-sheets-execution.png` | Live Execution | End-to-end live execution of fictional Spam (`T006`): Sheets read → Gemini `gemini-3.5-flash-lite` → `IF Customer Reply Required = FALSE` (0 emails) → Sheets write |
| 10 | `10-live-daily-digest-calculation.png` | Live Execution | Live `Calculate Digest from Live Sheet Data` execution against real Google Sheet rows (stopped before Gmail) |
| 11 | `11-gsheet-inquiries-tab.png` | Google Sheets | `Inquiries` tab (cols A–H) showing the 21-column schema, sample rows, and live n8n-written `Spam`, `Duplicate`, and `Incomplete` rows |
| 12 | `12-gsheet-inquiries-status-columns.png` | Google Sheets | `Inquiries` tab (cols N–U) showing live `status`, `response_status`, `route_taken`, `duplicate_of`, and `error_details` |
| 13 | `13-gsheet-digest-log-tab.png` | Google Sheets | `Digest_Log` tab (6 exact columns + baseline sample checkpoint) |
| 14 | `14-gsheet-academy-info-tab.png` | Google Sheets | `Academy_Info` tab with approved fictional Bright Path Tutors fees (`PKR 5,000 / 4,500 / 5,500 / 5,500`) and policy guardrails |
| 15 | `15-gsheet-test-cases-tab.png` | Google Sheets | `Test_Cases` tab with all 15 baseline scenarios + operational test cases (16–20) |
| 16 | `16-gsheet-errors-tab.png` | Google Sheets | `Errors` tab with all 13 exact schema columns aligned to `02 - Bright Path - Error Handler` |

---

## Optional Live-Email Screenshots (Only After Your Explicit Email Approval)

Because outbound test emails were intentionally not triggered without your explicit authorization, you may optionally capture these two additional screenshots once you run an approved test email to your own dedicated test inbox:
1. `17-live-gmail-reply-and-staff-alert.png` — Sample received customer reply (e.g., `T002` quoting PKR 5,000) and staff alert email in the dedicated Gmail inbox.
2. `18-live-daily-digest-email.png` — Delivered Daily Digest email in the dedicated Gmail inbox + updated `Digest_Log` row.

---

## Loom Demonstration Outline (5–6 Minutes)

1. **0:00–0:40 — Project Introduction & Purpose**: Bright Path Tutors inquiry management goals and strict AI safety guardrails (`README.md`).
2. **0:40–1:20 — System Architecture & Google Sheet**: Show `Inquiry Desk Autopilot — Bright Path Tutors` across all 5 tabs (`Inquiries`, `Digest_Log`, `Academy_Info`, `Test_Cases`, `Errors`).
3. **1:20–2:30 — Main Intake Workflow**: Walk through the 24-node workflow in n8n Cloud, show the live HTML inquiry form (`07-inquiry-submission-form.png`), and show live `Spam`, `Duplicate`, and `Incomplete` records written to `Inquiries`.
4. **2:30–3:15 — Error Handler Workflow**: Show the published 6-node Error Handler, secret redaction, deterministic severity, non-recursive `continueRegularOutput`, and its selection in Main Intake & Daily Digest Settings.
5. **3:15–4:00 — Daily Digest Workflow**: Show the 9-node weekday 10:00 AM `Asia/Karachi` schedule, `executeOnce` on `Read Digest Log`, duplicate-period guard, and live calculation output.
6. **4:00–5:00 — Automated Credential-Independent Testing**: Run `node testing/run-all-tests.js` live (68/68 PASS) and show `testing/test-cases.xlsx`.
7. **5:00–5:30 — Honest Limitations & Wrap-Up**: Google Sheets concurrency caveat, human-review fallback for uncertain/complaint cases, and zero-secret Git hygiene.
