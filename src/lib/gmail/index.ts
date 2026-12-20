import { deleteDB } from "idb";
import type { Conversation } from "./types";
export const indexLimit = 240;
export type Mode = "keyword" | "vector" | "hybrid";
export type Row = {
  id: string;
  version: string;
  subject: string;
  body: string;
  from: string;
  to: string;
  at: number;
  unread: boolean;
  star: boolean;
  vector?: number[];
};
export type Filter = "all" | "unread" | "star";
export type Command =
  | { kind: "start"; db: string }
  | {
      kind: "sync";
      rows: Row[];
      remove: string[];
      cursor?: string;
      reset?: boolean;
    }
  | { kind: "embed" }
  | {
      kind: "search";
      term: string;
      mode: Mode;
      filter: Filter;
      request: number;
    };
export type EventData =
  | { kind: "result"; rows: Row[]; request: number }
  | { kind: "ready"; ids: string[]; cursor?: string }
  | {
      kind: "status";
      count: number;
      indexed: number;
      status: string;
      warning: string;
    }
  | { kind: "error"; error: string; request?: number };
export function compact(t: Conversation): Row | undefined {
  const messages = t.messages.filter(
    (m) => !m.labels.some((l) => ["SPAM", "TRASH", "DRAFT"].includes(l)),
  );
  const last = messages.at(-1);
  if (!last) return;
  return {
    id: t.id,
    version: t.version,
    subject: last.subject,
    body: messages
      .reverse()
      .map((m) => m.text)
      .join("\n")
      .slice(0, 3000),
    from: last.from,
    to: last.to,
    at: last.at,
    unread: t.labels.includes("UNREAD"),
    star: t.labels.includes("STARRED"),
  };
}
export const dbName = (email: string) =>
  "normalhuman.gmail." + email.toLowerCase();
export async function clearIndex(email: string) {
  const db = dbName(email);
  const channel = new BroadcastChannel(db);
  channel.postMessage("logout");
  channel.close();
  await deleteDB(db);
}
