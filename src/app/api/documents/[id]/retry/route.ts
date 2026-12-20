import { NextResponse, after } from "next/server";
import { rejectUnauthorized } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { enqueueDocument } from "@/lib/pipeline/queue";
import { RATE_LIMITS, checkRateLimitWithResponse } from "@/lib/rate-limit/api-rate-limiter";

/** Re-queue a failed document, using the file already stored. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await rejectUnauthorized();
  if (denied) return denied;
  const limited = checkRateLimitWithResponse(request, RATE_LIMITS.MUTATION);
  if (limited) return limited;

  const { id } = await params;
  const { data, error } = await createAdminClient()
    .from("documents")
    .update({ status: "uploaded", error_message: null })
    .eq("id", id)
    .eq("status", "failed")
    .select("id");

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data.length) return NextResponse.json({ error: "Only failed documents can be retried" }, { status: 409 });

  after(() => enqueueDocument(id));
  return NextResponse.json({ success: true });
}
