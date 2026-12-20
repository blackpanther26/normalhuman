# Where to make changes

Start at [the home route](../src/app/mail/page.tsx), shared by `/` and `/mail/`. The server supplies the public Google client ID and the OAuth flow for this deployment. [Connect](../src/app/gmail/connect.tsx) displays the sign-in screen or opens [Inbox](../src/app/gmail/inbox.tsx), which assembles the three mailbox panels and dialogs.

## Gmail

| Task | Start here | What to check |
| --- | --- | --- |
| Configure sign-in | [Client ID](../src/lib/gmail/google-client.ts) and [setup](DEPLOYMENT.md) | Google sign-in and the writer route share the same OAuth audience. |
| Change session handling | [Session hook](../src/app/gmail/use-gmail-session.ts) and [tab storage](../src/lib/gmail/session.ts) | Check profile verification, account switching, expiration and logout. |
| Change folders or search controls | [List components](../src/app/gmail/list/) and [mailbox navigation](../src/app/gmail/mailbox/use-mailbox.ts) | Keep local search and Gmail queries separate. |
| Change refresh or pagination | [Thread list](../src/app/gmail/mailbox/use-thread-list.ts) | Ignore stale responses when the user changes folders. |
| Change read status or labels | [Thread actions](../src/app/gmail/mailbox/use-thread-actions.ts) and [labels](../src/app/gmail/mailbox/use-labels.ts) | Preserve automatic read rollback and manual unread. |
| Display HTML or images | [Reader](../src/app/gmail/reader/), [sanitization](../src/lib/gmail/render.ts) and [image sources](../src/lib/gmail/resources.ts) | External images require permission. The frame applies styles and loads approved resources. |
| Change replies or drafts | [Compose](../src/app/gmail/compose/) | Preparation builds the letter. The editor uses [shared writing controls](../src/app/mail/writing-tools.tsx) and [attachments](../src/app/gmail/compose/attachments.tsx). Delivery handles confirmation and Gmail errors. |
| Change Gmail requests | [REST client](../src/lib/gmail/api.ts), [request and session handling](../src/lib/gmail/transport.ts), [incoming MIME](../src/lib/gmail/decode.ts) and [outgoing MIME](../src/lib/gmail/compose.ts) | Shared message shapes live in [types](../src/lib/gmail/types.ts). |
| Change local search | [History sync](../src/app/gmail/mailbox/use-index.ts), [search worker](../src/lib/gmail/search.worker.ts) and [embeddings](../src/lib/gmail/embeddings.ts) | The worker owns the [Orama index](../src/lib/gmail/search-index.ts) and [IndexedDB cache](../src/lib/gmail/search-cache.ts). Model assets come from [the model script](../scripts/models.mjs). |
| Change generation | [AI review and requests](../src/app/gmail/ai/), [server route](../src/app/api/write/route.ts) and [Cloudflare configuration](../src/app/api/write/config.ts) | Keep the preview, approval and server-side identity checks. |
| Adjust spacing or themes | [Feature styles](../src/styles/) | The [root layout](../src/app/layout.tsx) sets the cascade order. |

## Demo

[The demo route](../src/app/demo/page.tsx) loads [the guest mailbox](../src/app/mail/mail.tsx). Its [storage hook](../src/app/mail/use-guest-workspace.ts) and [sample data](../src/lib/sample-mail.ts) are separate from Gmail. The demo simulates delivery. Both clients use the shared controls and editor menu in `src/app/mail/`.

## Verification

Run `npm run check`, then `npm run build` before Playwright. [Gmail tests](../tests/gmail/) share a synthetic mailbox and intercept Google traffic. Run one feature with `npm test -- tests/gmail/read-state.spec.ts`. The search suite runs the real local model. [Configuration](../tests/google-client.spec.ts), [provider](../tests/provider.spec.ts) and [demo](../tests/mail.spec.ts) tests are independent. Run `npm test` for the whole suite.
