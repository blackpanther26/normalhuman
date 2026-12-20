import { useState } from "react";
import type { Gmail } from "@/lib/gmail/api";
import type { Letter } from "@/lib/gmail/types";
import { recipients } from "@/lib/gmail/compose";
export type FinishCompose = (outcome: "sent" | "saved" | "cancelled") => void;

export function useDelivery(
  api: Gmail,
  email: string,
  letter: Letter,
  finish: FinishCompose,
) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(send: boolean) {
    if (busy) return;
    if (send) {
      try {
        const addresses = [
          ...recipients(letter.to),
          ...recipients(letter.cc),
          ...recipients(letter.bcc),
        ];
        if (!letter.to.trim() || !letter.text.trim())
          return setError("Add a recipient and message text.");
        if (
          !confirm(
            "Send a real email from " +
              email +
              " to " +
              addresses.join(", ") +
              "?",
          )
        )
          return;
      } catch {
        return setError("Check recipient addresses.");
      }
    }
    setBusy(true);
    setError("");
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
  return { busy, error, submit };
}
