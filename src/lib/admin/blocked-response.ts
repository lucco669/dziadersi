import { NextResponse } from "next/server";
import { defineCopy } from "@/i18n/copy";
import type { Locale } from "@/i18n/config";
import { localizePath } from "@/i18n/routes";
import { signInPath } from "@/lib/account";
import { ADMIN_PATH } from "./paths";

const COPY = defineCopy({
  pl: {
    forbidden: {
      title: "Brak dostępu do panelu",
      message: "To konto nie ma dostępu do panelu administracyjnego.",
      action: "Zaloguj się na inne konto",
    },
    unavailable: {
      title: "Panel jest niedostępny",
      message: "Nie można teraz potwierdzić dostępu do panelu. Spróbuj ponownie później.",
    },
    home: "Wróć do Instytutu",
  },
  sl: {
    forbidden: {
      title: "Dostop do nadzorne plošče je zavrnjen",
      message: "Ta račun nima dostopa do skrbniške nadzorne plošče.",
      action: "Prijavi se z drugim računom",
    },
    unavailable: {
      title: "Nadzorna plošča ni na voljo",
      message: "Dostopa do nadzorne plošče trenutno ni mogoče potrditi. Poskusi znova pozneje.",
    },
    home: "Nazaj na Inštitut",
  },
});

export function adminBlockedResponse(locale: Locale, status: "forbidden" | "unavailable") {
  const t = COPY[locale];
  const { title, message } = t[status];
  // Only translation strings and fixed localized paths are interpolated here.
  return new NextResponse(`<!doctype html>
<html lang="${locale}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title}</title>
<style>
body { background: #f4f0e7; color: #161513; margin: 0; font: 1.1rem/1.5 system-ui, sans-serif }
main { max-width: 38rem; margin: 0 auto; padding: 12vh 1.5rem 2rem }
h1 { border-top: 2px solid; padding-top: 1rem; font: bold clamp(2rem, 7vw, 3.25rem)/1.1 Georgia, serif }
a { color: #a32a21; display: inline-block; margin: 0 .75rem .5rem 0 }
</style>
<main>
  <h1>${title}</h1>
  <p>${message}</p>
  ${status === "forbidden" ? `<a href="${signInPath(ADMIN_PATH, locale)}">${t.forbidden.action}</a>` : ""}
  <a href="${localizePath("/", locale)}">${t.home}</a>
</main>
</html>`, { status: status === "forbidden" ? 403 : 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
