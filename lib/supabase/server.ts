import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** True when the public Supabase env vars are set. */
export function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

/**
 * Supabase client for Server Components, Route Handlers, and Server Actions.
 * Uses the anon key and the user's cookies, so RLS policies still apply.
 *
 * Reads cookies, so with Cache Components enabled any component that calls
 * this must render inside a <Suspense> boundary.
 *
 * SUPABASE_SERVICE_ROLE_KEY is intentionally not used here. If you need it,
 * create a separate admin client and only import it from server-only code.
 */
export async function createClient() {
  const cookieStore = await cookies();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env and fill them in.",
    );
  }

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // Safe to ignore until auth/session refresh is added.
        }
      },
    },
  });
}
