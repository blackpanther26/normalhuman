import { useEffect, useRef, useState } from "react";
import type { Filter, Mode, Row } from "@/lib/gmail/index";
import { belongs, last, matches, name, type Thread } from "@/lib/mail";
import { useSearchWorker } from "./use-search-worker";

export function useGuestSearch(
  threads: Thread[],
  folder: string,
  composing: boolean,
) {
  const worker = useRef<Worker | null>(null);
  const index = useSearchWorker(
    worker,
    "Search worker unavailable. You can still filter this folder.",
  );
  const { post, hits, clear } = index;
  const [term, setTerm] = useState("");
  const [mode, setMode] = useState<Mode>("keyword");
  const [filter, setFilter] = useState<Filter>("all");
  const known = useRef(new Set<string>());

  useEffect(() => {
    if (composing) return;
    const rows: Row[] = [];
    for (const thread of threads) {
      const message = thread.messages.at(-1);
      if (!message || thread.box === "Trash") continue;
      rows.push({
        id: thread.id,
        version: String(message.at),
        at: message.at,
        subject: thread.subject,
        from: name(message.from) + " " + message.from,
        to: message.to,
        body: thread.messages
          .slice()
          .reverse()
          .map((m) => m.text)
          .join("\n")
          .slice(0, 3000),
        unread: thread.unread,
        star: thread.star,
      });
    }
    const ids = new Set(rows.map((r) => r.id));
    post({
      kind: "sync",
      rows,
      remove: [...known.current].filter((id) => !ids.has(id)),
    });
    known.current = ids;
  }, [threads, post, composing]);

  const rank = hits && new Map(hits.map((hit, i) => [hit.id, i]));
  function includes(t: Thread) {
    if (filter !== "all" && !t[filter]) return false;
    if (rank) return t.box !== "Trash" && rank.has(t.id);
    return belongs(t, folder) && (mode !== "keyword" || matches(t, term));
  }
  const items = threads.filter(includes);
  if (rank) {
    items.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
  } else items.sort((a, b) => last(b).at - last(a).at);

  return {
    items,
    includes,
    index,
    search: {
      active: !!hits || !!term || filter !== "all",
      term,
      mode,
      filter,
      setTerm(value: string) {
        clear();
        setTerm(value);
      },
      setMode(value: Mode | "gmail") {
        if (value !== "gmail") {
          clear();
          setMode(value);
        }
      },
      setFilter(value: Filter) {
        clear();
        setFilter(value);
      },
    },
    find() {
      index.find(term, mode, filter);
    },
    reset() {
      clear();
      setTerm("");
      setFilter("all");
    },
  };
}
