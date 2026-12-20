import { useEffect, useState } from "react";
import type { Gmail } from "@/lib/gmail/api";
import type { Label } from "@/lib/gmail/types";
import { reason, type Operation } from "./use-operation";
export function useLabels(api: Gmail, { run, fail }: Operation) {
  const [labels, setLabels] = useState<Label[]>([]);
  useEffect(() => {
    let live = true;
    api
      .labels()
      .then((ls) => {
        if (live) setLabels(ls);
      })
      .catch((e) => {
        if (live) fail(reason(e));
      });
    return () => {
      live = false;
    };
  }, [api, fail]);

  function createLabel(name: string) {
    void run(async () => {
      await api.label(name);
      setLabels(await api.labels());
    });
  }
  return { labels, createLabel };
}
