import { STATISTICS_SECTIONS, statisticsSections, type StatisticsReport, type StatisticsSection } from "./statistics";
import { statisticsBuckets, type StatisticsRange } from "./statistics-range";

const INVENTORY_METRICS: Partial<Record<StatisticsSection, string[]>> = {
  accounts: ["current"],
  submissions: ["pending"],
  savedItems: ["current"],
  savedResults: ["current"],
  groups: ["activeFamilies", "activeTeams", "activeMembers"],
  profileNewsletter: ["active"],
  guestNewsletter: ["confirmed", "pending"],
};

function csvCell(value: string) {
  // Guard against spreadsheet formulas even in labels from stored breakdowns.
  const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function statisticsCsv(sections: StatisticsReport, range: StatisticsRange) {
  const rows = [["section", "measure", "category", "scope", "from", "to", "value", "status"]];
  const days = statisticsBuckets(range).flatMap((bucket) => bucket.days);
  for (const section of statisticsSections) {
    const data = sections[section];
    if (!data) {
      rows.push([section, "", "", "", range.from, range.to, "", "unavailable"]);
      continue;
    }

    for (const [key, value] of Object.entries(data.metrics)) {
      const scope = key === "lifetime" ? "lifetime" : INVENTORY_METRICS[section]?.includes(key) ? "current" : "period";
      const dated = scope === "period";
      rows.push([section, key, "", scope, dated ? range.from : "", dated ? range.to : "", value?.toString() ?? "", value === null ? "empty" : "ready"]);
    }
    for (const [key, counts] of Object.entries(data.breakdowns)) {
      const current = section === "guestNewsletter" && key === "editions";
      const scope = current ? "current" : "period";
      const dates = current ? ["", ""] : [range.from, range.to];
      const entries = Object.entries(counts);
      if (entries.length === 0) rows.push([section, key, "", scope, ...dates, "", "empty"]);
      for (const [category, count] of entries) {
        rows.push([section, key, category, scope, ...dates, String(count), "ready"]);
      }
    }
    if (STATISTICS_SECTIONS[section].trend) {
      for (const day of days) rows.push([section, "daily", "", "period", day, day, String(data.daily[day] ?? 0), "ready"]);
    }
  }
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
