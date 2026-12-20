import { useState } from "react";
import { Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import ThreadActions from "./thread-actions";
import { clean, date, time } from "./common";
import { type Thread, name, forward } from "@/lib/mail";
import { demoResult, highlights, type Result } from "@/lib/assist";
export default function ThreadDisplay({
  t,
  labels,
  update,
  back,
  edit,
}: {
  t?: Thread;
  labels: string[];
  update: (t: Thread) => void;
  back: () => void;
  edit: (t: Thread) => void;
}) {
  const [summary, setSummary] = useState<Result>();

  if (!t)
    return (
      <section className="panel reader">
        <header className="bar border-b" />
        <div className="empty flex-1">
          <Inbox />
          Choose a conversation
        </div>
      </section>
    );
  const trashed = t.box === "Trash";
  return (
    <section className="panel reader" aria-label="Conversation">
      <ThreadActions
        t={t}
        update={update}
        back={back}
        labels={labels}
        showing={!!summary}
        summarize={() =>
          setSummary(summary ? undefined : demoResult(highlights(t)))
        }
      />
      <div className="reading">
        <h2 className="mb-4 text-2xl font-semibold">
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
        </div>
        {summary && (
          <div className="answer">
            <strong>{summary.source}</strong>
            <p>{summary.text}</p>
          </div>
        )}
        {t.messages.map((m, i) => (
          <article key={i} className="space-y-3 border-t py-5">
            <strong>
              {name(m.from) === m.from
                ? m.from
                : name(m.from) + " <" + m.from + ">"}
            </strong>
            <small className="block text-muted-foreground">
              To {m.to} {m.cc && " · Cc " + m.cc} {m.bcc && " · Bcc " + m.bcc} ·{" "}
              {date(m.at)} {time(m.at)}
            </small>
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
          <div className="flex flex-wrap items-center gap-3 pt-2 [&>button]:h-10 [&>button]:rounded-lg">
            <Button className="primary" onClick={() => edit(t)}>
              {t.draft ? "Edit draft" : "Reply"}
            </Button>
            {!t.draft && (
              <Button variant="outline" onClick={() => edit(forward(t))}>
                Forward
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
