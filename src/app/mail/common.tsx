import { type ReactNode } from "react";
import {
  Dialog,
  DialogTitle,
  DialogDescription,
  DialogContent,
} from "@/components/ui/dialog";
import DOMPurify from "dompurify";
import { name } from "@/lib/mail";
export function clean(html: string) {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p",
      "br",
      "strong",
      "b",
      "em",
      "i",
      "s",
      "code",
      "pre",
      "blockquote",
      "ul",
      "ol",
      "li",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "hr",
    ],
    ALLOWED_ATTR: [],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}
export function Modal({
  title,
  description,
  close,
  children,
}: {
  title: string;
  description: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent className="max-h-[95dvh] w-[96vw] max-w-xl grid-cols-1 overflow-auto rounded-xl p-4 sm:p-5">
        <DialogTitle className="pr-8">{title}</DialogTitle>
        <DialogDescription className="[overflow-wrap:anywhere]">
          {description}
        </DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}
export function Avatar({ address }: { address: string }) {
  const label = name(address);
  const colors = [
    "#fce2d7",
    "#e2dafa",
    "#cdeee5",
    "#fbe7b8",
    "#d7e7ff",
    "#f9dbeb",
  ];
  return (
    <span
      aria-hidden
      className="avatar"
      style={{
        background: colors[(address.charCodeAt(0) || 0) % colors.length],
      }}
    >
      {label.includes("@")
        ? label.slice(0, 2)
        : label
            .split(" ")
            .map((w) => w[0])
            .slice(0, 2)}
    </span>
  );
}
export function IconButton({
  title,
  action,
  children,
}: {
  title: string;
  action: () => void;
  children: ReactNode;
}) {
  return (
    <button className="icon" title={title} aria-label={title} onClick={action}>
      {children}
    </button>
  );
}
export const date = (at: number) =>
  new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const time = (at: number) =>
  new Date(at).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
