import { useEffect, useState } from "react";
import type { Gmail } from "@/lib/gmail/api";
import type { Label } from "@/lib/gmail/types";
import { reason, type Operation } from "./use-operation";
function mergeLabels(existing: Label[], added: Label[]) {
  const byId = new Map(existing.map((label) => [label.id, label]));
  for (const label of added) byId.set(label.id, label);
  return [...byId.values()];
}

export function useLabels(api: Gmail, { fail }: Operation) {
  const [labels, setLabels] = useState<Label[]>([]);
  useEffect(() => {
    let live = true;
    api
      .labels()
      .then((fetched) => {
        // A label may be created before the initial list arrives.
        if (live) setLabels((current) => mergeLabels(fetched, current));
      })
      .catch((e) => {
        if (live) fail(reason(e));
      });
    return () => {
      live = false;
    };
  }, [api, fail]);

  async function createLabel(name: string) {
    const label = await api.label(name);
    if (!label?.id)
      throw Error(
        "Gmail didn’t confirm the new label. Refresh before retrying.",
      );
    setLabels((current) => mergeLabels(current, [label]));
  }
  return { labels, createLabel };
}
