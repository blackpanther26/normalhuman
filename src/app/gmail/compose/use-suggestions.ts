import { useState } from "react";
import type { RequestAI } from "../ai/job";
import { type Result } from "@/lib/assist";
import type { Letter } from "@/lib/gmail/types";
const draftLimit = 2000;
type Suggestion = Result & { action: "insert" | "replace" | "append" };
export function useSuggestions(
  letter: Letter,
  context: string,
  request: RequestAI,
  busy: boolean,
) {
  const [instructions, setInstructions] = useState("");
  const [result, setResult] = useState<Suggestion>();
  function suggest(complete: boolean) {
    if (busy) return;
    setResult(undefined);
    const draft = letter.text.slice(-draftLimit).trim();
    const fallback = complete
      ? letter.text.endsWith("?")
        ? "\n\nThank you for your help."
        : "\n\nPlease let me know if you have any questions."
      : "Hello,\n\n" +
        (letter.inReplyTo ? "Thanks for your message. " : "") +
        (instructions ||
          "Could you confirm the next steps regarding " +
            letter.subject +
            "?") +
        "\n\nBest,";
    const excerpts = [
      letter.subject && "Subject: " + letter.subject.slice(0, 200),
      !complete &&
        letter.inReplyTo &&
        context &&
        "Thread: " + context.slice(-1700),
      draft && "Draft: " + draft,
    ]
      .filter(Boolean)
      .join("\n\n");
    request({
      task: complete ? "complete" : letter.inReplyTo ? "reply" : "draft",
      prompt:
        instructions.trim() ||
        (draft && !complete
          ? "Rewrite my draft in fresh, natural wording. Keep my meaning and tone, and fix spelling and grammar."
          : ""),
      draft,
      context: excerpts,
      fallback,
      done: (result) => {
        if (
          complete &&
          letter.text &&
          !/\s$/.test(letter.text) &&
          /^[\p{L}\p{N}]/u.test(result.text)
        )
          result = { ...result, text: " " + result.text };
        // A partial excerpt must never replace the full message.
        const partial =
          letter.text.length > draftLimit ||
          letter.text.includes("---------- Forwarded message ----------");
        const action =
          complete || !draft ? "insert" : partial ? "append" : "replace";
        setResult({ ...result, action });
      },
    });
  }
  return { instructions, setInstructions, result, setResult, suggest };
}
