# NormalHuman

A Gmail client with browser-local search. Google sign-in, inbox and thread reads, refresh, and semantic search passed a read-only test with a real account on localhost. Gmail writes and delivery have only been tested with mocks. Each deployment needs its own [Google OAuth configuration](docs/DEPLOYMENT.md) to enable sign-in.

- **/ and /mail/** connect to Gmail through Google Identity Services. Opening an unread conversation marks it read in Gmail. Use Mark unread to undo. Read threads, change labels, archive, mark read, compose, reply, forward, download attachments and manage Gmail drafts. Confirming Send via Gmail is a real delivery request. Drafts require an explicit save.
- **Reading** shows formatted mail and embedded images. Choose **Show images** for one message or **Show images for this session** to load external images in messages you open until reload or sign-out. **Original colors** restores the sender’s styling in dark mode. **Plain text** switches views. External image requests may reveal an open to the sender.
- **/demo/** is a separate synthetic mailbox with simulated sending. It has no Gmail connection.
- **Search** uses local Orama text retrieval or optional 384-dimensional MiniLM embeddings. Choose Gmail for server-side Gmail queries.
- **Generation** uses [Cloudflare Workers AI](docs/AI_FEATURES.md) after you review and approve each request. Summaries, inbox questions, drafts, replies and autocomplete have labeled local fallbacks. The sample mailbox uses only local rules.
- **Privacy** — The active Gmail grant survives same-tab reloads until expiry using encrypted session storage. The Gmail index is an unencrypted, account-specific IndexedDB cache. Sign out before leaving a shared device. See /privacy/.

## Run locally

Use Node.js 26.x, npm and a recent Chrome browser. Follow [Google setup](docs/DEPLOYMENT.md) to enable live sign-in. Gmail alone requires the public web client ID. To enable AI for every connected Gmail account, set the matching server-only `GOOGLE_CLIENT_SECRET` and the [Workers AI settings](docs/AI_FEATURES.md). One Google popup covers the mailbox and AI.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Without a client ID, the home page offers the demo and explains that Gmail is unavailable. First build downloads pinned model assets from Hugging Face and verifies their hashes. Stop the development server before building.

```sh
npm run build
npm run check
npm test
npm start
```

Playwright starts the production server on port 3287 with a mock client ID. Tests intercept Google authorization, Gmail and AI calls. They need no mailbox or API key. They never deliver mail. If Chrome is unavailable, run `npx playwright install chromium` and `PW_BROWSER=chromium npm test`.

[Audit](docs/AUDIT.md) · [Architecture](docs/ARCHITECTURE.md) · [Code guide](docs/CODEBASE_GUIDE.md) · [AI features](docs/AI_FEATURES.md) · [Deployment and quotas](docs/DEPLOYMENT.md)
