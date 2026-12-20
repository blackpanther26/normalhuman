import { create, insert, remove, search } from "@orama/orama";
import { openDB, type IDBPDatabase } from "idb";
import type { Command, EventData, Row } from "./index";
const post = (e: EventData) => self.postMessage(e);
const schema = {
  subject: "string",
  body: "string",
  from: "string",
  to: "string",
  unread: "boolean",
  star: "boolean",
  at: "number",
  version: "string",
} as const;
const words = create({ schema });
const semantic = create({
  schema: { ...schema, vector: "vector[384]" } as const,
});
const rows = new Map<string, Row>();
let db: IDBPDatabase | undefined;
let warning = "",
  status = "Keyword search ready";
const report = () =>
  post({
    kind: "status",
    count: rows.size,
    indexed: [...rows.values()].filter((r) => r.vector).length,
    status,
    warning,
  });
async function initialize(name: string) {
  try {
    db = await openDB(name, 2, {
      upgrade(store) {
        // Bump the schema whenever the model, pooling or indexed text changes.
        if (store.objectStoreNames.contains("cache"))
          store.deleteObjectStore("cache");
        store.createObjectStore("cache");
      },
      blocking() {
        db?.close();
      },
    });
    const saved = await db.get("cache", "minilm-v1");
    if (saved) {
      for (const r of saved.rows as Row[]) await put(r);
      cursor = saved.cursor;
    }
  } catch {
    warning = "Storage unavailable. Search will use memory only.";
    db = undefined;
  }
  post({ kind: "ready", ids: [...rows.keys()], cursor });
  report();
}
let cursor: string | undefined;
async function persist() {
  try {
    await db?.put(
      "cache",
      { rows: Array.from(rows.values()), cursor },
      "minilm-v1",
    );
  } catch {
    warning = "Index could not be saved. Free browser storage and refresh.";
    await db?.clear("cache").catch(() => {});
    db = undefined;
  }
}
async function drop(id: string) {
  const row = rows.get(id);
  if (!row) return;
  await remove(words, id);
  if (row.vector) await remove(semantic, id);
  rows.delete(id);
}
async function put(row: Row) {
  const old = rows.get(row.id);
  if (
    old?.version === row.version &&
    old.unread === row.unread &&
    old.star === row.star
  )
    return;
  if (
    old &&
    /^\d+$/.test(old.version) &&
    /^\d+$/.test(row.version) &&
    BigInt(old.version) > BigInt(row.version)
  )
    return;
  if (old?.subject === row.subject && old.body === row.body)
    row.vector = old.vector;
  await drop(row.id);
  const { vector, ...metadata } = row;
  await insert(words, metadata);
  if (vector) await insert(semantic, { ...metadata, vector });
  rows.set(row.id, row);
}
async function load() {
  const { env, BertTokenizer, AutoModel, FeatureExtractionPipeline } =
    await import("@huggingface/transformers");
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = self.location.origin + "/models/";
  env.useBrowserCache = true;
  const wasm = env.backends.onnx.wasm!;
  wasm.numThreads = 1;
  wasm.wasmPaths = self.location.origin + "/ort/";
  const read = async (file: string) => {
    const r = await fetch("/models/minilm-v1/" + file, {
      cache: "force-cache",
    });
    if (!r.ok) throw Error("Missing tokenizer");
    return r.json();
  };
  const tokenizer = new BertTokenizer(
    await read("tokenizer.json"),
    await read("tokenizer_config.json"),
  );
  const model = await AutoModel.from_pretrained("minilm-v1", {
    device: "wasm",
    dtype: "q8",
    progress_callback: (info) => {
      if (info.status === "progress") {
        status =
          "Loading " +
          info.file.split("/").at(-1) +
          " " +
          Math.round(info.progress || 0) +
          "%";
        report();
      }
    },
  });
  return new FeatureExtractionPipeline({
    model,
    tokenizer,
    task: "feature-extraction",
  });
}
let model: ReturnType<typeof load> | undefined;
async function vectors(texts: string[]) {
  const run = await (model ??= load());
  const output = await run(texts, { pooling: "mean", normalize: true });
  const values = output.tolist() as number[][];
  if (
    values.some(
      (v) =>
        v.length !== 384 ||
        !v.every(Number.isFinite) ||
        Math.abs(Math.hypot(...v) - 1) > 0.001,
    )
  )
    throw Error("Invalid vector");
  return values;
}
let running = false,
  enabled = false;
async function pump() {
  if (running || !enabled) return;
  running = true;
  try {
    for (;;) {
      const batch = [...rows.values()].filter((r) => !r.vector).slice(0, 4);
      if (!batch.length) break;
      status = "Embedding on this device";
      report();
      const values = await vectors(
        batch.map((r) => r.subject + "\n" + r.body.slice(0, 1500)),
      );
      await serialize(async () => {
        for (const [i, r] of batch.entries()) {
          if (rows.get(r.id) !== r) continue;
          const vector = values[i]!;
          await insert(semantic, { ...r, vector });
          r.vector = vector;
        }
        await persist();
        report();
      });
    }
    status = "Semantic search ready";
  } catch {
    model = undefined;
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
    if (c.reset) {
      for (const id of rows.keys()) await drop(id);
      cursor = undefined;
    }
    for (const id of c.remove) await drop(id);
    for (const row of c.rows) await put(row);
    const sorted = [...rows.values()].sort((a, b) => b.at - a.at);
    for (const r of sorted.slice(240)) await drop(r.id);
    cursor = c.cursor ?? cursor;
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
  const where = c.filter === "all" ? {} : { [c.filter]: true };
  const options = { where, limit: 30 };
  const text = await search(words, { ...options, term: c.term });
  let ids = text.hits.map((h) => h.id);
  if (c.mode !== "keyword" && c.term.trim()) {
    if (![...rows.values()].some((r) => r.vector))
      throw Error(
        "Enable semantic indexing and wait for the first batch, or select Keyword.",
      );
    try {
      const vector = {
        value: (await vectors([c.term]))[0]!,
        property: "vector" as const,
      };
      const results = await search(
        semantic,
        c.mode === "vector"
          ? { ...options, mode: "vector", vector, similarity: 0.2 }
          : {
              ...options,
              mode: "hybrid",
              term: c.term,
              vector,
              similarity: 0.2,
            },
      );
      ids = results.hits.map((h) => h.id);
      if (c.mode === "hybrid") ids.push(...text.hits.map((h) => h.id));
    } catch {
      model = undefined;
      throw Error("Semantic query failed. Retry or use Keyword.");
    }
  }
  post({
    kind: "result",
    rows: [...new Set(ids)]
      .slice(0, 30)
      .map((id) => rows.get(id)!)
      .filter(Boolean),
    request: c.request,
  });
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
      error:
        event.data.kind === "search"
          ? String(e.message)
          : "Index update failed. Reload to retry.",
    }),
  );
};
