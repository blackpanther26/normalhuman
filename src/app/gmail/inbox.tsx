"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  Archive,
  ChevronLeft,
  ChevronDown,
  LogOut,
  Unplug,
  FilePenLine,
  Inbox as InboxIcon,
  Mail,
  MailOpen,
  Menu,
  PenLine,
  RefreshCw,
  Send,
  Star,
  Tag,
} from "lucide-react";
import { Avatar, IconButton, date, time } from "../mail/common";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/theme-toggle";
import {
  GmailError,
  empty,
  recipients,
  type Gmail,
  type Profile,
  type Conversation,
  type Label,
  type Letter,
} from "@/lib/gmail/api";
import { type Mode, type Filter } from "@/lib/gmail/index";
import { useAssistant } from "./assistant";
import { maxPrompt, maxContext } from "@/lib/generation";
import { type Result } from "@/lib/assist";
import Composer from "./editor";
import MessageBody from "./message-body";
import { useIndex } from "./use-index";

const folders = [
  ["INBOX", "Inbox", InboxIcon],
  ["STARRED", "Starred", Star],
  ["SENT", "Sent", Send],
  ["DRAFT", "Drafts", FilePenLine],
  ["ALL", "All mail", Mail],
] as const;
type Props = {
  api: Gmail;
  profile: Profile;
  logout: (disconnect?: boolean) => void;
  locked: boolean;
  clientId: string;
  aiEnabled: boolean;
};
const reason = (e: unknown) =>
  e instanceof Error ? e.message : "Could not contact Gmail. Try again.";
export default function Inbox({
  api,
  profile,
  logout,
  locked,
  clientId,
  aiEnabled,
}: Props) {
  const email = profile.emailAddress;
  const { request, review } = useAssistant(clientId, email, aiEnabled, locked);
  const index = useIndex(api, profile);
  const [folder, setFolder] = useState("INBOX"),
    [view, setView] = useState("list");
  const [items, setItems] = useState<Conversation[]>([]),
    [selected, select] = useState<Conversation>();
  const [next, setNext] = useState(""),
    [labels, setLabels] = useState<Label[]>([]);
  const [term, setTerm] = useState(""),
    [mode, setMode] = useState<Mode | "gmail">("keyword"),
    [filter, setFilter] = useState<Filter>("all");
  const [letter, edit] = useState<Letter>(),
    [source, setSource] = useState("");
  const [notice, note] = useState(""),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Result>();
  const [question, ask] = useState("");
  const [showImages, setShowImages] = useState(false);
  const generation = useRef(0);
  const opening = useRef(0);
  const pendingReads = useRef(new Map<string, Promise<void>>());
  const [loadingId, setLoadingId] = useState("");
  function cancelOpen() {
    opening.current++;
    setLoadingId("");
  }
  const { feed, sync } = index;
  const current = selected;
  const load = useCallback(
    async (f: string, page = "", q = "") => {
      const seq = ++generation.current;
      setBusy(true);
      fail("");
      try {
        const result = await api.list(f, page, q);
        if (seq !== generation.current) return;
        setItems((prev) =>
          page
            ? [
                ...new Map(
                  [...prev, ...result.items].map((t) => [t.draftId || t.id, t]),
                ).values(),
              ]
            : result.items,
        );
        setNext(result.next || "");
        feed(result.items);
        if (!page)
          select(
            (prev) =>
              prev &&
              result.items.find(
                (t) => t.id === prev.id && t.draftId === prev.draftId,
              ),
          );
      } catch (e) {
        if (seq === generation.current) fail(reason(e));
      } finally {
        if (seq === generation.current) setBusy(false);
      }
    },
    [api, feed],
  );
  const [gmailQuery, setGmailQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => void load(folder, "", gmailQuery), 0);
    return () => clearTimeout(timer);
  }, [load, folder, gmailQuery]);
  useEffect(() => {
    let live = true;
    api
      .labels()
      .then((ls) => {
        if (live) setLabels(ls);
      })
      .catch((e) => {
        if (live) fail(reason(e));
      });
    return () => {
      live = false;
    };
  }, [api]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (
        document.hidden ||
        locked ||
        letter ||
        busy ||
        view === "read" ||
        index.hits ||
        items.length > 12
      )
        return;
      void sync()
        .then(() => load(folder, "", gmailQuery))
        .catch((e) => fail(reason(e)));
    }, 90000);
    return () => clearInterval(timer);
  }, [
    sync,
    load,
    folder,
    gmailQuery,
    view,
    busy,
    items.length,
    index.hits,
    locked,
    letter,
  ]);
  function go(f: string) {
    cancelOpen();
    index.clear();
    setTerm("");
    setFilter("all");
    setAnswer(undefined);
    setView("list");
    select(undefined);
    setItems([]);
    setNext("");
    setGmailQuery("");
    if (folder === f && !gmailQuery) void load(f);
    setFolder(f);
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    fail("");
    note("");
    try {
      await fn();
    } catch (e) {
      fail(reason(e));
    } finally {
      setBusy(false);
    }
  }
  function refresh() {
    cancelOpen();
    index.clear();
    setView("list");
    select(undefined);
    setAnswer(undefined);
    void run(async () => {
      await sync();
      await load(folder, "", gmailQuery);
    });
  }
  function find() {
    cancelOpen();
    setAnswer(undefined);
    select(undefined);
    setView("list");
    if (mode === "gmail") {
      index.clear();
      setFolder("ALL");
      setItems([]);
      const q = [
        term,
        filter === "unread"
          ? "is:unread"
          : filter === "star"
            ? "is:starred"
            : "",
      ]
        .join(" ")
        .trim();
      if (folder === "ALL" && gmailQuery === q) void load("ALL", "", q);
      setGmailQuery(q);
    } else index.find(term, mode, filter);
  }
  function applyReadState(thread: Conversation, confirmed = true) {
    const unread = thread.labels.includes("UNREAD");
    setItems((list) =>
      list.map((t) => (t.id === thread.id && !t.draftId ? thread : t)),
    );
    select((prev) => (prev?.id === thread.id && !prev.draftId ? thread : prev));
    index.setUnread(thread.id, unread);
    if (confirmed) feed([thread]);
  }
  function readOnOpen(original: Conversation) {
    const { id } = original;
    if (
      original.draftId ||
      !original.labels.includes("UNREAD") ||
      pendingReads.current.has(id)
    )
      return;
    const read = {
      ...original,
      labels: original.labels.filter((label) => label !== "UNREAD"),
    };
    applyReadState(read, false);
    const update = api
      .modify(id, [], ["UNREAD"])
      .then(({ historyId }) => {
        applyReadState({ ...read, version: historyId || read.version });
      })
      .catch(() => {
        applyReadState(original);
        fail(
          "Gmail couldn’t mark this conversation as read. Use Mark read to retry.",
        );
      })
      .finally(() => {
        pendingReads.current.delete(id);
      });
    pendingReads.current.set(id, update);
  }
  async function choose(id: string, listed?: Conversation) {
    const seq = ++opening.current;
    setLoadingId("");
    setAnswer(undefined);
    note("");
    fail("");
    try {
      let t =
        listed ??
        items.find((item) => item.id === id && !item.draftId) ??
        index.cached(id);
      if (!t) {
        setLoadingId(id);
        t = await api.thread(id);
        if (seq !== opening.current) return;
        feed([t]);
      }
      select(t);
      setView("read");
      readOnOpen(t);
    } catch (e) {
      if (seq !== opening.current) return;
      if (e instanceof GmailError && e.status === 404) {
        feed([], [id]);
        index.clear();
        setItems((list) => list.filter((t) => t.id !== id));
      }
      fail(reason(e));
    } finally {
      if (seq === opening.current) setLoadingId("");
    }
  }
  function modify(label: string, on: boolean) {
    if (!current) return;
    const seq = opening.current;
    void run(async () => {
      await pendingReads.current.get(current.id);
      await api.modify(current.id, on ? [label] : [], on ? [] : [label]);
      const updated = await api.thread(current.id);
      feed([updated]);
      select((prev) => (prev?.id === updated.id ? updated : prev));
      index.clear();
      setAnswer(undefined);
      const gone = folder !== "ALL" && !updated.labels.includes(folder);
      if (gone && opening.current === seq) {
        select(undefined);
        setView("list");
      }
      setItems((list) =>
        list.flatMap((t) =>
          t.id !== updated.id ? [t] : gone ? [] : [updated],
        ),
      );
      note("Updated in Gmail.");
    });
  }
  function start(d: Letter, context = "") {
    edit(d);
    setSource(context);
  }
  function prepare(action: "reply" | "forward" | "draft") {
    if (!current) return;
    const m = current.messages.at(-1)!;
    void run(async () => {
      const content = current.messages.map((x) => x.text).join("\n");
      if (action === "reply") {
        const sender = recipients(m.from)[0];
        const to = recipients(
          sender?.toLowerCase() === email.toLowerCase() ? m.to : m.replyTo,
        ).join(", ");
        start(
          {
            ...empty(),
            to,
            subject: m.subject,
            threadId: current.id,
            inReplyTo: m.mid,
            references: [m.references, m.mid].filter(Boolean).join(" "),
          },
          content,
        );
      } else {
        const files = await Promise.all(m.files.map((f) => api.file(f)));
        if (action === "draft")
          start({
            ...empty(),
            draftId: current.draftId,
            subject: m.subject,
            to: m.to,
            cc: m.cc,
            bcc: m.bcc,
            text: m.text,
            html: m.html,
            files,
            threadId: m.inReplyTo ? current.id : undefined,
            references: m.references,
            inReplyTo: m.inReplyTo,
          });
        else
          start(
            {
              ...empty(),
              subject: "Fwd: " + m.subject,
              text:
                "\n\n---------- Forwarded message ----------\nFrom: " +
                m.from +
                "\nDate: " +
                new Date(m.at).toLocaleString() +
                "\nSubject: " +
                m.subject +
                "\n\n" +
                m.text,
              files,
            },
            content,
          );
      }
    });
  }
  function summarize(question: string, results = false) {
    const input =
      current && !results
        ? current.messages.map((m) => m.text)
        : index.hits
            ?.slice(0, 4)
            .map(
              (r) => r.subject.slice(0, 160) + "\n" + r.body.slice(0, 820),
            ) || [];
    const context = results
      ? input.join("\n\n")
      : [
          current?.messages.at(-1)?.subject.slice(0, 180),
          input.join("\n\n").slice(-(maxContext - 200)),
        ].join("\n");
    request({
      task: results ? "ask" : "summary",
      prompt: question,
      context,
      fallback:
        input
          .slice(-3)
          .map((s) => s.slice(0, 400))
          .join("\n\n") || "No text found.",
      done: setAnswer,
    });
  }
  const summary = answer && (
    <div className="answer">
      <strong>{answer.source}</strong>
      <p>{answer.text}</p>
    </div>
  );
  const title =
    folders.find((f) => f[0] === folder)?.[1] ||
    labels.find((l) => l.id === folder)?.name ||
    "Label";
  const entries =
    index.hits ??
    items.map((t) => ({
      id: t.id,
      draftId: t.draftId,
      subject: t.messages.at(-1)?.subject,
      from: t.messages.at(-1)?.from,
      body: t.messages.at(-1)?.text,
      at: t.messages.at(-1)?.at,
      unread: t.labels.includes("UNREAD"),
    }));
  if (locked) return null;
  return (
    <main className="gmail flex h-dvh flex-col text-sm">
      {(notice || error || busy) && (
        <div className="notice" role={error ? "alert" : "status"}>
          {error || (busy ? "Contacting Gmail…" : notice)}
        </div>
      )}
      <div className={`gmail-grid min-h-0 flex-1 show-${view}`}>
        <aside className="sidebar panel">
          <div className="brand">
            <span />
            NormalHuman
            <span className="mobile ml-auto">
              <IconButton title="Back to inbox" action={() => setView("list")}>
                <ChevronLeft />
              </IconButton>
            </span>
          </div>
          <Button className="primary mb-4" onClick={() => start(empty())}>
            <PenLine />
            Compose
          </Button>
          <nav aria-label="Gmail folders">
            {folders.map(([id, label, Icon]) => (
              <button
                key={id}
                className={folder === id ? "selected" : ""}
                onClick={() => go(id)}
              >
                <Icon />
                {label}
              </button>
            ))}
            <h2 className="caption px-3 pt-4">Labels</h2>
            {labels.map((l) => (
              <button
                key={l.id}
                className={folder === l.id ? "selected" : ""}
                onClick={() => go(l.id)}
              >
                <Tag />
                <span className="truncate" title={l.name}>
                  {l.name}
                </span>
              </button>
            ))}
            <button
              onClick={() => {
                const name = prompt("New Gmail label")?.trim();
                if (name)
                  void run(async () => {
                    await api.label(name);
                    setLabels(await api.labels());
                  });
              }}
            >
              + Create label
            </button>
          </nav>
          <div className="sidefoot">
            <p title={email} className="truncate px-3 font-medium">
              {email}
            </p>
            <button onClick={() => logout()}>
              <LogOut />
              Sign out / switch
            </button>
            <button onClick={() => logout(true)}>
              <Unplug />
              Disconnect Google
            </button>
            <ThemeToggle />
          </div>
        </aside>
        <section aria-label="Gmail list" className="list panel border-x">
          <header className="bar">
            <span className="mobile">
              <IconButton title="Folders" action={() => setView("menu")}>
                <Menu />
              </IconButton>
            </span>
            <h1
              title={title}
              className="mr-auto min-w-0 flex-1 truncate text-xl font-semibold"
            >
              {index.hits ? "Local results" : title}
            </h1>
            <IconButton title="Refresh Gmail" action={refresh}>
              <RefreshCw />
            </IconButton>
            <span className="mobile">
              <IconButton title="Compose" action={() => start(empty())}>
                <PenLine />
              </IconButton>
            </span>
          </header>
          <form
            className="space-y-2 px-4 pb-3"
            onSubmit={(e) => {
              e.preventDefault();
              find();
            }}
          >
            <input
              className="field"
              placeholder={
                mode === "gmail" ? "Search Gmail…" : "Search indexed mail…"
              }
              aria-label="Search mail"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
            <div className="search-options">
              <select
                aria-label="Search mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as Mode | "gmail")}
              >
                <option value="keyword">Keyword</option>
                <option value="vector">Semantic</option>
                <option value="hybrid">Hybrid</option>
                <option value="gmail">Gmail</option>
              </select>
              <select
                aria-label="Filter"
                value={filter}
                onChange={(e) => setFilter(e.target.value as Filter)}
              >
                <option value="all">All</option>
                <option value="unread">Unread</option>
                <option value="star">Starred</option>
              </select>
              <Button className="search-submit" size="sm" type="submit">
                Search
              </Button>
              {(index.hits || gmailQuery) && (
                <button
                  className="accent"
                  type="button"
                  onClick={() => go(folder)}
                >
                  Clear
                </button>
              )}
            </div>
          </form>
          <div className="index" aria-live="polite">
            <div className="index-status">
              <span>
                {index.info.count} indexed · {index.info.indexed} vectors
              </span>
              <span>{index.info.status}</span>
            </div>
            <div className="index-actions">
              <button onClick={index.embed}>
                {index.info.indexed
                  ? "Update semantic index"
                  : index.info.status.includes("unavailable")
                    ? "Retry semantic search"
                    : "Enable semantic search"}
              </button>
              {index.older && index.info.count < 240 && (
                <button disabled={index.loading} onClick={index.more}>
                  {index.loading ? "Loading…" : "Index older mail"}
                </button>
              )}
            </div>
            {index.info.warning || index.problem ? (
              <p role="alert">
                {index.info.warning} {index.problem}
              </p>
            ) : null}
          </div>
          <div className="message-list">
            {index.hits && index.hits.length > 0 && (
              <div className="px-4 pt-1">
                <input
                  className="field"
                  placeholder="Ask about these results"
                  maxLength={maxPrompt}
                  value={question}
                  onChange={(e) => ask(e.target.value)}
                />
                <button
                  className="accent my-2"
                  disabled={!question.trim()}
                  onClick={() => {
                    cancelOpen();
                    select(undefined);
                    setAnswer(undefined);
                    summarize(question, true);
                  }}
                >
                  Ask inbox
                </button>
                {!current && summary}
              </div>
            )}
            {!entries.length && !busy && (
              <p className="empty">
                {index.pending
                  ? "Searching…"
                  : index.hits
                    ? "No local matches. Try Gmail search."
                    : "No messages here."}
              </p>
            )}
            {entries.map((r, i) => (
              <button
                key={("draftId" in r && r.draftId) || r.id}
                aria-current={selected?.id === r.id}
                className={"row " + (selected?.id === r.id ? "chosen" : "")}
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
                    {loadingId === r.id && (
                      <small role="status">Opening…</small>
                    )}
                    <small className="ml-auto whitespace-nowrap text-xs text-muted-foreground">
                      {r.at && date(r.at)}
                    </small>
                  </span>
                  <span
                    className="block truncate font-medium"
                    title={r.subject}
                  >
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
            ))}
            {!index.hits && next && (
              <Button
                variant="outline"
                className="load-more"
                disabled={busy}
                onClick={() => load(folder, next, gmailQuery)}
              >
                <ChevronDown /> Load more
              </Button>
            )}
          </div>
        </section>
        <section className="panel reader" aria-label="Conversation">
          <header className="bar border-b">
            <span className="mobile">
              <IconButton title="Back to list" action={() => setView("list")}>
                <ChevronLeft />
              </IconButton>
            </span>
            {current && !current.draftId && (
              <>
                {current.labels.includes("INBOX") ? (
                  <IconButton
                    title="Archive"
                    action={() => modify("INBOX", false)}
                  >
                    <Archive />
                  </IconButton>
                ) : (
                  <IconButton
                    title="Move to inbox"
                    action={() => modify("INBOX", true)}
                  >
                    <InboxIcon />
                  </IconButton>
                )}
                {current.labels.includes("UNREAD") ? (
                  <IconButton
                    title="Mark read"
                    action={() => modify("UNREAD", false)}
                  >
                    <MailOpen />
                  </IconButton>
                ) : (
                  <IconButton
                    title="Mark unread"
                    action={() => modify("UNREAD", true)}
                  >
                    <Mail />
                  </IconButton>
                )}
                <IconButton
                  title="Toggle star"
                  action={() =>
                    modify("STARRED", !current.labels.includes("STARRED"))
                  }
                >
                  <Star
                    className={
                      current.labels.includes("STARRED") ? "fill-amber-400" : ""
                    }
                  />
                </IconButton>
                <select
                  className="min-w-0 flex-1"
                  aria-label="Manage labels"
                  value=""
                  onChange={(e) =>
                    modify(
                      e.target.value,
                      !current.labels.includes(e.target.value),
                    )
                  }
                >
                  <option value="" disabled>
                    Labels
                  </option>
                  {labels.map((l) => (
                    <option key={l.id} value={l.id}>
                      {current.labels.includes(l.id) ? "Remove " : "Add "}
                      {l.name}
                    </option>
                  ))}
                </select>
                <button
                  className="accent rounded-md px-2 py-2 font-medium"
                  onClick={() => summarize("")}
                >
                  Summarize
                </button>
              </>
            )}
          </header>
          {current ? (
            <div className="reading" key={current.id}>
              <h2 className="mb-4 text-2xl font-semibold">
                {current.messages[0]?.subject || "(No subject)"}
              </h2>
              {summary}
              {current.messages.map((m) => (
                <article key={m.id} className="space-y-3 border-t py-5">
                  <strong>{m.from}</strong>
                  <small className="block text-muted-foreground">
                    To {m.to} {m.cc && " · Cc " + m.cc} · {date(m.at)}{" "}
                    {time(m.at)}
                  </small>
                  <MessageBody
                    mail={m}
                    api={api}
                    showImages={showImages}
                    setShowImages={setShowImages}
                  />
                  {m.files.map((f, i) => (
                    <button
                      className="block max-w-full break-words text-left underline"
                      key={i}
                      onClick={() =>
                        run(async () => {
                          const file = await api.file(f);
                          const a = document.createElement("a");
                          a.href = URL.createObjectURL(
                            new Blob([file], {
                              type: "application/octet-stream",
                            }),
                          );
                          a.download = file.name;
                          a.click();
                          setTimeout(() => URL.revokeObjectURL(a.href), 30000);
                        })
                      }
                    >
                      Download {f.name}
                    </button>
                  ))}
                </article>
              ))}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {current.draftId ? (
                  <>
                    <Button onClick={() => prepare("draft")}>Edit draft</Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        if (confirm("Permanently discard this Gmail draft?"))
                          void run(async () => {
                            await api.discard(current.draftId!);
                            go("DRAFT");
                          });
                      }}
                    >
                      Discard draft
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      className="primary"
                      onClick={() => prepare("reply")}
                    >
                      Reply
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => prepare("forward")}
                    >
                      Forward
                    </Button>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="empty flex-1">
              <InboxIcon />
              Choose a conversation
            </div>
          )}
        </section>
      </div>
      {letter && (
        <Composer
          api={api}
          email={email}
          letter={letter}
          change={edit}
          context={source}
          request={request}
          finish={(message) => {
            edit(undefined);
            if (message) {
              note(message);
              go(message.startsWith("Saved") ? "DRAFT" : "SENT");
            }
          }}
        />
      )}
      {review}
    </main>
  );
}
