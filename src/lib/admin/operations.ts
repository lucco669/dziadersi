import "server-only";

import { canSendEmail } from "@/emails/send";
import { checkWrites } from "@/lib/health";
import { canMail } from "@/lib/newsletter";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { CourtState, OperationFeature, OperationFilters } from "./operations-model";

type Admin = ReturnType<typeof createAdminClient>;

const QUEUE_SIZE = 20;

type CourtSubmission = {
  id: string;
  body: string;
  status: CourtState;
  created_at: string;
  reviewed_at: string | null;
  review_revision: number;
};

type JobRun = {
  job: "cleanup" | "bulletin";
  started_at: string;
  finished_at: string;
  outcome: "ok" | "failed" | "partial" | "paused" | "duplicate" | "unconfigured";
  groups_removed: number | null;
  budgets_removed: number | null;
  guests_removed: number | null;
};

type BulletinIssue = {
  week: string;
  created_at: string;
  finished_at: string | null;
  recipients: number;
  sent: number;
  run_state: "running" | "ok" | "partial" | "failed" | null;
};

type AuditEntry = {
  id: string;
  occurred_at: string;
  actor_id: string;
  kind: "court_review" | "feature" | "contributions";
  target: string;
  before_state: string;
  after_state: string;
};

type Account = {
  id: string;
  email: string | null;
  created_at: string;
  confirmed: boolean;
  protected: boolean;
  restricted: boolean;
  revision: number;
};

type Feature = { key: OperationFeature; enabled: boolean; revision: number };

export async function findOperationAccounts(admin: Admin, id: string | null, email: string | null) {
  const result = await admin.rpc("admin_find_operation_account", { p_id: id, p_email: email });
  return result.error ? null : (result.data ?? []) as Account[];
}

export async function loadOperations(admin: Admin, filters: OperationFilters, now: Date) {
  // Keep the bigint IDs in their text form through JSON and form submissions.
  let queueQuery = admin.from("case_submissions")
    .select("id::text,body,status,created_at,reviewed_at,review_revision")
    .eq("status", filters.status).order("id", { ascending: false }).limit(QUEUE_SIZE + 1);
  if (filters.before) queueQuery = queueQuery.lt("id", filters.before);
  const since = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const [queue, pending, settings, jobs, issues, audit, account, writes, guestRequests, guestConfirms, memberOptIns] = await Promise.all([
    queueQuery,
    admin.from("case_submissions").select("id", { count: "exact", head: true }).eq("status", "nowe"),
    admin.from("admin_operation_settings").select("key,enabled,revision"),
    admin.from("admin_operation_jobs").select("job,started_at,finished_at,outcome,groups_removed,budgets_removed,guests_removed"),
    admin.from("bulletin_issues").select("week,created_at,finished_at,recipients,sent,run_state").order("week", { ascending: false }).limit(12),
    admin.from("admin_operation_audit").select("id::text,occurred_at,actor_id,kind,target,before_state,after_state").order("id", { ascending: false }).limit(20),
    filters.account ? findOperationAccounts(admin, filters.account, null) : Promise.resolve([]),
    checkWrites(admin, now),
    admin.from("newsletter_guests").select("id", { count: "exact", head: true }).gte("created_at", since),
    admin.from("newsletter_guests").select("id", { count: "exact", head: true }).gte("confirmed_at", since),
    admin.from("profiles").select("id", { count: "exact", head: true }).eq("newsletter", true).gte("newsletter_at", since),
  ]);
  const submissions = queue.error ? null : (queue.data ?? []) as CourtSubmission[];
  return {
    queue: submissions?.slice(0, QUEUE_SIZE) ?? null,
    nextBefore: submissions && submissions.length > QUEUE_SIZE ? submissions[QUEUE_SIZE - 1].id : undefined,
    pending: pending.count,
    settings: settings.error ? null : (settings.data ?? []) as Feature[],
    jobs: jobs.error ? null : (jobs.data ?? []) as JobRun[],
    issues: issues.error ? null : (issues.data ?? []) as BulletinIssue[],
    audit: audit.error ? null : (audit.data ?? []) as AuditEntry[],
    account: account === null ? null : account.length === 1 ? account[0] : undefined,
    writes,
    newsletter: {
      cronConfigured: canMail,
      emailConfigured: canSendEmail,
      guestRequests: guestRequests.count,
      guestConfirms: guestConfirms.count,
      memberOptIns: memberOptIns.count,
    },
  };
}
