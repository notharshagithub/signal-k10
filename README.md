# Signal K10 — AI Financial Filing Analyst

Upload a 10-K, 10-Q or earnings transcript and get structured financial figures, management tone, risk factors, peer benchmarks and a draft investment memo.

Built with Next.js 16, TypeScript, Supabase, Groq and LlamaParse.

## What it does

| Area | Details |
|---|---|
| **Upload** | PDF, HTML, DOCX or TXT, up to 50 MB |
| **Metrics** | Revenue, profit, margins, cash flow, capital spending, debt, cash, EPS and shares, with prior-year figures and changes |
| **Tone** | Sentiment, confidence and hedging scores with key phrases |
| **Risks** | Categorised and rated risk factors, compared with the prior year's filing (new, escalated, unchanged, removed) |
| **Benchmarks** | Side-by-side figures across companies and years |
| **Memo** | Company overview, financial summary, bull case, bear case, key risks and open questions, exportable to PDF |

## Properties

- **Whole-document analysis.** Large filings are split into parts that fit the model's limits, and the results are merged.
- **Quota aware.** When the AI quota runs out, the document stays queued and resumes on its own. Finished parts are cached, so they are not paid for twice.
- **Survives restarts.** Unfinished analyses resume when the server starts.
- **Private by default.** Sign-in is required, files are stored privately, and only accounts with the `analyst` role can read data.
- **Local embeddings.** Risk comparison runs on your machine and needs no API key.

## Requirements

- Node.js 20 or newer
- A [Supabase](https://supabase.com) project
- A [Groq](https://console.groq.com/keys) API key
- A [LlamaParse](https://cloud.llamaindex.ai) API key
- Internet access on first run, to download the embedding model

## Setup

1. **Install**

   ```bash
   npm install
   ```

2. **Configure.** Copy the example file and fill in your keys.

   ```bash
   cp .env.example .env.local
   ```

3. **Create the database.** Open the Supabase SQL Editor, paste all of `supabase/setup_all.sql` and run it. This creates the tables, the private storage bucket and the access rules.

4. **Create your login**

   ```bash
   node create_user.js you@example.com
   ```

5. **Run**

   ```bash
   npm run dev
   ```

   Open <http://localhost:3000>. For production, use `npm run build` and then `npm start`.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Publishable key, safe for the browser |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Secret key, server only |
| `GROQ_API_KEY` | Yes | Analysis model |
| `LLAMA_CLOUD_API_KEY` | Yes | Document parsing |
| `GROQ_MODEL` | No | Default `openai/gpt-oss-120b` |
| `LLM_RPM_LIMIT` | No | Requests per minute, default 30 |
| `LLM_MAX_CHUNKS` | No | Most parts analysed per step; 0 (default) means all |
| `LLAMA_PARSE_PREMIUM` | No | `true` for higher-quality parsing at many more credits per page |
| `DATABASE_POOLED_URL` | No | Only for `node setup_db.js` |

Never commit `.env.local`.

## How it works

```mermaid
flowchart LR
    A[Upload] --> B[Job queue]
    B --> C[LlamaParse to Markdown]
    C --> D[Split into SEC sections]
    D --> E[Metrics]
    D --> F[Tone]
    D --> G[Risks]
    G --> H[Compare with prior year]
    E & F & H --> I[Investment memo]
```

## Project layout

| Path | Contents |
|---|---|
| `src/app/` | Pages and API routes |
| `src/components/` | Interface components |
| `src/lib/pipeline/` | Job queue, analysis steps, text splitting |
| `src/lib/nim/` | Model client, prompts and rate limiter |
| `src/lib/parser/` | LlamaParse client and section splitter |
| `src/proxy.ts` | Sign-in check for pages |
| `supabase/` | Database schema and access rules |
| `sample_data/` | A small fictional filing to try |

The built-in tests are on the **Tests** page in the app.

## Limits

- **Verify figures against the filing.** Extraction was accurate on the few documents tested, but memos can overstate or misread.
- **Free AI quotas are small.** A full 10-K can use a day or more of Groq's free tier.
- **One server process.** The job queue is not designed for several instances.
- **ROIC on the Benchmarks page is a rough estimate** (operating income divided by debt).

## License and credit

MIT License. Based on [ThereIsSomething/Signal](https://github.com/ThereIsSomething/Signal), Copyright (c) 2026 Signal Intelligence.
