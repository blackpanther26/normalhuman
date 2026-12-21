import { LabelPicker, SummaryButton } from "@/app/mail/thread-tools";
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
type Props = Pick<Mailbox, "modify"> & {
  current?: { labels: string[]; draftId?: string };
  labels: { id: string; name: string }[];
  showing?: boolean;
  guest?: boolean;
  back: () => void;
  summarize: () => void;
};
export default function ThreadToolbar({
  current,
  labels,
  modify,
  back,
  summarize,
  guest,
  showing,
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
            title={
              inInbox
                ? guest
                  ? "Archive to Done"
                  : "Archive"
                : "Move to inbox"
            }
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
            title={guest ? (starred ? "Unstar" : "Star") : "Toggle star"}
            action={() => modify("STARRED", !starred)}
          >
            <Star className={starred ? "fill-amber-400" : ""} />
          </IconButton>
          <LabelPicker
            labels={labels}
            selected={current.labels}
            toggle={(id) => modify(id, !current.labels.includes(id))}
          />
          <SummaryButton summarize={summarize} showing={showing} />
        </>
      )}
    </header>
  );
}
