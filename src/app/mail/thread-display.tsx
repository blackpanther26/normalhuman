import { useState } from "react";
import { Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import ThreadToolbar from "../gmail/reader/thread-toolbar";
import MessageArticle from "./message-article";
import SampleMessage from "./sample-message";
import ThreadActions from "./thread-actions";
import { date, time } from "./common";
import { type Thread, name, forward } from "@/lib/mail";
import { demoResult, highlights, type Result } from "@/lib/assist";
export default function ThreadDisplay({
  t,
  labels,
  showImages,
  setShowImages,
  update,
  back,
  edit,
}: {
  t?: Thread;
  labels: string[];
  showImages: boolean;
  setShowImages: (value: boolean) => void;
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
      <ThreadToolbar
        guest
        back={back}
        current={
          trashed || !t.messages.length
            ? undefined
            : {
                labels: [
                  ...(t.box === "Inbox" ? ["INBOX"] : []),
                  ...(t.star ? ["STARRED"] : []),
                  ...(t.unread ? ["UNREAD"] : []),
                  ...t.labels.map((label) => "#" + label),
                ],
              }
        }
        labels={labels.map((name) => ({ id: "#" + name, name }))}
        modify={(id, on) => {
          if (id === "INBOX")
            update({
              ...t,
              box: on ? "Inbox" : "Done",
              wake: undefined,
              muted: false,
            });
          else if (id === "STARRED") update({ ...t, star: on });
          else if (id === "UNREAD") update({ ...t, unread: on });
          else {
            const name = id.slice(1);
            update({
              ...t,
              labels: on
                ? [...t.labels, name]
                : t.labels.filter((label) => label !== name),
            });
          }
        }}
        showing={!!summary}
        summarize={() =>
          setSummary(summary ? undefined : demoResult(highlights(t)))
        }
      />
      <div className="reading">
        <h2 className="mb-4 text-2xl font-semibold">
          {t.subject || "(No subject)"}
        </h2>
        {t.muted && <span className="chip">Muted</span>}
        {t.wake && (
          <small>
            Until {date(t.wake)} {time(t.wake)}
          </small>
        )}
        {summary && (
          <div className="answer">
            <strong>{summary.source}</strong>
            <p>{summary.text}</p>
          </div>
        )}
        {t.messages.map((m, i) => (
          <MessageArticle
            key={i}
            from={
              name(m.from) === m.from
                ? m.from
                : name(m.from) + " <" + m.from + ">"
            }
            to={m.to}
            cc={m.cc}
            bcc={m.bcc}
            at={m.at}
          >
            <SampleMessage
              message={m}
              subject={t.subject}
              showImages={showImages}
              setShowImages={setShowImages}
            />
          </MessageArticle>
        ))}
        {t.draft && (
          <div className="answer">
            <strong>Draft to {t.draft.to || "…"}</strong>
            <p>{t.draft.text}</p>
          </div>
        )}
        {trashed ? (
          <Button
            variant="outline"
            onClick={() =>
              update({
                ...t,
                box: t.messages.length ? "Inbox" : "Sent",
                muted: false,
              })
            }
          >
            Restore
          </Button>
        ) : (
          <div className="flex flex-wrap items-center gap-3 pt-2 [&>button]:h-10 [&>button]:rounded-lg">
            <Button className="primary" onClick={() => edit(t)}>
              {t.draft ? "Edit draft" : "Reply"}
            </Button>
            {!t.draft && (
              <Button variant="outline" onClick={() => edit(forward(t))}>
                Forward
              </Button>
            )}
            <ThreadActions t={t} update={update} />
          </div>
        )}
      </div>
    </section>
  );
}
