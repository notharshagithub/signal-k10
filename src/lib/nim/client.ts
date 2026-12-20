// ═══════════════════════════════════════════════════════════════════════════════
// LLM Client
// Chat runs on Groq (OpenAI-compatible); embeddings run locally
// ═══════════════════════════════════════════════════════════════════════════════

import OpenAI from "openai";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

let nimClient: OpenAI | null = null;

/**
 * Wait out per-minute limits, but not long ones (the daily quota): the SDK
 * would sleep for hours. Those are left to the job queue to reschedule.
 */
async function failFastOnLongWaits(input: string | URL | Request, init?: RequestInit) {
  const response = await fetch(input, init);
  if (response.status !== 429 || Number(response.headers.get("retry-after")) <= 60) return response;

  const headers = new Headers(response.headers);
  headers.set("x-should-retry", "false");
  return new Response(response.body, { status: response.status, headers });
}

export function getNimClient(): OpenAI {
  if (nimClient) return nimClient;

  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is required");
  }

  nimClient = new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1",
    // Rate-limited requests (429) wait for the server's retry-after, then retry
    maxRetries: 8,
    fetch: failFastOnLongWaits,
  });

  return nimClient;
}

export const NIM_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
export const NIM_EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || "Xenova/bge-large-en-v1.5";
export const NIM_RPM_LIMIT = parseInt(process.env.LLM_RPM_LIMIT || "30", 10);

/**
 * Send a chat completion request to Nvidia NIM.
 * Always use the rate limiter wrapper instead of calling this directly.
 */
export async function nimChatCompletion(
  messages: OpenAI.Chat.ChatCompletionMessageParam[],
  options?: {
    temperature?: number;
    maxTokens?: number;
  }
): Promise<OpenAI.Chat.ChatCompletion> {
  const request: OpenAI.Chat.ChatCompletionCreateParamsNonStreaming = {
    model: NIM_MODEL,
    messages,
    temperature: options?.temperature ?? 0.1,
    max_tokens: options?.maxTokens ?? 3000,
    // Every prompt asks for JSON
    response_format: { type: "json_object" },
    // Keep reasoning from using up the output budget
    ...(NIM_MODEL.includes("gpt-oss") && { reasoning_effort: "low" as const }),
  };

  // Finished replies are saved, so a run that stops (for example at the daily
  // quota) does not pay again for the same text when the file is re-uploaded
  const hash = createHash("sha256").update(JSON.stringify(request)).digest("hex");
  const cacheFile = join(process.cwd(), ".cache", "llm", `${hash}.json`);
  try {
    return JSON.parse(await readFile(cacheFile, "utf8"));
  } catch {
    // Not answered before
  }

  const response = await getNimClient().chat.completions.create(request);

  // Cut-off replies are not worth keeping
  if (response.choices[0]?.finish_reason === "stop") {
    await mkdir(dirname(cacheFile), { recursive: true });
    await writeFile(cacheFile, JSON.stringify(response));
  }

  return response;
}

let extractor: Promise<FeatureExtractionPipeline> | null = null;

/**
 * Generate 1024-dim embeddings locally (Groq has no embeddings API).
 * The model is downloaded on first use and cached.
 */
export async function nimEmbedding(
  input: string | string[]
): Promise<number[][]> {
  extractor ??= pipeline("feature-extraction", NIM_EMBEDDING_MODEL, { dtype: "q8" }).catch(
    (error) => {
      extractor = null;
      throw error;
    }
  );
  const embed = await extractor;
  const texts = Array.isArray(input) ? input : [input];
  const output: number[][] = [];

  // Small batches keep memory use low
  for (let i = 0; i < texts.length; i += 8) {
    const batch = await embed(texts.slice(i, i + 8), { pooling: "cls", normalize: true });
    output.push(...(batch.tolist() as number[][]));
  }

  return output;
}
