# Admin statistics

The dashboard is available at `/admin/statystyki`, with CSV export at `/admin/statystyki/csv`. Both use the same verified Supabase Auth account and authorization as the rest of the admin panel.

## Supabase

Apply `supabase/migrations/20261205100000_admin_statistics.sql` after the feature migrations. It adds a read-only aggregate RPC, executable by `service_role`. The app uses that RPC with the existing server secret. The RPC returns a single JSON value, so PostgREST row limits do not truncate the totals. A missing table or column marks its section unavailable. A missing RPC leaves the Supabase panel unavailable while Umami can still load.

Dates use Europe/Warsaw. Presets cover the last 7, 30 or 90 calendar days including today. A custom range can cover up to 90 days from 1 January 2026 through today. Today's figures are partial. Results and jury votes have lifetime counters. The current inventory and moderation queue apply at request time. Accounts, saved items, group joins, submissions, sightings, calendar pages and active subscriptions depend on retained records. History deleted by cleanup, account deletion or user action is unavailable. Bulletin figures use the issue week and the send job's recorded counts.

The CSV uses the same authorization and date validation and exports the Supabase aggregates plus daily trend values. The `scope` column identifies `period`, `current` or `lifetime` figures. `status` distinguishes unavailable or empty data from numeric zero.

## Umami

Set these variables in the server environment.

| Variable | Value for this site |
| --- | --- |
| `UMAMI_API_URL` | `https://stats.szram.uk/api` |
| `UMAMI_WEBSITE_ID` | `df10af75-9e0d-4048-b00a-b79af05ef187`, the ID in the site's tracker |
| `UMAMI_API_KEY` | An API key with access to that website, issued in Umami under Settings → API keys |

Use the API base URL with its `/api` suffix for self-hosted Umami. On an older self-hosted v2 instance that uses login tokens, supply a valid bearer token and renew it when it expires. For Umami Cloud, use `https://api.umami.is/v1` or its regional equivalent and a Cloud API key. Keep these variables server-side.

Traffic covers both language editions in the site's Umami property. The dashboard reads aggregate traffic and ranked custom events, and displays recognized site event names. The provider requests have a short timeout and independent results. See [authentication](https://docs.umami.is/docs/api/authentication), [summary statistics](https://docs.umami.is/docs/api-reference/get-website-stats), [ranked metrics](https://docs.umami.is/docs/api-reference/get-website-metrics) and the [v2 reference](https://v2.umami.is/docs/api/website-stats-api).

## Local verification

Run `pnpm exec tsx --test tests/admin-statistics.test.ts`. The fixture applies the migration to ephemeral Postgres and the Umami requests use local mocks.
