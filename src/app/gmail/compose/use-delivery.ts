import { useState } from "react";
import type { Gmail } from "@/lib/gmail/api";
import { letterProblem } from "@/lib/gmail/compose";
import type { Letter } from "@/lib/gmail/types";
export type FinishCompose = (outcome: "sent" | "saved" | "cancelled") => void;

export function useDelivery(
  api: Gmail,
  email: string,
  letter: Letter,
  finish: FinishCompose,
  validateRecipients: (requireTo: boolean) => string[] | undefined,
) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [attempt, setAttempt] = useState<"save" | "send">();
  const problem = (send: boolean) =>
    letterProblem(letter) ||
    (send && !letter.text.trim() ? "Add a message before sending." : "");
  async function submit(send: boolean) {
    if (busy) return;
    setError("");
    const addresses = validateRecipients(send);
    setAttempt(addresses ? (send ? "send" : "save") : undefined);
    if (!addresses || problem(send)) return;
    setAttempt(undefined);
    if (send) {
      if (
        !confirm(`Send a real email from ${email} to ${addresses.join(", ")}?`)
      )
        return;
    }
    setBusy(true);
    try {
      if (send) {
        await api.send(email, letter);
        finish("sent");
      } else {
        await api.save(email, letter);
        finish("saved");
      }
    } catch (e) {
      setError(
        (e instanceof Error ? e.message : "Operation failed.") +
          (send
            ? " Delivery unconfirmed. Check Gmail Sent before retrying."
            : " Check Drafts before retrying."),
      );
      setBusy(false);
    }
  }
  return { busy, error: attempt ? problem(attempt === "send") : error, submit };
}
