<div align="center">

# Signal K10

**Turn a 10-K, 10-Q or earnings transcript into figures, risks and an investment memo.**

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ECF8E?logo=supabase&logoColor=white)
![Groq](https://img.shields.io/badge/LLM-Groq-F55036)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue)

[Features](#features) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Configuration](#configuration) · [Troubleshooting](#troubleshooting)

![Metrics view](docs/doc-metrics.png)

</div>

---

## Why

Reading a filing by hand means hunting for the same numbers, comparing them with last year and working out what changed in the risk section. Signal K10 does that first pass for you and links the results back to the source document, so you can check them.

## Features

| | |
|---|---|
| **Financial metrics** | Revenue, profit, margins, cash flow, capital spending, debt, cash, EPS and shares, with prior-year figures and changes |
| **Management tone** | Sentiment, confidence and hedging scores, with the phrases behind them |
| **Risk factors** | Categorised, rated by severity and compared with the prior filing: new, escalated, unchanged or removed |
| **Investment memo** | Overview, financial summary, bull case, bear case, key risks and questions to investigate, exportable to PDF |
| **Benchmarks** | Companies and years side by side, with charts |
| **Source checking** | Open the original document beside the analysis and jump to quoted text |

### Built to cope with real filings

- **Reads long documents.** Text is split to fit the model's limits and the results are merged.
- **Waits out quotas.** A document that hits the AI limit stays queued and resumes by itself. Finished parts are cached.
- **Survives restarts.** Unfinished analyses are picked up when the server starts.
- **Private by default.** Sign-in, private file storage and database row-level security.
- **Local embeddings.** Risk matching runs on your machine, with no extra API key.

## Screenshots

| Dashboard | Risk factors |
|---|---|
| ![Dashboard](docs/dashboard.png) | ![Risk factors](docs/doc-risks.png) |

**Investment memo with evidence references**

![Investment memo](docs/doc-memo.png)

<sub>Screenshots show an excerpt of Coffee Holding Co.'s public 10-K for fiscal 2025.</sub>

## Quick start

### You need

- Node.js 20 or newer
- A [Supabase](https://supabase.com) project
- A [Groq API key](https://console.groq.com/keys)
- A [LlamaParse API key](https://cloud.llamaindex.ai)

### Steps

```bash
git clone https://github.com/notharshagithub/signal-k10.git
cd signal-k10
npm install
cp .env.example .env.local      # then fill in your keys
```

Set up the database: open the **SQL Editor** in Supabase, paste all of [`supabase/setup_all.sql`](supabase/setup_all.sql) and run it.

```bash
node create_user.js you@example.com   # create your login
npm run dev
```

Open <http://localhost:3000>, sign in and drop a filing on the dashboard. To try it without one, use `sample_data/ACME_10K_2023.pdf`, a small fictional filing.

The first analysis also downloads the embedding model when it needs risk matching, so it takes longer.

## How it works

```mermaid
flowchart TD
    A[Upload] --> S[(Private storage)]
    A --> Q[Job queue]
    Q --> P[LlamaParse: file to Markdown]
    P --> X[Split into SEC sections]
    X --> M[Extract metrics<br/>whole document]
    X --> T[Analyse tone<br/>management discussion]
    X --> R[Extract risks<br/>risk factors]
    R --> C[Match against prior year<br/>local embeddings]
    M --> N[Calculate margins and changes]
    N --> Memo[Write investment memo]
    T --> Memo
    C --> Memo
    Memo --> DB[(Postgres)]
    DB --> UI[Web interface]
```

Arithmetic such as margins and year-over-year changes is done in code, not left to the model.

## Configuration

Copy `.env.example` to `.env.local`. Never commit that file.

| Variable | Required | Description |
|---|:---:|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✓ | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | ✓ | Publishable key, safe in the browser |
| `SUPABASE_SERVICE_ROLE_KEY` | ✓ | Secret key, server only |
| `GROQ_API_KEY` | ✓ | Analysis model |
| `LLAMA_CLOUD_API_KEY` | ✓ | Document parsing |
| `GROQ_MODEL` | | Default `openai/gpt-oss-120b` |
| `LLM_RPM_LIMIT` | | Requests per minute. Default `30` |
| `LLM_MAX_CHUNKS` | | Cap on parts per step, to save quota. `0` (default) reads everything |
| `LLAMA_PARSE_PREMIUM` | | `true` for higher-quality parsing at many more credits per page |
| `DATABASE_POOLED_URL` | | Only for `node setup_db.js` |

### Saving quota

- Parsing results and finished AI replies are cached in `.cache/`, so re-uploading a file costs little or nothing.
- While experimenting, upload a few pages of a filing, or set `LLM_MAX_CHUNKS`.
- Leave `LLAMA_PARSE_PREMIUM` off unless tables come out garbled.

## API

All routes need a signed-in analyst and are rate limited where they change data.

| Method | Route | Does |
|---|---|---|
| `POST` | `/api/parse` | Upload a filing and queue it |
| `POST` | `/api/documents/:id/retry` | Re-queue a failed document |
| `POST` | `/api/pipeline/:id/stop` | Stop an analysis |
| `DELETE` | `/api/documents/:id` | Delete a document |
| `DELETE` | `/api/companies/:id` | Delete a company and its data |
| `GET` | `/api/test` | Run the built-in tests |

## Project layout

```text
src/
├── app/               pages and API routes
├── components/        interface components
├── lib/
│   ├── pipeline/      job queue, analysis steps, text splitting
│   ├── nim/           model client, prompts, rate limiter
│   ├── parser/        LlamaParse client, SEC section splitter
│   ├── auth/          roles and API guard
│   └── supabase/      database clients
├── proxy.ts           sign-in check for pages
└── instrumentation.ts resumes unfinished jobs at startup
supabase/              schema and access rules
sample_data/           fictional sample filing
```

**Database tables:** `companies`, `documents`, `document_sections`, `financial_metrics`, `tone_analyses`, `tone_embeddings`, `risk_factors`, `risk_embeddings`, `risk_comparisons`, `investment_memos`, `competitor_benchmarks`, `pipeline_runs`.

## Security

- Data and files are readable only by accounts with the `analyst` role. Create them with `create_user.js`; signing up through Supabase grants nothing.
- Writes happen on the server with the secret key.
- Files are served through links that expire after an hour.
- If a key or password is ever shared or committed, replace it.

## Accuracy

Checked by hand against the source on a few documents:

| Document | Key figures correct |
|---|---|
| 10-K excerpt, 10 of 70 pages (Coffee Holding Co.) | 14 / 14 |
| Quarterly results press release (TEN Holdings) | 11 / 11 |

This is a small sample, not a benchmark. **Verify figures against the filing before relying on them.** Memo wording in particular can overstate or misattribute causes.

## Limitations

- Free AI quotas are small. A full 10-K can use a day or more of Groq's free tier.
- The job queue assumes a single server process.
- ROIC on the Benchmarks page is a rough estimate (operating income divided by debt).
- The interface is designed for desktop screens.

## Troubleshooting

| Problem | What to do |
|---|---|
| "This account does not have access" | Create the login with `create_user.js`, not the Supabase dashboard |
| Document says "Waiting for AI quota" | Nothing. Leave the app running and it resumes |
| Document shows "failed" | Read the message, then press **Retry** |
| "Could not find the table" | Run `supabase/setup_all.sql` |
| Numbers in tables look wrong | Set `LLAMA_PARSE_PREMIUM=true` and upload again |

## License and credit

MIT License. Based on [ThereIsSomething/Signal](https://github.com/ThereIsSomething/Signal), Copyright (c) 2026 Signal Intelligence.
