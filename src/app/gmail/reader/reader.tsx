import { useState, type ReactNode } from "react";
import { Inbox as InboxIcon } from "lucide-react";
import { date, time } from "@/app/mail/common";
import { Button } from "@/components/ui/button";
import type { Gmail } from "@/lib/gmail/api";
import type { Mailbox } from "../mailbox/use-mailbox";
import type { LetterAction } from "../compose/prepare-letter";
import MessageBody from "./message-body";
import ThreadToolbar from "./thread-toolbar";
type Props = {
  api: Gmail;
  mailbox: Pick<
    Mailbox,
    "current" | "labels" | "modify" | "operation" | "setView" | "discard"
  >;
  summary: ReactNode;
  prepare: (action: LetterAction) => void;
  summarize: () => void;
};
export default function Reader({
  api,
  mailbox,
  summary,
  prepare,
  summarize,
}: Props) {
  const {
    current,
    labels,
    modify,
    operation: { run },
    setView,
    discard,
  } = mailbox;
  const [showImages, setShowImages] = useState(false);
  return (
    <section className="panel reader" aria-label="Conversation">
      <ThreadToolbar
        current={current}
        labels={labels}
        modify={modify}
        back={() => setView("list")}
        summarize={summarize}
      />
      {current ? (
        <div className="reading" key={current.id}>
          <h2 className="mb-4 text-2xl font-semibold">
            {current.messages[0]?.subject || "(No subject)"}
          </h2>
          {summary}
          {current.messages.map((m) => (
            <article key={m.id} className="space-y-3 border-t py-5">
              <strong>{m.from}</strong>
              <small className="block text-muted-foreground">
                To {m.to} {m.cc && " · Cc " + m.cc} · {date(m.at)} {time(m.at)}
              </small>
              <MessageBody
                mail={m}
                api={api}
                showImages={showImages}
                setShowImages={setShowImages}
              />
              {m.files.map((f, i) => (
                <button
                  className="block max-w-full break-words text-left underline"
                  key={i}
                  onClick={() =>
                    run(async () => {
                      const file = await api.file(f);
                      const a = document.createElement("a");
                      a.href = URL.createObjectURL(
                        new Blob([file], {
                          type: "application/octet-stream",
                        }),
                      );
                      a.download = file.name;
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
                    })
                  }
                >
                  Download {f.name}
                </button>
              ))}
            </article>
          ))}
          <div className="flex flex-wrap items-center gap-3 pt-2 [&>button]:h-10 [&>button]:rounded-lg">
            {current.draftId ? (
              <>
                <Button onClick={() => prepare("draft")}>Edit draft</Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (confirm("Permanently discard this Gmail draft?"))
                      discard(current.draftId!);
                  }}
                >
                  Discard draft
                </Button>
              </>
            ) : (
              <>
                <Button className="primary" onClick={() => prepare("reply")}>
                  Reply
                </Button>
                <Button variant="outline" onClick={() => prepare("forward")}>
                  Forward
                </Button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="empty flex-1">
          <InboxIcon />
          Choose a conversation
        </div>
      )}
    </section>
  );
}
