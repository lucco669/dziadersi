import assert from "node:assert/strict";
import { test } from "node:test";
import { switchPath } from "../src/i18n/routes";
import { parseStatistics, readStatistics, statisticsSections } from "../src/lib/admin/statistics";
import { statisticsCsv } from "../src/lib/admin/statistics-csv";
import { statisticsBuckets, statisticsRange } from "../src/lib/admin/statistics-range";
import { readUmami } from "../src/lib/admin/statistics-umami";
import { databaseFixture } from "./database-fixture";

const NOW = new Date("2026-12-05T12:00:00Z");
const range = statisticsRange({ from: "2026-03-29", to: "2026-03-29" }, NOW);

test("the admin CSV has a Polish URL and no Slovenian counterpart", () => {
  const path = "/admin/statystyki/csv";
  assert.equal(switchPath(path, "pl"), path);
  assert.equal(switchPath(`${path}?days=7`, "sl"), "/sl");
});

test("admin statistics ranges use inclusive Warsaw dates and bounded day buckets", () => {
  const defaultRange = statisticsRange({}, NOW);
  assert.equal(defaultRange.from, "2026-11-06");
  assert.equal(defaultRange.to, "2026-12-05");
  assert.equal(defaultRange.endAt, NOW.getTime());
  assert.equal(statisticsRange({}, new Date("2026-12-05T23:10:00Z")).to, "2026-12-06");
  const quarter = statisticsRange({ days: "90" }, NOW);
  assert.equal(quarter.length, 90);
  assert.equal(statisticsBuckets(quarter).length, 13);
  assert.equal(statisticsBuckets(quarter).at(-1)?.days.length, 6);
  assert.deepEqual(statisticsBuckets(range).map((bucket) => bucket.days), [["2026-03-29"]]);
  assert.equal(new Date(range.startAt).toISOString(), "2026-03-28T23:00:00.000Z");
  assert.equal(new Date(range.endAt).toISOString(), "2026-03-29T21:59:59.999Z");
  const fall = statisticsRange({ from: "2026-10-25", to: "2026-10-25" }, NOW);
  assert.equal((fall.endAt - fall.startAt + 1) / 3_600_000, 25);

  for (const invalid of [
    { days: ["7", "30"] }, { days: "365" }, { from: "2026-02-30", to: "2026-03-01" },
    { from: "2026-01-01", to: "2026-04-01" }, { from: "2026-12-05", to: "2026-12-06" },
    { from: "2026-12-05" }, { from: "2026-12-05", to: "2026-12-01" },
  ]) {
    assert.equal(statisticsRange(invalid, NOW).invalid, true);
    assert.equal(statisticsRange(invalid, NOW).length, 30);
  }
});

test("admin statistics RPC aggregates retained data with no REST row cap and tolerates missing sources", async () => {
  const db = await databaseFixture({ all: true });
  try {
    await db.exec(`
      insert into auth.users (id, email, created_at) values
        ('00000000-0000-0000-0000-000000000001', 'private@example.test', '2026-03-28 23:00:00+00'),
        ('00000000-0000-0000-0000-000000000002', null, '2026-03-29 22:00:00+00');

      insert into public.results (code, version, score, answers, created_at, species, region, proxy, retake)
        select '2000000001', 2, 60, '{1}', '2026-03-28 23:00:00+00', '{grill}', 'MZ', false, false
        from generate_series(1, 1100);
      insert into public.results (code, version, score, answers, created_at, species, proxy, retake) values
        ('1000000000', 1, 90, '{1}', '2026-03-28 23:00:00+00', '{}', false, false),
        ('2000000002', 2, 70, '{1}', '2026-03-29 21:59:59.99+00', '{grill,parking}', true, true),
        ('3000000001', 3, 80, '{1}', '2026-03-29 21:59:59.99+00', '{parking}', false, false),
        ('2000000003', 2, 40, '{1}', '2026-03-28 22:59:59.99+00', '{}', false, false),
        ('2000000004', 2, 50, '{1}', '2026-03-29 22:00:00+00', '{}', false, false);

      insert into public.verdicts (case_slug, verdict, user_id, created_at) values
        ('test-case', 'tak', '00000000-0000-0000-0000-000000000001', '2026-03-28 23:00:00+00'),
        ('test-case', 'nie', null, '2026-03-29 22:00:00+00');
      insert into public.case_submissions (user_id, body, status, created_at) values
        ('00000000-0000-0000-0000-000000000001', 'This private submission body stays in Postgres.', 'przyjete', '2026-03-28 23:00:00+00'),
        ('00000000-0000-0000-0000-000000000002', 'This private submission body stays in Postgres.', 'nowe', '2026-03-29 22:00:00+00');
      insert into public.sightings (user_id, species, region, observed_on) values
        ('00000000-0000-0000-0000-000000000001', 'grill', 'MZ', '2026-03-29'),
        ('00000000-0000-0000-0000-000000000001', 'parking', null, '2026-03-29');
      insert into public.tallies (day, kind, n) values
        ('2026-03-29', 'klakson', 9000), ('2026-03-30', 'klakson', 88);
      insert into public.saved_items (user_id, kind, code, saved_at) values
        ('00000000-0000-0000-0000-000000000001', 'bingo', 'private-bookmark', '2026-03-28 23:00:00+00');
      insert into public.saved_results (user_id, code, saved_at) values
        ('00000000-0000-0000-0000-000000000001', 'private-result', '2026-03-29 22:00:00+00');
      insert into public.family_groups (id, kind, name, created_at, expires_at) values
        ('00000000000000000000000000000001', 'family', null, '2026-03-28 23:00:00+00', now() - interval '1 day'),
        ('00000000000000000000000000000002', 'team', 'Private team name', '2026-03-29 22:00:00+00', now() + interval '1 day');
      insert into public.family_members (group_id, attempt, code, joined_at) values
        ('00000000000000000000000000000001', '00000000-0000-0000-0000-000000000003', 'private-result', '2026-03-28 23:00:00+00'),
        ('00000000000000000000000000000002', '00000000-0000-0000-0000-000000000004', 'private-result', '2026-03-29 22:00:00+00');
      insert into public.word_votes (year, phrase, browser_key, created_at) values
        (2026, 'zrobmy-calla', '00000000-0000-0000-0000-000000000005', '2026-03-28 23:00:00+00');
      insert into public.calendar_pages (user_id, day) values
        ('00000000-0000-0000-0000-000000000001', '2026-03-29');
      update public.profiles set newsletter = true, newsletter_at = '2026-03-28 23:00:00+00'
        where id = '00000000-0000-0000-0000-000000000001';
      insert into public.newsletter_guests (email, edition, created_at, confirmed_at) values
        ('guest@example.test', 'sl', '2026-03-28 22:00:00+00', '2026-03-28 23:00:00+00'),
        ('pending@example.test', 'pl', '2026-03-28 23:00:00+00', null);
      insert into public.bulletin_issues (week, recipients, sent) values ('2026-03-23', 12, 10), ('2026-03-30', 15, 15);
    `);

    const snapshot = (from = range.from, to = range.to) =>
      db.query<{ data: unknown }>("select public.admin_statistics($1, $2) as data", [from, to]);
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await assert.rejects(() => snapshot(), /permission denied/);
      await db.exec("reset role");
    }

    await db.exec("set role service_role");
    const { rows } = await snapshot();
    const raw = JSON.stringify(rows[0].data);
    assert.doesNotMatch(raw, /private|@example|00000000-0000/);
    const report = parseStatistics(rows[0].data);
    assert.equal(report.status, "ready");
    if (report.status !== "ready") return;
    const sections = report.sections;
    for (const source of statisticsSections) assert.ok(sections[source], source);
    assert.deepEqual(sections.accounts?.metrics, { current: 2, registered: 1 });
    assert.deepEqual(sections.accounts?.daily, { "2026-03-29": 1 });
    assert.deepEqual(sections.results?.metrics, { recorded: 1103, lifetime: 1105, average: 60.1, retakes: 1, hybrids: 1 });
    assert.deepEqual(sections.results?.breakdowns.modes, { self: 1100, proxy: 1, table: 1, legacy: 1 });
    assert.deepEqual(sections.results?.breakdowns.species, { grill: 1101, parking: 2 });
    assert.deepEqual(sections.verdicts?.metrics, { lifetime: 2, votes: 1, linkedVotes: 1 });
    assert.deepEqual(sections.submissions?.metrics, { received: 1, pending: 1 });
    assert.deepEqual(sections.submissions?.breakdowns.statuses, { przyjete: 1 });
    assert.deepEqual(sections.sightings?.metrics, { reported: 2, observers: 1 });
    assert.deepEqual(sections.tallies?.breakdowns.actions, { klakson: 9000 });
    assert.deepEqual(sections.savedItems?.metrics, { current: 1, added: 1 });
    assert.deepEqual(sections.savedResults?.metrics, { current: 1, added: 0 });
    assert.deepEqual(sections.groups?.metrics, { activeFamilies: 0, activeTeams: 1, activeMembers: 1, createdFamilies: 1, createdTeams: 0, joins: 1 });
    assert.deepEqual(sections.words?.breakdowns.nominees, { "2026/zrobmy-calla": 1 });
    assert.deepEqual(sections.calendar?.metrics, { pages: 1, readers: 1 });
    assert.deepEqual(sections.profileNewsletter?.metrics, { active: 1, optedIn: 1 });
    assert.deepEqual(sections.guestNewsletter?.metrics, { confirmed: 1, pending: 1, signedUp: 1, confirmedInRange: 1 });
    assert.deepEqual(sections.guestNewsletter?.breakdowns.editions, { sl: 1 });
    assert.deepEqual(sections.issues?.metrics, { issues: 0, recipients: 0, sent: 0 });

    const other = parseStatistics((await snapshot("2026-03-23", "2026-03-28")).rows[0].data);
    assert.equal(other.status, "ready");
    if (other.status === "ready") assert.deepEqual(other.sections.issues?.metrics, { issues: 1, recipients: 12, sent: 10 });
    await assert.rejects(() => snapshot("2026-01-01", "2026-04-01"), /Invalid statistics range/);
    await assert.rejects(() => snapshot("2099-12-01", "2099-12-01"), /Invalid statistics range/);
    await db.exec("reset role; alter table public.newsletter_guests rename to fixture_missing_guests; set role service_role");
    const partial = parseStatistics((await snapshot()).rows[0].data);
    assert.equal(partial.status, "ready");
    if (partial.status === "ready") {
      assert.equal(partial.sections.guestNewsletter, null);
      assert.deepEqual(partial.sections.accounts?.metrics, { current: 2, registered: 1 });
    }
  } finally {
    await db.close();
  }
});

test("the statistics adapter and export distinguish absent, invalid, empty and zero", async () => {
  assert.deepEqual(await readStatistics(async () => ({ data: null, error: { code: "PGRST202" } })), { status: "migration" });
  assert.deepEqual(await readStatistics(async () => { throw new Error("offline"); }), { status: "unavailable" });
  assert.deepEqual(parseStatistics({ version: 2 }), { status: "unavailable" });
  const emptyResults = { lifetime: 0, recorded: 0, average: null, retakes: 0, hybrids: 0, modes: {}, species: {}, regions: {}, daily: {} };
  const parsed = parseStatistics({ version: 1, results: emptyResults, accounts: { current: 2, registered: 0 }, tallies: { actions: { '=1+"2"': 1 } } });
  assert.equal(parsed.status, "ready");
  if (parsed.status !== "ready") return;
  assert.equal(parsed.sections.accounts, null);
  assert.equal(parsed.sections.results?.metrics.average, null);
  const csv = statisticsCsv(parsed.sections, range);
  assert.match(csv, /"results","average","","period","2026-03-29","2026-03-29","","empty"/);
  assert.match(csv, /"results","daily","","period","2026-03-29","2026-03-29","0","ready"/);
  assert.match(csv, /"results","lifetime","","lifetime","","","0","ready"/);
  assert.match(csv, /"accounts","","","","2026-03-29","2026-03-29","","unavailable"/);
  assert.ok(csv.includes(`"'=1+""2"""`));
});

const umamiConfig = {
  apiUrl: "https://umami.example.test/api/",
  apiKey: "fixture-credential",
  websiteId: "df10af75-9e0d-4048-b00a-b79af05ef187",
};
const recognized = new Set(["Test ukończony"]);

test("Umami reads only bounded aggregate API requests and filters tracked event names", async () => {
  const calls: string[] = [];
  const mock: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    calls.push(url.pathname);
    assert.equal(url.origin, "https://umami.example.test");
    assert.equal(init?.cache, "no-store");
    assert.equal(init?.redirect, "error");
    assert.equal(new Headers(init?.headers).get("authorization"), "Bearer fixture-credential");
    assert.equal(url.searchParams.get("startAt"), String(range.startAt));
    assert.equal(url.searchParams.get("endAt"), String(range.endAt));
    assert.equal(url.searchParams.get("timezone"), "Europe/Warsaw");
    if (url.pathname.endsWith("/stats")) {
      assert.equal(url.searchParams.get("eventType"), "1");
      return Response.json({ pageviews: 0, visitors: 2, visits: 3, comparison: { visits: 7 } });
    }
    assert.equal(url.searchParams.get("type"), "event");
    assert.equal(url.searchParams.get("limit"), "25");
    return Response.json([{ x: "Test ukończony", y: 1 }, { x: "private-name", y: 9 }, { x: null, y: 2 }]);
  };
  assert.deepEqual(await readUmami(umamiConfig, range, recognized, mock), {
    status: "ready", traffic: { pageviews: 0, visitors: 2, visits: 3 }, events: { "Test ukończony": 1 },
  });
  assert.deepEqual(calls, [
    `/api/websites/${umamiConfig.websiteId}/stats`, `/api/websites/${umamiConfig.websiteId}/metrics`,
  ]);
});

test("Umami handles an older API and partial outages independently", async () => {
  const mock: typeof fetch = async (input) => String(input).includes("/stats?")
    ? Response.json({ pageviews: { value: 7 }, visitors: { value: 2 }, visits: { value: 3 } })
    : new Response(null, { status: 503 });
  assert.deepEqual(await readUmami(umamiConfig, range, recognized, mock), {
    status: "ready", traffic: { pageviews: 7, visitors: 2, visits: 3 }, events: null,
  });
  assert.deepEqual(await readUmami({}, range, recognized, mock), { status: "unconfigured" });
  assert.deepEqual(await readUmami(umamiConfig, range, recognized, async () => Response.json("bad response")), { status: "unavailable" });
  assert.deepEqual(await readUmami(umamiConfig, range, recognized, async () => { throw new Error("offline"); }), { status: "unavailable" });
});
