import { warsawDate, warsawTime } from "@/lib/calendar";

const DAY_MS = 86_400_000;
export const MAX_STATISTICS_DAYS = 90;
export const STATISTICS_PRESETS = [7, 30, MAX_STATISTICS_DAYS] as const;
export const FIRST_STATISTICS_DATE = "2026-01-01";

export type StatisticsQuery = {
  days?: string | string[];
  from?: string | string[];
  to?: string | string[];
};

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const utcDate = (day: string) => Date.parse(`${day}T00:00:00Z`);

function shiftDate(day: string, offset: number) {
  return new Date(utcDate(day) + offset * DAY_MS).toISOString().slice(0, 10);
}

function warsawMidnight(day: string) {
  // Warsaw is ahead of UTC. The offset at the preceding 18:00 UTC is still
  // in effect at midnight, including nights on which the clocks change later.
  const utc = utcDate(day);
  const { hour, minute } = warsawTime(new Date(utc - 6 * 3_600_000));
  return utc - (hour * 60 + minute - 18 * 60) * 60_000;
}

export function statisticsRange(query: StatisticsQuery, now = new Date()) {
  const today = warsawDate(now);
  const preset = STATISTICS_PRESETS.find((days) => String(days) === query.days);
  const { from: start, to: end } = query;
  const hasCustom = start !== undefined || end !== undefined;
  const custom = isDate(start) && isDate(end)
    && start >= FIRST_STATISTICS_DATE && end <= today && start <= end
    && utcDate(end) - utcDate(start) < MAX_STATISTICS_DAYS * DAY_MS;
  const to = custom ? end : today;
  const candidate = shiftDate(today, 1 - (preset ?? 30));
  const from = custom ? start : candidate < FIRST_STATISTICS_DATE ? FIRST_STATISTICS_DATE : candidate;
  const length = (utcDate(to) - utcDate(from)) / DAY_MS + 1;
  return {
    from, to, today, length,
    startAt: warsawMidnight(from),
    endAt: Math.min(warsawMidnight(shiftDate(to, 1)) - 1, now.getTime()),
    preset: custom ? null : preset ?? 30,
    invalid: hasCustom ? !custom : query.days !== undefined && preset === undefined,
  };
}

export type StatisticsRange = ReturnType<typeof statisticsRange>;

export function statisticsBuckets(range: StatisticsRange) {
  const step = range.length > 31 ? 7 : 1;
  return Array.from({ length: Math.ceil(range.length / step) }, (_, index) => {
    const offset = index * step;
    const days = Array.from({ length: Math.min(step, range.length - offset) }, (_, day) => shiftDate(range.from, offset + day));
    return { from: days[0], to: days[days.length - 1], days };
  });
}
