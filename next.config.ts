import type { NextConfig } from "next";
import { legacyContentRedirects } from "./src/i18n/legacy-redirects";
import { rscRewrites, SEGMENTS, slovenianRedirects, slovenianRewrites } from "./src/i18n/segments";
import { ADMIN_PATH, ADMIN_PRIVATE_HEADERS } from "./src/lib/admin/paths";

const isDev = process.env.NODE_ENV === "development";
// The Vercel Toolbar on preview deployments loads from vercel.live.
const toolbar = process.env.VERCEL_ENV === "preview";

// Satori embeds these local PNGs in share cards and downloadable certificates.
const imageAssets = ["./assets/fonts/*.ttf", "./assets/illustrations/species/*.png"];

/**
 * Pages are prerendered, so scripts can't carry a per-request nonce:
 * inline scripts (the React payload) stay allowed, everything else is same-origin except Umami
 * on stats.szram.uk.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://stats.szram.uk${isDev ? " 'unsafe-eval'" : ""}${toolbar ? " https://vercel.live" : ""}`,
  `style-src 'self' 'unsafe-inline'${toolbar ? " https://vercel.live" : ""}`,
  `img-src 'self' data: blob:${toolbar ? " https://vercel.live https://vercel.com" : ""}`,
  `font-src 'self'${toolbar ? " https://vercel.live https://assets.vercel.com" : ""}`,
  `connect-src 'self' https://stats.szram.uk${toolbar ? " https://vercel.live wss://ws-us3.pusher.com" : ""}`,
  `frame-src ${toolbar ? "https://vercel.live" : "'none'"}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
];

const sl = (pl: string) => SEGMENTS[pl].sl;
const slChild = (pl: string, child: string) => `/sl/${SEGMENTS[pl].sl}/${SEGMENTS[pl].children![child]}`;

/** The Narodowy Indeks widget: the one page any site may put in an iframe. */
const FRAMEABLE = ["/indeks/ramka", slChild("indeks", "ramka")];
const frameablePolicy = contentSecurityPolicy.replace("frame-ancestors 'none'", "frame-ancestors *");

/** Share cards: link previews fetch them, search engines need not index them as images. */
const SHARE_CARDS = ["/opengraph-image", "/:path*/opengraph-image"];

/** Images other sites may embed: share cards, certificates, lab results, and the letterhead in emails. */
const EMBEDDABLE = [
  ...SHARE_CARDS,
  "/wynik/:kod/certyfikat",
  "/slowo-roku/certyfikat",
  `/sl/${sl("slowo-roku")}/certifikat`,
  "/wynik/:kod/badania",
  `/sl/${sl("wynik")}/:kod/certifikat`,
  `/sl/${sl("wynik")}/:kod/preiskave`,
  "/email/:file*",
  "/indeks/plakietka",
  slChild("indeks", "plakietka"),
  ...FRAMEABLE,
  // A team's link preview: Slack and Teams fetch it from their own servers.
  "/zespol/:id/podglad",
  `/sl/${sl("zespol")}/:id/predogled`,
];

/** Private pages: results, rankings, the save-to-profile links and asked questions are never indexed or leak a referrer. */
const PRIVATE = ["grupy", "grupa", "wynik"]
  .flatMap((pl) => [`/${pl}/:path*`, `/sl/${sl(pl)}/:path*`])
  // A team's pages, but not the order form at /zespol.
  .concat(["/zespol/:id/:rest*", `/sl/${sl("zespol")}/:id/:rest*`])
  .concat(["/auth/:path*", "/profil/zapisz/:path*", "/sl/profil/shrani/:path*", "/profil/zachowaj", "/sl/profil/ohrani", "/superinteligencja/:kod", `/sl/${sl("superinteligencja")}/:kod`]);

/** Account and search pages may lead to public content, but never belong in search results. */
const NOINDEX = ["/konto", "/sl/racun", "/profil/:path*", "/sl/profil/:path*", "/szukaj", "/sl/iskanje", "/api/:path*", "/manifest.webmanifest"];

const ADMIN_SOURCES = ["", "/pl", "/sl", "/si"].flatMap((prefix) => {
  const path = prefix + ADMIN_PATH;
  return [`${path}/:path*`, ...rscRewrites(path, path).map(({ source }) => source)];
});

// Config redirects run before Proxy. Let the admin gate return 404 for prefixed paths.
const EDITION_ALIAS_PATH = ":path((?!admin(?:/|\\.(?:rsc|segments)(?:/|$)|$)).+)";

/** Paths the Polish edition must not rewrite: the other edition, the routed form, APIs and Next's own. */
const NOT_POLISH = ["sl", "pl", "si", "api", "auth", "_next", "_vercel"].map((segment) => `${segment}(?:/|$)`).join("|");

/** Files outside /_next/static that rarely change: icons, the manifest, the Rorschach plates. */
const LONG_LIVED = [
  "/favicon.ico",
  "/icon.svg",
  "/apple-touch-icon.png",
  "/icon-:size.png",
  "/icon-maskable-:size.png",
  "/manifest.webmanifest",
  "/plansze/:file*",
  "/illustrations/:file*",
  "/email/:file*",
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Artwork has checked-in responsive WebPs. Never invoke Vercel Image Optimization.
  images: { unoptimized: true },
  /*
   * "counts": pages that only quote a count or two (a species' sightings, a case's votes, a result's
   * percentile) refresh every quarter of an hour instead of every minute. Every regeneration that
   * changes a page rewrites the whole page in the cache, so live figures stay on the pages about them.
   */
  cacheLife: {
    counts: { stale: 300, revalidate: 900, expire: 86400 },
  },
  poweredByHeader: false,
  // No experimental.inlineCss: the stylesheet (86 KB) was copied into the HTML, its inline RSC payload,
  // the .rsc file and two segment files of every page, half of every cache write. As a file it is cached once.
  // Certificates are rendered at request time and read these from disk.
  outputFileTracingIncludes: {
    "/[lang]/muzeum/**": imageAssets,
    "/[lang]/wynik/**": imageAssets,
    "/[lang]/grupa/**": imageAssets,
    "/[lang]/zespol/**": imageAssets,
    "/[lang]/generator/**": imageAssets,
    "/[lang]/superinteligencja/**": imageAssets,
    "/[lang]/bingo/**": imageAssets,
    "/[lang]/atlas/**": imageAssets,
    "/[lang]/slownik/**": imageAssets,
    "/[lang]/raporty/**": imageAssets,
    "/[lang]/profil/**": imageAssets,
    "/[lang]/egzamin/**": imageAssets,
    "/[lang]/czy-to-juz-dziaderstwo/**": imageAssets,
    "/[lang]/slowo-roku/**": imageAssets,
    "/[lang]/kalendarz/**": imageAssets,
    "/[lang]/opengraph-image": imageAssets,
    "/[lang]/kolejka/**": imageAssets,
    "/[lang]/krol-grilla/**": [...imageAssets, "./assets/illustrations/grill/hero-600.png"],
    "/[lang]/dziaders/**": imageAssets,
    "/[lang]/okazje/**": imageAssets,
    "/[lang]/zyczenia/**": imageAssets,
    "/[lang]/do-druku/**": imageAssets,
    "/[lang]/lanie-wosku/**": [...imageAssets, "./assets/wosk/*.png"],
  },
  async redirects() {
    return [
      { source: "/security.txt", destination: "/.well-known/security.txt", permanent: true },
      ...legacyContentRedirects(),
      // The routed form of either edition is never a public address, share images included:
      // pages link the public address of their card (shareImagePath in src/lib/seo.ts).
      { source: "/pl", destination: "/", permanent: true },
      { source: `/pl/${EDITION_ALIAS_PATH}`, destination: "/:path", permanent: true },
      ...slovenianRedirects(),
      // dziader.si/si reads well, but the language code is sl.
      { source: "/si", destination: "/sl", permanent: true },
      { source: `/si/${EDITION_ALIAS_PATH}`, destination: "/sl/:path", permanent: true },
      // The front door follows a reader's choice of edition, or a browser that asks for Slovenian first.
      // Deeper pages never redirect: shared links and search engines get the page they asked for.
      { source: "/", has: [{ type: "cookie", key: "jezyk", value: "sl" }], destination: "/sl", permanent: false },
      {
        source: "/",
        has: [{ type: "header", key: "accept-language", value: "sl(?:-[A-Za-z]+)?(?:[,;].*)?" }],
        missing: [{ type: "cookie", key: "jezyk" }],
        destination: "/sl",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [],
      // After public files and static routes (robots.txt, /api, /auth), before the dynamic [lang] tree.
      afterFiles: [
        ...slovenianRewrites(),
        { source: "/", destination: "/pl" },
        // The front page's RSC paths are /index.rsc and /index.segments/…, not "/".
        ...rscRewrites("/index", "/pl"),
        { source: `/:path((?!${NOT_POLISH}).*)`, destination: "/pl/:path" },
      ],
      fallback: [],
    };
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Browsers that know frame-ancestors (all current ones) ignore X-Frame-Options when it is set.
      ...FRAMEABLE.map((source) => ({ source, headers: [{ key: "Content-Security-Policy", value: frameablePolicy }] })),
      ...NOINDEX.map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] })),
      ...["/rejestracja", "/sl/registracija"].map((source) => ({ source, headers: [{ key: "Referrer-Policy", value: "no-referrer" }] })),
      ...["/konto", "/sl/racun", "/profil/:path*", "/sl/profil/:path*"].map((source) => ({
        source,
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "private, no-store" }],
      })),
      ...PRIVATE.map((source) => ({ source, headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] })),
      // Link previews ignore robots headers; Google lists the cards as crawled pages otherwise.
      ...SHARE_CARDS.map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "noindex" }] })),
      ...["/test", "/sl/test"].map((source) => ({ source, headers: [{ key: "Referrer-Policy", value: "no-referrer" }] })),
      ...EMBEDDABLE.map((source) => ({
        source,
        headers: [{ key: "Cross-Origin-Resource-Policy", value: "cross-origin" }],
      })),
      ...LONG_LIVED.map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
      })),
      ...ADMIN_SOURCES.map((source) => ({
        source,
        headers: [
          ...ADMIN_PRIVATE_HEADERS,
          { key: "Content-Security-Policy", value: contentSecurityPolicy.replaceAll(" https://stats.szram.uk", "") },
        ],
      })),
    ];
  },
};

export default nextConfig;
