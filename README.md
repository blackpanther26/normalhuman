# NormalHuman

[Open NormalHuman](https://normalhuman-two.vercel.app/) · Vercel Hobby · Guest mode

Explore a simulated inbox without signing in. Both `/` and `/mail/` open the same guest workspace. Switch between Alex and Field Studio using the account menu. **Simulate send only adds a message in this browser.** Use sample text, especially on shared devices.

- Read threaded conversations, filter unread, search within a folder or use All mail. Combine words with `is:starred` and `is:unread`.
- Star, label, archive to Done, mute, snooze for an hour, trash and restore.
- Save rich-text drafts, reply, add Cc recipients and review writing suggestions. Ask your inbox links to matching sources. An available on-device model is optional. Local rules work without a model.
- Switch themes and resize desktop panes. On mobile, open Folders for navigation. Ctrl/⌘ K opens commands. G then I, D or S changes folders. Ctrl/⌘ J requests autocomplete in the editor.
- Reset guest replaces both synthetic mailboxes in this browser. The theme is stored separately.

## Local setup

Use Node.js 26.x with npm and a modern browser. No .env, database, provider API keys or paid services are needed.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Stop dev before building. For the production package and browser tests, run the following from the repository root.

```sh
npm run check
npm run build
npm test
npm start
```

Tests use installed Google Chrome by default. Alternatively run `npx playwright install chromium` and `PW_BROWSER=chromium npm test`. The production preview binds to http://127.0.0.1:3000. Browser data is separate for each origin.

## Stack and public deployment

Next.js 16 App Router, React 19, strict TypeScript, Tailwind, Radix, Tiptap, Zod and localStorage. The export runs entirely in the browser. Follow the [Vercel Hobby steps](docs/DEPLOYMENT.md) to publish the static package and verify an anonymous session. The former connected client remains available in Git at 6fc60b3. Its credentials do not enable live mail in this build.

[Audit](docs/AUDIT.md) · [Architecture](docs/ARCHITECTURE.md) · [Code guide](docs/CODEBASE_GUIDE.md) · [AI features](docs/AI_FEATURES.md) · [Interview prep](docs/INTERVIEW_PREP.md)
