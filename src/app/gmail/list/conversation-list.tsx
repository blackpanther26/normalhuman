import { ChevronDown } from "lucide-react";
import ConversationRow from "@/app/mail/conversation-row";
import { Button } from "@/components/ui/button";
import type { Mailbox } from "../mailbox/use-mailbox";
type Props = Pick<
  Mailbox,
  | "index"
  | "items"
  | "current"
  | "loadingId"
  | "choose"
  | "loadMore"
  | "hasMore"
> & { busy: boolean; email: string };
export default function ConversationList({
  index,
  items,
  current,
  loadingId,
  choose,
  loadMore,
  hasMore,
  busy,
  email,
}: Props) {
  const entries =
    index.hits ??
    items.map((thread) => {
      const last = thread.messages.at(-1);
      return {
        id: thread.id,
        draftId: thread.draftId,
        subject: last?.subject,
        from: last?.from,
        body: last?.text,
        at: last?.at,
        unread: thread.labels.includes("UNREAD"),
      };
    });
  return (
    <>
      {!entries.length && !busy && (
        <p className="empty">
          {index.pending
            ? "Searching…"
            : index.hits
              ? "No local matches. Try Gmail search."
              : "No messages here."}
        </p>
      )}
      {entries.map((r, i) => {
        const draftId = "draftId" in r ? r.draftId : undefined;
        const chosen = current?.id === r.id && current.draftId === draftId;
        return (
          <ConversationRow
            key={draftId || r.id}
            address={r.from || email}
            subject={r.subject}
            body={r.body}
            at={r.at}
            unread={r.unread}
            chosen={chosen}
            loading={loadingId === r.id}
            open={() => choose(r.id, index.hits ? undefined : items[i])}
          />
        );
      })}
      {!index.hits && hasMore && (
        <Button
          variant="outline"
          className="load-more"
          disabled={busy}
          onClick={loadMore}
        >
          <ChevronDown /> Load more
        </Button>
      )}
    </>
  );
}
