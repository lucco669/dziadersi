import assert from "node:assert/strict";
import test from "node:test";
import { AuthApiError, AuthSessionMissingError, type User } from "@supabase/supabase-js";
import {
  getRewrittenUrl,
  unstable_doesMiddlewareMatch,
  unstable_getResponseFromNextConfig,
} from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import nextConfig from "../next.config";
import robots from "../src/app/robots";
import sitemap from "../src/app/sitemap";
import { switchPath } from "../src/i18n/routes";
import { emailRedirectTarget, emailRedirectUrl, safeNext, signInPath } from "../src/lib/account";
import { checkAdminAccess } from "../src/lib/admin/authorization";
import { ADMIN_PRIVATE_HEADERS, adminRouteKind } from "../src/lib/admin/paths";
import { analyticsPayload, isAdminAnalyticsLocation } from "../src/lib/analytics-url";
import { buildSearchIndex } from "../src/lib/search-index";

const origin = "https://example.test";
const administrator: User = {
  id: "abcdef12-3456-4567-89ab-cdef12345678",
  email: "admin@dziader.si",
  email_confirmed_at: "2026-12-05T12:00:00Z",
  created_at: "2026-12-05T12:00:00Z",
  aud: "authenticated",
  app_metadata: {},
  user_metadata: {},
};

test("admin authorization binds the confirmed Auth account to a valid configured UUID", async () => {
  const checkUser = (user: User, adminId = administrator.id) => checkAdminAccess({
    adminId, configured: true, getUser: async () => ({ data: { user }, error: null }),
  });

  assert.deepEqual(await checkUser(administrator, administrator.id.toUpperCase()), { status: "authorized", user: administrator });
  for (const user of [
    { ...administrator, id: "11111111-2222-4333-8444-555555555555", user_metadata: { role: "admin", id: administrator.id } },
    { ...administrator, email: "someone@example.test", user_metadata: { email: administrator.email } },
    { ...administrator, email_confirmed_at: undefined, user_metadata: { email_verified: true } },
    { ...administrator, email_confirmed_at: "invalid" },
  ]) {
    assert.deepEqual(await checkUser(user), { status: "forbidden" });
  }
  let lookups = 0;
  for (const [adminId, configured] of [[undefined, true], ["bad", true], [administrator.id + "\n", true], [administrator.id, false]] as const) {
    assert.deepEqual(await checkAdminAccess({
      adminId, configured, getUser: async () => {
        lookups++;
        return { data: { user: administrator }, error: null };
      },
    }), { status: "unavailable" });
  }
  assert.equal(lookups, 0);
  for (const [error, status] of [
    [new AuthSessionMissingError(), "guest"],
    [new AuthApiError("revoked", 403, "session_not_found"), "guest"],
    [new AuthApiError("unexpected failure", 503, "unexpected_failure"), "unavailable"],
  ] as const) {
    assert.deepEqual(await checkAdminAccess({
      adminId: administrator.id, configured: true, getUser: async () => ({ data: { user: null }, error }),
    }), { status });
  }
});

const removedAdminPaths = [
  "/sl/admin", "/sl/admin/statistika", "/sl/admin/operacije.rsc", "/sl/admin/statystyki.segments/_tree.segment.rsc",
  "/sl/admin/statystyki/csv", "/sl/admin/statistika/csv", "/pl/admin", "/pl/admin.rsc", "/si/admin/operacije",
  "/sl/%61dmin", "/%73l/admin", "/sl/admin/operacje", "/sl/admin/operacije",
];

test("admin links use the Polish panel and its existing sign-in return path", async () => {
  const configure = (path: string) => unstable_getResponseFromNextConfig({ url: origin + path, nextConfig });
  assert.equal(switchPath("/admin/statystyki", "sl"), "/sl");
  assert.equal(switchPath("/pl/admin/operacje", "pl"), "/admin/operacje");
  assert.equal(switchPath("/statystyki", "sl"), "/sl/statistika");
  assert.equal((await configure("/pl/statystyki")).headers.get("location"), origin + "/statystyki");
  assert.equal((await configure("/pl/atlas/gatunki-pokrewne")).headers.get("location"), origin + "/atlas/gatunki-pokrewne");
  assert.equal((await configure("/si/racun")).headers.get("location"), origin + "/sl/racun");
  assert.equal((await configure("/si/atlas/sorodne-vrste")).headers.get("location"), origin + "/sl/atlas/sorodne-vrste");
  assert.equal(getRewrittenUrl(await configure("/sl/statistika")), origin + "/sl/statystyki");
  for (const path of removedAdminPaths.filter((path) => !path.includes("%"))) {
    const response = await configure(path);
    assert.equal(getRewrittenUrl(response), null, path);
    assert.equal(response.headers.get("location"), null, path);
  }

  const destination = new URL(signInPath("/admin", "pl"), origin).searchParams.get("dalej");
  assert.equal(safeNext(destination), "/admin");
  const callback = emailRedirectUrl(origin, "/admin", "pl");
  assert.equal(emailRedirectTarget({ origin, next: callback }).next, "/admin");
  for (const locale of ["pl", "sl"] as const) {
    assert.ok(buildSearchIndex(locale).every((entry) => !adminRouteKind(entry.h)));
  }
  assert.ok(sitemap().every((entry) => !adminRouteKind(new URL(entry.url).pathname)));
  const robotsRules = robots().rules;
  for (const rule of Array.isArray(robotsRules) ? robotsRules : [robotsRules]) {
    assert.ok(rule.disallow?.includes("/admin"));
    assert.ok(rule.disallow?.includes("/sl/admin"));
  }
});

test("admin requests apply the HTTP gate to HTML, RSC, prefetch and routed URLs", async (t) => {
  const fixture = {
    ADMIN_USER_ID: administrator.id,
    NEXT_PUBLIC_SUPABASE_URL: "https://admin-fixture.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture-publishable-key",
    SUPABASE_SECRET_KEY: "fixture-secret-key",
  };
  for (const [key, value] of Object.entries(fixture)) {
    const original = process.env[key];
    t.after(() => {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    });
    process.env[key] = value;
  }
  const { config, proxy } = await import("../src/proxy");
  const { getPathMatch } = await import("next/dist/shared/lib/router/utils/path-match.js");
  const headerRules = await nextConfig.headers!();
  let upstream = () => Response.json(administrator);
  const fetchAuth = t.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    assert.equal(input, fixture.NEXT_PUBLIC_SUPABASE_URL + "/auth/v1/user");
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer fixture-access-token");
    return upstream();
  });
  const paths = [
    "/admin", "/admin/statystyki", "/admin.rsc", "/admin.segments/_tree.segment.rsc",
    "/admin/statystyki/csv", "/admin/operacje", "/%61dmin",
  ];
  for (const path of [...paths, ...removedAdminPaths]) {
    const url = origin + path;
    const headers = { rsc: "1", "next-router-prefetch": "1" };
    assert.ok(unstable_doesMiddlewareMatch({ config, url, headers, nextConfig }), path);
    const response = await proxy(new NextRequest(url, { headers }));
    const available = paths.includes(path);
    assert.equal(response.status, available ? 307 : 404, path);
    assert.equal(response.headers.get("location"), available ? origin + signInPath("/admin", "pl") : null);
    for (const { key, value } of ADMIN_PRIVATE_HEADERS) assert.equal(response.headers.get(key), value, path);
    if (!path.includes("%")) {
      const configured = new Map(headerRules.filter((rule) => getPathMatch(rule.source)(path))
        .flatMap((rule) => rule.headers.map(({ key, value }) => [key, value] as const)));
      for (const { key, value } of ADMIN_PRIVATE_HEADERS) assert.equal(configured.get(key), value, path);
      const csp = configured.get("Content-Security-Policy");
      assert.ok(csp, path);
      assert.doesNotMatch(csp, /stats\.szram\.uk/, path);
    }
  }
  const action = await proxy(new NextRequest(origin + "/admin/operacje", { method: "POST" }));
  assert.equal(action.status, 303);
  assert.equal(action.headers.get("location"), origin + "/konto?dalej=%2Fadmin");
  assert.equal(unstable_doesMiddlewareMatch({ config, url: origin + "/statystyki", nextConfig }), false);
  assert.equal(unstable_doesMiddlewareMatch({ config, url: origin + "/sl/statistika", nextConfig }), false);
  assert.equal(fetchAuth.mock.callCount(), 0);

  const session = {
    access_token: "fixture-access-token",
    refresh_token: "fixture-refresh-token",
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: "bearer",
    user: administrator,
  };
  const cookie = `sb-admin-fixture-auth-token=base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
  for (const path of removedAdminPaths) {
    const result = await proxy(new NextRequest(origin + path, { headers: { cookie, rsc: "1" } }));
    assert.equal(result.status, 404, path);
    assert.equal(result.headers.get("x-middleware-next"), null, path);
  }
  const blockedAction = await proxy(new NextRequest(origin + "/sl/admin/operacje", { method: "POST", headers: { cookie } }));
  assert.equal(blockedAction.status, 404);
  assert.equal(fetchAuth.mock.callCount(), 0);

  const request = () => new NextRequest(origin + "/admin/operacje.rsc", { headers: { cookie, rsc: "1" } });
  const success = await proxy(request());
  assert.equal(success.headers.get("x-middleware-next"), "1");
  assert.equal(success.headers.get("cache-control"), "private, no-store");

  // The same old cookie must fail if live Auth returns a different or revoked user.
  upstream = () => Response.json({ ...administrator, id: "11111111-2222-4333-8444-555555555555" });
  const forbidden = await proxy(request());
  assert.equal(forbidden.status, 403);
  assert.match(await forbidden.text(), /To konto nie ma dostępu/);
  upstream = () => Response.json({ code: "session_not_found", msg: "Session revoked" }, {
    status: 403,
    headers: { "X-Supabase-Api-Version": "2024-01-01" },
  });
  const revoked = await proxy(request());
  assert.equal(revoked.headers.get("location"), origin + "/konto?dalej=%2Fadmin");
  assert.equal(revoked.cookies.get("sb-admin-fixture-auth-token")?.maxAge, 0);
  assert.equal(fetchAuth.mock.callCount(), 3);

  delete process.env.ADMIN_USER_ID;
  const unavailable = await proxy(new NextRequest(origin + "/admin"));
  assert.equal(unavailable.status, 503);
  const body = await unavailable.text();
  assert.match(body, /Panel jest niedostępny/);
  assert.doesNotMatch(body, /ADMIN_USER_ID|fixture-secret-key|admin@dziader\.si/);
  assert.equal(fetchAuth.mock.callCount(), 3);
});

test("Umami drops admin URLs and admin sign-in visits and removes admin referrers", () => {
  for (const url of [
    "/admin", "/admin/statystyki?source=private", "/sl/admin/operacije.rsc", "/pl/admin", "/si/admin",
    "/sl/racun?dalej=%2Fsl%2Fadmin", "/auth/callback?dalej=%2Fkonto%3Ftryb%3Dhaslo%26dalej%3D%252Fadmin",
  ]) {
    assert.ok(isAdminAnalyticsLocation(url, origin), url);
    assert.equal(analyticsPayload({ url, title: "Private" }, origin), null, url);
    assert.deepEqual(analyticsPayload({ url: "/atlas", referrer: url, title: "Private" }, origin), { url: origin + "/atlas" });
  }
  assert.deepEqual(analyticsPayload({ url: "/sl/statistika", referrer: "/sl/racun" }, origin), {
    url: origin + "/sl/statistika",
    referrer: origin + "/sl/racun",
  });
});
