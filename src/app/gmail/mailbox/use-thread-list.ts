import { useState, useRef, useEffect, useCallback } from "react";
import { pageSize, type Gmail } from "@/lib/gmail/api";
import type { Conversation } from "@/lib/gmail/types";
import type { MailIndex } from "./use-index";
import { reason, type Operation } from "./use-operation";

export function useThreadList(
  api: Gmail,
  index: MailIndex,
  { fail, setBusy, busy }: Operation,
  paused: boolean,
) {
  const [folder, setFolder] = useState("INBOX");
  const [items, setItems] = useState<Conversation[]>([]),
    [selected, select] = useState<Conversation>();
  const [next, setNext] = useState("");
  const generation = useRef(0);
  const { feed, sync } = index;
  const load = useCallback(
    async (f: string, page = "", q = "") => {
      const seq = ++generation.current;
      setBusy(true);
      fail("");
      try {
        const result = await api.list(f, page, q);
        // A folder or query change invalidates outstanding page requests.
        if (seq !== generation.current) return;
        setItems((prev) =>
          page
            ? [
                ...new Map(
                  [...prev, ...result.items].map((t) => [t.draftId || t.id, t]),
                ).values(),
              ]
            : result.items,
        );
        setNext(result.next || "");
        feed(result.items);
        if (!page)
          select(
            (prev) =>
              prev &&
              result.items.find(
                (t) => t.id === prev.id && t.draftId === prev.draftId,
              ),
          );
      } catch (e) {
        if (seq === generation.current) fail(reason(e));
      } finally {
        if (seq === generation.current) setBusy(false);
      }
    },
    [api, feed, fail, setBusy],
  );
  const [gmailQuery, setGmailQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => void load(folder, "", gmailQuery), 0);
    return () => clearTimeout(timer);
  }, [load, folder, gmailQuery]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (
        document.hidden ||
        paused ||
        busy ||
        index.hits ||
        items.length > pageSize
      )
        return;
      void sync()
        .then(() => load(folder, "", gmailQuery))
        .catch((e) => fail(reason(e)));
    }, 90000);
    return () => clearInterval(timer);
  }, [
    sync,
    load,
    folder,
    gmailQuery,
    fail,
    busy,
    items.length,
    index.hits,
    paused,
  ]);

  function clearList() {
    generation.current++;
    setItems([]);
    setNext("");
    select(undefined);
  }
  function navigate(target: string, query = "") {
    clearList();
    if (folder === target && gmailQuery === query) void load(target, "", query);
    setGmailQuery(query);
    setFolder(target);
  }
  function loadMore() {
    return load(folder, next, gmailQuery);
  }
  function reload() {
    return load(folder, "", gmailQuery);
  }
  return {
    items,
    setItems,
    selected,
    select,
    folder,
    gmailQuery,
    navigate,
    reload,
    loadMore,
    hasMore: !!next,
  };
}
export type ThreadListState = ReturnType<typeof useThreadList>;
