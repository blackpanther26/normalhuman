import { useCallback, useEffect, useRef, useState } from "react";
import type { Command, EventData, Filter, Mode, Row } from "@/lib/gmail/index";

export function useSearchWorker(
  workerRef: React.RefObject<Worker | null>,
  unavailable: string,
  db?: string,
  refreshIndex?: (
    initial: Extract<EventData, { kind: "ready" }>,
  ) => Promise<void>,
) {
  const request = useRef(0);
  const [info, setInfo] = useState<Omit<
    Extract<EventData, { kind: "status" }>,
    "kind"
  > | null>({
    count: 0,
    indexed: 0,
    status: "Preparing search…",
    warning: "",
  });
  const [hits, setHits] = useState<Row[]>();
  const [problem, setProblem] = useState("");
  const [pending, setPending] = useState(false);
  const post = useCallback(
    (c: Command) => workerRef.current?.postMessage(c),
    [workerRef],
  );
  useEffect(() => {
    function unavailableWorker() {
      if (workerRef.current !== w) return;
      w?.terminate();
      workerRef.current = null;

      setProblem(unavailable);
      setPending(false);
      setHits(undefined);
      setInfo(null);
    }
    let w: Worker | null = null;
    try {
      w = new Worker(
        new URL("../../lib/gmail/search.worker.ts", import.meta.url),
      );
    } catch {
      queueMicrotask(unavailableWorker);
      return;
    }
    workerRef.current = w;
    w.onerror = unavailableWorker;
    w.onmessage = async (e: MessageEvent<EventData>) => {
      const data = e.data;
      if (data.kind === "ready" && refreshIndex) {
        try {
          await refreshIndex(data);
        } catch {
          if (workerRef.current === w) {
            setProblem(
              "Recent index refresh failed. Cached results may be stale. Reload to retry.",
            );
          }
        }
      }
      if (data.kind === "status") setInfo(data);
      if (data.kind === "error") {
        if (data.request !== undefined && data.request !== request.current)
          return;
        setProblem(data.error);
        if (data.request !== undefined) setPending(false);
      }
      if (data.kind === "result" && data.request === request.current) {
        setPending(false);
        setHits(data.rows);
      }
    };
    if (db) post({ kind: "start", db });
    return () => {
      w?.terminate();
      workerRef.current = null;
      if (w) w.onmessage = null;
    };
  }, [db, post, refreshIndex, unavailable, workerRef]);
  function find(term: string, mode: Mode, filter: Filter) {
    if (!workerRef.current) return setProblem(unavailable);

    setPending(true);
    setProblem("");
    setHits([]);
    post({ kind: "search", term, mode, filter, request: ++request.current });
  }
  function clear() {
    request.current++;
    setPending(false);
    setHits(undefined);
    setProblem(workerRef.current ? "" : unavailable);
  }
  return {
    post,
    info,
    hits,
    setHits,
    problem,
    setProblem,
    pending,
    find,
    clear,
    embed() {
      if (!workerRef.current) return setProblem(unavailable);
      setProblem("");
      post({ kind: "embed" });
    },
  };
}
