# Mail assistance

The old app used Gemini Pro for chat, writing and completion, plus embedding-001 and Orama for retrieval. The guest build makes no Gemini requests. It uses the browser's [Prompt API](https://developer.chrome.com/docs/ai/prompt-api) when an installed text model is already available. Supported Chrome installations can supply Gemini Nano. Model availability depends on the browser, device, storage, language and policy. No download is requested by the app.

| Workflow               | Model input                                                | Local rules when unavailable                                            |
| ---------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------- |
| Ask your inbox         | Up to three matching threads and one question              | Linked source excerpts, or an explicit no-match message                 |
| Summarize              | Current conversation                                       | Sentences containing dates, questions and requests from recent messages |
| Suggest draft or reply | Subject, thread, recipient, instructions and current draft | Greeting, the user's purpose or a follow-up question, and a signature   |
| Autocomplete           | Current partial message and context                        | A continuation or closing chosen from the ending and subject            |

Retrieval ranks keyword overlap in this account, excluding Trash and unsent draft content. It does not perform semantic search. A prompt uses the final 8,000 characters of context. Each request has a fresh session and a 12-second timeout. Errors and empty responses fall back to labeled local rules. Long threads can lose context. Local rules cannot infer facts or reliably paraphrase instructions.

Review all suggestions. The model can make mistakes or follow misleading text in emails. It cannot call tools, deliver messages or change a draft autonomously. The editor inserts suggestions only on request. Automated tests exercise missing and failing models and a simulated successful API response. That mock establishes adapter behavior only. Model quality requires a separate run on compatible hardware.
