import { z } from "zod";

export const accounts = ["alex@example.com", "studio@example.org"] as const;
export type Account = (typeof accounts)[number];
const content = z.object({
  to: z.string(),
  cc: z.string(),
  bcc: z.string().optional(),
  text: z.string(),
  html: z.string(),
  at: z.number().min(0).max(8640000000000000),
});
const message = content.extend({ from: z.string() });
const thread = z
  .object({
    id: z.string(),
    account: z.enum(accounts),
    subject: z.string(),
    messages: z.array(message),
    draft: content.optional(),
    box: z.enum(["Inbox", "Done", "Trash", "Snoozed", "Sent"]),
    wake: z.number().optional(),
    star: z.boolean(),
    unread: z.boolean(),
    labels: z.array(z.string()),
    muted: z.boolean(),
  })
  .refine((t) => t.messages.length > 0 || !!t.draft);
export type Thread = z.infer<typeof thread>;
export type Draft = z.infer<typeof content>;
export const workspace = z.object({
  threads: z.array(thread),
  labels: z.partialRecord(z.enum(accounts), z.array(z.string())).optional(),
  account: z.enum(accounts),
});
export type Workspace = z.infer<typeof workspace>;
export const key = "normalhuman.guest.v1";
export const contacts: Record<string, string> = {
  "maya@example.org": "Maya Patel",
  "leo@example.com": "Leo Brooks",
  "ines@example.org": "Ines Chen",
  "ravi@example.net": "Ravi Shah",
  "sam@example.com": "Sam Rivera",
  "nora@example.net": "Nora Jones",
  "studio@example.org": "Field Studio",
  "alex@example.com": "Alex Morgan",
  "kit@example.com": "Kit Park",
  "ari@example.com": "Ari Woods",
  "noah@example.net": "Noah Ellis",
};
export function name(address: string) {
  return Object.hasOwn(contacts, address) ? contacts[address]! : address;
}
export function blank(account: Account, id: string): Thread {
  return {
    account,
    id,
    subject: "",
    messages: [],
    box: "Sent",
    labels: [],
    star: false,
    unread: false,
    muted: false,
  };
}
export function belongs(t: Thread, folder: string) {
  if (t.box === "Trash") return folder === "Trash";
  if (folder === "Starred") return t.star;
  if (folder === "Sent") return t.messages.some((m) => m.from === t.account);
  if (folder === "Drafts") return !!t.draft;
  if (folder === "All mail") return true;
  if (folder.startsWith("#")) return t.labels.includes(folder.slice(1));
  return t.box === folder;
}
export function searchable(t: Thread) {
  return [
    t.subject,
    ...t.labels,
    ...t.messages.map((m) =>
      [name(m.from), m.from, m.to, m.cc, m.text].join(" "),
    ),
    t.draft?.to,
    t.draft?.cc,
    t.draft?.bcc,
    t.draft?.text,
  ]
    .join(" ")
    .toLowerCase();
}
export function matches(t: Thread, query: string) {
  const text = searchable(t);
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((word) =>
      word === "is:unread"
        ? t.unread
        : word === "is:starred"
          ? t.star
          : text.includes(word),
    );
}
export function last(t: Thread) {
  return t.draft ?? t.messages.at(-1)!;
}
export function reply(t: Thread): Draft {
  const latest = t.messages.findLast((m) => m.from !== t.account);
  return {
    to: latest?.from ?? t.messages.at(-1)?.to ?? "",
    cc: "",
    at: Date.now(),
    html: "",
    text: "",
  };
}
export function forward(t: Thread): Thread {
  const message = t.messages.at(-1)!;
  const copy = blank(t.account, crypto.randomUUID());
  return {
    ...copy,
    subject: "Fwd: " + t.subject,
    draft: {
      ...reply(copy),
      text:
        "\n\n---------- Forwarded message ----------\nFrom: " +
        message.from +
        "\nSubject: " +
        t.subject +
        "\n\n" +
        message.text,
    },
  };
}

export function send(t: Thread): Thread {
  const d = t.draft!;
  return {
    ...t,
    unread: false,
    draft: undefined,
    messages: [...t.messages, { ...d, from: t.account, at: Date.now() }],
  };
}
