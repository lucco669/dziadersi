# Admin setup

The Polish-language private panel is at `/admin`. Guests sign in through `/konto` and return to the panel. Use **Wyloguj** to sign out.

## Bind the account

1. In the intended Supabase project, open **Authentication → Users** and find the current `admin@dziader.si` user. Check that the address is confirmed and copy the user's UUID. In the SQL Editor you can check the same fields with a read-only query.

   ```sql
   select id, email, email_confirmed_at
   from auth.users
   where email = 'admin@dziader.si';
   ```

2. Set `ADMIN_USER_ID` in the server environment for that project. For local development, set it in the ignored `.env.local` file and restart the server. Keep it out of source control and use the exact variable name, without `NEXT_PUBLIC_`. An account recreated at the same email address has a new UUID and requires this setting to be updated.

The panel also uses the existing Supabase URL, publishable key, and server secret key. Access requires a live Supabase Auth verification, the configured UUID, and the confirmed `admin@dziader.si` address. An absent or invalid UUID makes the panel unavailable. Public pages and regular accounts continue to work.

## Production rollout

1. Check the target Supabase database for the two migrations. Apply any missing file in order, first `20261205100000_admin_statistics.sql`, then `20261205110000_admin_operations.sql`. Verify the functions, tables and service-role grants before deploying. The cleanup and scheduled bulletin use the operations migration. See [Supabase setup](../supabase/README.md).
2. Set `ADMIN_USER_ID` as a production runtime variable in Coolify and verify the saved value against the confirmed account. Complete the migrations and runtime setup before pushing to a branch that auto-deploys. The optional Umami configuration is in [Statistics and Umami setup](ADMIN-STATISTICS.md).
3. Verify that Coolify is serving the expected revision. Check the existing cleanup and bulletin schedules and review their status without running either job. See [Operations](ADMIN-OPERATIONS.md) and [scheduled jobs](../deploy/README.md).

## Admin routes and data

- Every data-reading component and privileged Server Action calls `requireAdmin(locale)` before private reads or writes. It checks the Polish route locale and verifies the account. Request-time components use Suspense and private responses use `Cache-Control: private, no-store`.
- `/admin`, `/admin/statystyki`, `/admin/statystyki/csv` and `/admin/operacje` share the HTTP gate, including RSC and prefetch requests. A guest receives a sign-in redirect, another account receives 403, and unavailable access verification returns 503.
- Check the overview, statistics, CSV and operations as the configured administrator. Check the sign-in redirect as a guest. With both sessions, verify that `/sl/admin`, its children, and the `/si/admin` and `/pl/admin` aliases return 404. Verify that `/sl`, `/sl/racun` and `/sl/statistika` load.
