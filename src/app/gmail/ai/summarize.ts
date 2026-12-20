import type { Conversation } from "@/lib/gmail/types";
import type { Row } from "@/lib/gmail/index";
import { maxContext } from "@/lib/generation";
import type { RequestAI } from "./job";
import type { Result } from "@/lib/assist";

export function summarize(
  request: RequestAI,
  setAnswer: (result: Result) => void,
  current: Conversation | undefined,
  hits: Row[] | undefined,
  question?: string,
) {
  const results = question !== undefined;
  const input =
    current && !results
      ? current.messages.map((m) => m.text)
      : hits
          ?.slice(0, 4)
          .map((r) => r.subject.slice(0, 160) + "\n" + r.body.slice(0, 820)) ||
        [];
  const context = results
    ? input.join("\n\n")
    : [
        current?.messages.at(-1)?.subject.slice(0, 180),
        input.join("\n\n").slice(-(maxContext - 200)),
      ].join("\n");
  request({
    task: results ? "ask" : "summary",
    prompt: question ?? "",
    context,
    fallback:
      input
        .slice(-3)
        .map((s) => s.slice(0, 400))
        .join("\n\n") || "No text found.",
    done: setAnswer,
  });
}
