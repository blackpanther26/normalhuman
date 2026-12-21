import { useState } from "react";
import { Clock, Ellipsis, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import type { Thread } from "@/lib/mail";
import { IconButton } from "./common";

export default function ThreadActions({
  t,
  update,
}: {
  t: Thread;
  update: (t: Thread) => void;
}) {
  const [more, setMore] = useState(false);
  const [label, setLabel] = useState("");
  function change(patch: Partial<Thread>) {
    setMore(false);
    update({ ...t, ...patch });
  }
  return (
    <>
      <IconButton title="More actions" action={() => setMore(true)}>
        <Ellipsis />
      </IconButton>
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
          {t.box !== "Snoozed" && t.messages.length > 0 && (
            <Button
              variant="outline"
              onClick={() =>
                change({ box: "Snoozed", wake: Date.now() + 3600000 })
              }
            >
              <Clock /> Snooze for one hour
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => change({ box: "Trash", wake: undefined })}
          >
            <Trash2 /> Move to Trash
          </Button>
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
