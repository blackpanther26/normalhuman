# Private retrieval and writing

## Retrieval

The original Orama integration persisted a 768-dimensional Gemini index in PostgreSQL. The corrected implementation keeps Orama’s schema and hybrid retrieval pattern with local 384-dimensional vectors. The worker creates separate word and semantic indexes so full-text search remains available during model initialization and indexing.

1. Signing in starts a recent All mail page and indexes opened folder pages. Choose **Index older mail** to add another 12 threads. The newest 240 records are retained. Gmail mode can query outside this window. Only Gmail mode sends search terms to Google.
2. **Enable / retry semantic search** loads [Xenova/all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) lazily from the same origin. Transformers.js 4 uses a BERT tokenizer and quantized ONNX model on a single WASM worker thread. Files are pinned by revision and SHA-256 in scripts/models.mjs. Public assets use browser caching.
3. Four thread excerpts at a time are mean-pooled and normalized. Vectors must contain 384 finite components with unit norm. Label-only changes reuse vectors. A new model or incompatible text representation needs a new database version and model path.
4. Keyword uses Orama full-text ranking. Semantic uses vector similarity. Hybrid calls Orama hybrid search, then includes keyword matches missing from that result. Unread and starred filters apply inside the search. Results group by Gmail thread. The newest text takes priority, and older details may be truncated.

## Cloudflare Workers AI

NormalHuman uses the [Workers AI chat completions endpoint](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/) with `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. Generation runs on demand. It works independently of MiniLM. No browser language model is needed. The separate anonymous demo uses local excerpts and templates only.

### Local setup

1. Use the [Google test user setup](DEPLOYMENT.md). In a [Cloudflare Workers Free account](https://developers.cloudflare.com/workers-ai/platform/pricing/), create a [Workers AI API token](https://developers.cloudflare.com/workers-ai/get-started/rest-api/) scoped to that account. Keep the account on Free. Avoid gateway logging and caching.
2. Add these server variables to the ignored `.env.local` beside the existing Google client ID. Never prefix a server setting with NEXT_PUBLIC or commit credentials.

```dotenv
CLOUDFLARE_ACCOUNT_ID=your_32_character_account_id
CLOUDFLARE_API_TOKEN=your_workers_ai_token
AI_ALLOWED_EMAILS=your-google-account@example.com
```

3. Restart Next.js. Comma-separated exact Google addresses may be allowed. Missing settings leave AI disabled. The mail UI still works and labels local templates and excerpts.
4. Choose Summarize, Ask inbox after a local search, Suggest draft, Suggest reply or Autocomplete (Ctrl/⌘ J). The first AI request requires a separate Google identity check with the same account. The Google ID token stays in memory and goes to the NormalHuman server solely for verification. A failed or expired identity requires verification again.
5. Edit or remove sensitive details in the preview. Send to Cloudflare approves one request. Cancel sends nothing. Use local rules to get an excerpt or template without calling Cloudflare. Review generated text. Insert suggestion, Save draft and Send via Gmail are separate actions.

### Data flow and limits

The server checks request origin, verified Google ID token, matching account, allowlist, explicit consent, task and size. Only approved text and generation instructions go to Cloudflare. A question includes excerpts from at most four current search hits. A reply can include the recent thread. Autocomplete uses the subject and draft ending. No attachment data, raw HTML, Gmail access token, vector or recipient fields are included. Quoted text can still contain personal information. The server does not log prompts or responses. Use the [direct stateless API](https://developers.cloudflare.com/workers-ai/platform/data-usage/) without content logging at the host or any intermediary.

Each request allows 600 instruction characters and 4,000 context characters. The output cap is 96 tokens for autocomplete and 384 for the other actions. Per server instance, the limits are four calls per verified account per minute, 60 token checks per minute and 40 generation attempts per rolling day. Memory counters reset with the process and are independent across replicas. Cloudflare's Free plan enforces a separate 10,000-neuron daily limit. Usage depends on model and input length. The app never upgrades an account or retries generation automatically.

### Before public use

Mail excerpts pass through the application server and Cloudflare only after approval. Check the [Workspace user data policy](https://developers.google.com/workspace/workspace-api-user-data-developer-policy), privacy disclosure, host logging and [restricted scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification) before expanding beyond personal testing. Server processing can require an independent security assessment and recurring review. Keep AI off in production until the applicable requirements are resolved.
