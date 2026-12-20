import { create, insert, remove, search } from "@orama/orama";
import { indexLimit, type Command, type Row } from "./index";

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

function isStale(old: Row, row: Row) {
  if (old.version === row.version)
    return old.unread === row.unread && old.star === row.star;
  // Gmail history IDs can exceed Number.MAX_SAFE_INTEGER.
  return (
    /^\d+$/.test(old.version) &&
    /^\d+$/.test(row.version) &&
    BigInt(old.version) > BigInt(row.version)
  );
}

export class SearchIndex {
  private readonly words = create({ schema });
  private readonly semantic = create({
    schema: { ...schema, vector: "vector[384]" } as const,
  });
  private readonly rows = new Map<string, Row>();

  values() {
    return this.rows.values();
  }

  get counts() {
    return {
      count: this.rows.size,
      indexed: [...this.values()].filter((r) => r.vector).length,
    };
  }

  private async drop(id: string) {
    const row = this.rows.get(id);
    if (!row) return;
    await remove(this.words, id);
    if (row.vector) await remove(this.semantic, id);
    this.rows.delete(id);
  }

  private async put(row: Row) {
    const old = this.rows.get(row.id);
    if (old && isStale(old, row)) return;
    if (old?.subject === row.subject && old.body === row.body)
      row.vector = old.vector;
    await this.drop(row.id);
    const { vector, ...metadata } = row;
    await insert(this.words, metadata);
    if (vector) await insert(this.semantic, { ...metadata, vector });
    this.rows.set(row.id, row);
  }

  async update(rows: Row[], removed: string[] = [], reset = false) {
    for (const id of reset ? this.rows.keys() : removed) await this.drop(id);
    for (const row of rows) await this.put(row);
    if (this.rows.size <= indexLimit) return;
    const sorted = [...this.values()].sort((a, b) => b.at - a.at);
    for (const row of sorted.slice(indexLimit)) await this.drop(row.id);
  }

  async attachVector(row: Row, vector: number[]) {
    if (this.rows.get(row.id) !== row || row.vector) return;
    await insert(this.semantic, { ...row, vector });
    row.vector = vector;
  }

  async query(
    { term, filter, mode }: Extract<Command, { kind: "search" }>,
    embed: (term: string) => Promise<number[]>,
  ) {
    const where = filter === "all" ? {} : { [filter]: true };
    const options = { where, limit: 30 };
    if (!term.trim()) mode = "keyword";
    const ids = new Set<string>();
    if (mode !== "keyword") {
      if (!this.counts.indexed)
        throw Error(
          "Enable semantic indexing and wait for the first batch, or select Keyword.",
        );
      try {
        const vector = {
          value: await embed(term),
          property: "vector" as const,
        };
        const params = { ...options, vector, similarity: 0.2 };
        const results = await search(
          this.semantic,
          mode === "vector" ? { ...params, mode } : { ...params, mode, term },
        );
        for (const hit of results.hits) ids.add(hit.id);
      } catch {
        throw Error("Semantic query failed. Retry or use Keyword.");
      }
    }
    if (mode !== "vector") {
      const text = await search(this.words, { ...options, term });
      for (const hit of text.hits) ids.add(hit.id);
    }
    return [...ids]
      .slice(0, options.limit)
      .map((id) => this.rows.get(id)!)
      .filter(Boolean);
  }
}
