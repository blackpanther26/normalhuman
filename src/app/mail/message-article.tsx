import type { ReactNode } from "react";
import { date, time } from "./common";

export default function MessageArticle({
  from,
  to,
  cc,
  bcc,
  at,
  children,
}: {
  from: string;
  to: string;
  cc: string;
  bcc?: string;
  at: number;
  children: ReactNode;
}) {
  return (
    <article className="space-y-3 border-t py-5">
      <strong>{from}</strong>
      <small className="block text-muted-foreground">
        To {to} {cc && " · Cc " + cc} {bcc && " · Bcc " + bcc} · {date(at)}{" "}
        {time(at)}
      </small>
      {children}
    </article>
  );
}
