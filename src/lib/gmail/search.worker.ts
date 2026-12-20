import { vectors as embed, resetModel } from "./embeddings";
import type { Command, EventData } from "./index";
import { SearchCache } from "./search-cache";
import { SearchIndex } from "./search-index";

const index = new SearchIndex();
const cache = new SearchCache();
let cursor: string | undefined;
let status = "Keyword search ready";

const post = (e: EventData) => self.postMessage(e);
const report = () =>
  post({ kind: "status", ...index.counts, status, warning: cache.warning });
const persist = () => cache.save(index.values(), cursor);

async function initialize(name: string) {
  await cache.restore(name, async (saved) => {
    await index.update(saved.rows);
    cursor = saved.cursor;
  });
  post({
    kind: "ready",
    ids: [...index.values()].map((row) => row.id),
    cursor,
  });
  report();
}

async function embedQuery(term: string) {
  try {
    return (await vectors([term]))[0]!;
  } catch (error) {
    resetModel();
    throw error;
  }
}

function vectors(texts: string[]) {
  return embed(texts, (message) => {
    status = message;
    report();
  });
}
let running = false,
  enabled = false;
async function pump() {
  if (running || !enabled) return;
  running = true;
  try {
    for (;;) {
      const batch = [...index.values()].filter((r) => !r.vector).slice(0, 4);
      if (!batch.length) break;
      status = "Embedding on this device";
      report();
      const values = await vectors(
        batch.map((r) => r.subject + "\n" + r.body.slice(0, 1500)),
      );
      await serialize(async () => {
        for (const [i, row] of batch.entries())
          await index.attachVector(row, values[i]!);
        await persist();
        report();
      });
    }
    status = "Semantic search ready";
  } catch {
    resetModel();
    enabled = false;
    status = "Model unavailable. Retry indexing or use keywords.";
  } finally {
    running = false;
    report();
  }
}
async function handle(c: Command) {
  if (c.kind === "start") {
    await initialize(c.db);
    return;
  }
  if (c.kind === "sync") {
    await index.update(c.rows, c.remove, c.reset);
    cursor = c.cursor ?? (c.reset ? undefined : cursor);
    await persist();
    report();
    void pump();
    return;
  }
  if (c.kind === "embed") {
    enabled = true;
    void pump();
    return;
  }
  const rows = await index.query(c, embedQuery);
  post({ kind: "result", rows, request: c.request });
}

let queue = Promise.resolve();
function serialize(fn: () => Promise<void>) {
  const task = queue.then(fn);
  queue = task.catch(() => {});
  return task;
}
self.onmessage = (event: MessageEvent<Command>) => {
  void serialize(() => handle(event.data)).catch((e) =>
    post({
      kind: "error",
      request: event.data.kind === "search" ? event.data.request : undefined,
      error:
        event.data.kind === "search"
          ? String(e.message)
          : "Index update failed. Reload to retry.",
    }),
  );
};
