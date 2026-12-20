import { useState } from "react";
import type { Gmail } from "@/lib/gmail/api";
import type { Profile } from "@/lib/gmail/types";
import type { Mode, Filter } from "@/lib/gmail/index";
import type { Result } from "@/lib/assist";
import { useIndex } from "./use-index";
import { useThreadActions } from "./use-thread-actions";
import { useThreadList } from "./use-thread-list";
import { useOperation } from "./use-operation";
import { useLabels } from "./use-labels";

export function useMailbox(api: Gmail, profile: Profile, paused: boolean) {
  const [view, setView] = useState<"menu" | "list" | "read">("list");
  const [term, setTerm] = useState(""),
    [mode, setMode] = useState<Mode | "gmail">("keyword"),
    [filter, setFilter] = useState<Filter>("all");
  const [answer, setAnswer] = useState<Result>();
  const index = useIndex(api, profile);

  const operation = useOperation();
  const { labels, createLabel } = useLabels(api, operation);
  const list = useThreadList(api, index, operation, paused || view === "read");
  const { select, folder, navigate } = list;
  const { cancelOpen, choose, modify, loadingId } = useThreadActions(
    api,
    index,
    list,
    operation,
    setView,
    () => setAnswer(undefined),
  );
  function clearSelection() {
    cancelOpen();
    select(undefined);
    setAnswer(undefined);
    setView("list");
  }
  function go(target: string) {
    clearSelection();
    index.clear();
    setTerm("");
    setFilter("all");
    navigate(target);
  }
  function refresh() {
    clearSelection();
    index.clear();
    void operation.run(async () => {
      await index.sync();
      await list.reload();
    });
  }
  function find() {
    clearSelection();
    if (mode === "gmail") {
      index.clear();

      const q = [
        term,
        filter === "unread"
          ? "is:unread"
          : filter === "star"
            ? "is:starred"
            : "",
      ]
        .join(" ")
        .trim();

      navigate("ALL", q);
    } else index.find(term, mode, filter);
  }
  function discard(id: string) {
    void operation.run(async () => {
      await api.discard(id);
      go("DRAFT");
    });
  }
  return {
    view,
    setView,
    operation,
    index,
    labels,
    createLabel,
    folder,
    go,
    refresh,
    find,
    search: {
      term,
      setTerm,
      mode,
      setMode,
      filter,
      setFilter,
      active: !!(index.hits || list.gmailQuery),
    },
    answer,
    setAnswer,
    clearSelection,
    choose,
    modify,
    discard,
    loadingId,
    items: list.items,
    current: list.selected,
    hasMore: list.hasMore,
    loadMore: list.loadMore,
  };
}
export type Mailbox = ReturnType<typeof useMailbox>;
