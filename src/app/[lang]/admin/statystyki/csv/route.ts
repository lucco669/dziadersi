import { requireAdmin } from "@/lib/admin/access";
import { statisticsCsv } from "@/lib/admin/statistics-csv";
import { statisticsRange } from "@/lib/admin/statistics-range";
import { getDatabaseStatistics } from "@/lib/admin/statistics-server";

const HEADERS = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function GET(request: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (lang !== "pl") return new Response(null, { status: 404, headers: HEADERS });
  const { admin } = await requireAdmin(lang);
  const query = new URL(request.url).searchParams;
  const value = (key: string) => {
    const values = query.getAll(key);
    return values.length > 1 ? values : values[0];
  };
  const range = statisticsRange({
    from: value("from"),
    to: value("to"),
    days: value("days"),
  });
  if (range.invalid) return new Response(null, { status: 400, headers: HEADERS });

  const database = await getDatabaseStatistics(admin, range);
  if (database.status !== "ready") return new Response(null, { status: 503, headers: HEADERS });

  return new Response(statisticsCsv(database.sections, range), {
    headers: {
      ...HEADERS,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="admin-statistics-${range.from}-${range.to}.csv"`,
    },
  });
}
