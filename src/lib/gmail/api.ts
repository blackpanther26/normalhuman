import { bytes, conversation, type RawThread, type Message } from "./decode";
import { raw } from "./compose";
import { recipients } from "../recipients";
import { pool } from "./pool";
import type { Profile, Label, Conversation, Letter, FilePart } from "./types";
export class GmailError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const pageSize = 12;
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
    const params = new URLSearchParams({ maxResults: String(pageSize) });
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
    const draft = await this.request<{ id: string }>(
      d.draftId ? "drafts/" + segment(d.draftId) : "drafts",
      d.draftId ? "PUT" : "POST",
      { message },
    );
    if (!draft?.id) throw Error("Gmail did not confirm the draft was saved.");
    return draft;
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
    if (!sent?.id)
      throw Error("No Gmail confirmation. Check Sent before retrying.");
    return sent.id;
  }
}
