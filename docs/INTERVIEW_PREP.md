# Interview preparation

## Short explanation

NormalHuman started as a connected email client. I restored its core workflows as a public-ready guest experience that uses synthetic conversations and browser storage. It demonstrates how to keep mail search, writing and organization useful without collecting visitors’ inboxes or requiring provider subscriptions.

## Walkthrough

Open a launch conversation and summarize it. Ask when the walkthrough is, follow the source, draft a reply and reload. Resume the draft and simulate sending it. Confirm that Sent and Inbox reference the same conversation. Switch accounts, then reset the guest workspace.

## Questions to expect

**Why retain Next.js for a static app?** The existing routes, React components, styling, rich editor and build pipeline remain useful. Static export removes runtime secrets and server maintenance from the public demo.

**Why remove the backend from the guest build?** Several historical reads lacked account scoping, and public sync and webhook requests trusted unverified inputs. A static boundary makes it impossible for a guest action to reach those handlers.

**How does search scale?** Current filtering scans the active account and matches every query term. That is appropriate for a small synthetic dataset. Thousands of messages would justify indexed storage, incremental indexing and pagination.

**What happens without AI?** The user sees labeled extracts and rule-based suggestions. Retrieval, simulated sending and persistence do not depend on inference. Browser support and model quality vary.

**What does isolation mean?** Different profiles and origins have independent storage. A shared profile exposes the same local workspace. React state writes can conflict across tabs. There is no authentication or encrypted storage.

**What would live mail require?** A separate authenticated surface, verified OAuth callbacks and webhooks, server-side ownership checks on every operation, protected credentials, reliable cursor commits, consent for inference and provider-specific delivery tests. Those capabilities are outside the guest distribution.
