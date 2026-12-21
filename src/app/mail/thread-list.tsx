import AskResults from "./ask-results";
import { Inbox } from "lucide-react";
import { last, name, type Thread } from "@/lib/mail";
import { ListHeader } from "./panel-headers";
import ConversationRow from "./conversation-row";
import SearchControls from "./search-controls";
import type { useGuestSearch } from "./use-guest-search";

export default function ThreadList({
  selected,
  open,
  folder,
  results,
  ask,
  refresh,
  more,
  find,
  menu,
  compose,
}: {
  selected?: string;
  open: (t: Thread) => void;
  folder: string;
  ask: (question: string) => void;
  refresh: () => void;
  more?: () => void;
  results: ReturnType<typeof useGuestSearch>;
  find: () => void;
  menu: () => void;
  compose: () => void;
}) {
  const { search, index, items, reset } = results;
  return (
    <section className="list panel border-x" aria-label="Conversations">
      <ListHeader
        title={index.hits ? "Local results" : folder.replace(/^#/, "")}
        menu={menu}
        compose={compose}
        refresh={refresh}
        refreshTitle="Refresh sample mail"
      />
      <SearchControls
        guest
        search={search}
        index={{ ...index, older: !!more, more }}
        clear={reset}
        find={find}
      />
      <div className="message-list">
        {!!index.hits?.length && <AskResults askInbox={ask} />}
        {!items.length && (
          <div className="empty">
            <Inbox />
            <p>
              {index.pending
                ? "Searching…"
                : search.active
                  ? "No matching messages"
                  : "This folder is empty"}
            </p>
            {search.active && (
              <button className="underline" onClick={reset}>
                Clear filters
              </button>
            )}
          </div>
        )}
        {items.map((t) => {
          const message = last(t);
          const sender = t.messages.findLast((m) => m.from !== t.account)?.from;
          const address = folder === "Sent" || !sender ? message.to : sender;
          return (
            <ConversationRow
              key={t.id}
              chosen={selected === t.id}
              open={() => open(t)}
              address={address || "Draft"}
              displayName={address ? name(address) : "No recipient"}
              subject={t.subject}
              body={message.text || "Empty draft"}
              at={message.at}
              unread={t.unread}
              draft={!!t.draft}
            />
          );
        })}
      </div>
    </section>
  );
}
