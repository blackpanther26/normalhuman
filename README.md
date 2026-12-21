# NormalHuman

NormalHuman is a Gmail client built with Next.js and TypeScript. Search by keyword, meaning or both in your browser. Choose **Gmail** to search your full mailbox.

[Try guest mode](https://normalhuman-two.vercel.app/demo/) without signing in. It uses the same inbox, search controls and email reader with sample messages. Drafts stay in your browser, suggestions use local templates and sending is simulated.

## Run locally

Use Node.js 26.x and npm.

```sh
npm ci
npm run dev
```

The first run downloads and verifies MiniLM from Hugging Face. Open [the local demo](http://localhost:3000/demo/).

## Connect Gmail

Copy [.env.example](.env.example) to `.env.local`. Follow the [Google setup guide](docs/DEPLOYMENT.md) to enable the Gmail API and set `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. Restart the dev server and open [localhost:3000](http://localhost:3000/).

Opening an unread thread marks it read in Gmail. Confirming **Send via Gmail** sends real mail.

The browser indexes up to 240 threads in unencrypted IndexedDB storage. Choose **Enable semantic search** to generate embeddings locally. Signing out clears the index.

## Optional AI

Set `GOOGLE_CLIENT_SECRET`, `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` on the server. One Google sign-in covers Gmail and [Cloudflare Workers AI](docs/AI_FEATURES.md).

For summaries, inbox questions and writing suggestions, review the text before sharing it with Cloudflare or use local rules. Attachments are excluded.

## Tests

Stop the dev server first. Playwright uses Chrome to compare the guest and Gmail layouts and test mailbox actions with Google, Gmail and Cloudflare mocked.

```sh
npm run check
npm run build
npm test
```

[Code guide](docs/CODEBASE_GUIDE.md) · [Architecture](docs/ARCHITECTURE.md) · [Deployment](docs/DEPLOYMENT.md)
