import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  assist,
  context,
  findSources,
  highlights,
  type Result,
} from "@/lib/assist";
import type { Thread } from "@/lib/mail";
import { Modal } from "./common";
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
  const [busy, setBusy] = useState(false);
  async function ask(q: string) {
    if (!q.trim() || busy) return;
    setQuery(q);
    const hits = findSources(threads, q);
    setSources(hits);
    if (!hits.length)
      return setResult({
        source: "Local search",
        text: "No matching messages. Try a sender, place or subject.",
      });
    setBusy(true);
    setResult(
      await assist(
        "Answer the question using only these messages. Say if the answer is missing.",
        hits.map(context).join("\n\n") + "\nQuestion " + q,
        hits.map((t) => t.subject + "\n" + highlights(t)).join("\n\n"),
      ),
    );
    setBusy(false);
  }
  return (
    <Modal
      title="Ask your inbox"
      description="Search this guest account. An available on-device model can answer questions. Otherwise you’ll see matching excerpts."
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
        <Button disabled={busy || !query.trim()}>
          <Sparkles />
          Ask
        </Button>
      </form>
      {!result && !busy && (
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
      {busy ? (
        <p role="status">Checking messages…</p>
      ) : (
        result && (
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
        )
      )}
    </Modal>
  );
}
