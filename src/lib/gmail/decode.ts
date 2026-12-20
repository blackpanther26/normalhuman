import { decodeWords } from "postal-mime";
import type { FilePart, Mail, Conversation } from "./types";
type Header = { name: string; value: string };
type Part = {
  mimeType?: string;
  filename?: string;
  headers?: Header[];
  parts?: Part[];
  body?: { data?: string; attachmentId?: string; size?: number };
};
export type Message = {
  id: string;
  threadId: string;
  payload: Part;
  snippet: string;
  internalDate: string;
  labelIds?: string[];
};
export type RawThread = { id: string; messages: Message[]; historyId: string };
export const bytes = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0),
  );
export function htmlText(text: string) {
  // A detached template keeps scripts and remote resources inert.
  const template = document.createElement("template");
  template.innerHTML = text.replace(/<br\s*\/?>|<\/p>/gi, "\n");
  template.content
    .querySelectorAll("script,style,head")
    .forEach((n) => n.remove());
  return template.content.textContent?.trim() || "";
}

function parse(m: Message): Mail {
  const h = (key: string) =>
    decodeWords(
      m.payload.headers?.find((v) => v.name.toLowerCase() === key)?.value || "",
    );
  const files: FilePart[] = [],
    plain: string[] = [],
    rich: string[] = [];
  let html = "";
  let htmlPart: FilePart | undefined;
  let textPart: FilePart | undefined;
  function walk(p: Part) {
    const b = p.body;
    const header = (key: string) =>
      p.headers?.find((item) => item.name.toLowerCase() === key)?.value;
    const cid = (header("content-id") || header("x-attachment-id"))
      ?.trim()
      .replace(/^<|>$/g, "");
    const location = header("content-location")?.trim();
    const attached = /^attachment\b/i.test(header("content-disposition") || "");
    if (
      p.filename ||
      b?.attachmentId ||
      attached ||
      ((cid || location) && p.mimeType?.startsWith("image/"))
    ) {
      if (!b?.data && !b?.attachmentId) return;
      const part: FilePart = {
        message: m.id,
        name: p.filename || "attachment",
        id: b.attachmentId,
        data: b.data || undefined,
        type: p.mimeType || "application/octet-stream",
        cid,
        location,
        size: b.size,
      };
      if (attached || p.filename || !b.attachmentId) files.push(part);
      else if (p.mimeType === "text/html") htmlPart = part;
      else if (p.mimeType === "text/plain") textPart = part;
      else files.push(part);
      return;
    }
    if (b?.data && p.mimeType?.startsWith("text/")) {
      const data = bytes(b.data);
      const charset = p.headers
        ?.find((x) => x.name.toLowerCase() === "content-type")
        ?.value.match(/charset=["']?([^;"'\s]+)/i)?.[1];
      let text: string;
      try {
        text = new TextDecoder(charset).decode(data);
      } catch {
        text = new TextDecoder().decode(data);
      }
      if (p.mimeType === "text/plain") plain.push(text);
      if (p.mimeType === "text/html") {
        html += text;
        rich.push(htmlText(text));
      }
    }
    p.parts?.forEach(walk);
  }
  walk(m.payload);
  return {
    id: m.id,
    html,
    htmlPart,
    textPart,
    from: h("from"),
    to: h("to"),
    cc: h("cc"),
    bcc: h("bcc"),
    replyTo: h("reply-to") || h("from"),
    subject: h("subject"),
    at: Number(m.internalDate),
    text: plain.join("\n") || rich.join("\n") || m.snippet || "",
    hasPlainBody: plain.length > 0,
    labels: m.labelIds || [],
    mid: h("message-id"),
    inReplyTo: h("in-reply-to"),
    references: h("references"),
    files,
  };
}
export function conversation(t: RawThread): Conversation {
  const messages = t.messages.map(parse);
  return {
    id: t.id,
    messages,
    labels: [...new Set(messages.flatMap((m) => m.labels))],
    version: t.historyId,
  };
}
