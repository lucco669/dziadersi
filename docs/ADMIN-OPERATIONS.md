# Admin operations

The private operations page is at `/admin/operacje`. It uses the same verified owner account as the rest of the admin. Server Actions check that account again for each submission. PostgreSQL grants the service role access to the operations RPCs and private operations data. The panel never sends the service key to the browser.

## What the controls do

| Control | Initial state | Effect |
| --- | --- | --- |
| Court intake | Open | Pause new court submissions in both editions. Existing submissions and published cases stay available. |
| Weekly bulletin automation | Enabled | Pause new weekly issue claims. A claimed issue can finish. Signups, confirmations, and both forms of unsubscribe continue. Resuming takes effect on the next scheduler call. A week can be claimed only once. |
| Account contribution restriction | Allowed for every account | Block new court submissions, signed-in court votes, and field observations for the selected account. Restoring participation takes effect immediately on subsequent writes. Login, existing records, deletion, newsletter preferences, and guest votes stay available. |

Court submissions can be accepted for editorial work, dismissed, or returned to the queue. Submitters see the new status under Komisja in their profile. Publication still follows the repository workflow for Polish copy, a Slovenian overlay, and a Slovenian slug.

Search takes a full Auth email address or account UUID. The form submits the email by POST. The result URL carries only the account UUID. The panel shows account identity, creation date, email confirmation, and participation status. The acting admin and `admin@dziader.si` are protected by the database. A contribution restriction applies to the selected account and leaves anonymous participation available. It cannot revoke sign-in or turn off an account.

Court decisions, feature changes, and account restrictions use a revision check and write an audit entry in the same transaction. The audit stores the acting account UUID, target identifier, timestamp, and before and after values. The panel shows the last 20 changes. Submission text and email addresses stay out of the audit.

## Health and issue history

The operations page shows the current 24-hour census write check, recent newsletter signup and confirmation counts, and whether the app has cron and Brevo credentials configured. Credential indicators reflect configuration only. The scheduled job cards show the latest recorded outcome. A scheduled cycle with no recorded outcome is flagged after an hour. A database outage can prevent a failed invocation from recording itself.

Daily cleanup still runs at 03:00 Warsaw time. It removes expired family and team invitations, write budget windows older than 24 hours, and guest addresses left unconfirmed for seven days. The cleanup and its success counts commit together. Visit the panel to see the last counts or check the scheduler log if its invocation failed.

The scheduled bulletin runs on Mondays at 06:00 Warsaw time. The issue history shows the 12 most recent weeks, with claim time, completion time, recipient count and messages accepted by Brevo when recorded. Acceptance by Brevo measures the send API response. For older issues with zero counts, the outcome is unknown because the previous sender used zero as its initial value. Failures and partial sends return HTTP 503 to the scheduler. An interrupted or partly successful issue retains its claim to protect recipients from duplicate mail. Publishing, resends, forced sends, and bulk deletion are outside the operations page.

## Rollout

1. Apply `20261205110000_admin_operations.sql` after the earlier app migrations and before deploying this code. It seeds the two features enabled, starts existing court submissions at revision zero, and leaves existing statuses, accounts, newsletter subscriptions, and issue claims in place. Older app versions can still run against the migrated database.
2. Deploy the application with the shared admin configuration for the verified owner. Keep the existing scheduler endpoints, cron credentials, and email configuration. The schedule and deployment checks are in [deploy/README.md](../deploy/README.md).
3. Open `/admin/operacje` and verify that the two features are enabled and previous issue rows are visible. The scheduled job cards start with no recorded runs. The next normal cleanup and bulletin invocations populate their status.

Local verification uses the ephemeral PostgreSQL fixture and a mocked bulletin sender. Run `pnpm exec tsx --test tests/admin-operations.test.ts tests/newsletter.test.ts tests/database.test.ts`.
