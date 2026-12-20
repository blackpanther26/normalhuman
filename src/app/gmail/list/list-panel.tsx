import { useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { IconButton } from "@/app/mail/common";
import { maxPrompt } from "@/lib/generation";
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
  const [question, ask] = useState("");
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
      >
        <IconButton title="Refresh Gmail" action={refresh}>
          <RefreshCw />
        </IconButton>
      </ListHeader>

      <SearchControls
        search={mailbox.search}
        index={index}
        find={mailbox.find}
        clear={() => go(folder)}
      />
      <div className="message-list">
        {index.hits && index.hits.length > 0 && (
          <div className="px-4 pt-1">
            <input
              className="field"
              placeholder="Ask about these results"
              maxLength={maxPrompt}
              value={question}
              onChange={(e) => ask(e.target.value)}
            />
            <button
              className="accent my-2"
              disabled={!question.trim()}
              onClick={() => askInbox(question)}
            >
              Ask inbox
            </button>
            {!current && summary}
          </div>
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
