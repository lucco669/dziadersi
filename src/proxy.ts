import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { signInPath } from "@/lib/account";
import { checkAdminAccess } from "@/lib/admin/authorization";
import { adminBlockedResponse } from "@/lib/admin/blocked-response";
import { ADMIN_PATH, ADMIN_PRIVATE_HEADERS, adminRouteKind } from "@/lib/admin/paths";
import { hasAdmin } from "@/lib/supabase/admin";
import { hasAuth, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

/**
 * The profile of each edition. A guest is sent to the account page from here, as an HTTP redirect:
 * the page's own redirect() comes after streaming has begun, so it can only answer 200 with a
 * <meta http-equiv="refresh">, which crawlers report as a page with a meta refresh.
 */
const PROFILES = { "/profil": "pl", "/sl/profil": "sl" } as const;

/**
 * Keeps the Supabase session fresh on the pages that use it: Server Components can read
 * cookies but not write them, so expired access tokens are refreshed here.
 * Everything else on the site stays static and never passes through this.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const adminRoute = adminRouteKind(pathname);
  if (adminRoute === "prefixed") {
    return new NextResponse(null, {
      status: 404,
      headers: Object.fromEntries(ADMIN_PRIVATE_HEADERS.map(({ key, value }) => [key, value])),
    });
  }

  let response = NextResponse.next({ request });
  // The encoded-path matchers below only extend coverage of the admin gate.
  const encodedPrefix = /^\/(?:(?:pl|sl|si)\/)?[^/]*%/i.test(pathname);
  if (!adminRoute && (!hasAuth || encodedPrefix)) return response;

  const visitorClient = () => createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  if (adminRoute === "public") {
    const access = await checkAdminAccess({
      adminId: process.env.ADMIN_USER_ID,
      configured: hasAuth && hasAdmin,
      getUser: () => visitorClient().auth.getUser(),
    });
    let result = response;
    if (access.status === "guest") {
      result = NextResponse.redirect(
        new URL(signInPath(ADMIN_PATH, "pl"), request.url),
        request.method === "GET" || request.method === "HEAD" ? 307 : 303,
      );
    } else if (access.status !== "authorized") {
      result = adminBlockedResponse("pl", access.status);
    }
    if (result !== response) response.cookies.getAll().forEach((cookie) => result.cookies.set(cookie));
    for (const { key, value } of ADMIN_PRIVATE_HEADERS) result.headers.set(key, value);
    return result;
  }

  // Refreshes the session if needed.
  const { data } = await visitorClient().auth.getClaims();
  const profile = PROFILES[pathname as keyof typeof PROFILES];
  if (profile && !data?.claims) {
    const redirect = NextResponse.redirect(new URL(signInPath("/profil", profile), request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }
  return response;
}

export const config = {
  matcher: [
    "/profil/:path*",
    "/konto",
    "/sl/profil/:path*",
    "/sl/racun",
    "/admin/:path*",
    "/:edition(pl|sl|si)/admin/:path*",
    "/:encoded([^/]*%[0-9a-fA-F]{2}[^/]*)/:path*",
    "/:edition(pl|sl|si)/:encoded([^/]*%[0-9a-fA-F]{2}[^/]*)/:path*",
    "/auth/:path*",
    "/api/wyniki",
    "/api/konto",
    "/api/obserwacje",
    "/api/zakladki",
    "/api/orzeczenia",
    "/api/kalendarz",
  ],
};
