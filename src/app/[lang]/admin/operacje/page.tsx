import { Suspense, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import Link from "@/i18n/link";
import { getLocale } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin/access";
import { loadOperations } from "@/lib/admin/operations";
import {
  COURT_STATES, OPERATION_FEATURES, courtState, operationFeature, operationFilters, operationJobOverdue, operationNotice,
  operationsHref, type OperationFilters,
} from "@/lib/admin/operations-model";
import { TIME_ZONE } from "@/lib/calendar";
import { cx, formatDate, formatNumber } from "@/lib/typo";
import { mutateOperation, searchOperationAccount } from "./actions";
import { OPERATIONS_COPY } from "./copy";

type Data = Awaited<ReturnType<typeof loadOperations>>;
type Copy = typeof OPERATIONS_COPY[Locale];
type Query = Promise<Record<string, string | string[] | undefined>>;

const button = "btn border border-ink bg-card px-3 py-2 text-sm text-ink hover:border-red-deep hover:text-red-deep";
const headings = [
  ["sterowanie", "controls"], ["komisja", "court"], ["konta", "accounts"],
  ["zadania", "health"], ["wydania", "bulletin"], ["dziennik", "audit"],
] as const;

function stamp(locale: Locale, value: string | null) {
  return value ? formatDate(locale, value, { timeZone: TIME_ZONE, dateStyle: "medium", timeStyle: "short" }) : "—";
}

function count(locale: Locale, value: number | null) {
  return value === null ? "—" : formatNumber(locale, value);
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-6 border-t border-ink pt-5">
      <h2 id={`${id}-heading`} className="mb-4 text-3xl font-bold leading-tight">{title}</h2>
      {children}
    </section>
  );
}

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="font-sans text-sm leading-snug">
      {rows.map(([label, value]) => (
        <div key={label} className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-rule py-2">
          <dt className="text-ink-soft">{label}</dt>
          <dd className="break-all font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Fields({ id, revision }: { id?: string; revision: number }) {
  return (
    <>
      {id && <input type="hidden" name="id" value={id} />}
      <input type="hidden" name="revision" value={revision} />
    </>
  );
}

function FeatureControls({ data, locale, filters }: { data: Data; locale: Locale; filters: OperationFilters }) {
  const t = OPERATIONS_COPY[locale];
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {OPERATION_FEATURES.map((key) => {
        const setting = data.settings?.find((row) => row.key === key);
        return (
          <li key={key} className="flex flex-col items-start gap-3 border border-rule bg-card p-4">
            <h3 className="text-xl font-bold">{t[key]}</h3>
            <p className="text-sm leading-snug text-ink-soft">{t[`${key}_impact`]}</p>
            {setting ? (
              <form action={mutateOperation.bind(null, locale, filters, "feature")} className="mt-auto flex flex-wrap items-center gap-3">
                <Fields id={key} revision={setting.revision} />
                <p className={cx("font-sans text-sm font-bold", !setting.enabled && "text-red-deep")}>{setting.enabled ? t.on : t.off}</p>
                <button className={button} type="submit" name="value" value={String(!setting.enabled)}>{setting.enabled ? t.pause : t.resume}</button>
              </form>
            ) : <p>{t.unavail}</p>}
          </li>
        );
      })}
    </ul>
  );
}

function CourtQueue({ data, locale, filters }: { data: Data; locale: Locale; filters: OperationFilters }) {
  const t = OPERATIONS_COPY[locale];
  return (
    <>
      <p className="max-w-3xl text-sm text-ink-soft">{t.editorial}</p>
      <div className="my-4 flex flex-wrap items-baseline justify-between gap-3 font-sans text-sm">
        <div className="flex flex-wrap gap-3">
          {COURT_STATES.map((status) => (
            <Link key={status} href={operationsHref({ ...filters, status, before: undefined }, undefined, "#komisja")} prefetch={false}
              aria-current={status === filters.status ? "page" : undefined}
              className={status === filters.status ? "font-bold text-red-deep underline" : "link"}>
              {t.courtStatus[status]}
            </Link>
          ))}
        </div>
        <p>{t.pending} <strong>{count(locale, data.pending)}</strong></p>
      </div>
      {data.queue?.length ? (
        <ul className="divide-y divide-rule border-y border-rule">
          {data.queue.map((entry) => (
            <li key={entry.id} className="py-4">
              <p className="flex flex-wrap gap-x-4 gap-y-1 font-sans text-sm text-ink-soft">
                <strong>#{entry.id} · {t.courtStatus[entry.status]}</strong>
                <time dateTime={entry.created_at}>{stamp(locale, entry.created_at)}</time>
                {entry.reviewed_at && <span>{t.reviewed} · <time dateTime={entry.reviewed_at}>{stamp(locale, entry.reviewed_at)}</time></span>}
              </p>
              <p className="my-3 max-w-3xl whitespace-pre-wrap [overflow-wrap:anywhere]">{entry.body}</p>
              <form action={mutateOperation.bind(null, locale, filters, "court")} className="flex flex-wrap gap-2">
                <Fields id={entry.id} revision={entry.review_revision} />
                {COURT_STATES.filter((status) => status !== entry.status).map((status) => (
                  <button type="submit" name="value" value={status} key={status} className={button}>{t.decisions[status]}</button>
                ))}
              </form>
            </li>
          ))}
        </ul>
      ) : <p>{data.queue === null ? t.unavail : t.queueEmpty}</p>}
      <div className="mt-4 flex flex-wrap gap-5 font-sans text-sm">
        {filters.before && <Link prefetch={false} href={operationsHref({ ...filters, before: undefined }, undefined, "#komisja")} className="link">{t.newest}</Link>}
        {data.nextBefore && <Link prefetch={false} href={operationsHref({ ...filters, before: data.nextBefore }, undefined, "#komisja")} className="link">{t.older}</Link>}
      </div>
    </>
  );
}

function Accounts({ data, locale, filters, actorId }: { data: Data; locale: Locale; filters: OperationFilters; actorId: string }) {
  const t = OPERATIONS_COPY[locale];
  const account = data.account;
  return (
    <>
      <p className="mb-4 max-w-3xl text-sm text-ink-soft">{t.accountScope}</p>
      <form autoComplete="off" action={searchOperationAccount.bind(null, locale, filters)} className="flex max-w-xl flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 basis-52 text-sm">
          <span className="block font-sans font-semibold">{t.findLabel}</span>
          <input required name="query" maxLength={254} spellCheck={false} className="mt-1 w-full border border-ink bg-card px-2 py-2 font-sans" />
        </label>
        <button type="submit" className={button}>{t.find}</button>
      </form>
      {account ? (
        <article className="mt-4 max-w-xl border border-rule bg-card p-4">
          <h3 className="break-all text-xl font-bold">{account.email ?? account.id}</h3>
          {account.email && <p className="break-all font-mono text-xs text-ink-soft">{account.id}</p>}
          <p className="mt-2 font-sans text-sm">{t.registered} · {stamp(locale, account.created_at)}</p>
          <p className="mt-1 font-sans text-sm">{account.confirmed ? t.confirmed : t.unconfirmed}</p>
          <p className="mt-3 font-sans text-sm font-bold">{account.restricted ? t.restricted : t.open}</p>
          {account.protected || account.id === actorId ? <p className="mt-2 text-sm">{t.accountProtected}</p> : (
            <form action={mutateOperation.bind(null, locale, filters, "account")} className="mt-4 flex flex-wrap items-center gap-3">
              <Fields revision={account.revision} />
              <label className="flex items-center gap-2 font-sans text-sm">
                <input required type="checkbox" name="confirm" value="yes" className="size-4 accent-red" />
                {t.confirmChange}
              </label>
              <button type="submit" name="value" value={String(!account.restricted)} className={button}>{account.restricted ? t.restore : t.restrict}</button>
            </form>
          )}
        </article>
      ) : filters.account && <p className="mt-4">{account === null ? t.unavail : t.accountMissing}</p>}
    </>
  );
}

function JobHealth({ data, job, locale, now }: { data: Data; job: "cleanup" | "bulletin"; locale: Locale; now: Date }) {
  const t = OPERATIONS_COPY[locale];
  const run = data.jobs?.find((row) => row.job === job);
  const paused = job === "bulletin" && data.settings?.find((row) => row.key === "weekly_bulletin")?.enabled === false;
  const overdue = !paused && data.jobs !== null && operationJobOverdue(job, run?.started_at ?? null, now);
  return (
    <div className="border border-rule bg-card p-4">
      <h3 className="text-xl font-bold">{job === "cleanup" ? t.cleanup : t.weekly_bulletin}</h3>
      <p className="mb-2 text-sm text-ink-soft">{job === "cleanup" ? t.cleanupSchedule : t.bulletinSchedule}</p>
      {overdue && <p className="my-2 font-sans text-sm font-semibold text-red-deep">{t.jobLate}</p>}
      {run ? (
        <Facts rows={[
          [t.jobStatus[run.outcome], stamp(locale, run.started_at)],
          [t.finished, stamp(locale, run.finished_at)],
          ...(job === "cleanup" && run.outcome === "ok" ? [
            [t.groups, count(locale, run.groups_removed)],
            [t.budgets, count(locale, run.budgets_removed)],
            [t.guests, count(locale, run.guests_removed)],
          ] as [string, string][] : []),
        ]} />
      ) : !overdue && <p className="text-sm">{data.jobs === null ? t.unavail : t.jobNever}</p>}
    </div>
  );
}

function OperationsHealth({ data, locale, now }: { data: Data; locale: Locale; now: Date }) {
  const t = OPERATIONS_COPY[locale];
  const noWriteData = data.writes.problems.some((problem) => problem.startsWith("database:"));
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="border border-rule bg-card p-4">
        <h3 className="text-xl font-bold">{t.writeCheck}</h3>
        <p className={cx("mt-1 font-sans text-sm font-semibold", data.writes.status === "broken" && "text-red-deep")}>{t.writeStatus[data.writes.status]}</p>
        <Facts rows={[
          [t.censusAttempts, count(locale, noWriteData ? null : data.writes.attempts.results ?? 0)],
          [t.censusRows, count(locale, noWriteData ? null : data.writes.results)],
          [t.lastResult, stamp(locale, data.writes.lastResult)],
          [t.checked, stamp(locale, data.writes.checkedAt)],
        ]} />
      </div>
      <div className="border border-rule bg-card p-4">
        <h3 className="text-xl font-bold">{t.newsletterWrites}</h3>
        <Facts rows={[
          [t.guestRequests, count(locale, data.newsletter.guestRequests)],
          [t.guestConfirms, count(locale, data.newsletter.guestConfirms)],
          [t.memberOptIns, count(locale, data.newsletter.memberOptIns)],
          [t.cronConfigured, data.newsletter.cronConfigured ? t.configured : t.missing],
          [t.emailConfigured, data.newsletter.emailConfigured ? t.configured : t.missing],
        ]} />
      </div>
      <JobHealth data={data} job="cleanup" locale={locale} now={now} />
      <JobHealth data={data} job="bulletin" locale={locale} now={now} />
    </div>
  );
}

function BulletinIssues({ data, locale }: { data: Data; locale: Locale }) {
  const t = OPERATIONS_COPY[locale];
  if (!data.issues?.length) return <p>{data.issues === null ? t.unavail : t.issueEmpty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-y border-rule text-left font-sans text-sm">
        <thead className="border-b border-rule text-ink-soft">
          <tr>{[t.issueDate, t.delivery, t.claimedAt, t.finished, t.recipients, t.sent].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {data.issues.map((row) => {
            const state = row.run_state === "ok" && !row.recipients ? "empty"
              : row.run_state ?? (row.recipients > 0 ? "legacy" : "legacyUncertain");
            const countsKnown = state !== "running" && state !== "legacyUncertain" && (state !== "failed" || row.recipients > 0);
            return (
              <tr key={row.week}>
                <th scope="row" className="p-2 whitespace-nowrap">{formatDate(locale, row.week)}</th>
                <td className="p-2">{t.issueStatus[state]}</td>
                <td className="p-2 whitespace-nowrap">{stamp(locale, row.created_at)}</td>
                <td className="p-2 whitespace-nowrap">{stamp(locale, row.finished_at)}</td>
                <td className="p-2">{count(locale, countsKnown ? row.recipients : null)}</td>
                <td className="p-2">{count(locale, countsKnown ? row.sent : null)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function auditValue(t: Copy, kind: NonNullable<Data["audit"]>[number]["kind"], state: string) {
  if (kind === "court_review") {
    const status = courtState(state);
    return status ? t.courtStatus[status] : "—";
  }
  if (kind === "feature") return state === "true" ? t.on : t.off;
  return state === "true" ? t.restricted : t.open;
}

function AuditLog({ data, locale }: { data: Data; locale: Locale }) {
  const t = OPERATIONS_COPY[locale];
  if (!data.audit?.length) return <p>{data.audit === null ? t.unavail : t.auditEmpty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-y border-rule text-left font-sans text-sm">
        <thead className="border-b border-rule text-ink-soft">
          <tr>{[t.auditWhen, t.auditChange, t.auditActor].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {data.audit.map((row) => {
            const feature = row.kind === "feature" ? operationFeature(row.target) : undefined;
            return (
              <tr key={row.id}>
                <td className="p-2 whitespace-nowrap">{stamp(locale, row.occurred_at)}</td>
                <td className="p-2">
                  <span className="block font-semibold">{t.auditKind[row.kind]} · {feature ? t[feature] : row.target}</span>
                  {auditValue(t, row.kind, row.before_state)} → {auditValue(t, row.kind, row.after_state)}
                </td>
                <td className="p-2 font-mono text-xs">{row.actor_id}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

async function OperationsContent({ locale, searchParams }: { locale: Locale; searchParams: Query }) {
  const { user, admin } = await requireAdmin(locale);
  const params = await searchParams;
  const filters = operationFilters(params);
  const notice = operationNotice(params.notice);
  const now = new Date();
  const data = await loadOperations(admin, filters, now);
  const t = OPERATIONS_COPY[locale];

  return (
    <main id="tresc" className="wrap space-y-9 pb-20 pt-10 md:pt-14">
      <header>
        <h1 className="text-[clamp(2.5rem,6vw,4.5rem)] font-bold leading-none tracking-tight">{t.title}</h1>
        <nav className="mt-5 flex flex-wrap gap-x-5 gap-y-2 font-sans text-sm" aria-label={t.jump}>
          {headings.map(([id, title]) => <a key={id} href={`#${id}`} className="link">{t[title]}</a>)}
        </nav>
        {notice && <p id="operation-result" role="status" className="mt-5 scroll-mt-6 border border-ink bg-card p-3 font-sans text-sm font-semibold">{t.notices[notice]}</p>}
      </header>
      <Section id="sterowanie" title={t.controls}><FeatureControls data={data} locale={locale} filters={filters} /></Section>
      <Section id="komisja" title={t.court}><CourtQueue data={data} locale={locale} filters={filters} /></Section>
      <Section id="konta" title={t.accounts}><Accounts data={data} locale={locale} filters={filters} actorId={user.id} /></Section>
      <Section id="zadania" title={t.health}><OperationsHealth data={data} locale={locale} now={now} /></Section>
      <Section id="wydania" title={t.bulletin}><BulletinIssues data={data} locale={locale} /></Section>
      <Section id="dziennik" title={t.audit}><AuditLog data={data} locale={locale} /></Section>
    </main>
  );
}

export default async function OperationsPage({ searchParams }: { searchParams: Query }) {
  const locale = await getLocale();
  return (
    <Suspense fallback={<p role="status" className="wrap py-12 font-sans text-sm text-ink-soft">{OPERATIONS_COPY[locale].loading}</p>}>
      <OperationsContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
