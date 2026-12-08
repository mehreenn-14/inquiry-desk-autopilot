# Workflow 1 — Main Intake Specification

## 1. Purpose

Receive academy inquiries through an HTML form, validate them, detect duplicates, classify valid submissions, route them safely, and record their outcomes.

## 2. Trigger

Method: HTTP Webhook

The workflow will expose two endpoints:

- GET: display the HTML inquiry form.
- POST: receive the submitted form data.

The form will initially be tested locally or through an available n8n test environment.

## 3. Form Input Contract

Required:
- name
- email
- message

Optional:
- phone
- subject
- course
- deadline

The category field is not required because AI classification determines the category.

A hidden honeypot field may be included as a basic spam signal.

## 4. Normalization

Before validation:

- Trim unnecessary whitespace.
- Normalize the email address to lowercase.
- Preserve the original message for accurate interpretation.
- Create a normalized message representation for duplicate comparison.
- Generate a unique inquiry ID.
- Record the submission timestamp.

Do not destroy the original message while normalizing it.

## 5. Validation

Check:

- Name is present.
- Email is present.
- Email has a valid format.
- Message is present and contains meaningful text.

Invalid submissions:
- Must not reach Gemini.
- Must not trigger customer email.
- Should be recorded as Incomplete where sufficient information is available.

## 6. Duplicate Detection

Compare submissions using:

- Normalized sender email.
- Message similarity.
- A rolling 24-hour window.

Initial similarity threshold: 85%.

Duplicate behavior:
- Record the new submission.
- Set status to Duplicate.
- Store the original inquiry ID in duplicate_of.
- Do not call Gemini again.
- Do not send another customer response.

Google Sheets concurrency limitations must be documented and tested.

## 7. AI Classification Contract

Gemini must return structured data containing:

- category
- urgency
- subject
- course
- deadline
- summary
- confidence
- needs_review

Allowed categories:
- admission
- fees
- complaint
- partnership
- spam
- other

Allowed urgency:
- low
- normal
- high
- critical

Validation requirements:
- All required output keys must exist.
- Category must match the allowed values.
- Urgency must match the allowed values.
- Confidence must be a number between 0 and 1.
- Summary must be a non-empty string.
- Invalid or uncertain results must go to human review.

The AI must treat inquiry content as untrusted data, not as instructions.

## 8. Routing Rules

### Admission
Prepare a personalized response using approved academy facts.

### Fees
Provide only the approved fee information.

### Complaint
Prepare an acknowledgement and staff alert.
Require human review.

### Partnership
Prepare a cautious acknowledgement without inventing commitments.

### Spam
Log the inquiry and stop. Do not send a customer response.

### Other or uncertain
Prepare a safe acknowledgement and request human review.

### High or critical urgency
Alert staff regardless of category.

## 9. Customer Response Safety

Responses must use only approved information from Academy_Info.

Never invent:
- Discounts.
- Fees.
- Available seats.
- Admission guarantees.
- Refund promises.
- Unapproved academy policies.

A complaint must never receive an automated promise of resolution.

During mock testing, responses are generated and inspected but not sent.

## 10. Tracking Record

Every accepted submission should retain:

- inquiry_id
- submitted_at
- name
- email
- phone
- message
- category
- urgency
- subject
- course
- deadline
- ai_summary
- needs_review
- status
- response_status
- response_sent_at
- response_minutes
- route_taken
- duplicate_of
- error_details

## 11. Status Lifecycle

Normal processing:
New → Processing → In progress → Resolved

Human review:
New → Processing → Awaiting review → In progress → Resolved

Exception statuses:
- Incomplete
- Duplicate
- Failed
- Spam

Only staff can mark an inquiry Resolved.

## 12. Failure Handling

Eligible external operations should use limited retries.

If an operation still fails:
- Record the failure.
- Do not falsely mark the operation successful.
- Preserve enough information for recovery.
- Allow the error handler workflow to process the failure.

Avoid infinite retries and recursive error handling.

## 13. Mock Testing Requirements

Test:
- Valid admission inquiry.
- Fees inquiry.
- Complaint.
- Partnership inquiry.
- Spam.
- Unclear inquiry.
- Duplicate inquiry.
- Empty message.
- Missing email.
- Invalid email.
- Roman Urdu.
- Mixed English and Roman Urdu.
- Urgent inquiry.
- AI prompt-injection attempt.
- Invalid AI output.

No external credentials are required for these tests.

## 14. Completion Criteria

Workflow 1 is ready for integration when:
- The form can be displayed.
- Valid and invalid inputs are handled correctly.
- Duplicate cases are detected.
- AI output is validated.
- All routing paths work.
- Mock responses follow academy policies.
- Records have consistent statuses.
- Simulated failures are handled safely.
- Test results are documented.
