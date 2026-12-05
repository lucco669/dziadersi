import { recordOperationJob } from "@/lib/admin/operations-jobs";
import { isCron } from "@/lib/cron";
import { checkWrites } from "@/lib/health";
import { GUEST_PENDING_DAYS } from "@/lib/newsletter";
import { createAdminClient, hasAdmin } from "@/lib/supabase/admin";

/**
 * Daily cleanup (deploy/: 03:00 Europe/Warsaw): expired family rankings and office teams (one table)
 * with their members, write budgets older than a day, and bulletin addresses nobody confirmed
 * within GUEST_PENDING_DAYS. The deletions and the success record share one transaction.
 * It also logs whether the write loop is alive (src/lib/health.ts), so the timer's journal shows
 * a broken census the next morning. 503 only when the cleanup itself failed.
 */
export async function GET(request: Request) {
  if (!isCron(request)) return new Response(null, { status: 401 });
  if (!hasAdmin) return new Response(null, { status: 503 });
  const db = createAdminClient();
  const now = new Date();
  // Sample the budget counters before pruning them.
  const health = await checkWrites(db, now);
  const { data, error } = await db.rpc("admin_run_cleanup", { p_started: now.toISOString(), p_guest_days: GUEST_PENDING_DAYS });
  const counts = data?.[0] as { groups_removed: number; budgets_removed: number; guests_removed: number } | undefined;
  if (error || !counts) {
    console.error("Cleanup failed:", error?.code);
    await recordOperationJob(db, "cleanup", now.toISOString(), "failed");
    return Response.json({ cleaned: false, health }, { status: 503 });
  }
  const report = {
    cleaned: true,
    expiredGroups: counts.groups_removed,
    staleBudgets: counts.budgets_removed,
    unconfirmedGuests: counts.guests_removed,
    health,
  };
  (health.status === "broken" ? console.error : console.log)("Porządki:", JSON.stringify(report));
  return Response.json(report);
}
