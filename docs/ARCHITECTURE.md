# Runtime architecture

## Boundaries

Next.js 16 and React 19 run on Node.js 26.x. The server supplies a Google web client ID, an AI availability flag, local assets and a separate writing endpoint. Mail operations follow a direct browser → Gmail API → browser path. The browser keeps its Gmail access token and search index. The optional [AI route](AI_FEATURES.md) processes only the text approved for each generation request, the requested action and identity verification data. It uses Cloudflare Workers AI with a server-only credential. Semantic retrieval remains local.

- Google Identity Services authorizes the single gmail.modify scope via a popup. The browser gets the mailbox identity from the authenticated Gmail profile. This establishes the active mailbox. It does not create a reusable server login.
- A valid grant can survive reload in the same tab. The browser encrypts the short-lived Gmail token using Web Crypto AES-GCM and a fresh IV. The ciphertext lives in sessionStorage. IndexedDB holds a non-exportable key per account. The Google profile must match before mail is shown. This protects against accidental plaintext storage. Same-origin scripts still have access to browser APIs. No refresh token is requested. Sign-out removes both the saved grant and its key. Disabled storage means another sign-in on reload. Expiry or a 401 locks the view. Reconnect must return the same address. Switch by signing out first. Disconnect additionally requests revocation.
- Gmail owns messages, labels and drafts. Thread lists page in groups of 12 with up to four concurrent fetches per list. The app reads full resources, shows text, and decodes attachments on demand. The browser builds RFC messages with MIMEText and encodes them as base64url. Reply messages use the original subject, thread ID, References and In-Reply-To when available. Sending requires an explicit confirmation. No automatic retries occur for delivery.
- Manual refresh and a 90-second foreground list timer reconcile Gmail history. Expired history or changes affecting over 16 threads trigger a bounded recent rebuild. The cursor travels with the cached index, and newer versions take precedence. The timer pauses during editing, detail views, search, heavy pagination and background use. No background daemon or push subscription is required.

## Storage

Gmail search uses an account-specific IndexedDB database at schema version 2. One snapshot contains a history cursor and up to 240 unique thread records. Each holds subject, latest sender and recipients, time, flags, a 3,000-character text excerpt, version and optional MiniLM vector. The worker reconstructs Orama's in-memory indexes from those records. It skips draft, trash and spam messages during compaction. No attachment bytes or OAuth credentials are persisted by the Gmail cache.

Sign-out broadcasts to other tabs and deletes the account database. Closing a tab alone preserves search data. Do not rely on browser storage as an encrypted vault. Multiple active tabs may race on snapshot writes. A failed cache write warns and leaves in-memory search available. The browser can keep public model files after logout.

The previous guest release remains at /demo/ with synthetic data in localStorage. Its storage and simulated send path are separate. The historical Prisma schema remains a reference only. There is no active PostgreSQL service.

## Limitations

The reader prefers HTML, sanitizes it in an inert template and displays it in a sandboxed frame. It preserves common tables, typography and links. Scripts, forms, external style sheets and CSS image requests are blocked. Embedded raster images load from MIME data or Gmail by Content-ID. External images are blocked by default. The viewer checks embedded image references, lazy-load attributes and responsive sources. It upgrades HTTP image links to HTTPS and can try up to three distinct HTTPS candidates per image after the user selects Show images or opts in for the session. Unavailable images fall back to alt text and can be retried. The session preference resets on page reload or sign-out. Dark mode adjusts text and backgrounds inside the frame without changing images. Original colors restores sender colors. The sender may then observe the request. Plain text remains available for search, generation previews and reading. Complex CSS and unusual MIME parts may lose fidelity.

On-demand HTML parts and individual Gmail inline images are limited to 5 MiB each. Each message can resolve up to 24 inline Content-IDs and 12 MiB of those images.

The app limits outgoing attachments to 15 MiB total. Forward copies the last message and its attachments. Editing a draft rewrites MIME from supported fields. Save edits explicitly. Opening an unread conversation removes UNREAD from the Gmail thread in the background. The list and search results update immediately. A failed write restores the dot and offers manual retry. Mark unread in the toolbar reverses the change. Drafts are excluded. Opening a listed conversation reuses the loaded body. Up to 24 recent threads are also retained in memory for local search results.
