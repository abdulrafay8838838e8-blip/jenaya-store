import { type NextRequest, NextResponse } from "next/server";
import { sessionClient } from "@/lib/supabase/server";

/** The emailed link lands here with a one-time code, which only the browser that asked for it can use. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const ok = code && !(await (await sessionClient()).auth.exchangeCodeForSession(code)).error;
  return NextResponse.redirect(new URL(ok ? "/admin/reset" : "/admin/forgot?expired=1", request.nextUrl.origin));
}
