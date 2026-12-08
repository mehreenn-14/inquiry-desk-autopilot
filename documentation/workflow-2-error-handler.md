# Workflow 2 — Error Handler Specification

## 1. Purpose

Capture unexpected n8n workflow failures, preserve useful diagnostic information, and make failures visible for investigation.

## 2. Trigger

Use the n8n Error Trigger node.

The workflow will be configured as the error workflow for the relevant production workflows.

## 3. Error Information

Capture the following where available:

- Failed workflow name.
- Workflow ID.
- Execution ID.
- Failed node name.
- Error message.
- Error timestamp.
- Execution URL.
- Related inquiry ID, when available.

Some fields may not be available for every type of failure. Missing fields must not cause the error handler itself to fail.

## 4. Normalize Error Data

Prepare a consistent error record.

Suggested fields:

- error_id
- occurred_at
- workflow_name
- workflow_id
- execution_id
- failed_node
- error_message
- inquiry_id
- severity
- notification_status

Generate a unique error ID.

Do not store passwords, API keys, access tokens, or unnecessary customer information in error messages.

## 5. Error Classification

Suggested severity:

### Critical
A failure that prevents the core inquiry workflow from reliably recording or processing a submission.

### High
A failure involving an urgent inquiry or an important customer/staff notification.

### Medium
A recoverable integration or reporting failure.

### Low
A non-critical issue that does not prevent core processing.

Severity rules should be deterministic and tested rather than guessed by AI.

## 6. Retry Strategy

Retries should be configured around eligible operations in their original workflows.

Suggested initial policy:

- Maximum of three attempts.
- Use a delay between attempts.
- Retry temporary network and service errors.
- Do not retry invalid input or permanent authorization errors indefinitely.

After the retry limit is exhausted:
- Record the operation as failed.
- Do not mark it successful.
- Pass available error context to the Error Handler.

The exact retry settings will be verified against the n8n node version during implementation.

## 7. Error Logging

Use a dedicated error log structure.

For the mock-development stage, use local sample records.

When Google Sheets is eventually connected, the error log can be stored in a dedicated Errors worksheet.

Suggested columns:

- error_id
- occurred_at
- workflow_name
- execution_id
- failed_node
- error_message
- inquiry_id
- severity
- notification_status

## 8. Staff Notifications

Prepare an internal alert containing:

- Workflow name.
- Failed operation.
- Time of failure.
- Inquiry ID if available.
- Short error summary.
- Execution reference where available.

During mock testing, generate the alert content without sending email.

## 9. Prevent Recursive Failures

The Error Handler must not create an infinite error-notification loop.

If its own logging or notification operation fails:
- Preserve the failure in n8n execution history.
- Do not repeatedly trigger itself.
- Do not claim that an alert was delivered.
- Provide a manual investigation path.

## 10. Recovery and Status Consistency

A failed customer email must not be recorded as sent.

A failed tracking write must not be treated as a successful record.

A failure should preserve enough context to support manual recovery.

Do not automatically mark inquiries Resolved because an error workflow ran.

## 11. Mock Testing Requirements

Test:

1. Gemini request failure.
2. Gmail send failure.
3. Google Sheets read failure.
4. Google Sheets write failure.
5. Retry succeeds on a later attempt.
6. All retry attempts fail.
7. Missing inquiry ID.
8. Missing failed-node information.
9. Error notification failure.
10. Error logging failure.

No external credentials are required for mock tests.

## 12. Completion Criteria

The Error Handler is ready for integration when:

- Error events can be interpreted.
- Missing error fields are handled safely.
- Error records have a consistent structure.
- Severity is assigned using deterministic rules.
- Retry behavior is bounded.
- Failed operations are not marked successful.
- Recursive notification failures are avoided.
- Mock test results are documented.
