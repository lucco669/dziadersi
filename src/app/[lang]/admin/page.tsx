import Link from "@/i18n/link";
import { getLocale } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin/access";
import { ADMIN_COPY, ADMIN_SECTIONS } from "./copy";

export default async function AdminPage() {
  const locale = await getLocale();
  await requireAdmin(locale);
  const t = ADMIN_COPY[locale];

  return (
    <main id="tresc" className="wrap pb-20 pt-10 md:pt-14">
      <h1 className="text-[clamp(2.5rem,6vw,4.5rem)] font-bold leading-none tracking-tight">{t.overview}</h1>
      <ul className="mt-8 grid max-w-4xl gap-4 sm:grid-cols-2">
        {ADMIN_SECTIONS.map((section) => (
          "description" in section && (
            <li key={section.href} className="min-w-0">
              <Link
                href={section.href}
                prefetch={false}
                className="group flex h-full flex-col gap-3 border border-rule bg-card p-5 hover:border-red-deep sm:p-6"
              >
                <h2 className="flex justify-between gap-4 text-2xl font-bold leading-tight group-hover:text-red-deep">
                  {t[section.label]} <span aria-hidden="true">→</span>
                </h2>
                <p className="font-sans text-sm leading-relaxed text-ink-soft">{t[section.description]}</p>
              </Link>
            </li>
          )
        ))}
      </ul>
    </main>
  );
}
