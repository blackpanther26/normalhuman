import { useState, type ReactNode } from "react";
import { maxPrompt } from "@/lib/generation";

export default function AskResults({
  askInbox,
  summary,
}: {
  askInbox: (question: string) => void;
  summary?: ReactNode;
}) {
  const [question, ask] = useState("");
  return (
    <div className="px-4 pt-1">
      <input
        className="field"
        placeholder="Ask about these results"
        maxLength={maxPrompt}
        value={question}
        onChange={(e) => ask(e.target.value)}
      />
      <button
        className="accent my-2"
        disabled={!question.trim()}
        onClick={() => askInbox(question)}
      >
        Ask inbox
      </button>
      {summary}
    </div>
  );
}
