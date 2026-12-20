import { test, expect } from "@playwright/test";
import { SearchIndex } from "../src/lib/gmail/search-index";
import { indexLimit, type Row } from "../src/lib/gmail/index";

const row = (patch: Partial<Row> = {}): Row => ({
  id: "id1",
  version: "9007199254740993",
  subject: "Lunch",
  body: "Meet on Monday",
  from: "friend@example.com",
  to: "me@example.com",
  at: 1,
  unread: true,
  star: false,
  ...patch,
});
const vector = [1, ...Array<number>(383).fill(0)];
const query = {
  kind: "search",
  term: "Lunch",
  filter: "star",
  mode: "hybrid",
  request: 1,
} as const;

test("label changes reuse embeddings and stale history cannot replace newer mail", async () => {
  const index = new SearchIndex();
  await index.update([row({ vector })]);
  await index.update([row({ star: true })]);
  await index.update([row({ version: "9007199254740992", body: "obsolete" })]);
  expect(index.counts).toEqual({ count: 1, indexed: 1 });
  expect(await index.query(query, async () => vector)).toEqual([
    row({ star: true, vector }),
  ]);
});

test("late embeddings cannot restore changed or deleted mail", async () => {
  const index = new SearchIndex();
  const first = row();
  const latest = row({ version: "9007199254740994", body: "Meet on Tuesday" });
  await index.update([first]);
  await index.update([latest]);
  await index.attachVector(first, vector);
  expect(index.counts).toEqual({ count: 1, indexed: 0 });
  await index.update([], [latest.id]);
  await index.attachVector(latest, vector);
  expect(index.counts).toEqual({ count: 0, indexed: 0 });
});

test("only recent mail survives the index limit and reset clears old results", async () => {
  const index = new SearchIndex();
  await index.update(
    Array.from({ length: indexLimit + 1 }, (_, at) =>
      row({ id: "thread-" + at, at }),
    ),
  );
  expect(index.counts.count).toBe(indexLimit);
  expect([...index.values()].some((r) => r.at === 0)).toBe(false);
  await index.update([row({ star: true })], [], true);
  const hits = await index.query({ ...query, term: "" }, async () => {
    throw Error("Empty filter searches do not need the model");
  });
  expect(hits).toEqual([row({ star: true })]);
  expect(index.counts.count).toBe(1);
});
