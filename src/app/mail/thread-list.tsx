import { Inbox, Search, Star, X, Menu, PenLine } from "lucide-react";
import { last, name, type Thread } from "@/lib/mail";
import { date, time, IconButton, Avatar } from "./common";
export default function ThreadList({
  items,
  selected,
  open,
  folder,
  query,
  search,
  unread,
  toggle,
  menu,
  compose,
}: {
  items: Thread[];
  selected?: string;
  open: (t: Thread) => void;
  folder: string;
  query: string;
  search: (q: string) => void;
  unread: boolean;
  toggle: () => void;
  menu: () => void;
  compose: () => void;
}) {
  const today = new Date().toDateString();
  return (
    <section className="list panel" aria-label="Conversations">
      <header className="bar">
        <span className="mobile">
          <IconButton title="Folders" action={menu}>
            <Menu />
          </IconButton>
        </span>
        <h1 className="mr-auto truncate text-xl font-semibold">
          {folder.replace(/^#/, "")}
        </h1>
        <small className="mobile mr-2 text-muted-foreground">Guest</small>
        <button
          aria-pressed={unread}
          className={"filter " + (unread ? "selected" : "")}
          onClick={toggle}
        >
          Unread
        </button>
        <span className="mobile">
          <IconButton title="Compose" action={compose}>
            <PenLine />
          </IconButton>
        </span>
      </header>
      <label className="search">
        <Search />
        <input
          aria-label="Search mail"
          placeholder="Search this folder…"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {query && (
          <button aria-label="Clear search" onClick={() => search("")}>
            <X />
          </button>
        )}
      </label>
      <div className="min-h-0 overflow-y-auto pb-4">
        {!items.length && (
          <div className="empty">
            <Inbox />
            <p>
              {query || unread
                ? "No matches in this folder"
                : "This folder is empty"}
            </p>
            {(query || unread) && (
              <button
                className="underline"
                onClick={() => {
                  search("");
                  if (unread) toggle();
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        )}
        {items.map((t, i) => {
          const m = last(t),
            at = new Date(m.at).toDateString();
          const sender = t.messages.findLast((m) => m.from !== t.account)?.from;
          const address = folder === "Sent" || !sender ? m.to : sender;
          return (
            <div key={t.id}>
              {(!i ||
                new Date(last(items[i - 1]!).at).toDateString() !== at) && (
                <h2 className="caption px-5 pb-2 pt-4">
                  {at === today ? "Today" : date(m.at)}
                </h2>
              )}
              <button
                aria-current={selected === t.id}
                className={"row " + (selected === t.id ? "chosen" : "")}
                onClick={() => open(t)}
              >
                <Avatar address={address || "Draft"} />
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-semibold">
                      {t.draft && (
                        <span className="text-rose-600">Draft · </span>
                      )}
                      {address ? name(address) : "No recipient"}
                    </span>
                    {t.unread && <span className="dot" aria-label="Unread" />}
                    <span className="ml-auto whitespace-nowrap text-xs text-muted-foreground">
                      {time(m.at)}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">
                      {t.subject || "(No subject)"}
                    </span>
                    {t.star && (
                      <Star className="ml-auto size-3.5 fill-amber-400 text-amber-500" />
                    )}
                  </span>
                  <span className="line-clamp-2 text-[13px] text-muted-foreground">
                    {m.text || "Empty draft"}
                  </span>
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
