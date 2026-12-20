import { useState } from "react";
import { Reply, Inbox, Sparkles, PenLine } from "lucide-react";
import ThreadActions from "./thread-actions";
import { Avatar, clean, date, time } from "./common";
import { type Thread, name } from "@/lib/mail";
import { demoResult, highlights, type Result } from "@/lib/assist";
export default function ThreadDisplay({
  t,
  update,
  back,
  edit,
}: {
  t?: Thread;
  update: (t: Thread) => void;
  back: () => void;
  edit: (t: Thread) => void;
}) {
  const [summary, setSummary] = useState<Result>();

  if (!t)
    return (
      <div className="empty h-full">
        <Inbox />
        <h2>Select a conversation</h2>
      </div>
    );
  const trashed = t.box === "Trash";
  return (
    <section className="panel" aria-label="Conversation">
      <ThreadActions t={t} update={update} back={back} />
      <div className="reading">
        <h2 className="text-2xl font-semibold tracking-tight">
          {t.subject || "(No subject)"}
        </h2>
        <div className="my-4 flex flex-wrap items-center gap-2">
          {t.labels.map((l) => (
            <span className="chip" key={l}>
              {l}
            </span>
          ))}
          {t.muted && <span className="chip">Muted</span>}
          {t.wake && (
            <small>
              Until {date(t.wake)} {time(t.wake)}
            </small>
          )}
          {t.messages.length > 0 && (
            <button
              className="accent ml-auto flex items-center gap-1.5 text-[13px] font-medium"

              onClick={() => {
                if (summary) return setSummary(undefined);
                setSummary(demoResult(highlights(t)));
              }}
            >
              <Sparkles />
              {summary ? "Hide summary" : "Summarize"}
            </button>
          )}
        </div>
        {summary && (
          <div className="answer">
            <strong>{summary.source}</strong>
            <p>{summary.text}</p>
          </div>
        )}
        {t.messages.map((m, i) => (
          <article key={i} className="border-t py-5">
            <div className="flex gap-3">
              <Avatar address={m.from} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-1">
                  <strong>{m.from === t.account ? "You" : name(m.from)}</strong>
                  <span className="text-xs text-muted-foreground">
                    {date(m.at)} · {time(m.at)}
                  </span>
                </div>
                <details className="text-xs text-muted-foreground">
                  <summary className="cursor-pointer">
                    to {m.to === t.account ? "me" : m.to}
                  </summary>
                  From {m.from}
                  {m.cc && " · Cc " + m.cc}
                </details>
              </div>
            </div>
            {m.html ? (
              <div
                className="prose-mail mt-4"
                dangerouslySetInnerHTML={{ __html: clean(m.html) }}
              />
            ) : (
              <p className="mt-4 whitespace-pre-wrap leading-relaxed">
                {m.text}
              </p>
            )}
          </article>
        ))}
        {t.draft && (
          <div className="answer">
            <strong>Draft to {t.draft.to || "…"}</strong>
            <p>{t.draft.text}</p>
          </div>
        )}
        {!trashed && (
          <button
            aria-label={t.draft ? "Edit draft" : "Reply"}
            className="reply"
            onClick={() => edit(t)}
          >
            {t.draft ? <PenLine /> : <Reply />}
            {t.draft ? "Edit draft" : "Reply"}
            <span className="ml-auto text-xs text-muted-foreground">
              Guest mode · local only
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
