import type { ReactNode } from "react";
import {
  LogOut,
  Unplug,
  FilePenLine,
  Inbox as InboxIcon,
  Mail,
  Send,
  Star,
  Tag,
} from "lucide-react";
import { SidebarHeader } from "@/app/mail/panel-headers";
import NewLabel from "@/app/mail/new-label";
import ThemeToggle from "@/components/theme-toggle";
import type { Mailbox } from "../mailbox/use-mailbox";

export const folders = [
  ["INBOX", "Inbox", InboxIcon],
  ["STARRED", "Starred", Star],
  ["SENT", "Sent", Send],
  ["DRAFT", "Drafts", FilePenLine],
  ["ALL", "All mail", Mail],
] as const;

type Props = Pick<Mailbox, "folder" | "go"> & {
  labels: { id: string; name: string }[];
  createLabel: (name: string) => void | Promise<void>;
  guestActions?: ReactNode;
  email: string;
  logout?: (disconnect?: boolean) => void;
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
  guestActions,
  back,
  compose,
}: Props) {
  return (
    <aside className="sidebar panel">
      <SidebarHeader back={back} compose={compose} />
      <nav aria-label={guestActions ? "Guest folders" : "Gmail folders"}>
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
        <NewLabel
          title={guestActions ? "New guest label" : undefined}
          createLabel={createLabel}
          labels={labels}
        />
      </nav>
      <div className="sidefoot">
        <p title={email} className="truncate px-3 font-medium">
          {email}
        </p>
        {guestActions}
        {logout && (
          <>
            <button onClick={() => logout()}>
              <LogOut />
              Sign out / switch
            </button>
            <button onClick={() => logout(true)}>
              <Unplug />
              Disconnect Google
            </button>
          </>
        )}
        <ThemeToggle />
      </div>
    </aside>
  );
}
