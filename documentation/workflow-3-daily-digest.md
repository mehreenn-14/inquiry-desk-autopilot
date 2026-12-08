# Workflow 3 — Daily Digest Specification

## 1. Purpose

Generate a weekday summary of inquiry activity for Bright Path Tutors.

The digest helps staff understand incoming demand, outstanding urgent inquiries, unresolved complaints, and response performance.

## 2. Trigger

Use the n8n Schedule Trigger.

Schedule:
- Monday to Friday.
- 10:00 AM.
- Timezone: Asia/Karachi.

The workflow must use an explicit timezone rather than relying on the computer's local timezone.

## 3. Reporting Period

The digest covers inquiries since the previous successful digest.

The period should be calculated using the previous successful Digest_Log record.

On Monday, the reporting period should include inquiries received since the previous Friday's successful digest, including weekend submissions.

If the previous digest failed:
- Do not advance the reporting checkpoint.
- Include the previously unreported period in the next successful digest.

For the first run, use an explicitly configured initial reporting start time.

Use clear inclusive/exclusive timestamp boundaries to avoid double-counting records.

## 4. Data Retrieval

Retrieve inquiry records within the reporting period.

Exclude the following from ordinary inquiry totals:
- Incomplete
- Duplicate
- Spam

Failed records should be reported separately where useful and must not be counted as successfully answered inquiries.

## 5. Category Counts

Calculate counts for:

- Admission
- Fees
- Complaint
- Partnership
- Spam
- Other

Spam should be shown separately even though it is excluded from ordinary processed inquiry totals.

Unclassified and failed cases must not silently disappear from reporting.

## 6. Open Urgent Inquiries

Identify inquiries where:

- Urgency is High or Critical.
- Status is not Resolved.
- Status is not Spam, Duplicate, or Incomplete.

Display:
- Inquiry ID.
- Category.
- Urgency.
- Submission timestamp.
- Current status.

Avoid including unnecessary customer personal information in the digest.

## 7. Unresolved Complaints

Count complaints that are not Resolved.

Include their inquiry IDs and current statuses.

Do not claim a complaint has been resolved unless staff changed its status.

## 8. Human Review Queue

Count inquiries where needs_review is true and status is not Resolved.

Include their inquiry IDs and categories.

## 9. Average Response Time

Definition:

First successful customer email timestamp minus inquiry submission timestamp.

Calculate the average in minutes.

Include only inquiries with:
- A successful response.
- A valid submission timestamp.
- A valid response timestamp.

Exclude:
- Spam.
- Duplicates.
- Incomplete submissions.
- Failed email attempts.
- Records without a successful response.

If no eligible responses exist, display "Not available" rather than zero.

## 10. Digest Content

The staff report should contain:

1. Reporting period.
2. Total eligible inquiries.
3. Category breakdown.
4. Open urgent inquiries.
5. Unresolved complaints.
6. Human-review queue.
7. Average response time.
8. Failed processing or notification cases, if applicable.

The digest should be concise, readable, and actionable.

## 11. Delivery

During mock development:
- Generate the digest content.
- Store it in test output.
- Do not send email.

After credentials are configured:
- Deliver the digest to the staff Gmail account.
- Record delivery only after the send operation succeeds.

## 12. Digest History

Store the following:

- digest_id
- period_start
- period_end
- sent_at
- status
- notes

Only a successful digest should advance the reporting checkpoint.

Prevent duplicate digest records for the same reporting period.

## 13. Failure Handling

If inquiry retrieval fails:
- Do not generate an incomplete digest as though it were accurate.
- Preserve the previous reporting checkpoint.

If email delivery fails:
- Record the failure.
- Do not mark the digest as sent.
- Allow the Error Handler to capture the failure.

If digest logging fails after delivery:
- Do not silently assume the checkpoint was updated.
- Preserve enough information to investigate possible duplicate delivery on recovery.

## 14. Mock Testing Requirements

Test:

1. Ordinary weekday digest.
2. Monday digest including weekend inquiries.
3. No inquiries in reporting period.
4. Multiple categories.
5. Multiple unresolved urgent inquiries.
6. Unresolved complaints.
7. Human-review queue.
8. Average response time calculation.
9. No eligible response times.
10. Failed email excluded from successful response calculation.
11. Previous digest failure.
12. Inquiry retrieval failure.
13. Digest delivery failure.
14. Digest logging failure.
15. Repeated reporting period and duplicate prevention.

No external credentials are required for mock testing.

## 15. Completion Criteria

The Daily Digest is ready for integration when:

- Schedule and timezone are correct.
- Reporting periods do not overlap or leave gaps.
- Weekend inquiries appear in Monday's report.
- Category counts are accurate.
- Urgent open inquiries are identified correctly.
- Unresolved complaints and review cases are visible.
- Response-time calculations exclude unsuccessful responses.
- Failed digests do not advance the reporting checkpoint.
- Mock test results are documented.
