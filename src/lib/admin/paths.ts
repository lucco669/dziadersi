export const ADMIN_PATH = "/admin";

/** Covers public URLs, internal edition paths, and App Router transport URLs. */
export function adminRouteKind(path: string): "public" | "prefixed" | undefined {
  const prefix = path.split("/", 3).map((segment) => {
    try {
      return decodeURI(segment);
    } catch {
      return segment;
    }
  }).join("/");
  const match = /^(?:\/(pl|sl|si))?\/admin(?:\/|\.(?:rsc|segments)(?:\/|$)|$)/i.exec(prefix);
  if (!match) return;
  return match[1] ? "prefixed" : "public";
}

export const ADMIN_PRIVATE_HEADERS = [
  { key: "Cache-Control", value: "private, no-store" },
  { key: "CDN-Cache-Control", value: "no-store" },
  { key: "Vercel-CDN-Cache-Control", value: "no-store" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];
