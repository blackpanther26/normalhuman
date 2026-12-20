# Gmail revision · 20 December 2026

Reviewed the original 6fc60b3 implementation and the 4fbdef2 guest release. The guest-only approach removed the product’s core purpose. The local correction keeps Next.js 16, React 19, Node 26, the three-pane design, editor, themes and separate demo. The current source needs a Next.js server for the optional writer and public configuration. The historical static instructions below describe only the previous release.

| Component   | Original                    | Guest release          | Gmail revision                                                |
| ----------- | --------------------------- | ---------------------- | ------------------------------------------------------------- |
| Identity    | Clerk                       | None                   | Google Identity Services, encrypted tab session               |
| Mail        | Aurinko and tRPC            | Synthetic              | Gmail REST from the browser                                   |
| Persistence | Prisma/PostgreSQL           | localStorage           | Gmail plus account-scoped IndexedDB index                     |
| Retrieval   | Orama and Gemini embeddings | Word matching          | Orama and local normalized MiniLM vectors                     |
| Assistance  | Gemini API                  | Browser model or rules | Cloudflare Workers AI with per-request review and local rules |
| Runtime     | Next.js                     | Static export          | Next.js on Node 26                                            |

## Test evidence

- Fresh npm ci and model provisioning in an empty directory succeeded. npm audit reported zero findings after upgrading Transformers.js. npm warns about end-of-support ESLint 9 in development.
- Strict TypeScript, ESLint and production build passed. A separate Chrome smoke check confirmed setup guidance without credentials, a working privacy page and a disabled server writer.
- 37 checks cover the guest demo, Gmail UI, AI consent and redaction, same-origin access, token verification, limits, provider errors and local fallback. They use intercepted Google traffic and mocked Cloudflare responses.
- Synthetic Gmail tests covered automatic read state, rollback, manual unread, cached opens, composer padding, reload and sign-out. Synthetic HTML tests verified styled links, embedded images, remote image blocking and opt-in, mobile rendering and plain-text fallback when a Gmail body part fails. Live HTML rendering remains unverified.
- Browser layout checks cover the first and last selection gaps, composer focus borders, long attachment names, scrolling with 40 labels, and desktop, phone and landscape viewports as narrow as 320 pixels.
- Synthetic newsletter tests check dark theme contrast on the main mail surfaces, sender color restoration, HTTPS retries, session image controls and readable fallbacks. Individual sender hosts were not contacted.
- Actual Chrome WASM inference and Orama returned the puppy vaccination thread first for “canine immunization clinic”. The tests also verified vector persistence after reauthorization, older-page indexing, stale history recovery, blocked-model fallback and account cleanup.
- On 20 December 2026, Google sign-in on localhost loaded a real Gmail inbox. Refresh returned the same first page in the same order. This earlier live test predates automatic mark-as-read. A query with no keyword matches returned three results in both semantic and hybrid modes. Both ranked a relevant conversation first.
- The live test used read operations only. Incoming message changes, Gmail writes and delivery remain covered by mocks only. Separate live Cloudflare checks used synthetic text for all five actions. Llama 3.3 70B retained an action item the smaller model missed. The full signed-in AI workflow has only been tested with mocks. After the merge of PR #4, the production home page displayed a missing Google client ID notice on 20 December 2026. An isolated local build without credentials showed the demo link on both entry routes and returned HTTP 503 for the writer. See [configuration](DEPLOYMENT.md).

## Historical guest restoration audit · 19 December 2026

Baseline [6fc60b3](https://github.com/blackpanther26/normalhuman/tree/6fc60b3) matched GitHub HEAD and the clean local checkout. The README's Vercel URL returned HTTP 404. No production keys, mailbox contents or provider accounts were used. Credential expiry and billing status remain unknown.

| Area                         | Evidence from the baseline                                                                                                                                                                                                                                                             | Decision                                                                                      |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Next.js 15.1.4, React 18, TS | Build ignored type and lint errors. Environment validation required DATABASE_URL. npm advisory feed flagged Next.js and axios among others. No automated workflow tests.                                                                                                               | Upgrade and enforce type checks. Publish static output only.                                  |
| Entry and identity           | Clerk protected even the account-link landing page. A public webhook wrote user data without signature verification.                                                                                                                                                                   | Remove auth and webhook from guest distribution.                                              |
| Sync and storage             | Aurinko OAuth, Vercel background task, public initial-sync trusting body IDs, delta polling on thread reads. PostgreSQL via Prisma stored access tokens, contacts, attachments, threads and messages. The sync path advances cursors before confirming writes and logs sensitive data. | Never connect production data. The legacy schema is available in Git history.                  |
| Isolation                    | Thread list and reply lookup lack account filters even after account authorization. Chat accepts account ID without ownership check.                                                                                                                                                   | Exclude all legacy API handlers, server actions and secrets. Do not redeploy the old backend. |
| Mail UI                      | Resizable panes, date groups, themes, account switching, keyboard commands, Tiptap compose and reply exist. Management controls lack handlers. Done shows the same list. No local draft lifecycle.                                                                                     | Preserve UI patterns, add real local actions and separate synthetic accounts.                 |
| Search and AI                | Orama JSON per account, 768-dimensional embedding-001 vectors, gemini-pro for chat, compose and completion. Embedding failure can interrupt ingestion. The README privacy promise conflicts with sending mail content to Gemini.                                                       | Separate local text search from optional on-device inference. Label deterministic results.    |

The original connected flows are **unverified**. The snapshot above retains the complete code for future authorized integration work. Guest mode deliberately cannot deliver mail, fetch attachments, authenticate real users or sync devices.

## Restoration checks

The baseline production audit reported 38 findings (4 critical, 27 high, 6 moderate, 1 low). The new lockfile returned zero findings with npm audit, including development dependencies, on 19 December 2026. This is a point-in-time package check. npm warned that ESLint 9 is out of support. It is a development tool only.

Clean npm ci, strict TypeScript, ESLint, the production export and twelve Chrome workflows passed locally. Tests cover isolated guest sessions, storage recovery and quota failure, search, simulated mail, rich formatting, management, keyboard navigation, mobile viewport and model adapters. No real account, physical mobile device or live AI model was exercised.
