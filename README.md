# NormalHuman

NormalHuman is a Gmail client built with Next.js and TypeScript. Keyword and semantic search run in your browser. Switch to **Gmail** to search the rest of your mailbox.

[Try the demo](https://normalhuman-two.vercel.app/demo/) without signing in. It uses sample mail and simulates sending.

## Run locally

Use Node.js 26.x and npm.

```sh
npm ci
npm run dev
```

The first run downloads MiniLM from Hugging Face and verifies the files. Open [localhost:3000/demo](http://localhost:3000/demo/) to try it locally.

## Connect Gmail

Copy [.env.example](.env.example) to `.env.local`. Follow the [Google setup guide](docs/DEPLOYMENT.md) to enable the Gmail API and set `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. Restart the dev server and open [localhost:3000](http://localhost:3000/).

Opening an unread thread marks it read in Gmail. Confirming **Send via Gmail** sends real mail.

The browser stores an unencrypted search index of up to 240 threads in IndexedDB. Choose **Enable semantic search** to generate embeddings locally. Signing out clears the index.

## Optional AI

To enable [Cloudflare Workers AI](docs/AI_FEATURES.md), set `GOOGLE_CLIENT_SECRET`, `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` on the server.

One Google sign-in covers Gmail and AI. You can summarize threads, ask about search results or get help writing a reply. Review and edit the text before sending it to Cloudflare, or use local rules instead.

## Tests

Stop the dev server first. Playwright uses Chrome and mocks Google, Gmail and Cloudflare.

```sh
npm run check
npm run build
npm test
```

[Code guide](docs/CODEBASE_GUIDE.md) · [Architecture](docs/ARCHITECTURE.md) · [Deployment](docs/DEPLOYMENT.md)
