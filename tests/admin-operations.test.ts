import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import type { PGlite } from "@electric-sql/pglite";
import { runWeeklyBulletin } from "../src/lib/admin/operations-jobs";
import { courtId, operationFilters, operationJobOverdue, operationRevision, operationsHref } from "../src/lib/admin/operations-model";
import { databaseFixture } from "./database-fixture";

let db: PGlite;
const actor = randomUUID();
const account = randomUUID();
const owner = randomUUID();
const submission = "Uczestnik naprawia zegar młotkiem, twierdząc, że godzina musi się dostosować.";

before(async () => {
  db = await databaseFixture({ all: true });
  await db.query(
    "insert into auth.users (id, email, email_confirmed_at) values ($1, 'editor@example.pl', now()), ($2, 'reporter@example.pl', now()), ($3, 'admin@dziader.si', now())",
    [actor, account, owner],
  );
});
after(async () => { await db?.close(); });

async function scalar<T>(sql: string, values: unknown[] = []) {
  const { rows } = await db.query<{ value: T }>(sql, values);
  return rows[0].value;
}

test("court decisions own their review metadata, reject stale revisions and audit only changes", async () => {
  const id = await scalar<string>(`insert into public.case_submissions (user_id, body, review_revision, reviewed_at)
    values ($1, $2, 9, now()) returning id::text as value`, [account, submission]);
  assert.equal(await scalar("select reviewed_at is null as value from public.case_submissions where id = $1", [id]), true);
  const review = (revision: number, status: string) =>
    scalar<string>("select public.admin_review_court_case($1, $2, $3, $4) as value", [actor, id, revision, status]);
  assert.equal(await review(0, "przyjete"), "saved");
  assert.equal(await review(0, "odrzucone"), "conflict");
  assert.equal(await review(1, "przyjete"), "unchanged");
  assert.equal(await review(1, "nowe"), "saved");
  assert.equal(await review(0, "odrzucone"), "conflict", "returning to the old status cannot revive a stale form");
  await db.query("update public.case_submissions set review_revision = 0, reviewed_at = null where id = $1", [id]);
  assert.equal(await review(0, "odrzucone"), "conflict", "moderation metadata cannot be edited independently");
  await db.query("update public.case_submissions set body = body || ' Dopisek.' where id = $1", [id]);
  assert.equal(await review(2, "odrzucone"), "conflict", "editing the submission invalidates the operator's form");
  assert.equal(await review(3, "odrzucone"), "saved");
  const { rows } = await db.query<{ before_state: string; after_state: string }>(
    "select before_state, after_state from public.admin_operation_audit where target = $1 order by id", [id],
  );
  assert.deepEqual(rows.map(({ before_state, after_state }) => [before_state, after_state]), [
    ["nowe", "przyjete"], ["przyjete", "nowe"], ["nowe", "odrzucone"],
  ]);
  assert.equal(await scalar("select reviewed_at is not null as value from public.case_submissions where id = $1", [id]), true);
});

test("the feature setting rolls back if its audit write fails and pause only stops intake", async () => {
  const control = (revision: number, enabled: boolean) =>
    scalar<string>("select public.admin_set_operation_feature($1, 'court_intake', $2, $3) as value", [actor, revision, enabled]);
  await db.exec(`
    create function refuse_ops_audit() returns trigger language plpgsql as $$
    begin raise check_violation; end $$;
    create trigger refuse_ops_audit before insert on public.admin_operation_audit
      for each row execute function refuse_ops_audit();
  `);
  try {
    await assert.rejects(control(0, false), { code: "23514" });
    assert.equal(await scalar("select enabled as value from public.admin_operation_settings where key = 'court_intake'"), true);
  } finally {
    await db.exec("drop trigger refuse_ops_audit on public.admin_operation_audit; drop function refuse_ops_audit()");
  }
  assert.equal(await control(0, false), "saved");
  assert.equal(await control(0, true), "conflict");
  await assert.rejects(db.query("insert into public.case_submissions (user_id, body) values ($1, $2)", [account, submission]), { code: "PZ001" });
  await db.exec("insert into public.verdicts (case_slug, verdict) values ('proba', 'tak')");
  await db.query("insert into public.sightings (user_id, species) values ($1, 'grill')", [account]);
  assert.equal(await control(1, true), "saved");
  await db.query("insert into public.case_submissions (user_id, body) values ($1, $2)", [account, submission]);
});

test("account lookup is exact, owner accounts are protected, and contribution holds are reversible", async () => {
  const control = (target: string, revision: number, restricted: boolean) =>
    scalar<string>("select public.admin_set_contribution_control($1, $2, $3, $4) as value", [actor, target, revision, restricted]);
  const lookup = (query: string) => db.query<{ id: string; protected: boolean; restricted: boolean; revision: number }>(
    "select * from public.admin_find_operation_account(null, $1)", [query],
  );
  assert.equal((await lookup("repor")).rows.length, 0);
  assert.equal((await lookup("REPORTER@example.pl")).rows[0].id, account);
  assert.equal((await lookup("ADMIN@DZIADER.SI")).rows[0].protected, true);
  assert.equal(await control(owner, 0, true), "protected");
  assert.equal(await control(actor, 0, true), "protected");
  assert.equal(await control(account, 0, true), "saved");
  assert.equal(await control(account, 0, false), "conflict");
  assert.equal((await lookup("reporter@example.pl")).rows[0].restricted, true);
  await assert.rejects(db.query("insert into public.case_submissions (user_id, body) values ($1, $2)", [account, submission]), { code: "PZ002" });
  await assert.rejects(db.query("insert into public.sightings (user_id, species) values ($1, 'smart')", [account]), { code: "PZ002" });
  await assert.rejects(db.query("insert into public.verdicts (user_id, case_slug, verdict) values ($1, 'proba', 'tak')", [account]), { code: "PZ002" });
  await db.exec("insert into public.verdicts (case_slug, verdict) values ('proba', 'nie')");
  await db.query("update public.profiles set nickname = 'Obserwator' where id = $1", [account]);

  await db.exec(`
    grant insert on public.sightings to authenticated;
    grant usage on schema auth to authenticated;
    create or replace function auth.uid() returns uuid language sql stable as $$
      select current_setting('request.jwt.claim.sub', true)::uuid
    $$;
  `);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [actor]);
  await db.exec("set role authenticated");
  try {
    // RLS rejects the forged owner without leaking the account's contribution setting.
    await assert.rejects(db.query("insert into public.sightings (user_id, species) values ($1, 'smart')", [account]),
      { code: "42501", message: /row-level security/ });
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [account]);
    await assert.rejects(db.query("insert into public.sightings (user_id, species) values ($1, 'smart')", [account]), { code: "PZ002" });
  } finally {
    await db.exec("reset role");
  }
  assert.equal(await control(account, 1, false), "saved");
  await db.query("insert into public.sightings (user_id, species) values ($1, 'smart')", [account]);
  assert.equal((await lookup("reporter@example.pl")).rows[0].revision, 2);
});

test("weekly pause doesn't claim an issue; old and new issues prevent duplicate sends", async () => {
  const week = "2026-12-07";
  const claim = (date: string) => scalar<string>("select public.admin_claim_bulletin_issue($1) as value", [date]);
  const finish = (outcome: string | null, recipients: number, sent: number) => scalar<boolean>(
    "select public.admin_finish_bulletin_issue($1, now(), $2, $3, $4) as value", [week, outcome, recipients, sent],
  );
  const toggle = (revision: number, enabled: boolean) => scalar<string>(
    "select public.admin_set_operation_feature($1, 'weekly_bulletin', $2, $3) as value", [actor, revision, enabled],
  );
  await db.exec("insert into public.bulletin_issues (week, recipients, sent) values ('2026-11-30', 5, 5)");
  assert.equal(await claim("2026-11-30"), "duplicate");
  assert.equal(await toggle(0, false), "saved");
  assert.equal(await claim(week), "paused");
  await assert.rejects(db.query("insert into public.bulletin_issues (week) values ($1)", [week]), { code: "PZ003" });
  assert.equal(await scalar("select not exists (select from public.bulletin_issues where week = $1) as value", [week]), true);
  const guest = await scalar("select public.request_newsletter_guest('signup-while-paused@example.pl', 'sl') as value");
  assert.ok(guest);
  await db.query("delete from public.newsletter_guests where id = $1", [guest]);
  assert.equal(await toggle(1, true), "saved");
  assert.equal(await claim(week), "claimed");
  assert.equal(await claim(week), "duplicate");
  assert.equal(await toggle(2, false), "saved");
  assert.equal(await finish(null, 5, 3), false);
  assert.equal(await finish("partial", 5, 3), true, "an in-flight issue can finish after a pause");
  assert.equal(await scalar("select outcome as value from public.admin_operation_jobs where job = 'bulletin'"), "partial");
  assert.equal(await finish("ok", 5, 5), false);
  assert.equal(await toggle(3, true), "saved");
  assert.equal(await claim(week), "duplicate");
});

test("cleanup deletes eligible rows and atomically records its counts", async () => {
  const now = "2026-12-07T02:00:00Z";
  const expiredGroup = randomUUID().replaceAll("-", "");
  const activeGroup = randomUUID().replaceAll("-", "");
  await db.query("insert into public.family_groups (id, kind, name, expires_at) values ($1, 'team', 'Zespół', $3), ($2, 'family', null, $3::timestamptz + interval '1 day')", [expiredGroup, activeGroup, now]);
  await db.query("insert into public.family_members (group_id, attempt, code) values ($1, $2, 'fixture-code')", [expiredGroup, randomUUID()]);
  await db.query("insert into public.write_budgets (scope, key, window_start, hits) values ('results', 'old', $1::timestamptz - interval '25 hours', 1), ('results', 'recent', $1, 1)", [now]);
  await db.query("insert into public.newsletter_guests (email, created_at, confirmed_at) values ('expired@example.pl', $1::timestamptz - interval '8 days', null), ('confirmed@example.pl', $1::timestamptz - interval '8 days', $1)", [now]);
  const { rows } = await db.query("select * from public.admin_run_cleanup($1, 7)", [now]);
  assert.deepEqual(rows[0], { groups_removed: 1, budgets_removed: 1, guests_removed: 1 });
  assert.equal(await scalar("select not exists(select from public.family_members where group_id = $1) as value", [expiredGroup]), true);
  assert.equal(await scalar("select exists(select from public.family_groups where id = $1) as value", [activeGroup]), true);
  assert.equal(await scalar("select exists(select from public.write_budgets where key = 'recent') as value"), true);
  assert.equal(await scalar("select exists(select from public.newsletter_guests where email = 'confirmed@example.pl') as value"), true);
  await db.query("select public.admin_record_operation_job('cleanup', $1, 'failed')", ["2026-12-07T01:00:00Z"]);
  assert.equal(await scalar("select outcome as value from public.admin_operation_jobs where job = 'cleanup'"), "ok");
  assert.equal(await scalar("select guests_removed as value from public.admin_operation_jobs where job = 'cleanup'"), 1);
});

test("private tables and all operation endpoints require service privileges", async () => {
  const statements = [
    "select * from public.admin_operation_settings",
    "select * from public.admin_contribution_controls",
    "select * from public.admin_operation_audit",
    "select * from public.admin_operation_jobs",
    "select public.admin_review_court_case(null, 1, 0, 'nowe')",
    "select public.admin_set_operation_feature(null, 'court_intake', 0, true)",
    "select * from public.admin_find_operation_account(null, 'admin@dziader.si')",
    "select public.admin_set_contribution_control(null, null, 0, false)",
    "select public.admin_claim_bulletin_issue('2026-12-14')",
    "select public.admin_finish_bulletin_issue('2026-12-14', now(), 'ok', 0, 0)",
    "select public.admin_record_operation_job('cleanup', now(), 'ok')",
    "select public.admin_run_cleanup(now(), 7)",
  ];
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set role ${role}`);
    try {
      for (const statement of statements) await assert.rejects(db.query(statement), { code: "42501" });
    } finally { await db.exec("reset role"); }
  }
  await db.exec("set role service_role");
  try {
    assert.ok((await db.query("select * from public.admin_operation_audit")).rows.length);
    assert.equal((await db.query("select * from public.admin_find_operation_account(null, 'admin@dziader.si')")).rows.length, 1);
    await assert.rejects(db.exec("delete from public.admin_operation_audit"), { code: "42501" });
  } finally { await db.exec("reset role"); }
});

test("bulletin cron claims before touching recipients, and reports a partial send without retrying", async () => {
  let claim = "paused";
  let calls: [string, Record<string, unknown>][] = [];
  const admin = {
    async rpc(name: string, args: Record<string, unknown>) {
      calls.push([name, args]);
      if (name === "admin_claim_bulletin_issue") return { data: claim, error: null };
      return { data: true, error: null };
    },
  } as unknown as Parameters<typeof runWeeklyBulletin>[0];
  const send = async () => {
    calls.push(["deliver", {}]);
    return { recipients: 5, sent: 3, editions: { pl: 2, sl: 1 } };
  };
  const run = () => runWeeklyBulletin(admin, "2026-12-07", "2026-12-07T05:00:00Z", send);
  assert.equal((await run()).status, 200);
  assert.deepEqual(calls.map(([name]) => name), ["admin_claim_bulletin_issue", "admin_record_operation_job"]);
  claim = "claimed";
  calls = [];
  const response = await run();
  assert.equal(response.status, 503);
  assert.equal((await response.json()).status, "partial");
  assert.deepEqual(calls, [
    ["admin_claim_bulletin_issue", { p_week: "2026-12-07" }],
    ["deliver", {}],
    ["admin_finish_bulletin_issue", { p_week: "2026-12-07", p_started: "2026-12-07T05:00:00Z", p_outcome: "partial", p_recipients: 5, p_sent: 3 }],
  ]);
  calls = [];
  claim = "duplicate";
  assert.equal((await run()).status, 200);
  assert.equal(calls.some(([name]) => name === "deliver"), false);
});

test("operation links, forms and cron freshness stay bounded", () => {
  assert.equal(courtId("9223372036854775807"), "9223372036854775807");
  assert.equal(courtId("9223372036854775808"), undefined);
  assert.equal(operationRevision("0"), 0);
  assert.equal(operationRevision("2147483648"), undefined);
  assert.equal(operationRevision("1.0"), undefined);
  assert.equal(operationsHref(operationFilters({ status: "przyjete", before: "9" })), "/admin/operacje?status=przyjete&before=9");
  assert.equal(operationJobOverdue("cleanup", "2026-12-05T02:00:00Z", new Date("2026-12-05T13:00:00Z")), false);
  assert.equal(operationJobOverdue("cleanup", "2026-12-04T02:00:00Z", new Date("2026-12-05T13:00:00Z")), true);
  assert.equal(operationJobOverdue("bulletin", "2026-12-07T05:00:00Z", new Date("2026-12-14T05:30:00Z")), false);
  assert.equal(operationJobOverdue("bulletin", "2026-12-07T05:00:00Z", new Date("2026-12-14T06:00:00Z")), true);
  assert.equal(operationJobOverdue("bulletin", "2026-07-06T04:00:00Z", new Date("2026-07-06T05:00:00Z")), false);
});
