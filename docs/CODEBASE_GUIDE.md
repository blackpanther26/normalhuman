# Codebase guide

Read the client in the following order.

1. **src/app/layout.tsx, page.tsx and mail/page.tsx** set the theme, font and loading state. Both routes reach the same client component.
2. **src/lib/mail.ts** defines the Zod schemas, seed data, address book and pure folder/search operations. Trace `belongs`, `matches`, `reply` and `send`.
3. **src/app/mail/mail.tsx** owns the workspace, filters, active dialog and responsive navigation. Follow `load` → `open` → `update` → the storage effect. `awaken` handles due snoozes.
4. **sidebar.tsx, thread-list.tsx and thread-display.tsx** render folder counts, search, date groups, participants, messages and actions. **common.tsx** contains the shared modal, initials and HTML allowlist.
5. **email-editor.tsx** handles Tiptap, autosave, validation and explicit suggestion insertion. **editor-menubar.tsx** retains the original formatting tools. **ask-ai.tsx** and **src/lib/assist.ts** implement retrieval and optional inference.
6. **tests/mail.spec.ts** exercises the built application. **scripts/pack.mjs** creates the Vercel static payload and hashes inline scripts for the security policy. **scripts/serve.mjs** previews those files locally.

## Request lifecycle

A GET for / or /mail/ loads a static shell, style, chunks and fonts. The client reads storage, computes the active view, and handles subsequent operations in memory. A simulated reply updates localStorage without an HTTP request. To debug a stale view, inspect account, folder, query and unread state before checking the storage key. Never paste private inbox data into a bug report.
