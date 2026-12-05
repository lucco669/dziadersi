import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import Link from "@/i18n/link";
import { getLocale } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin/access";
import { signOut } from "../profil/actions";
import { ADMIN_COPY } from "./copy";
import { AdminNavigation } from "./navigation";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: ADMIN_COPY[await getLocale()].title,
    description: null,
    alternates: null,
    openGraph: null,
    twitter: null,
    robots: { index: false, follow: false },
  };
}

async function AdminShell({ locale, children }: { locale: Locale; children: ReactNode }) {
  await requireAdmin(locale);
  const t = ADMIN_COPY[locale];

  return (
    <>
      <div className="border-b border-rule bg-paper-deep">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pb-1 pt-5">
          <p className="font-sans text-base font-bold">{t.title}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-sans text-sm">
            <Link href="/" className="link py-2">{t.viewSite}</Link>
            <form action={signOut}>
              <input type="hidden" name="jezyk" value={locale} />
              <button type="submit" className="btn border border-ink bg-card px-3 py-2 text-sm text-ink hover:border-red-deep hover:text-red-deep">
                {t.signOut}
              </button>
            </form>
          </div>
        </div>
        <AdminNavigation />
      </div>
      {children}
    </>
  );
}

export default async function AdminLayout({ children, params }: LayoutProps<"/[lang]/admin">) {
  const { lang: locale } = await params;
  if (locale !== "pl") notFound();
  return (
    <Suspense fallback={<p role="status" className="wrap py-12 font-sans text-sm text-ink-soft">{ADMIN_COPY[locale].loading}</p>}>
      <AdminShell locale={locale}>{children}</AdminShell>
    </Suspense>
  );
}
