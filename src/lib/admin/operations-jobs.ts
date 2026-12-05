import type { createAdminClient } from "@/lib/supabase/admin";

type JobDatabase = Pick<ReturnType<typeof createAdminClient>, "rpc">;
type Job = "cleanup" | "bulletin";
type Outcome = "ok" | "failed" | "partial" | "paused" | "duplicate" | "unconfigured";
type Delivery = { recipients: number; sent: number; editions: Record<string, number> };

export async function recordOperationJob(admin: JobDatabase, job: Job, startedAt: string, outcome: Outcome) {
  const { error } = await admin.rpc("admin_record_operation_job", {
    p_job: job, p_started: startedAt, p_outcome: outcome,
  });
  if (error) console.error("Cron status:", job, error.code);
  return !error;
}

export async function runWeeklyBulletin(admin: JobDatabase, week: string, startedAt: string, deliver: () => Promise<Delivery>) {
  const claim = await admin.rpc("admin_claim_bulletin_issue", { p_week: week });
  if (claim.error || (claim.data !== "claimed" && claim.data !== "paused" && claim.data !== "duplicate")) {
    console.error("Bulletin claim:", claim.error?.code);
    await recordOperationJob(admin, "bulletin", startedAt, "failed");
    return Response.json({ week, status: "failed" }, { status: 503 });
  }
  if (claim.data !== "claimed") {
    const recorded = await recordOperationJob(admin, "bulletin", startedAt, claim.data);
    return Response.json({ week, sent: 0, status: claim.data }, { status: recorded ? 200 : 503 });
  }

  let delivery: Delivery = { recipients: 0, sent: 0, editions: {} };
  let outcome: "ok" | "partial" | "failed";
  try {
    delivery = await deliver();
    outcome = delivery.sent === delivery.recipients ? "ok" : delivery.sent > 0 ? "partial" : "failed";
  } catch {
    outcome = "failed";
    console.error("Bulletin preparation or recipient lookup failed:", week);
  }

  const finish = await admin.rpc("admin_finish_bulletin_issue", {
    p_week: week, p_started: startedAt, p_outcome: outcome, p_recipients: delivery.recipients, p_sent: delivery.sent,
  });
  const finalized = !finish.error && finish.data === true;
  if (!finalized) {
    console.error("Bulletin result could not be recorded:", week, finish.error?.code);
    await recordOperationJob(admin, "bulletin", startedAt, "failed");
  }
  return Response.json(
    { week, ...delivery, status: finalized ? outcome : "failed" },
    { status: finalized && outcome === "ok" ? 200 : 503 },
  );
}
