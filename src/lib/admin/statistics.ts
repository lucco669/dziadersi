export const STATISTICS_SECTIONS = {
  accounts: { metrics: ["current", "registered"], breakdowns: [], trend: true },
  results: { metrics: ["lifetime", "recorded", "average", "retakes", "hybrids"], breakdowns: ["modes", "species", "regions"], trend: true },
  verdicts: { metrics: ["lifetime", "votes", "linkedVotes"], breakdowns: ["choices", "cases"], trend: true },
  submissions: { metrics: ["received", "pending"], breakdowns: ["statuses"], trend: false },
  sightings: { metrics: ["reported", "observers"], breakdowns: ["species", "regions"], trend: true },
  tallies: { metrics: [], breakdowns: ["actions"], trend: false },
  savedItems: { metrics: ["current", "added"], breakdowns: ["kinds"], trend: false },
  savedResults: { metrics: ["current", "added"], breakdowns: [], trend: false },
  groups: { metrics: ["activeFamilies", "activeTeams", "activeMembers", "createdFamilies", "createdTeams", "joins"], breakdowns: [], trend: false },
  words: { metrics: ["votes"], breakdowns: ["years", "nominees"], trend: false },
  calendar: { metrics: ["pages", "readers"], breakdowns: [], trend: true },
  profileNewsletter: { metrics: ["active", "optedIn"], breakdowns: [], trend: false },
  guestNewsletter: { metrics: ["confirmed", "pending", "signedUp", "confirmedInRange"], breakdowns: ["editions"], trend: false },
  issues: { metrics: ["issues", "recipients", "sent"], breakdowns: [], trend: false },
} as const;

export type StatisticsSection = keyof typeof STATISTICS_SECTIONS;
export type StatisticsCopy = {
  [K in StatisticsSection]: {
    title: string;
    description: string;
    metrics: Record<(typeof STATISTICS_SECTIONS)[K]["metrics"][number], string>;
    breakdowns: Record<(typeof STATISTICS_SECTIONS)[K]["breakdowns"][number], string>;
  };
};

export const statisticsSections = Object.keys(STATISTICS_SECTIONS) as StatisticsSection[];

export type CountMap = Record<string, number>;
type SectionData = {
  metrics: Record<string, number | null>;
  breakdowns: Record<string, CountMap>;
  daily: CountMap;
};
export type StatisticsReport = Record<StatisticsSection, SectionData | null>;
export type DatabaseStatistics =
  | { status: "ready"; sections: StatisticsReport }
  | { status: "migration" | "unavailable" };

export function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

export function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function countMap(value: unknown): CountMap | null {
  const data = asRecord(value);
  return data && Object.values(data).every(isCount) ? data as CountMap : null;
}

function parseSection(value: unknown, section: StatisticsSection): SectionData | null {
  const payload = asRecord(value);
  if (!payload) return null;
  const { metrics: metricKeys, breakdowns: breakdownKeys, trend } = STATISTICS_SECTIONS[section];
  const metrics: SectionData["metrics"] = {};
  const breakdowns: SectionData["breakdowns"] = {};

  for (const key of metricKeys) {
    const metric = payload[key];
    if (section === "results" && key === "average") {
      if (metric !== null && (typeof metric !== "number" || !Number.isFinite(metric) || metric < 0 || metric > 100)) return null;
      metrics[key] = metric;
    } else {
      if (!isCount(metric)) return null;
      metrics[key] = metric;
    }
  }
  for (const key of breakdownKeys) {
    const breakdown = countMap(payload[key]);
    if (!breakdown) return null;
    breakdowns[key] = breakdown;
  }
  const daily = trend ? countMap(payload.daily) : {};
  return daily && { metrics, breakdowns, daily };
}

export function parseStatistics(value: unknown): DatabaseStatistics {
  const data = asRecord(value);
  if (data?.version !== 1) return { status: "unavailable" };
  const sections = Object.fromEntries(statisticsSections.map((section) => [section, parseSection(data[section], section)])) as StatisticsReport;
  return { status: "ready", sections };
}

export async function readStatistics(
  query: () => PromiseLike<{ data: unknown; error: { code?: string } | null }>,
): Promise<DatabaseStatistics> {
  try {
    const { data, error } = await query();
    if (!error) return parseStatistics(data);
    return { status: error.code === "PGRST202" || error.code === "42883" ? "migration" : "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}
