import { Star } from "lucide-react";
import { Avatar, date } from "./common";

type Props = {
  address: string;
  displayName?: string;
  subject?: string;
  body?: string;
  at?: number;
  unread: boolean;
  chosen: boolean;
  loading?: boolean;
  draft?: boolean;
  star?: boolean;
  open: () => void;
};

export default function ConversationRow({
  address,
  displayName,
  subject,
  body,
  at,
  unread,
  chosen,
  loading,
  draft,
  star,
  open,
}: Props) {
  const sender =
    displayName ||
    address
      .replace(/\s*<[^<>]+>$/, "")
      .replace(/^"(.*)"$/, "$1")
      .trim() ||
    address;
  return (
    <button
      aria-current={chosen}
      className={"row " + (chosen ? "chosen" : "")}
      onClick={open}
    >
      <Avatar address={address} />
      <span className="min-w-0 flex-1 space-y-1 text-left">
        <span className="flex items-center gap-2">
          <strong title={address} className="truncate font-semibold">
            {draft && (
              <span className="text-rose-700 dark:text-rose-300">Draft · </span>
            )}
            {sender}
          </strong>
          {unread && <span aria-label="Unread" className="dot" />}
          {loading && <small role="status">Opening…</small>}
          <small className="ml-auto whitespace-nowrap text-xs text-muted-foreground">
            {at && date(at)}
          </small>
        </span>
        <span className="flex items-center gap-2">
          <span className="truncate font-medium" title={subject}>
            {subject || "(No subject)"}
          </span>
          {star && (
            <Star
              aria-label="Starred"
              className="ml-auto size-3.5 fill-amber-400 text-amber-500"
            />
          )}
        </span>
        <span className="line-clamp-2 text-xs text-muted-foreground">
          {body
            ?.slice(0, 800)
            .replace(/\[image:[^\]]*\]|<!--.*?-->|<!\[.*?\]>/gi, " ")
            .trim()}
        </span>
      </span>
    </button>
  );
}
