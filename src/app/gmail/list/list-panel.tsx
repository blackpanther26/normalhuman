import { useState, type ReactNode } from "react";
import { Menu, RefreshCw, PenLine } from "lucide-react";
import { IconButton } from "@/app/mail/common";
import { maxPrompt } from "@/lib/generation";
import { folders } from "./folders";
import ConversationList from "./conversation-list";
import SearchControls from "./search-controls";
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
      <header className="bar">
        <span className="mobile">
          <IconButton title="Folders" action={() => setView("menu")}>
            <Menu />
          </IconButton>
        </span>
        <h1
          title={title}
          className="mr-auto min-w-0 flex-1 truncate text-xl font-semibold"
        >
          {index.hits ? "Local results" : title}
        </h1>
        <IconButton title="Refresh Gmail" action={refresh}>
          <RefreshCw />
        </IconButton>
        <span className="mobile">
          <IconButton title="Compose" action={compose}>
            <PenLine />
          </IconButton>
        </span>
      </header>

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
