// Runs once when the server starts
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { resumeUnfinished } = await import("@/lib/pipeline/queue");
  await resumeUnfinished().catch((error) => console.error("[Queue] Resume failed:", error.message));
}
