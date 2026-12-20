import { bytes, conversation, type RawThread, type Message } from "./decode";
import { raw } from "./compose";
import { recipients } from "../recipients";
import { pool } from "./pool";
import type { Profile, Label, Conversation, Letter, FilePart } from "./types";
import { GmailError, GmailTransport } from "./transport";

export { GmailError };
export const pageSize = 12;
const segment = encodeURIComponent;

export class Gmail extends GmailTransport {
  private inFlight = new Map<string, Promise<Conversation>>();
  profile() {
    return this.request<Profile>("profile");
  }
  async labels() {
    const { labels = [] } = await this.request<{ labels?: Label[] }>("labels");
    return labels.filter((l) => l.type === "user");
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
  private async draft(id: string): Promise<Conversation> {
    const { message } = await this.request<{ message: Message }>(
      "drafts/" + segment(id) + "?format=full",
    );
    return {
      ...conversation({
        id: message.threadId,
        messages: [message],
        historyId: message.id,
      }),
      draftId: id,
    };
  }
  async threads(ids: string[], resource: "threads" | "drafts" = "threads") {
    const removed: string[] = [];
    const results = await pool(ids, async (id) => {
      try {
        return await (resource === "drafts" ? this.draft(id) : this.thread(id));
      } catch (error) {
        if (!(error instanceof GmailError) || error.status !== 404) throw error;
        removed.push(id);
      }
    });
    return { items: results.filter((item) => item !== undefined), removed };
  }
  async list(folder: string, pageToken = "", query = "") {
    const params = new URLSearchParams({ maxResults: String(pageSize) });
    if (pageToken) params.set("pageToken", pageToken);
    const resource = folder === "DRAFT" ? "drafts" : "threads";
    if (resource === "threads") {
      if (folder !== "ALL") params.set("labelIds", folder);
      if (query) params.set("q", query);
    }
    const page = await this.request<{
      drafts?: { id: string }[];
      threads?: { id: string }[];
      nextPageToken?: string;
    }>(resource + "?" + params);
    const ids = (page[resource] ?? []).map(({ id }) => id);
    const { items, removed } = await this.threads(ids, resource);
    return {
      items,
      removed: resource === "threads" ? removed : [],
      next: page.nextPageToken,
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
