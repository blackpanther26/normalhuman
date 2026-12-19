import {
  Inbox,
  Archive,
  File,
  Star,
  Send,
  Trash2,
  Clock,
  PenLine,
  Sparkles,
  RotateCcw,
  Command,
  Mail,
  ChevronsUpDown,
} from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";
import { accounts, belongs, name, type Account, type Thread } from "@/lib/mail";
import { Button } from "@/components/ui/button";
import { Avatar } from "./common";
export const folders = {
  Inbox,
  Starred: Star,
  Sent: Send,
  Drafts: File,
  Done: Archive,
  Snoozed: Clock,
  Trash: Trash2,
  "All mail": Mail,
};
export default function Sidebar({
  account,
  switchTo,
  threads,
  folder,
  go,
  compose,
  ask,
  reset,
  commands,
}: {
  account: Account;
  switchTo: (a: Account) => void;
  threads: Thread[];
  folder: string;
  go: (f: string) => void;
  compose: () => void;
  ask: () => void;
  reset: () => void;
  commands: () => void;
}) {
  return (
    <aside className="sidebar panel">
      <div className="brand">
        <span />
        NormalHuman
      </div>
      <Button className="primary mx-1 mb-5" onClick={compose}>
        <PenLine />
        Compose
      </Button>
      <nav className="min-h-0 flex-1 overflow-auto" aria-label="Folders">
        {Object.entries(folders).map(([f, Icon]) => {
          const count = threads.filter((t) => belongs(t, f)).length;
          return (
            <button
              key={f}
              className={folder === f ? "selected" : ""}
              onClick={() => go(f)}
            >
              <Icon />
              {f}
              <span className="ml-auto text-xs">{count || ""}</span>
            </button>
          );
        })}
        <h2 className="caption mb-1 mt-6 pl-3">Labels</h2>
        {[...new Set(threads.flatMap((t) => t.labels))].map((l, i) => (
          <button
            className={folder === "#" + l ? "selected" : ""}
            key={l}
            onClick={() => go("#" + l)}
          >
            <span
              className="dot mx-1"
              style={{
                background: ["#8b72dd", "#ee9165", "#32aa98", "#dd7193"][i % 4],
              }}
            />
            <span className="truncate">{l}</span>
          </button>
        ))}
      </nav>
      <div className="sidefoot">
        <button className="accent" onClick={ask}>
          <Sparkles />
          Ask your inbox
        </button>
        <button onClick={commands}>
          <Command />
          Commands
        </button>
        <button onClick={reset}>
          <RotateCcw />
          Reset guest
        </button>
      </div>
      <div className="flex items-center gap-2 border-t px-1 py-4">
        <label className="relative flex min-w-0 flex-1 items-center gap-2 rounded-lg focus-within:ring-2">
          <Avatar address={account} />
          <span className="truncate text-[13px] font-semibold">
            {name(account)}
            <span className="block text-xs font-normal text-muted-foreground">
              Guest mode
            </span>
          </span>
          <ChevronsUpDown className="ml-auto" />
          <select
            className="absolute inset-0 w-full cursor-pointer opacity-0"
            aria-label="Guest account"
            value={account}
            onChange={(e) => switchTo(e.target.value as Account)}
          >
            {accounts.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <ThemeToggle />
      </div>
    </aside>
  );
}
