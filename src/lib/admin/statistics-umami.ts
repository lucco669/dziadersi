import { TIME_ZONE } from "@/lib/calendar";
import { asRecord, isCount, type CountMap } from "./statistics";
import type { StatisticsRange } from "./statistics-range";

type Traffic = { pageviews: number; visitors: number; visits: number };
type UmamiConfig = { apiUrl?: string; apiKey?: string; websiteId?: string };
export type UmamiStatistics =
  | { status: "unconfigured" | "unavailable" }
  | { status: "ready"; traffic: Traffic | null; events: CountMap | null };

function currentCount(value: unknown) {
  // Current API returns a number. The v2 API returns { value, prev }.
  const count = asRecord(value)?.value ?? value;
  return isCount(count) ? count : null;
}

function trafficCounts(value: unknown): Traffic | null {
  const data = asRecord(value);
  const pageviews = currentCount(data?.pageviews);
  const visitors = currentCount(data?.visitors);
  const visits = currentCount(data?.visits);
  return pageviews === null || visitors === null || visits === null ? null : { pageviews, visitors, visits };
}

function eventCounts(value: unknown, knownEvents: ReadonlySet<string>): CountMap | null {
  if (!Array.isArray(value)) return null;
  const events: [string, number][] = [];
  for (const item of value) {
    const row = asRecord(item);
    if (!row || (row.x !== null && typeof row.x !== "string") || !isCount(row.y)) return null;
    if (typeof row.x === "string" && knownEvents.has(row.x)) events.push([row.x, row.y]);
  }
  return Object.fromEntries(events);
}

export async function readUmami(
  config: UmamiConfig,
  range: StatisticsRange,
  knownEvents: ReadonlySet<string>,
  fetcher: typeof fetch = fetch,
): Promise<UmamiStatistics> {
  const { apiUrl, apiKey, websiteId } = config;
  if (!apiUrl || !apiKey || !websiteId) return { status: "unconfigured" };

  try {
    const base = new URL(apiUrl);
    if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash
      || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(websiteId)) return { status: "unavailable" };
    const query = new URLSearchParams({
      startAt: String(range.startAt),
      endAt: String(range.endAt),
      timezone: TIME_ZONE,
    });
    const website = `${base.href.replace(/\/$/, "")}/websites/${websiteId}`;
    const signal = AbortSignal.timeout(3_500);

    async function read(path: string, search: URLSearchParams): Promise<unknown> {
      try {
        const response = await fetcher(`${website}/${path}?${search}`, {
          cache: "no-store",
          redirect: "error",
          headers: { Accept: "application/json", Authorization: `Bearer ${apiKey}` },
          signal,
        });
        return response.ok ? await response.json() : null;
      } catch {
        return null;
      }
    }

    const [stats, rankedEvents] = await Promise.all([
      read("stats", new URLSearchParams({ ...Object.fromEntries(query), eventType: "1" })),
      read("metrics", new URLSearchParams({ ...Object.fromEntries(query), type: "event", limit: "25" })),
    ]);
    const traffic = trafficCounts(stats);
    const events = eventCounts(rankedEvents, knownEvents);
    return traffic || events ? { status: "ready", traffic, events } : { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}
