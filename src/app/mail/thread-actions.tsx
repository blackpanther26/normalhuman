import { useState } from "react";
import {
  Archive,
  Inbox,
  Trash2,
  Clock,
  Star,
  Mail,
  MailOpen,
  ArrowLeft,
  Ellipsis,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Thread } from "@/lib/mail";
import { Modal } from "@/components/ui/dialog";
import { IconButton } from "./common";
export default function ThreadActions({
  t,
  update,
  back,
}: {
  t: Thread;
  update: (t: Thread) => void;
  back: () => void;
}) {
  const [more, setMore] = useState(false);
  const [label, setLabel] = useState("");
  const active = t;
  function change(patch: Partial<Thread>) {
    setMore(false);
    update({ ...active, ...patch });
  }
  const trashed = t.box === "Trash";
  return (
    <>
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
    </>
  );
}
