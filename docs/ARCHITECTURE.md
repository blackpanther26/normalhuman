# Architecture

## Runtime boundary

Next.js generates static HTML, CSS, JavaScript and local fonts. The mail client loads after hydration because storage, text editing and browser inference use Web APIs. The server only delivers files. No runtime API, provider callback, mail transport, user database, remote images or hosted inference is part of this distribution.

## State and data flow

1. The browser reads `normalhuman.guest.v1`. Zod checks the saved workspace. A new visitor gets time-relative synthetic threads with example-domain addresses. Unreadable data remains untouched until an explicit reset.
2. The active account scopes every list and assistant query. A thread holds ordered messages, an optional draft, labels, flags, a primary folder and optional wake timestamp. Sent derives from the sender history. Drafts and Starred are also derived, so a reply can appear in both Inbox and Sent. Trash takes precedence.
3. React derives filtered lists and the selected conversation. Tiptap changes update the draft. Simulate send validates recipients and content, appends a local message and clears the draft. Stored rich text is sanitized with an allowlist for editing and display. Suggestions enter the document as text.
4. Workspace changes serialize to localStorage. A failed write displays a temporary-session warning. Snooze deadlines are checked on load and every 15 seconds while running. Background tabs can delay timers.

## Limits and isolation

The storage boundary is a browser profile and origin. People sharing a profile share a workspace. The two sample accounts are a navigation feature, not a security boundary. Local storage is unencrypted, quota-limited and last-writer-wins across tabs. Use a single tab for editing. Clearing site data loses changes. There is no background delivery, real attachment storage or cross-device sync.

## Historical database

The retained Prisma schema models User → Account → Thread → Email, account-scoped addresses and per-message attachments. The old account row held OAuth credentials, a cursor and an Orama index. Prisma is an ORM. Guest mode has no need for a database server. The legacy endpoints, middleware and provider SDKs are excluded from this branch. Read [the audit](AUDIT.md) before considering connected mail again.
