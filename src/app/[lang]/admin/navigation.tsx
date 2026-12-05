"use client";

import { useInternalPath, useLocale } from "@/i18n/client";
import Link from "@/i18n/link";
import { cx } from "@/lib/typo";
import { ADMIN_COPY, ADMIN_SECTIONS } from "./copy";

export function AdminNavigation() {
  const path = useInternalPath();
  const t = ADMIN_COPY[useLocale()];

  return (
    <nav aria-label={t.navigation} className="wrap">
      <ul className="-mb-px flex flex-wrap gap-x-5 font-sans text-sm font-semibold sm:gap-x-8">
        {ADMIN_SECTIONS.map(({ href, label }) => {
          const current = path === href || (label !== "overview" && path.startsWith(`${href}/`));
          return (
            <li key={href}>
              <Link
                href={href}
                prefetch={false}
                aria-current={current ? "page" : undefined}
                className={cx(
                  "block border-b-2 px-1 py-3 hover:text-red-deep",
                  current ? "border-red-deep text-red-deep" : "border-transparent text-ink",
                )}
              >
                {t[label]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
