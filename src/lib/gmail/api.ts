import { addressParser, decodeWords } from "postal-mime";
import { createMimeMessage } from "mimetext/browser";
export const scope = "https://www.googleapis.com/auth/gmail.modify";
export type Profile = { emailAddress: string; historyId: string };
export type Label = { id: string; name: string; type: string };
type Header = { name: string; value: string };
type Part = {
  mimeType?: string;
  filename?: string;
  headers?: Header[];
  parts?: Part[];
  body?: { data?: string; attachmentId?: string; size?: number };
};
type Message = {
  id: string;
  threadId: string;
  payload: Part;
  snippet: string;
  internalDate: string;
  labelIds?: string[];
};
type RawThread = { id: string; messages: Message[]; historyId: string };
export type FilePart = {
  cid?: string;
  location?: string;
  size?: number;
  message: string;
  name: string;
  id?: string;
  data?: string;
  type: string;
};
export type Mail = {
  id: string;
  from: string;
  to: string;
  cc: string;
  bcc: string;
  replyTo: string;
  subject: string;
  at: number;
  text: string;
  html: string;
  htmlPart?: FilePart;
  labels: string[];
  mid: string;
  inReplyTo: string;
  references: string;
  files: FilePart[];
};
export type Conversation = {
  id: string;
  messages: Mail[];
  labels: string[];
  version: string;
  draftId?: string;
};
export type Letter = {
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  text: string;
  html: string;
  files: File[];
  threadId?: string;
  draftId?: string;
  inReplyTo?: string;
  references?: string;
};
export const empty = (): Letter => ({
  to: "",
  cc: "",
  bcc: "",
  subject: "",
  text: "",
  html: "",
  files: [],
});
const bytes = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0),
  );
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
      if (
        !attached &&
        !p.filename &&
        p.mimeType === "text/html" &&
        b.attachmentId
      )
        htmlPart = part;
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
        // A detached template keeps scripts and remote resources inert.
        const template = document.createElement("template");
        template.innerHTML = text.replace(/<br\s*\/?>|<\/p>/gi, "\n");
        template.content
          .querySelectorAll("script,style,head")
          .forEach((n) => n.remove());
        rich.push(template.content.textContent?.trim() || "");
      }
    }
    p.parts?.forEach(walk);
  }
  walk(m.payload);
  return {
    id: m.id,
    html,
    htmlPart,
    from: h("from"),
    to: h("to"),
    cc: h("cc"),
    bcc: h("bcc"),
    replyTo: h("reply-to") || h("from"),
    subject: h("subject"),
    at: Number(m.internalDate),
    text: plain.join("\n") || rich.join("\n") || m.snippet || "",
    labels: m.labelIds || [],
    mid: h("message-id"),
    inReplyTo: h("in-reply-to"),
    references: h("references"),
    files,
  };
}
function conversation(t: RawThread): Conversation {
  const messages = t.messages.map(parse);
  return {
    id: t.id,
    messages,
    labels: [...new Set(messages.flatMap((m) => m.labels))],
    version: t.historyId,
  };
}
export function recipients(line: string) {
  if (/[\r\n]/.test(line)) throw Error("Invalid address.");
  const list = addressParser(line, { flatten: true }).map(
    (m) => m.address || "",
  );
  if (
    (line.trim() && !list.length) ||
    list.some((a) => !/^\S+@[^\s@]+\.[^\s@]+$/.test(a))
  )
    throw Error("Check recipient addresses.");
  return list;
}
async function raw(from: string, d: Letter) {
  if (
    [
      d.subject,
      d.references,
      d.inReplyTo,
      ...d.files.map((f) => f.name + f.type),
    ].some((s) => s && /[\r\n]/.test(s))
  )
    throw Error("Invalid message header.");
  if (d.files.reduce((n, f) => n + f.size, 0) > 15 * 1024 * 1024)
    throw Error("Attachments must total 15 MB or less.");
  const mime = createMimeMessage();
  mime.setSender(from);
  if (d.to.trim()) mime.setTo(recipients(d.to));
  if (d.cc.trim()) mime.setCc(recipients(d.cc));
  if (d.bcc.trim()) mime.setBcc(recipients(d.bcc));
  mime.setSubject(d.subject);
  if (d.inReplyTo) mime.setHeader("In-Reply-To", d.inReplyTo);
  if (d.references) mime.setHeader("References", d.references);
  mime.addMessage({ contentType: "text/plain", data: d.text || " " });
  if (d.html) mime.addMessage({ contentType: "text/html", data: d.html });
  for (const f of d.files) {
    const data = new Uint8Array(await f.arrayBuffer());
    let s = "";
    for (let i = 0; i < data.length; i += 8192)
      s += String.fromCharCode(...data.subarray(i, i + 8192));
    mime.addAttachment({
      filename: f.name.replace(/["\\]/g, "_"),
      contentType: f.type || "application/octet-stream",
      encoding: "base64",
      data: btoa(s),
    });
  }
  return { raw: mime.asEncoded(), threadId: d.threadId };
}
export class GmailError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const segment = encodeURIComponent;
export class Gmail {
  private abort = new AbortController();
  private inFlight = new Map<string, Promise<Conversation>>();
  constructor(
    private token: string,
    private until: number,
    private expire: () => void,
  ) {}
  close() {
    this.abort.abort();
    this.token = "";
  }
  revoke(done: (revoked: boolean) => void) {
    window.google!.accounts.oauth2.revoke(this.token, (r) =>
      done(!!r.successful),
    );
  }
  private async request<T>(
    path: string,
    method = "GET",
    body?: unknown,
  ): Promise<T> {
    if (!this.token) throw Error("Session closed");
    if (Date.now() >= this.until) {
      this.expire();
      throw Error("Reconnect to Gmail.");
    }
    const r = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/" + path,
      {
        headers: {
          Authorization: "Bearer " + this.token,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        method,
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.any([
          this.abort.signal,
          AbortSignal.timeout(30000),
        ]),
      },
    );
    if (r.status === 401) this.expire();
    if (!r.ok)
      throw new GmailError(
        r.status,
        r.status === 429
          ? "Gmail quota reached. Wait and refresh."
          : r.status === 403
            ? "Access denied. Check Gmail API access, permissions and quota."
            : r.status === 404
              ? "This Gmail item is no longer available."
              : "Gmail request failed (" +
                r.status +
                "). Refresh before retrying.",
      );
    return r.status === 204 || method === "DELETE"
      ? (undefined as T)
      : r.json();
  }
  profile() {
    return this.request<Profile>("profile");
  }
  async labels() {
    return (await this.request<{ labels: Label[] }>("labels")).labels.filter(
      (l) => l.type === "user",
    );
  }
  label(name: string) {
    return this.request<Label>("labels", "POST", { name });
  }
  thread(id: string) {
    const shared = this.inFlight.get(id);
    if (shared) return shared;
    const task = this.request<RawThread>(
      "threads/" + segment(id) + "?format=full",
    )
      .then(conversation)
      .finally(() => {
        if (this.inFlight.get(id) === task) this.inFlight.delete(id);
      });
    this.inFlight.set(id, task);
    return task;
  }
  async list(folder: string, pageToken = "", query = "") {
    const params = new URLSearchParams({ maxResults: "12" });
    if (pageToken) params.set("pageToken", pageToken);
    if (folder === "DRAFT") {
      const r = await this.request<{
        drafts?: { id: string }[];
        nextPageToken?: string;
      }>("drafts?" + params);
      return {
        items: await pool(r.drafts || [], async (d) => {
          const { message } = await this.request<{ message: Message }>(
            "drafts/" + segment(d.id) + "?format=full",
          );
          return {
            ...conversation({
              id: message.threadId,
              messages: [message],
              historyId: message.id,
            }),
            draftId: d.id,
          };
        }),
        next: r.nextPageToken,
      };
    }
    if (folder !== "ALL") params.set("labelIds", folder);
    if (query) params.set("q", query);
    const r = await this.request<{
      threads?: { id: string }[];
      nextPageToken?: string;
    }>("threads?" + params);
    return {
      items: await pool(r.threads || [], (t) => this.thread(t.id)),
      next: r.nextPageToken,
    };
  }
  async changes(cursor: string) {
    const ids = new Set<string>();
    let page = "",
      latest = cursor;
    do {
      const p = new URLSearchParams({
        startHistoryId: cursor,
        maxResults: "100",
      });
      if (page) p.set("pageToken", page);
      const r = await this.request<{
        historyId: string;
        nextPageToken?: string;
        history?: { messages?: { threadId: string }[] }[];
      }>("history?" + p);
      for (const event of r.history || [])
        for (const m of event.messages || []) ids.add(m.threadId);
      latest = r.historyId;
      page = r.nextPageToken || "";
      if (ids.size > 16) throw new GmailError(404, "Rebuild the recent index.");
    } while (page);
    return { ids, latest };
  }
  modify(id: string, addLabelIds: string[], removeLabelIds: string[]) {
    this.inFlight.delete(id);
    return this.request<{ historyId?: string }>(
      "threads/" + segment(id) + "/modify",
      "POST",
      {
        addLabelIds,
        removeLabelIds,
      },
    );
  }
  async file(part: FilePart) {
    const data =
      part.data ??
      (
        await this.request<{ data: string }>(
          "messages/" +
            segment(part.message) +
            "/attachments/" +
            segment(part.id!),
        )
      ).data;
    return new File([bytes(data)], part.name, { type: part.type });
  }
  discard(id: string) {
    return this.request("drafts/" + segment(id), "DELETE");
  }
  async save(from: string, d: Letter) {
    const message = await raw(from, d);
    return this.request<{ id: string }>(
      d.draftId ? "drafts/" + segment(d.draftId) : "drafts",
      d.draftId ? "PUT" : "POST",
      { message },
    );
  }
  async send(from: string, d: Letter) {
    if (!recipients(d.to).length || !d.text.trim())
      throw Error("Add recipients and message text.");
    const message = await raw(from, d);
    const sent = await this.request<{ id: string }>(
      d.draftId ? "drafts/send" : "messages/send",
      "POST",
      d.draftId ? { id: d.draftId, message } : message,
    );
    if (!sent.id)
      throw Error("No Gmail confirmation. Check Sent before retrying.");
    return sent.id;
  }
}
export async function pool<A, B>(values: A[], fn: (v: A) => Promise<B>) {
  const results: B[] = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(values.length, 4) }, async () => {
      while (i < values.length) {
        const pos = i++;
        results[pos] = await fn(values[pos]!);
      }
    }),
  );
  return results;
}
