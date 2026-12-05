import { warsawTime } from "@/lib/calendar";

export const OPERATIONS_PATH = "/admin/operacje";
export const COURT_STATES = ["nowe", "przyjete", "odrzucone"] as const;
export const OPERATION_FEATURES = ["court_intake", "weekly_bulletin"] as const;
export const OPERATION_NOTICES = ["saved", "unchanged", "conflict", "protected", "invalid", "failed", "missing", "ambiguous"] as const;

export type CourtState = typeof COURT_STATES[number];
export type OperationFeature = typeof OPERATION_FEATURES[number];
export type OperationNotice = typeof OPERATION_NOTICES[number];
export type OperationFilters = { status: CourtState; before?: string; account?: string };

export function courtState(value: unknown): CourtState | undefined {
  return COURT_STATES.find((state) => state === value);
}

export function operationFeature(value: unknown): OperationFeature | undefined {
  return OPERATION_FEATURES.find((feature) => feature === value);
}

export function operationNotice(value: unknown): OperationNotice | undefined {
  return OPERATION_NOTICES.find((notice) => notice === value);
}

export function operationUuid(value: unknown) {
  return typeof value === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value) ? value.toLowerCase() : undefined;
}

export function courtId(value: unknown) {
  if (typeof value !== "string" || !/^[1-9]\d{0,18}$/.test(value)) return;
  if (value.length === 19 && value > "9223372036854775807") return;
  return value;
}

export function operationRevision(value: unknown) {
  if (typeof value !== "string" || !/^(?:0|[1-9]\d{0,9})$/.test(value)) return;
  const revision = Number(value);
  return revision <= 2147483647 ? revision : undefined;
}

export function operationFilters(value: { status?: unknown; before?: unknown; account?: unknown } | null): OperationFilters {
  return { status: courtState(value?.status) ?? "nowe", before: courtId(value?.before), account: operationUuid(value?.account) };
}

export function operationsHref(filters: OperationFilters, notice?: OperationNotice, anchor = "") {
  const query = new URLSearchParams();
  if (filters.status !== "nowe") query.set("status", filters.status);
  if (filters.before) query.set("before", filters.before);
  if (filters.account) query.set("account", filters.account);
  if (notice) query.set("notice", notice);
  return OPERATIONS_PATH + (query.size ? "?" + query.toString() : "") + anchor;
}

function wallClock(date: Date) {
  const { year, month, day, hour, minute } = warsawTime(date);
  return new Date(Date.UTC(year, month - 1, day, hour, minute));
}

/** Warsaw's scheduled time, with an hour for the job to complete. */
export function operationJobOverdue(job: "cleanup" | "bulletin", lastStarted: string | null, now: Date) {
  const local = wallClock(now);
  const due = new Date(local);
  const interval = job === "cleanup" ? 1 : 7;
  due.setUTCHours(job === "cleanup" ? 3 : 6, 0, 0, 0);
  if (job === "bulletin") due.setUTCDate(due.getUTCDate() - (due.getUTCDay() + 6) % 7);
  if (local.getTime() < due.getTime() + 3_600_000) due.setUTCDate(due.getUTCDate() - interval);
  // The host can start the request just before the scheduled minute.
  return !lastStarted || wallClock(new Date(lastStarted)).getTime() < due.getTime() - 60_000;
}
