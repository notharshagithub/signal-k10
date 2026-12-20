// ═══════════════════════════════════════════════════════════════════════════════
// Job queue. The documents table is the queue: any document that is neither
// "completed" nor "failed" still needs work, so unfinished jobs are picked up
// again after a restart. Assumes a single server process.
// ═══════════════════════════════════════════════════════════════════════════════

import { createAdminClient } from "@/lib/supabase/admin";
import { runPipeline } from "@/lib/pipeline/orchestrator";

const state = ((globalThis as { __pipelineQueue?: { ids: Set<string>; tail: Promise<void> } })
  .__pipelineQueue ??= { ids: new Set<string>(), tail: Promise.resolve() });

/** Add a document; jobs run one at a time, in order. */
export function enqueueDocument(documentId: string): Promise<void> {
  if (state.ids.has(documentId)) return state.tail;
  state.ids.add(documentId);
  state.tail = state.tail
    .then(() => processDocument(documentId))
    .catch((error) => console.error(`[Queue] ${documentId}:`, error instanceof Error ? error.message : error))
    .finally(() => state.ids.delete(documentId));
  return state.tail;
}

/** Re-queue everything a previous run left unfinished. */
export async function resumeUnfinished(): Promise<void> {
  const { data, error } = await createAdminClient()
    .from("documents")
    .select("id")
    .not("status", "in", "(completed,failed)")
    .order("created_at");
  if (error) throw new Error(error.message);
  if (data.length) console.log(`[Queue] Resuming ${data.length} unfinished document(s)`);
  data.forEach((d) => void enqueueDocument(d.id));
}

async function processDocument(documentId: string): Promise<void> {
  const supabase = createAdminClient();
  const { data: doc } = await supabase
    .from("documents")
    .select("*, companies(name)")
    .eq("id", documentId)
    .maybeSingle();

  // Deleted or stopped while waiting
  if (!doc || doc.status === "completed" || doc.status === "failed") return;

  // Drop any "waiting for quota" note from an earlier attempt
  await supabase.from("documents").update({ error_message: null }).eq("id", documentId);

  try {
    const { data: file, error } = await supabase.storage.from("documents").download(doc.file_path);
    if (error || !file) throw new Error(`Could not read the stored file: ${error?.message}`);

    // Clear whatever an interrupted run left behind
    for (const table of ["document_sections", "financial_metrics", "tone_analyses", "risk_factors", "investment_memos", "pipeline_runs"]) {
      await supabase.from(table).delete().eq("document_id", documentId);
    }
    await supabase.from("risk_comparisons").delete().eq("current_document_id", documentId);

    await runPipeline(
      documentId,
      Buffer.from(await file.arrayBuffer()),
      doc.file_name,
      doc.company_id,
      doc.companies.name,
      doc.filing_type,
      doc.fiscal_year,
      doc.fiscal_quarter
    );
  } catch (error) {
    if ((error as { status?: number }).status === 429) {
      await waitForQuota(documentId, error);
      return;
    }
    await supabase
      .from("documents")
      .update({ status: "failed", error_message: error instanceof Error ? error.message : "Unknown error" })
      .eq("id", documentId);
    throw error;
  }
}

/**
 * The provider's quota ran out: keep the document queued and try again later.
 * Finished parts are cached, so each attempt carries on where the last stopped.
 */
async function waitForQuota(documentId: string, error: unknown): Promise<void> {
  const header = (error as { headers?: Headers }).headers?.get("retry-after");
  const seconds = Math.min(Math.max(Number(header) || 1800, 60), 6 * 3600);
  const retryAt = new Date(Date.now() + seconds * 1000);

  const { data } = await createAdminClient()
    .from("documents")
    .update({
      status: "uploaded",
      error_message: `Waiting for AI quota. Retrying automatically after ${retryAt.toLocaleString()}.`,
    })
    .eq("id", documentId)
    // runPipeline marked it failed; leave it alone if the user stopped it
    .neq("error_message", "Pipeline stopped by user")
    .select("id");

  if (data?.length) setTimeout(() => void enqueueDocument(documentId), seconds * 1000).unref();
}
