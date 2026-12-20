import { useSearchWorker } from "@/app/mail/use-search-worker";
import { useEffect, useRef, useState, useCallback } from "react";
import { GmailError, type Gmail } from "@/lib/gmail/api";
import type { Profile, Conversation } from "@/lib/gmail/types";
import {
  compact,
  dbName,
  type Command,
  type EventData,
  type Row,
  type Mode,
  type Filter,
} from "@/lib/gmail/index";

const unavailable = "Search worker unavailable. Use Gmail search.";

export function useIndex(api: Gmail, profile: Profile) {
  const activeFilter = useRef<Filter>("all");
  const recentThreads = useRef(new Map<string, Conversation>());
  const [older, setOlder] = useState("");
  const [loading, setLoading] = useState(false);
  const worker = useRef<Worker | null>(null);
  const post = useCallback((c: Command) => worker.current?.postMessage(c), []);
  const feed = useCallback(
    (
      items: Conversation[],
      remove: string[] = [],
      cursor?: string,
      reset = false,
    ) => {
      const cache = recentThreads.current;
      if (reset) cache.clear();
      const rows: Row[] = [];
      for (const t of items) {
        if (t.draftId) continue;
        cache.delete(t.id);
        cache.set(t.id, t);
        if (cache.size > 24) cache.delete(cache.keys().next().value!);
        const row = compact(t);
        if (row) rows.push(row);
        else remove.push(t.id);
      }
      for (const id of remove) cache.delete(id);
      post({ kind: "sync", rows, remove, cursor, reset });
    },
    [post],
  );
  const reconcile = useCallback(
    async (cursor: string, known?: Set<string>) => {
      try {
        const changes = await api.changes(cursor);
        const ids = [...changes.ids].filter((id) => !known || known.has(id));
        const { items, removed } = await api.threads(ids);
        feed(items, removed, changes.latest);
        return { historyId: changes.latest, reset: false };
      } catch (e) {
        if (!(e instanceof GmailError) || e.status !== 404) throw e;
        return { historyId: (await api.profile()).historyId, reset: true };
      }
    },
    [api, feed],
  );
  const cursor = useRef("");
  const refreshIndex = useCallback(
    async (initial?: Extract<EventData, { kind: "ready" }>) => {
      const session = worker.current;
      const previous = initial ? initial.cursor : cursor.current;
      if (!session || (!initial && !previous)) return;
      const { historyId, reset } =
        previous && (!initial || previous !== profile.historyId)
          ? await reconcile(
              previous,
              initial ? new Set(initial.ids) : undefined,
            )
          : { historyId: profile.historyId, reset: false };
      if (worker.current !== session) return;
      if (initial || reset) {
        const recent = await api.list("ALL");
        if (worker.current !== session) return;
        feed(recent.items, recent.removed, historyId, reset);
        setOlder(recent.next || "");
      }
      cursor.current = historyId;
    },
    [api, profile.historyId, feed, reconcile],
  );
  const {
    info,
    hits,
    setHits,
    problem,
    setProblem,
    pending,
    find,
    clear,
    embed,
  } = useSearchWorker(
    worker,
    unavailable,
    dbName(profile.emailAddress),
    refreshIndex,
  );
  useEffect(
    () => () => {
      cursor.current = "";
    },
    [refreshIndex, profile.emailAddress],
  );
  async function more() {
    setLoading(true);
    setProblem("");
    try {
      const data = await api.list("ALL", older);
      feed(data.items, data.removed);
      setOlder(data.next || "");
    } catch {
      setProblem("Older mail could not be indexed. Retry.");
    } finally {
      setLoading(false);
    }
  }
  return {
    cached(id: string) {
      return recentThreads.current.get(id);
    },
    updateHit(thread: Conversation) {
      const row = compact(thread);
      const filter = activeFilter.current;
      const keep = row && (filter === "all" || row[filter]);
      setHits((hits) =>
        hits?.flatMap((hit) =>
          hit.id !== thread.id ? [hit] : keep ? [row] : [],
        ),
      );
      return keep;
    },
    setUnread(id: string, unread: boolean) {
      setHits((hits) => hits?.map((h) => (h.id === id ? { ...h, unread } : h)));
    },
    info,
    hits,
    problem,
    pending,
    older,
    loading,
    more,
    find(term: string, mode: Mode, filter: Filter) {
      activeFilter.current = filter;
      find(term, mode, filter);
    },
    clear,
    sync: refreshIndex,
    feed,
    embed,
  };
}

export type MailIndex = ReturnType<typeof useIndex>;
