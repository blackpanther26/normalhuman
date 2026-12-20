import { ChevronDown } from "lucide-react";
import { Avatar, date } from "@/app/mail/common";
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
          <button
            key={draftId || r.id}
            aria-current={chosen}
            className={"row " + (chosen ? "chosen" : "")}
            onClick={() => choose(r.id, index.hits ? undefined : items[i])}
          >
            <Avatar address={r.from || email} />
            <span className="min-w-0 flex-1 space-y-1 text-left">
              <span className="flex items-center gap-2">
                <strong
                  title={r.from || email}
                  className="truncate font-semibold"
                >
                  {(r.from || email)
                    .replace(/\s*<[^<>]+>$/, "")
                    .replace(/^"(.*)"$/, "$1")
                    .trim() ||
                    r.from ||
                    email}
                </strong>
                {r.unread && <span aria-label="Unread" className="dot" />}
                {loadingId === r.id && <small role="status">Opening…</small>}
                <small className="ml-auto whitespace-nowrap text-xs text-muted-foreground">
                  {r.at && date(r.at)}
                </small>
              </span>
              <span className="block truncate font-medium" title={r.subject}>
                {r.subject || "(No subject)"}
              </span>
              <span className="line-clamp-2 text-xs text-muted-foreground">
                {r.body
                  ?.slice(0, 800)
                  .replace(/\[image:[^\]]*\]|<!--.*?-->|<!\[.*?\]>/gi, " ")
                  .trim()}
              </span>
            </span>
          </button>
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
