# Code reading order

1. **src/app/page.tsx** reuses **src/app/mail/page.tsx**. The server passes only the public web client ID and AI availability flag to the browser.
2. **src/app/gmail/connect.tsx** starts the Google popup, calls Gmail profile, guards reconnects and handles sign-out and revocation. **src/lib/gmail/api.ts** centralizes authenticated requests, MIME parsing, thread changes and message construction.
3. **src/app/gmail/inbox.tsx** owns folder navigation, selection and actions. Follow list → thread → modify → thread refresh. **editor.tsx** shares the original Tiptap menu, saves Gmail drafts and requests explicit send confirmation.
4. **src/app/gmail/use-index.ts** reconciles history and passes compact rows from **src/lib/gmail/index.ts** to **search.worker.ts**. Trace initialize → put → pump → search. **scripts/models.mjs** prepares model files before development or production builds.
5. **src/app/gmail/assistant.tsx** handles AI preview, consent, identity and fallback. **src/app/api/write/route.ts** validates requests and limits usage. **config.ts** selects the model and calls Cloudflare. **src/lib/assist.ts** supplies local demo rules.
6. **src/app/demo/page.tsx** mounts the guest mailbox. **src/app/mail/mail.tsx** and **src/lib/mail.ts** are specific to synthetic mail. Never wire their simulated sends into Gmail.
7. **tests/gmail.spec.ts** intercepts GIS and Gmail while exercising real browser indexing. **tests/provider.spec.ts** mocks identity verification and upstream failures. **tests/mail.spec.ts** covers the optional demo.
