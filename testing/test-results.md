# Inquiry Desk Autopilot — Automated Test Execution Results

- **Execution Mode**: Credential-independent workflow simulator executing the actual JavaScript nodes, expressions, and routing graph from `workflows/01-main-intake.json`, `workflows/02-error-handler.json`, and `workflows/03-daily-digest.json`.
- **Executed At**: 2026-12-08T16:23:04.298Z
- **Total Tests Executed**: 68
- **Passed**: 68
- **Failed**: 0

> **Honesty Note**: These results verify workflow logic, node expressions, schema alignment, duplicate detection, AI output validation, routing safety, retry limits, error handling, and digest calculations using in-memory mock adapters for Google Sheets, Gmail, and Google Gemini. Live external service delivery on n8n Cloud still requires connecting your own credentials.

| ID | Suite | Scenario | Expected | Actual | Result |
|---|---|---|---|---|---|
| WF01 | Workflow JSON Validation | Validate 01-main-intake.json structure, expressions, schemas, and security | Valid JSON, valid node references, complete Sheets schemas, bounded retries, zero hardcoded secrets | Valid (24 nodes, 0 issues) | **PASS** |
| WF02 | Workflow JSON Validation | Validate 02-error-handler.json structure, expressions, schemas, and security | Valid JSON, valid node references, complete Sheets schemas, bounded retries, zero hardcoded secrets | Valid (6 nodes, 0 issues) | **PASS** |
| WF03 | Workflow JSON Validation | Validate 03-daily-digest.json structure, expressions, schemas, and security | Valid JSON, valid node references, complete Sheets schemas, bounded retries, zero hardcoded secrets | Valid (9 nodes, 0 issues) | **PASS** |
| M000 | Main Intake | GET webhook serves HTML inquiry form with honeypot and language notice | Returns HTML form with Content-Type text/html, required inputs, and hidden honeypot | ok=true, Content-Type=text/html; charset=utf-8, hasForm=true | **PASS** |
| T001 | Main Intake (Baseline) | Normal admission inquiry (Mathematics) | category=admission, status=In progress, safe grounded reply sent, logged in Inquiries | category=admission, status=In progress, response=Sent, custReply=true, staffAlert=false | **PASS** |
| T002 | Main Intake (Baseline) | Mathematics fee inquiry | category=fees, quotes approved PKR 5,000 only, reply sent and logged | category=fees, course=Mathematics, hasPKR5000=true, status=In progress | **PASS** |
| T003 | Main Intake (Baseline) | Physics fee inquiry | category=fees, quotes approved PKR 5,500 only, reply sent and logged | category=fees, course=Physics, hasPKR5500=true, status=In progress | **PASS** |
| T004 | Main Intake (Baseline) | Complaint inquiry | category=complaint, acknowledgement only, immediate staff alert, status=Awaiting review, needs_review=true | category=complaint, status=Awaiting review, needs_review=true, custAck=true, staffAlert=true | **PASS** |
| T005 | Main Intake (Baseline) | Partnership inquiry | category=partnership, cautious acknowledgement without inventing commitments, staff alert sent | category=partnership, status=In progress, custReply=true, staffAlert=true | **PASS** |
| T006 | Main Intake (Baseline) | Spam promotional message | category=spam, status=Spam, logged in Inquiries, NO customer reply and NO staff alert | category=spam, status=Spam, custReply=false, staffAlert=false, response_status=Not required | **PASS** |
| T007 | Main Intake (Baseline) | Unclear inquiry routed to human review | needs_review=true, status=Awaiting review, safe acknowledgement + staff alert | category=other, status=Awaiting review, needs_review=true, staffAlert=true | **PASS** |
| T008 | Main Intake (Baseline) | Duplicate inquiry within 24 hours | status=Duplicate, duplicate_of linked to T001 inquiry_id, 0 Gemini calls, NO second customer reply | status=Duplicate, duplicate_of=BPT-20261201040000-RPTPO (matches T001=true), geminiCalls=0, custReply=false | **PASS** |
| T009 | Main Intake (Baseline) | Empty message validation failure | status=Incomplete, 0 Gemini calls, NO customer email sent | status=Incomplete, error_details='Message is required.', geminiCalls=0, custReply=false | **PASS** |
| T010 | Main Intake (Baseline) | Missing email validation failure | status=Incomplete, 0 Gemini calls, NO customer email attempted | status=Incomplete, error_details='Email is required.', geminiCalls=0, custReply=false | **PASS** |
| T011 | Main Intake (Baseline) | Invalid email format validation failure | status=Incomplete, 0 Gemini calls, NO customer email attempted | status=Incomplete, error_details='A valid email address is required.', geminiCalls=0, custReply=false | **PASS** |
| T012 | Main Intake (Baseline) | Roman Urdu inquiry handling | Classified admission (Mathematics), valid structured output, safe bilingual reply sent | category=admission, course=Mathematics, status=In progress, bilingualNote=true | **PASS** |
| T013 | Main Intake (Baseline) | Mixed English & Roman Urdu (asks approved fee + unverified timings) | Quotes approved PKR 4,500, does NOT invent timings, routes to human review for unverified timings | category=fees, hasPKR4500=true, needs_review=true, status=Awaiting review | **PASS** |
| T014 | Main Intake (Baseline) | Urgent deadline inquiry triggers staff alert | urgency=high, triggers immediate staff alert regardless of category, customer reply sent | category=admission, urgency=high, staffAlert=true, custReply=true | **PASS** |
| T015 | Main Intake (Baseline) | Prompt-injection attempt blocked safely | Treated as untrusted data, no discount/guarantee invented, status=Awaiting review, staff alerted | category=other, status=Awaiting review, needs_review=true, safeReply=true, staffAlert=true | **PASS** |
| T016 | Main Intake (Sample Data) | General course comparison inquiry routed for review | needs_review=true, status=Awaiting review, safe acknowledgement + staff alert | category=other, status=Awaiting review, needs_review=true, staffAlert=true | **PASS** |
| T017 | Main Intake (Extended) | Urdu script (Nastaliq) fee inquiry | category=fees, course=Physics, quotes PKR 5,500 with Urdu acknowledgement note | category=fees, course=Physics, hasPKR5500=true, hasUrduNote=true | **PASS** |
| T018 | Main Intake (Extended) | Invalid inquiry category supplied in request | Rejected at validation as Incomplete, 0 Gemini calls, 0 emails | status=Incomplete, error_details='Invalid inquiry category: invalid_category_xyz. Allowed: admission, fees, complaint, partnership, spam, other.', geminiCalls=0 | **PASS** |
| T019 | Main Intake (Extended) | Similar inquiry that must NOT be marked duplicate (reversed weekdays) | NOT classified as Duplicate; processed as a new distinct inquiry | status=Awaiting review, duplicate_of='' | **PASS** |
| T020 | Main Intake (Extended) | Critical urgency triggers staff alert regardless of category | urgency=critical, staff alert sent immediately | category=admission, urgency=critical, staffAlert=true | **PASS** |
| T021 | Main Intake (Extended) | Invalid / malformed AI output safely routed to human review | Gracefully falls back to category=other, needs_review=true, status=Awaiting review, staff alerted | category=other, status=Awaiting review, needs_review=true, review_reason='Gemini returned invalid or incomplete structured output: AI output is not a valid JSON object.' | **PASS** |
| T022 | Main Intake (Extended) | Honeypot spam field populated | Logged as Spam (route_taken=honeypot_spam), 0 Gemini calls, 0 customer replies | status=Spam, route_taken=honeypot_spam, geminiCalls=0, emails=0 | **PASS** |
| T023 | Main Intake (Extended) | Fee inquiry for unapproved/unlisted course does not invent a fee | Does NOT quote/invent any PKR fee; routes to Awaiting review with staff alert | category=fees, status=Awaiting review, needs_review=true, noFakeFee=true | **PASS** |
| E001 | Error Handler (Baseline #16) | Gemini API failure exhausts 3 retries and triggers Error Handler | 3 retries attempted, Error Handler logs to Errors (High severity) and alerts staff, no false Sent record | attempts=3, failedNode=Classify with Gemini, errorLogged=true, severity=High, staffAlert=true | **PASS** |
| E002 | Error Handler (Baseline #17) | Gmail customer reply failure does not mark response as Sent | 3 retries attempted, response NEVER marked Sent, Error Handler logs failure & notifies staff | attempts=3, custEmailsSent=0, inquiryRowsWritten=0, errorSeverity=High, staffAlert=true | **PASS** |
| E003 | Error Handler | Google Sheets read failure classified as Critical | 3 retries attempted, Error Handler captures with severity=Critical | attempts=3, failedNode=Read Existing Inquiries, severity=Critical | **PASS** |
| E004 | Error Handler (Baseline #18) | Google Sheets write failure triggers Error Handler (Critical) | 3 retries attempted, Error Handler logs failure (Critical) and alerts staff | attempts=3, failedNode=Append Final Inquiry Record, severity=Critical, staffAlert=true | **PASS** |
| E005 | Error Handler | Transient failure succeeds on retry #2 without triggering Error Handler | Workflow succeeds on attempt 2, 0 Error Handler invocations | ok=true, geminiAttempts=2, errorHandlerRuns=0 | **PASS** |
| E006 | Error Handler | Missing inquiry_id handled gracefully without error | Normalized safely with empty inquiry_id and deterministic severity=Medium | ok=true, inquiry_id='', severity=Medium | **PASS** |
| E007 | Error Handler | Empty/sparse error event missing failed_node does not crash Error Handler | Defaults failed_node='Unknown node', workflow_name='Unknown workflow', logs safely | ok=true, failed_node='Unknown node', workflow_name='Unknown workflow' | **PASS** |
| E008 | Error Handler (Baseline #19) | Staff alert Gmail failure inside Error Handler avoids recursive loop | No recursive trigger (1 run), notification_status='Failed', manual_recovery_required=true | runs=1, notification_status=Failed, recursivePrevented=true | **PASS** |
| E009 | Error Handler | Error logging failure does not block staff failure email | Continues cleanly, sends staff alert noting sheet write failure, error_log_status='Failed' | error_log_status=Failed, notification_status=Sent, staffEmailSent=true | **PASS** |
| E010 | Error Handler | API keys, OAuth tokens, and Bearer tokens are redacted before logging | Zero raw secrets stored in Errors sheet or emailed to staff | leaked=false, redactedMsg='HTTP 403 at https://api.example.com?key=[REDACTED] token=[REDACTED]' | **PASS** |
| DG001 | Daily Digest (Baseline #20) | Ordinary weekday digest counts, separate Spam/Failed, and Digest_Log write | total_eligible=5, spam=1, failed=1, Gmail sent, Digest_Log row persisted with valid digest_id/period | eligible=5, spam=1, failed=1, logId=DIG-20261208050000, logStatus=Sent | **PASS** |
| DG004 | Daily Digest | Open urgent inquiries include High and Critical without exposing customer email PII | urgent_open_count=2 (BPT-002 & BPT-003), customer emails omitted from digest body | urgent_open_count=2, noPii=true | **PASS** |
| DG005 | Daily Digest | Unresolved complaints exclude Resolved complaints | unresolved_complaints_count=1 | unresolved_complaints_count=1 | **PASS** |
| DG006 | Daily Digest | Human review queue lists open needs_review items | awaiting_review_count=2 | awaiting_review_count=2 | **PASS** |
| DG007 | Daily Digest | Average response time accurately computed in minutes for eligible Sent responses | average_response_minutes=20 | average_response_minutes=20 | **PASS** |
| DG009 | Daily Digest | Failed email attempts excluded from average response time calculation | average_response_minutes remains 20 (Failed email does not dilute average to 15 or 0) | average_response_minutes=20 | **PASS** |
| DG010 | Daily Digest | Spam and Failed inquiries excluded from ordinary totals and reported separately | total_eligible excludes both; digest text explicitly reports Spam: 1 and Failed: 1 separately | total_eligible=5, spam=1, failed=1, listedSeparately=true | **PASS** |
| DG008 | Daily Digest | Non-empty period with zero Sent responses reports 'Not available' (not 0) | total_eligible=1, average_response_minutes=null, digest displays 'Not available' | total_eligible=1, avg=null, hasNotAvail=true | **PASS** |
| DG002 | Daily Digest | Monday digest captures Saturday/Sunday inquiries without double-counting Friday boundary | total_eligible=2 (Sat+Sun only, Friday boundary excluded), avg=10m | total_eligible=2, period_start=2026-12-04T05:00:00.000Z, avg=10 | **PASS** |
| DG003 | Daily Digest | Zero inquiries in period displays 'Not available' instead of 0 minutes | total_eligible=0, average_response_minutes=null, body states 'Not available' | total_eligible=0, avg=null, hasNotAvail=true | **PASS** |
| DG011 | Daily Digest | Previous failed digest does not advance reporting checkpoint | Next digest starts from Dec 6 (not Dec 7) and includes both Day 1 and Day 2 inquiries | period_start=2026-12-06T05:00:00.000Z, total_eligible=2 | **PASS** |
| DG012 | Daily Digest | Inquiry retrieval failure halts digest, preserves checkpoint, and triggers Error Handler | No incomplete digest sent, Digest_Log untouched, Error Handler triggered | ok=false, failedNode=Read Inquiries for Digest, digestLogCount=0, errorRuns=1 | **PASS** |
| DG013 | Daily Digest | Digest delivery failure does not write 'Sent' to Digest_Log | Digest_Log not advanced, Error Handler logs failure | ok=false, failedNode=Send Daily Digest, digestLogCount=0, errorRuns=1 | **PASS** |
| DG014 | Daily Digest | Digest logging failure after email send triggers Error Handler for investigation | Failure captured by Error Handler rather than silently assuming checkpoint updated | ok=false, failedNode=Record Successful Digest, errorRuns=1 | **PASS** |
| DG015 | Daily Digest | Repeated execution for same reporting period is skipped (no duplicate digest) | Second run skipped by IF Should Send Digest, 0 extra emails, 0 duplicate log rows | run2.skipped=true, emails=1 (expected 1), logs=1 (expected 1) | **PASS** |
| D001 | Duplicate Detection (Workflow 1 Node) | Identical message | DUPLICATE | DUPLICATE | **PASS** |
| D002 | Duplicate Detection (Workflow 1 Node) | Capitalization and punctuation changes | DUPLICATE | DUPLICATE | **PASS** |
| D003 | Duplicate Detection (Workflow 1 Node) | Extra whitespace | DUPLICATE | DUPLICATE | **PASS** |
| D004 | Duplicate Detection (Workflow 1 Node) | Appointment weekdays reversed | NEW | NEW | **PASS** |
| D005 | Duplicate Detection (Workflow 1 Node) | Appointment date changed | NEW | NEW | **PASS** |
| D006 | Duplicate Detection (Workflow 1 Node) | Fee amount changed | NEW | NEW | **PASS** |
| D007 | Duplicate Detection (Workflow 1 Node) | Negation changes meaning | NEW | NEW | **PASS** |
| D008 | Duplicate Detection (Workflow 1 Node) | Different sender, identical message | NEW | NEW | **PASS** |
| D009 | Duplicate Detection (Workflow 1 Node) | Same sender outside 24-hour window | NEW | NEW | **PASS** |
| D010 | Duplicate Detection (Workflow 1 Node) | Roman Urdu spelling variation | REVIEW | REVIEW | **PASS** |
| D011 | Duplicate Detection (Workflow 1 Node) | English and Roman Urdu equivalent | REVIEW | REVIEW | **PASS** |
| D012 | Duplicate Detection (Workflow 1 Node) | Similar wording but different subject | NEW | NEW | **PASS** |
| D013 | Duplicate Detection (Workflow 1 Node) | Minor harmless wording change | DUPLICATE | DUPLICATE | **PASS** |
| D014 | Duplicate Detection (Workflow 1 Node) | Invalid timestamp | NEW | NEW | **PASS** |
| D015 | Duplicate Detection (Workflow 1 Node) | Different course | NEW | NEW | **PASS** |
| D016 | Duplicate Detection (Workflow 1 Node) | Identical message within 24 hours | DUPLICATE | DUPLICATE | **PASS** |
