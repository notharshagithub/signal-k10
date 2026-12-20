import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ANALYST_ROLE } from "@/lib/auth/roles";

/** Returns a 401 response unless the caller is a signed-in analyst. */
export async function rejectUnauthorized(): Promise<NextResponse | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user?.app_metadata?.role === ANALYST_ROLE) return null;
  return NextResponse.json({ error: "Sign in required" }, { status: 401 });
}
