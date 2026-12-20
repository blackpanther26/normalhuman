import type { Conversation } from "@/lib/gmail/types";
import type { Row } from "@/lib/gmail/index";
import { maxContext } from "@/lib/generation";
import type { RequestAI } from "./job";
import type { Result } from "@/lib/assist";

type Source = { thread: Conversation } | { hits: Row[]; question: string };

export function summarize(
  request: RequestAI,
  setAnswer: (result: Result) => void,
  source: Source,
) {
  const asking = "hits" in source;
  const input = asking
    ? source.hits
        .slice(0, 4)
        .map((r) => r.subject.slice(0, 160) + "\n" + r.body.slice(0, 820))
    : source.thread.messages.map((m) => m.text);
  const body = input.join("\n\n");
  const context = asking
    ? body
    : [
        source.thread.messages.at(-1)?.subject.slice(0, 180),
        body.slice(-(maxContext - 200)),
      ].join("\n");
  request({
    task: asking ? "ask" : "summary",
    prompt: asking ? source.question : "",
    context,
    fallback:
      input
        .slice(-3)
        .map((s) => s.slice(0, 400))
        .join("\n\n") || "No text found.",
    done: setAnswer,
  });
}
