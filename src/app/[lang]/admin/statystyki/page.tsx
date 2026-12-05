import { Suspense } from "react";
import { caseKey, getCases, getVerdicts } from "@/content/cases";
import { getDictionary } from "@/content/dictionary";
import { getRegions, regionFullName } from "@/content/regions";
import { DICTIONARY_SLUGS } from "@/content/sl/slugs/dictionary";
import { getSpecies } from "@/content/species";
import { LOCALE_INFO, type Locale } from "@/i18n/config";
import Link from "@/i18n/link";
import { localizePath } from "@/i18n/routes";
import { getLocale } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin/access";
import { STATISTICS_SECTIONS, statisticsSections, type CountMap, type StatisticsReport, type StatisticsSection } from "@/lib/admin/statistics";
import { FIRST_STATISTICS_DATE, STATISTICS_PRESETS, statisticsBuckets, statisticsRange, type StatisticsQuery, type StatisticsRange } from "@/lib/admin/statistics-range";
import { getDatabaseStatistics, getUmamiStatistics } from "@/lib/admin/statistics-server";
import type { UmamiStatistics } from "@/lib/admin/statistics-umami";
import { formatDate, formatNumber } from "@/lib/typo";
import { EVENT_LABELS, STATISTICS_COPY } from "./copy";

const PATH = "/admin/statystyki";
const KNOWN_EVENTS = new Set(Object.keys(EVENT_LABELS.pl));
const PANEL = "min-w-0 border border-rule bg-card p-5 sm:p-6";
const CONTROL = "rounded-none border border-ink bg-card px-3 py-2 font-sans text-sm";

function dateSpan(locale: Locale, from: string, to: string, full = false) {
  const options = full ? undefined : { day: "numeric", month: "short" } as const;
  const start = formatDate(locale, from, options);
  return from === to ? start : `${start} – ${formatDate(locale, to, options)}`;
}

function RangeControl({ locale, range }: { locale: Locale; range: StatisticsRange }) {
  const t = STATISTICS_COPY[locale];
  return (
    <div className="space-y-3 border-y border-rule py-4 font-sans text-sm">
      <form method="get" action={localizePath(PATH, locale)}>
        <fieldset className="space-y-3">
          <legend className="font-bold">{t.range}</legend>
          <div className="flex flex-wrap gap-2">
            {STATISTICS_PRESETS.map((days) => (
              <Link
                key={days}
                href={`${PATH}?days=${days}`}
                prefetch={false}
                aria-current={range.preset === days ? "true" : undefined}
                className={`${CONTROL} hover:border-red-deep hover:text-red-deep aria-[current=true]:bg-ink aria-[current=true]:text-paper`}
              >
                {t.days(days)}
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1">
              <span>{t.from}</span>
              <input key={range.from} type="date" name="from" min={FIRST_STATISTICS_DATE} max={range.today} defaultValue={range.from} required className={CONTROL} />
            </label>
            <label className="grid gap-1">
              <span>{t.to}</span>
              <input key={range.to} type="date" name="to" min={FIRST_STATISTICS_DATE} max={range.today} defaultValue={range.to} required className={CONTROL} />
            </label>
            <button type="submit" className="btn border border-ink bg-ink px-4 py-2 text-sm text-paper hover:bg-red-deep">{t.apply}</button>
          </div>
        </fieldset>
      </form>
      {range.invalid && <p role="status" className="font-medium text-red-deep">{t.invalid}</p>}
      <p className="text-ink-soft">
        <strong className="text-ink">{dateSpan(locale, range.from, range.to, true)}</strong>
        {" · "}{t.dates}
      </p>
    </div>
  );
}

function Metrics({ locale, values }: { locale: Locale; values: [string, number | null][] }) {
  const t = STATISTICS_COPY[locale];
  const numbers = new Intl.NumberFormat(LOCALE_INFO[locale].intl, { maximumFractionDigits: 1 });
  return (
    <dl className="grid grid-cols-2 gap-4 font-sans xl:grid-cols-3">
      {values.map(([label, value]) => (
        <div key={label} className="flex min-w-0 flex-col-reverse justify-end border-t border-rule pt-2">
          <dt className="text-sm leading-snug text-ink-soft">{label}</dt>
          <dd className={`mb-1 font-semibold tabular-nums ${value === null ? "text-sm" : "text-2xl"}`}>
            {value === null ? t.noAverage : numbers.format(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Breakdown({ title, counts, locale, labels }: {
  title: string;
  counts: CountMap;
  locale: Locale;
  labels: (key: string) => string;
}) {
  const entries = Object.entries(counts).sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
  return (
    <div>
      <h3 className="mb-1 font-sans text-sm font-bold">{title}</h3>
      {entries.length === 0 ? <p className="font-sans text-sm text-ink-soft">{STATISTICS_COPY[locale].empty}</p> : (
        <dl className="font-sans text-sm">
          {entries.map(([key, count]) => (
            <div key={key} className="flex justify-between gap-3 border-b border-rule/70 py-1.5">
              <dt className="min-w-0 wrap-break-word">{labels(key)}</dt>
              <dd className="shrink-0 font-medium tabular-nums">{formatNumber(locale, count)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function breakdownLabels(locale: Locale): Record<string, (key: string) => string> {
  const t = STATISTICS_COPY[locale];
  const species = new Map<string, string>(getSpecies(locale).map((item) => [item.key, item.name]));
  const regions = getRegions(locale);
  const choices = new Map<string, string>(getVerdicts(locale).map((item) => [item.key, item.label]));
  const cases = new Map(getCases(locale).map((item) => [caseKey(item), item.title]));
  const dictionary = new Map(getDictionary(locale).map((item) => [item.slug, item.headword]));
  const lookup = (labels: Record<string, string>, key: string) => Object.hasOwn(labels, key) ? labels[key] : key;
  return {
    modes: (key) => lookup(t.modes, key),
    species: (key) => species.get(key) ?? key,
    regions: (key) => Object.hasOwn(regions, key) ? regionFullName(key, locale) : key,
    choices: (key) => choices.get(key) ?? key,
    cases: (key) => cases.get(key) ?? key,
    statuses: (key) => lookup(t.statuses, key),
    actions: (key) => lookup(t.actions, key),
    kinds: (key) => lookup(t.kinds, key),
    editions: (key) => lookup(t.editions, key),
    nominees: (key) => {
      const [year, slug] = key.split("/");
      const localSlug = locale === "sl" ? lookup(DICTIONARY_SLUGS, slug) : slug;
      return `${dictionary.get(localSlug) ?? slug} (${year})`;
    },
  };
}

function DatabaseSection({ name, data, locale, labels }: {
  name: StatisticsSection;
  data: StatisticsReport[StatisticsSection];
  locale: Locale;
  labels: ReturnType<typeof breakdownLabels>;
}) {
  const t = STATISTICS_COPY[locale];
  const copy = t.sections[name];
  const metricLabels: Record<string, string> = copy.metrics;
  const heading = `stats-${name}`;
  return (
    <section className={`${PANEL} space-y-4`} aria-labelledby={heading}>
      <div>
        <h2 id={heading} className="text-2xl font-bold leading-tight">{copy.title}</h2>
        {copy.description && <p className="mt-1 font-sans text-sm text-ink-soft">{copy.description}</p>}
      </div>
      {data ? (
        <>
          {Object.keys(data.metrics).length > 0 && (
            <Metrics locale={locale} values={Object.entries(data.metrics).map(([key, value]) => [metricLabels[key], value])} />
          )}
          {Object.entries(data.breakdowns).map(([kind, counts]) => (
            <Breakdown
              key={kind}
              title={(copy.breakdowns as Record<string, string>)[kind]}
              counts={counts}
              locale={locale}
              labels={labels[kind] ?? ((key) => key)}
            />
          ))}
        </>
      ) : <p className="font-sans text-sm text-ink-soft">{t.unavailable}</p>}
    </section>
  );
}

function Trends({ sections, range, locale }: { sections: StatisticsReport; range: StatisticsRange; locale: Locale }) {
  const t = STATISTICS_COPY[locale];
  const buckets = statisticsBuckets(range);
  const series = statisticsSections.filter((name) => STATISTICS_SECTIONS[name].trend).map((name) => {
    const daily = sections[name]?.daily;
    return {
      name: t.series[name as keyof typeof t.series],
      values: daily ? buckets.map((bucket) => bucket.days.reduce((sum, day) => sum + (daily[day] ?? 0), 0)) : null,
    };
  });
  if (series.every(({ values }) => values === null)) return null;

  return (
    <section className={PANEL} aria-labelledby="stats-trends">
      <h2 id="stats-trends" className="text-2xl font-bold">{t.trends}</h2>
      <p className="mt-1 font-sans text-sm text-ink-soft">{t.trendNote}</p>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
        {series.map(({ name, values }) => {
          const maximum = Math.max(1, ...(values ?? []));
          return (
            <figure key={name} className="flex flex-col justify-end gap-1.5 font-sans text-sm">
              <figcaption className="font-medium">{name}</figcaption>
              {values ? (
                <div className="flex h-14 items-end gap-px border-b border-rule" aria-hidden="true">
                  {values.map((value, index) => (
                    <span
                      key={buckets[index].from}
                      className="flex-1 bg-red-deep"
                      style={{ height: `${value / maximum * 100}%` }}
                    />
                  ))}
                </div>
              ) : <p className="flex h-14 items-center border-b border-rule text-ink-soft">{t.unavailable}</p>}
            </figure>
          );
        })}
      </div>
      <details className="mt-4 font-sans text-sm">
        <summary className="w-fit cursor-pointer font-semibold text-red-deep">{t.trendValues}</summary>
        <div className="mt-3 overflow-x-auto focus-visible:outline focus-visible:outline-red-deep" role="region" aria-label={t.trendValues} tabIndex={0}>
          <table className="w-full border-collapse text-right tabular-nums">
            <thead>
              <tr className="border-b border-ink align-bottom">
                <th scope="col" className="p-2 text-left">{t.period}</th>
                {series.map(({ name }) => <th key={name} scope="col" className="p-2">{name}</th>)}
              </tr>
            </thead>
            <tbody>
              {buckets.map(({ from, to }, index) => (
                <tr key={from} className="border-b border-rule">
                  <th scope="row" className="whitespace-nowrap p-2 text-left font-medium">{dateSpan(locale, from, to)}</th>
                  {series.map(({ name, values }) => (
                    <td key={name} className="p-2">{values ? formatNumber(locale, values[index]) : <span aria-label={t.unavailable}>—</span>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function Traffic({ result, locale }: { result: UmamiStatistics; locale: Locale }) {
  const t = STATISTICS_COPY[locale].traffic;
  const labels: Record<string, string> = EVENT_LABELS[locale];
  return (
    <section className={`${PANEL} space-y-4`} aria-labelledby="stats-traffic">
      <div>
        <h2 id="stats-traffic" className="text-2xl font-bold">{t.title}</h2>
        <p className="mt-1 font-sans text-sm text-ink-soft">{t.description}</p>
      </div>
      {result.status === "ready" ? (
        <>
          {result.traffic ? <Metrics locale={locale} values={[
            [t.pageviews, result.traffic.pageviews], [t.visitors, result.traffic.visitors], [t.visits, result.traffic.visits],
          ]} /> : <p className="font-sans text-sm text-ink-soft">{t.unavailable}</p>}
          {result.events === null ? <p className="font-sans text-sm text-ink-soft">{t.events} · {t.unavailable}</p>
            : Object.keys(result.events).length === 0 ? <p className="font-sans text-sm text-ink-soft">{t.noEvents}</p>
              : <Breakdown title={t.events} locale={locale} counts={Object.fromEntries(
                Object.entries(result.events).sort((a, b) => b[1] - a[1]).slice(0, 6),
              )} labels={(key) => labels[key]} />}
        </>
      ) : <p className="font-sans text-sm text-ink-soft">{t[result.status]}</p>}
    </section>
  );
}

async function StatisticsContent({ locale, searchParams }: { locale: Locale; searchParams: Promise<StatisticsQuery> }) {
  const { admin } = await requireAdmin(locale);
  const range = statisticsRange(await searchParams);
  const [database, umami] = await Promise.all([
    getDatabaseStatistics(admin, range),
    getUmamiStatistics(range, KNOWN_EVENTS),
  ]);
  const t = STATISTICS_COPY[locale];
  const labels = breakdownLabels(locale);

  return (
    <div className="space-y-5">
      <RangeControl range={range} locale={locale} />
      {database.status === "ready" && (
        <a
          href={localizePath(`${PATH}/csv?${new URLSearchParams({ from: range.from, to: range.to })}`, locale)}
          className="link inline-block py-1 font-sans text-sm"
        >
          {t.csv}
        </a>
      )}
      {database.status === "ready" ? <Trends sections={database.sections} range={range} locale={locale} /> : (
        <p className={`${PANEL} font-sans text-sm text-ink-soft`}>
          {database.status === "migration" ? t.missingMigration : t.unavailable}
        </p>
      )}
      <Traffic result={umami} locale={locale} />
      {database.status === "ready" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {statisticsSections.map((name) => (
            <DatabaseSection key={name} name={name} data={database.sections[name]} locale={locale} labels={labels} />
          ))}
        </div>
      )}
    </div>
  );
}

export default async function StatisticsPage({ searchParams }: { searchParams: Promise<StatisticsQuery> }) {
  const locale = await getLocale();
  const t = STATISTICS_COPY[locale];
  return (
    <main id="tresc" className="wrap space-y-6 pb-20 pt-10 md:pt-14">
      <header className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-[clamp(2.5rem,6vw,4.5rem)] font-bold leading-none tracking-tight">{t.title}</h1>
        <Link href="/admin/operacje" prefetch={false} className="link font-sans text-sm">{t.operations}</Link>
      </header>
      <Suspense fallback={<p role="status" className="font-sans text-sm text-ink-soft">{t.loading}</p>}>
        <StatisticsContent locale={locale} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
