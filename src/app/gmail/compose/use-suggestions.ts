import { useState } from "react";
import type { RequestAI } from "../ai/job";
import { type Result } from "@/lib/assist";
import type { Letter } from "@/lib/gmail/types";
export function useSuggestions(
  letter: Letter,
  context: string,
  request: RequestAI,
  busy: boolean,
) {
  const [instructions, setInstructions] = useState("");
  const [result, setResult] = useState<Result>();
  function suggest(complete: boolean) {
    if (busy) return;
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
      letter.text && "Draft: " + letter.text.slice(-2000),
    ]
      .filter(Boolean)
      .join("\n\n");
    request({
      task: complete ? "complete" : letter.inReplyTo ? "reply" : "draft",
      prompt: instructions,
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
        setResult(result);
      },
    });
  }
  return { instructions, setInstructions, result, setResult, suggest };
}
