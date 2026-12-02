import type { MetadataRoute } from "next";
import { getCalendar } from "@/content/calendar";
import { getCases } from "@/content/cases";
import { getDictionary } from "@/content/dictionary";
import { getReports } from "@/content/reports";
import { getSlang } from "@/content/slang";
import { getSpecies } from "@/content/species";
import { getDossiers } from "@/content/dossiers";
import { getExhibits } from "@/content/museum";
import { LOCALES, type Locale } from "@/i18n/config";
import { publicRevision } from "@/lib/publication-dates";
import { absoluteUrl, languageAlternates } from "@/lib/seo";
import { site } from "@/lib/site";

type Entry = MetadataRoute.Sitemap[number];

/** Both editions of every public page, each listing its twin (hreflang) so search engines pair them. */
export default function sitemap(): MetadataRoute.Sitemap {
  return LOCALES.flatMap((locale) => pages(locale));
}

function pages(locale: Locale): MetadataRoute.Sitemap {
  const page = (path: string, changeFrequency: Entry["changeFrequency"], priority: number, date?: string): Entry => ({
    url: absoluteUrl(path, locale),
    lastModified: publicRevision(date),
    changeFrequency,
    priority,
    alternates: {
      languages: Object.fromEntries(
        Object.entries(languageAlternates(path, locale)).map(([language, href]) => [language, `${site.url}${href === "/" ? "" : href}`]),
      ),
    },
  });

  return [
    page("/", "daily", 1),
    page("/test", "monthly", 0.9),
    page("/test/przy-stole", "monthly", 0.7),
    page("/zespol", "monthly", 0.7),
    page("/dziaders", "monthly", 0.8),
    page("/dziaders/kobieta", "monthly", 0.7),
    page("/dziaders/boomer", "monthly", 0.7),
    page("/okazje", "monthly", 0.7),
    ...getDossiers(locale).map((item) => page("/okazje/" + item.slug, "monthly", 0.7)),
    page("/do-druku", "monthly", 0.7),
    page("/muzeum", "monthly", 0.7),
    ...getExhibits(locale).map((item) => page("/muzeum/" + item.slug, "monthly", 0.6)),
    page("/atlas", "weekly", 0.8),
    ...getSpecies(locale).map((species) => page(`/atlas/${species.slug}`, "monthly", 0.7)),
    page("/atlas/gatunki-pokrewne", "monthly", 0.6),
    page("/slownik", "weekly", 0.7),
    ...getDictionary(locale).map((entry) => page(`/slownik/${entry.slug}`, "monthly", 0.6)),
    page("/slownik-mlodziezowy", "monthly", 0.7),
    ...getSlang(locale).map((entry) => page(`/slownik-mlodziezowy/${entry.slug}`, "monthly", 0.6, entry.checked)),
    page("/raporty", "monthly", 0.7),
    ...getReports(locale).map((report) => page(`/raporty/${report.slug}`, "yearly", 0.6, report.date)),
    page("/indeks", "daily", 0.6),
    page("/generator", "daily", 0.6),
    page("/zyczenia", "weekly", 0.6),
    page("/superinteligencja", "monthly", 0.7),
    page("/bingo", "monthly", 0.6),
    page("/plan-stolu", "monthly", 0.7),
    page("/kolejka", "monthly", 0.7),
    page("/krol-grilla", "monthly", 0.7),
    page("/spis", "hourly", 0.7),
    page("/statystyki", "hourly", 0.6),
    page("/egzamin", "monthly", 0.7),
    page("/czy-to-juz-dziaderstwo", "weekly", 0.8),
    page("/slowo-roku", "daily", 0.8),
    ...getCases(locale).map((item) => page(`/czy-to-juz-dziaderstwo/${item.slug}`, "monthly", 0.6)),
    page("/obserwacje", "hourly", 0.6),
    page("/tablica-honorowa", "daily", 0.6),
    page("/kalendarz", "daily", 0.7),
    page("/kalendarz/swieta", "daily", 0.7),
    ...getCalendar(locale).OBSERVANCES.map((item) => page("/kalendarz/" + item.slug, "monthly", 0.6)),
    page("/lanie-wosku", "monthly", 0.7),
    page("/biuletyn", "weekly", 0.6),
    page("/rejestracja", "monthly", 0.5),
    page("/o-instytucie", "yearly", 0.4),
    page("/kontakt", "yearly", 0.3),
    page("/dla-mediow", "monthly", 0.4),
    page("/regulamin", "yearly", 0.2),
    page("/prywatnosc", "yearly", 0.2),
  ];
}
