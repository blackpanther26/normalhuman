import { useState, useRef } from "react";
import { GmailError, type Gmail } from "@/lib/gmail/api";
import type { Conversation } from "@/lib/gmail/types";
import type { MailIndex } from "./use-index";
import type { ThreadListState } from "./use-thread-list";
import { reason, type Operation } from "./use-operation";

export function useThreadActions(
  api: Gmail,
  index: MailIndex,
  { items, setItems, selected: current, select, folder }: ThreadListState,
  { note, fail, run }: Operation,
  setView: (view: "list" | "read") => void,
  clearAnswer: () => void,
) {
  const { feed } = index;
  const opening = useRef(0);
  const pendingReads = useRef(new Map<string, Promise<void>>());
  const [loadingId, setLoadingId] = useState("");
  function cancelOpen() {
    opening.current++;
    setLoadingId("");
  }
  function applyReadState(thread: Conversation, confirmed = true) {
    const unread = thread.labels.includes("UNREAD");
    setItems((list) =>
      list.map((t) => (t.id === thread.id && !t.draftId ? thread : t)),
    );
    select((prev) => (prev?.id === thread.id && !prev.draftId ? thread : prev));
    index.setUnread(thread.id, unread);
    if (confirmed) feed([thread]);
  }
  function readOnOpen(original: Conversation) {
    const { id } = original;
    if (
      original.draftId ||
      !original.labels.includes("UNREAD") ||
      pendingReads.current.has(id)
    )
      return;
    const read = {
      ...original,
      labels: original.labels.filter((label) => label !== "UNREAD"),
    };
    applyReadState(read, false);
    const update = api
      .modify(id, [], ["UNREAD"])
      .then(({ historyId }) => {
        applyReadState({ ...read, version: historyId || read.version });
      })
      .catch(() => {
        applyReadState(original);
        fail(
          "Gmail couldn’t mark this conversation as read. Use Mark read to retry.",
        );
      })
      .finally(() => {
        pendingReads.current.delete(id);
      });
    pendingReads.current.set(id, update);
  }
  async function choose(id: string, listed?: Conversation) {
    const seq = ++opening.current;
    setLoadingId("");
    clearAnswer();
    note("");
    fail("");
    try {
      let t =
        listed ??
        items.find((item) => item.id === id && !item.draftId) ??
        index.cached(id);
      if (!t) {
        setLoadingId(id);
        t = await api.thread(id);
        if (seq !== opening.current) return;
        feed([t]);
      }
      select(t);
      setView("read");
      readOnOpen(t);
    } catch (e) {
      if (seq !== opening.current) return;
      if (e instanceof GmailError && e.status === 404) {
        feed([], [id]);
        index.clear();
        setItems((list) => list.filter((t) => t.draftId || t.id !== id));
      }
      fail(reason(e));
    } finally {
      if (seq === opening.current) setLoadingId("");
    }
  }
  function modify(label: string, on: boolean) {
    if (!current) return;
    const seq = opening.current;
    void run(async () => {
      await pendingReads.current.get(current.id);
      await api.modify(current.id, on ? [label] : [], on ? [] : [label]);
      const updated = await api.thread(current.id);
      feed([updated]);
      const gone = folder !== "ALL" && !updated.labels.includes(folder);
      const visible = index.hits ? index.updateHit(updated) : !gone;
      if (opening.current === seq) clearAnswer();
      if (!visible && opening.current === seq) {
        select(undefined);
        setView("list");
      } else {
        select((prev) =>
          prev?.id === updated.id && !prev.draftId ? updated : prev,
        );
      }
      setItems((list) =>
        list.flatMap((t) =>
          t.draftId || t.id !== updated.id ? [t] : gone ? [] : [updated],
        ),
      );
      note("Updated in Gmail.");
    });
  }

  return { loadingId, cancelOpen, choose, modify };
}
