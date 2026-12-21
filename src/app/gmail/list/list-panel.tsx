import type { ReactNode } from "react";
import AskResults from "@/app/mail/ask-results";
import { folders } from "./folders";
import ConversationList from "./conversation-list";
import SearchControls from "@/app/mail/search-controls";
import { ListHeader } from "@/app/mail/panel-headers";
import type { Mailbox } from "../mailbox/use-mailbox";
export default function ListPanel({
  mailbox,
  email,
  compose,
  askInbox,
  summary,
}: {
  mailbox: Mailbox;
  email: string;
  compose: () => void;
  askInbox: (question: string) => void;
  summary: ReactNode;
}) {
  const { index, folder, labels, current, go, refresh, setView } = mailbox;
  const title =
    folders.find((f) => f[0] === folder)?.[1] ||
    labels.find((l) => l.id === folder)?.name ||
    "Label";
  return (
    <section aria-label="Gmail list" className="list panel border-x">
      <ListHeader
        title={index.hits ? "Local results" : title}
        menu={() => setView("menu")}
        compose={compose}
        refresh={refresh}
      />

      <SearchControls
        search={mailbox.search}
        index={index}
        find={mailbox.find}
        clear={() => go(folder)}
      />
      <div className="message-list">
        {!!index.hits?.length && (
          <AskResults askInbox={askInbox} summary={!current && summary} />
        )}
        <ConversationList
          email={email}
          busy={mailbox.operation.busy}
          index={index}
          items={mailbox.items}
          current={current}
          loadingId={mailbox.loadingId}
          choose={mailbox.choose}
          loadMore={mailbox.loadMore}
          hasMore={mailbox.hasMore}
        />
      </div>
    </section>
  );
}
