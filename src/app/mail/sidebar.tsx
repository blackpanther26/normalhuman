import Link from "next/link";
import {
  Inbox,
  Archive,
  FilePenLine,
  Star,
  Send,
  Trash2,
  Clock,
  Tag,
  RotateCcw,
  Command,
  Mail,
} from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";
import { accounts, type Account } from "@/lib/mail";
import { Select } from "@/components/ui/select";
import { SidebarHeader } from "./panel-headers";
import NewLabel from "./new-label";
const primary = {
  Inbox,
  Starred: Star,
  Sent: Send,
  Drafts: FilePenLine,
  "All mail": Mail,
};
const secondary = {
  Done: Archive,
  Snoozed: Clock,
  Trash: Trash2,
};
export const folders = { ...primary, ...secondary };
export default function Sidebar({
  account,
  switchTo,
  labels,
  createLabel,
  back,
  folder,
  go,
  compose,
  reset,
  commands,
}: {
  account: Account;
  switchTo: (a: Account) => void;
  labels: string[];
  createLabel: (label: string) => void;
  back: () => void;
  folder: string;
  go: (f: string) => void;
  compose: () => void;
  reset: () => void;
  commands: () => void;
}) {
  const folderButtons = (group: typeof primary | typeof secondary) =>
    Object.entries(group).map(([f, Icon]) => (
      <button
        key={f}
        className={folder === f ? "selected" : ""}
        onClick={() => go(f)}
      >
        <Icon />
        {f}
      </button>
    ));
  return (
    <aside className="sidebar panel">
      <SidebarHeader back={back} compose={compose} />
      <nav aria-label="Folders">
        {folderButtons(primary)}
        <h2 className="caption px-3 pt-4">Labels</h2>
        {labels.map((label) => (
          <button
            key={label}
            className={folder === "#" + label ? "selected" : ""}
            onClick={() => go("#" + label)}
          >
            <Tag />
            <span className="truncate" title={label}>
              {label}
            </span>
          </button>
        ))}
        <NewLabel
          title="New guest label"
          labels={labels.map((name) => ({ name }))}
          createLabel={createLabel}
        />
        <div className="mt-3 border-t pt-3">{folderButtons(secondary)}</div>
      </nav>
      <div className="sidefoot">
        <Select
          aria-label="Guest account"
          value={account}
          onChange={(e) => switchTo(e.target.value as Account)}
        >
          {accounts.map((address) => (
            <option key={address} value={address}>
              {address}
            </option>
          ))}
        </Select>
        <button onClick={reset}>
          <RotateCcw />
          Reset guest
        </button>
        <div className="flex items-center gap-2">
          <button onClick={commands} title="Commands (Ctrl / ⌘ K)">
            <Command />
            Commands
          </button>
          <ThemeToggle />
        </div>
        <Link
          prefetch={false}
          href="/"
          className="accent mt-2 text-center text-xs font-medium hover:underline"
        >
          Exit guest mode
        </Link>
      </div>
    </aside>
  );
}
