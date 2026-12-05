import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";
import { readStatistics } from "./statistics";
import type { StatisticsRange } from "./statistics-range";
import { readUmami } from "./statistics-umami";

export function getDatabaseStatistics(admin: ReturnType<typeof createAdminClient>, range: StatisticsRange) {
  return readStatistics(() => admin.rpc("admin_statistics", { p_from: range.from, p_to: range.to })
    .abortSignal(AbortSignal.timeout(8_000)));
}

export function getUmamiStatistics(range: StatisticsRange, knownEvents: ReadonlySet<string>) {
  return readUmami({
    apiUrl: process.env.UMAMI_API_URL,
    apiKey: process.env.UMAMI_API_KEY,
    websiteId: process.env.UMAMI_WEBSITE_ID,
  }, range, knownEvents);
}
