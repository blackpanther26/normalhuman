import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { demoResult, findSources, highlights, type Result } from "@/lib/assist";
import type { Thread } from "@/lib/mail";
import { Modal } from "@/components/ui/dialog";
export default function AskAi({
  threads,
  open,
  close,
}: {
  threads: Thread[];
  open: (t: Thread) => void;
  close: () => void;
}) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Result>();
  const [sources, setSources] = useState<Thread[]>([]);

  function ask(q: string) {
    if (!q.trim()) return;
    setQuery(q);
    const hits = findSources(threads, q);
    setSources(hits);
    if (!hits.length)
      return setResult({
        source: "Local search",
        text: "No matching messages. Try a sender, place or subject.",
      });
    setResult(
      demoResult(
        hits.map((t) => t.subject + "\n" + highlights(t)).join("\n\n"),
      ),
    );
  }
  return (
    <Modal
      title="Ask your inbox"
      description="Search the sample inbox for matching excerpts. Demo mail stays on this device."
      close={close}
    >
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(query);
        }}
      >
        <input
          aria-label="Question"
          className="field"
          placeholder="Ask about a message…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button disabled={!query.trim()}>
          <Sparkles />
          Ask
        </Button>
      </form>
      {!result && (
        <div className="flex flex-wrap gap-2">
          {(threads[0]?.account === "studio@example.org"
            ? ["Portrait session", "Spring lookbook"]
            : [
                "When is the launch walkthrough?",
                "Kyoto train",
                "Design review",
              ]
          ).map((q) => (
            <Button key={q} variant="outline" onClick={() => ask(q)}>
              {q}
            </Button>
          ))}
        </div>
      )}
      {result && (
        <>
          <div className="answer">
            <strong>{result.source}</strong>
            <p>{result.text}</p>
          </div>
          {sources.map((t) => (
            <button
              className="text-left underline"
              key={t.id}
              onClick={() => open(t)}
            >
              {t.subject}
            </button>
          ))}
        </>
      )}
    </Modal>
  );
}
