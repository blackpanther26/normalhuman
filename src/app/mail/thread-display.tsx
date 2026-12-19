import { useState } from "react";
import {
  Archive,
  Inbox,
  Trash2,
  Clock,
  Star,
  Mail,
  MailOpen,
  Reply,
  Sparkles,
  ArrowLeft,
  Ellipsis,
  PenLine,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { type Thread, name } from "@/lib/mail";
import { assist, context, highlights, type Result } from "@/lib/assist";
import { IconButton, Modal, Avatar, clean, date, time } from "./common";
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
  const [more, setMore] = useState(false);
  const [label, setLabel] = useState("");
  const [summary, setSummary] = useState<Result>();
  const [busy, setBusy] = useState(false);
  if (!t)
    return (
      <div className="empty h-full">
        <Inbox />
        <h2>Select a conversation</h2>
      </div>
    );
  const active = t;
  function change(patch: Partial<Thread>) {
    setMore(false);
    update({ ...active, ...patch });
  }
  const trashed = t.box === "Trash";
  return (
    <section className="panel" aria-label="Conversation">
      <header className="bar border-b">
        <span className="mobile">
          <IconButton title="Back to list" action={back}>
            <ArrowLeft />
          </IconButton>
        </span>
        {t.box !== "Inbox" && t.messages.length > 0 && (
          <IconButton
            title="Move to inbox"
            action={() =>
              change({ box: "Inbox", wake: undefined, muted: false })
            }
          >
            <Inbox />
          </IconButton>
        )}
        {!trashed && (
          <>
            {t.box === "Inbox" && (
              <IconButton
                title="Archive to Done"
                action={() => change({ box: "Done" })}
              >
                <Archive />
              </IconButton>
            )}
            <IconButton
              title={t.unread ? "Mark read" : "Mark unread"}
              action={() => change({ unread: !t.unread })}
            >
              {t.unread ? <MailOpen /> : <Mail />}
            </IconButton>
            {t.box !== "Snoozed" && t.messages.length > 0 && (
              <IconButton
                title="Snooze for one hour"
                action={() =>
                  change({ box: "Snoozed", wake: Date.now() + 3600000 })
                }
              >
                <Clock />
              </IconButton>
            )}
            <IconButton
              title="Move to Trash"
              action={() => change({ box: "Trash", wake: undefined })}
            >
              <Trash2 />
            </IconButton>
            <span className="ml-auto" />
            <IconButton
              title={t.star ? "Unstar" : "Star"}
              action={() => change({ star: !t.star })}
            >
              <Star className={t.star ? "fill-amber-400 text-amber-500" : ""} />
            </IconButton>
            <IconButton title="More actions" action={() => setMore(true)}>
              <Ellipsis />
            </IconButton>
          </>
        )}
        {trashed && (
          <Button
            variant="ghost"
            onClick={() =>
              change({
                box: t.messages.length ? "Inbox" : "Sent",
                muted: false,
              })
            }
          >
            Restore
          </Button>
        )}
      </header>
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
              disabled={busy}
              onClick={async () => {
                if (summary) return setSummary(undefined);
                setBusy(true);
                setSummary(
                  await assist(
                    "Summarize the conversation in two lines including any requests and dates.",
                    context(t),
                    highlights(t),
                  ),
                );
                setBusy(false);
              }}
            >
              <Sparkles />
              {busy ? "Summarizing…" : summary ? "Hide summary" : "Summarize"}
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
      {more && (
        <Modal
          title="Conversation options"
          description="Labels appear in the sidebar. Muted messages are marked read and filed in Done."
          close={() => setMore(false)}
        >
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (label.trim()) {
                change({ labels: [...new Set([...t.labels, label.trim()])] });
                setLabel("");
              }
            }}
          >
            <input
              className="field"
              placeholder="New label"
              aria-label="New label"
              maxLength={30}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
            <Button disabled={!label.trim()}>Add label</Button>
          </form>
          {t.labels.map((l) => (
            <Button
              variant="outline"
              key={l}
              onClick={() =>
                change({ labels: t.labels.filter((x) => x !== l) })
              }
            >
              Remove {l}
            </Button>
          ))}
          {t.messages.length > 0 && (
            <Button
              variant="outline"
              onClick={() =>
                change({
                  muted: !t.muted,
                  unread: false,
                  box: t.muted ? "Inbox" : "Done",
                  wake: undefined,
                })
              }
            >
              {t.muted ? "Unmute and move to inbox" : "Mute thread"}
            </Button>
          )}
        </Modal>
      )}
    </section>
  );
}
