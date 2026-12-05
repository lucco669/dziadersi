import "server-only";

import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { signInPath } from "@/lib/account";
import { createAdminClient, hasAdmin } from "@/lib/supabase/admin";
import { hasAuth } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { checkAdminAccess } from "./authorization";
import { ADMIN_PATH } from "./paths";

// React shares the verification among components during this render only.
const verifiedAccess = cache(async () => {
  await connection();
  return checkAdminAccess({
    adminId: process.env.ADMIN_USER_ID,
    configured: hasAuth && hasAdmin,
    getUser: async () => (await createClient()).auth.getUser(),
  });
});

export async function requireAdmin(locale: string) {
  if (locale !== "pl") notFound();
  const access = await verifiedAccess();
  if (access.status === "guest") redirect(signInPath(ADMIN_PATH, locale));
  if (access.status !== "authorized") notFound();

  return { user: access.user, admin: createAdminClient() };
}
