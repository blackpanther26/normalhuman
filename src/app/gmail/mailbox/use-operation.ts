import { useState } from "react";
export const reason = (e: unknown) =>
  e instanceof Error ? e.message : "Could not contact Gmail. Try again.";
export function useOperation() {
  const [notice, note] = useState(""),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    fail("");
    note("");
    try {
      await fn();
    } catch (e) {
      fail(reason(e));
    } finally {
      setBusy(false);
    }
  }
  return { busy, setBusy, error, fail, notice, note, run };
}
export type Operation = ReturnType<typeof useOperation>;
