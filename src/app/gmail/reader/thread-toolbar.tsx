import { Select } from "@/components/ui/select";
import {
  ChevronLeft,
  Archive,
  Inbox as InboxIcon,
  MailOpen,
  Mail,
  Star,
  Sparkles,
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
  const inInbox = current?.labels.includes("INBOX");
  const unread = current?.labels.includes("UNREAD");
  const starred = current?.labels.includes("STARRED");
  return (
    <header className="bar border-b">
      <span className="mobile">
        <IconButton title="Back to list" action={back}>
          <ChevronLeft />
        </IconButton>
      </span>
      {current && !current.draftId && (
        <>
          <IconButton
            title={inInbox ? "Archive" : "Move to inbox"}
            action={() => modify("INBOX", !inInbox)}
          >
            {inInbox ? <Archive /> : <InboxIcon />}
          </IconButton>
          <IconButton
            title={unread ? "Mark read" : "Mark unread"}
            action={() => modify("UNREAD", !unread)}
          >
            {unread ? <MailOpen /> : <Mail />}
          </IconButton>
          <IconButton
            title="Toggle star"
            action={() => modify("STARRED", !starred)}
          >
            <Star className={starred ? "fill-amber-400" : ""} />
          </IconButton>
          <Select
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
          </Select>
          <button
            className="accent hover:bg-muted ml-auto inline-flex h-10 items-center justify-center gap-2 rounded-lg px-2 font-medium"
            aria-label="Summarize"
            title="Summarize"
            onClick={summarize}
          >
            <Sparkles aria-hidden />
            <span className="max-[390px]:hidden">Summarize</span>
          </button>
        </>
      )}
    </header>
  );
}
