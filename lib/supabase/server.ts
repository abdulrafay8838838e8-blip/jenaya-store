import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseKey, supabaseUrl } from "@/lib/env";

/** httpOnly keeps the administrator's session out of reach of any script on the page. */
export const sessionCookie = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production" && !supabaseUrl().startsWith("http://"),
  path: "/",
} as const;

/** Client that acts as the signed-in administrator. Row Level Security still applies. */
export async function sessionClient() {
  const store = await cookies();
  return createServerClient(supabaseUrl(), supabaseKey(), {
    cookieOptions: sessionCookie,
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, { ...options, ...sessionCookie });
        } catch {
          // Called while rendering a page, where cookies are read-only. proxy.ts refreshes them instead.
        }
      },
    },
  });
}
