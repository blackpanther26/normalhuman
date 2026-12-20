import {
  ChevronLeft,
  Archive,
  Inbox as InboxIcon,
  MailOpen,
  Mail,
  Star,
} from "lucide-react";
import { IconButton } from "@/app/mail/common";
import type { Mailbox } from "../mailbox/use-mailbox";
type Props = Pick<Mailbox, "current" | "labels" | "modify"> & {
  back: () => void;
  summarize: () => void;
};
export default function ThreadToolbar({
  current,
  labels,
  modify,
  back,
  summarize,
}: Props) {
  return (
    <header className="bar border-b">
      <span className="mobile">
        <IconButton title="Back to list" action={back}>
          <ChevronLeft />
        </IconButton>
      </span>
      {current && !current.draftId && (
        <>
          {current.labels.includes("INBOX") ? (
            <IconButton title="Archive" action={() => modify("INBOX", false)}>
              <Archive />
            </IconButton>
          ) : (
            <IconButton
              title="Move to inbox"
              action={() => modify("INBOX", true)}
            >
              <InboxIcon />
            </IconButton>
          )}
          {current.labels.includes("UNREAD") ? (
            <IconButton
              title="Mark read"
              action={() => modify("UNREAD", false)}
            >
              <MailOpen />
            </IconButton>
          ) : (
            <IconButton
              title="Mark unread"
              action={() => modify("UNREAD", true)}
            >
              <Mail />
            </IconButton>
          )}
          <IconButton
            title="Toggle star"
            action={() =>
              modify("STARRED", !current.labels.includes("STARRED"))
            }
          >
            <Star
              className={
                current.labels.includes("STARRED") ? "fill-amber-400" : ""
              }
            />
          </IconButton>
          <select
            className="min-w-0 flex-1"
            aria-label="Manage labels"
            value=""
            onChange={(e) =>
              modify(e.target.value, !current.labels.includes(e.target.value))
            }
          >
            <option value="" disabled>
              Labels
            </option>
            {labels.map((l) => (
              <option key={l.id} value={l.id}>
                {current.labels.includes(l.id) ? "Remove " : "Add "}
                {l.name}
              </option>
            ))}
          </select>
          <button
            className="accent rounded-md px-2 py-2 font-medium"
            onClick={summarize}
          >
            Summarize
          </button>
        </>
      )}
    </header>
  );
}
