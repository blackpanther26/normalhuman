import {
  ChevronLeft,
  LogOut,
  Unplug,
  FilePenLine,
  Inbox as InboxIcon,
  Mail,
  PenLine,
  Send,
  Star,
  Tag,
} from "lucide-react";
import { IconButton } from "@/app/mail/common";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/theme-toggle";
import type { Mailbox } from "../mailbox/use-mailbox";

export const folders = [
  ["INBOX", "Inbox", InboxIcon],
  ["STARRED", "Starred", Star],
  ["SENT", "Sent", Send],
  ["DRAFT", "Drafts", FilePenLine],
  ["ALL", "All mail", Mail],
] as const;

type Props = Pick<Mailbox, "folder" | "go" | "labels" | "createLabel"> & {
  email: string;
  logout: (disconnect?: boolean) => void;
  back: () => void;
  compose: () => void;
};
export default function Folders({
  folder,
  go,
  labels,
  createLabel,
  email,
  logout,
  back,
  compose,
}: Props) {
  return (
    <aside className="sidebar panel">
      <div className="brand">
        <span />
        NormalHuman
        <span className="mobile ml-auto">
          <IconButton title="Back to inbox" action={back}>
            <ChevronLeft />
          </IconButton>
        </span>
      </div>
      <Button className="primary mb-4" onClick={compose}>
        <PenLine />
        Compose
      </Button>
      <nav aria-label="Gmail folders">
        {folders.map(([id, label, Icon]) => (
          <button
            key={id}
            className={folder === id ? "selected" : ""}
            onClick={() => go(id)}
          >
            <Icon />
            {label}
          </button>
        ))}
        <h2 className="caption px-3 pt-4">Labels</h2>
        {labels.map((l) => (
          <button
            key={l.id}
            className={folder === l.id ? "selected" : ""}
            onClick={() => go(l.id)}
          >
            <Tag />
            <span className="truncate" title={l.name}>
              {l.name}
            </span>
          </button>
        ))}
        <button
          onClick={() => {
            const name = prompt("New Gmail label")?.trim();
            if (name) createLabel(name);
          }}
        >
          + Create label
        </button>
      </nav>
      <div className="sidefoot">
        <p title={email} className="truncate px-3 font-medium">
          {email}
        </p>
        <button onClick={() => logout()}>
          <LogOut />
          Sign out / switch
        </button>
        <button onClick={() => logout(true)}>
          <Unplug />
          Disconnect Google
        </button>
        <ThemeToggle />
      </div>
    </aside>
  );
}
