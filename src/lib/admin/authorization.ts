import { isAuthSessionMissingError, type SupabaseClient, type User } from "@supabase/supabase-js";

const ADMIN_EMAIL = "admin@dziader.si";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INVALID_SESSION = new Set([
  "bad_jwt",
  "invalid_jwt",
  "user_not_found",
  "session_not_found",
  "session_expired",
  "refresh_token_not_found",
  "refresh_token_already_used",
]);

type AdminAccess =
  | { status: "authorized"; user: User }
  | { status: "guest" | "forbidden" | "unavailable" };

export async function checkAdminAccess({
  adminId,
  configured,
  getUser,
}: {
  adminId: string | undefined;
  configured: boolean;
  getUser: () => ReturnType<SupabaseClient["auth"]["getUser"]>;
}): Promise<AdminAccess> {
  if (!configured || adminId?.length !== 36 || !UUID.test(adminId)) return { status: "unavailable" };

  try {
    const { data: { user }, error } = await getUser();
    if (error) {
      if (isAuthSessionMissingError(error) || error.status === 401 || INVALID_SESSION.has(error.code ?? "")) {
        return { status: "guest" };
      }
      return { status: "unavailable" };
    }
    if (!user) return { status: "guest" };
    if (
      user.id.toLowerCase() !== adminId.toLowerCase() ||
      user.email !== ADMIN_EMAIL ||
      !user.email_confirmed_at ||
      !Number.isFinite(Date.parse(user.email_confirmed_at))
    ) return { status: "forbidden" };
    return { status: "authorized", user };
  } catch {
    return { status: "unavailable" };
  }
}
