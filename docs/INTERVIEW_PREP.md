# Interview notes

**What is the product?** A Gmail client with direct mailbox operations and browser-local semantic retrieval. An isolated demo lets visitors explore without granting Google access.

**Why drop the connected database?** Gmail owns delivery, drafts and labels. Rebuilding search from a bounded IndexedDB cache avoids maintaining a second mailbox. The tradeoffs are device-local search coverage, possible storage eviction and no offline delivery.

**How is authentication handled?** Google Identity Services supplies a short-lived authorization token. The app encrypts the grant for reload in the current tab, verifies the Gmail profile on restore and requests reconnection after expiry. A mailbox profile identifies the account. The Workers AI route independently verifies a Google ID token against the active address and an allowlist. Neither token belongs in localStorage.

**How does search work?** Orama indexes one document per thread. MiniLM provides 384-dimensional normalized vectors in a worker. A second word index stays usable without embeddings. Illustrate semantic recall using “canine immunization clinic” against a message about a puppy receiving a rabies vaccination.

**What can fail?** Gmail quotas, revoked access, stale history, unavailable model files, browser storage limits and uncertain delivery all have distinct recovery paths. A lost send response requires checking Sent before retrying.

**What has been proven?** Automated tests use synthetic Gmail responses and real MiniLM inference. A separate read-only check with a real Gmail account verified sign-in, inbox and thread retrieval, refresh of an unchanged inbox, and semantic and hybrid search on localhost. Cloudflare generated responses for all five actions with synthetic text. The complete Google-to-AI flow uses mocks in automated tests. Live mail changes and delivery remain unverified. Unrestricted Google access requires separate review.
