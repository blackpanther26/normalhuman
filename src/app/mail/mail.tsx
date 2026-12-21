"use client";
import { useEffect, useMemo, useState } from "react";
import { useGuestSearch } from "./use-guest-search";
import { Button } from "@/components/ui/button";
import { seed, olderMail } from "@/lib/sample-mail";
import { Commands, useShortcuts } from "./commands";
import { useGuestWorkspace } from "./use-guest-workspace";
import { blank, reply, type Thread } from "@/lib/mail";
import Sidebar from "./sidebar";
import ThreadList from "./thread-list";
import ThreadDisplay from "./thread-display";
import AskAi from "./ask-ai";
import EmailEditor from "./email-editor";
import { Modal } from "@/components/ui/dialog";
export default function Mail() {
  const workspace = useGuestWorkspace();
  return <GuestMailbox key={workspace.data.account} {...workspace} />;
}

function GuestMailbox({
  data,
  setData,
  invalid,
  setInvalid,
  failed,
  refresh,
}: ReturnType<typeof useGuestWorkspace>) {
  const [folder, setFolder] = useState("Inbox");
  const threads = useMemo(
    () => data.threads.filter((t) => t.account === data.account),
    [data.threads, data.account],
  );
  const [dialog, show] = useState<"ask" | "compose" | "reset" | "commands">();
  const results = useGuestSearch(threads, folder, dialog === "compose");
  const { items, search } = results;
  const [id, select] = useState<string>();
  const [view, setView] = useState<"menu" | "list" | "read">("list");
  const [question, setQuestion] = useState("");
  const [showImages, setShowImages] = useState(false);
  const [editing, setEditing] = useState("");
  const [notice, notify] = useState("");
  const current = items.find((t) => t.id === id) ?? items[0];
  const draft = threads.find((t) => t.id === editing);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => notify(""), 3000);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  function go(f: string) {
    setFolder(f);
    results.reset();
    select(undefined);
    setView("list");
    show(undefined);
  }
  function storeThread(t: Thread) {
    setData((prev) => ({
      ...prev,
      threads: prev.threads.some((x) => x.id === t.id)
        ? prev.threads.map((x) => (x.id === t.id ? t : x))
        : [t, ...prev.threads],
    }));
  }
  function update(t: Thread) {
    storeThread(t);
    if (!results.includes(t)) {
      setView("list");
    }
  }
  function open(t: Thread, source = false) {
    if (source) go("All mail");
    else if (
      search.filter === "unread" ||
      search.term.toLowerCase().split(/\s+/).includes("is:unread")
    )
      go(results.index.hits ? "All mail" : folder);
    select(t.id);
    setView("read");
    if (t.unread)
      setData((prev) => ({
        ...prev,
        threads: prev.threads.map((x) =>
          x.id === t.id ? { ...x, unread: false } : x,
        ),
      }));
  }
  function edit(t = blank(data.account, crypto.randomUUID())) {
    storeThread({ ...t, draft: t.draft ?? reply(t) });
    setEditing(t.id);
    show("compose");
  }
  function save() {
    show(undefined);
    if (
      draft &&
      !draft.messages.length &&
      !draft.subject &&
      !draft.draft?.text &&
      !draft.draft?.to &&
      !draft.draft?.cc &&
      !draft.draft?.bcc
    ) {
      setData((d) => ({
        ...d,
        threads: d.threads.filter((t) => t.id !== editing),
      }));
    } else notify("Draft kept in this workspace");
  }
  function commands() {
    show("commands");
  }
  useShortcuts(!!dialog, commands, go);
  const labels = [
    ...new Set([
      ...threads.flatMap((t) => t.labels),
      ...(data.labels?.[data.account] ?? []),
    ]),
  ];
  const sidebar = (
    <Sidebar
      back={() => setView("list")}
      account={data.account}
      switchTo={(account) => setData({ ...data, account })}
      labels={labels}
      createLabel={(label) =>
        setData((prev) => ({
          ...prev,
          labels: {
            ...prev.labels,
            [prev.account]: [...(prev.labels?.[prev.account] ?? []), label],
          },
        }))
      }
      folder={folder}
      go={go}
      compose={() => edit()}
      commands={commands}
    />
  );
  const hasOlder = !threads.some((t) =>
    t.id.startsWith(data.account + "-archive-"),
  );
  const list = (
    <ThreadList
      selected={current?.id}
      open={open}
      folder={folder}
      results={results}
      refresh={() => {
        go(folder);
        if (refresh()) notify("Sample mailbox refreshed");
      }}
      more={
        hasOlder
          ? () =>
              setData((prev) => ({
                ...prev,
                threads: [
                  ...prev.threads,
                  ...olderMail(prev.account, Date.now()),
                ],
              }))
          : undefined
      }
      ask={(value) => {
        setQuestion(value);
        show("ask");
      }}
      find={() => {
        select(undefined);
        results.find();
      }}
      menu={() => setView("menu")}
      compose={() => edit()}
    />
  );
  const reader = (
    <ThreadDisplay
      key={current?.id}
      t={current}
      showImages={showImages}
      setShowImages={setShowImages}
      labels={labels}
      update={update}
      back={() => setView("list")}
      edit={edit}
    />
  );
  return (
    <main className="gmail flex h-dvh flex-col text-sm">
      {(invalid || failed) && (
        <div
          role="alert"
          className="bg-amber-100 p-2 text-center text-amber-950"
        >
          Browser storage is full, blocked or unreadable. Changes are temporary.{" "}
          <button className="underline" onClick={() => show("reset")}>
            Reset guest
          </button>
        </div>
      )}
      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}
      <div
        className={`gmail-grid min-h-0 flex-1 show-${view === "read" && !current ? "list" : view}`}
      >
        {sidebar}
        {list}
        {reader}
      </div>
      {dialog === "commands" && (
        <Commands
          reset={() => show("reset")}
          go={go}
          compose={() => edit()}
          ask={() => {
            setQuestion("");
            show("ask");
          }}
          close={() => show(undefined)}
        />
      )}
      {dialog === "reset" && (
        <Modal
          title="Reset guest workspace?"
          description="This replaces drafts, simulated messages and changes in both guest accounts in this browser."
          close={() => show(undefined)}
        >
          <Button
            variant="destructive"
            onClick={() => {
              setData(seed(Date.now()));
              setInvalid(false);
              setShowImages(false);
              go("Inbox");
              notify("Guest workspace reset");
            }}
          >
            Reset both accounts
          </Button>
        </Modal>
      )}
      {dialog === "ask" && (
        <AskAi
          initialQuestion={question}
          threads={question ? items : threads}
          open={(t) => open(t, true)}
          close={() => show(undefined)}
        />
      )}
      {dialog === "compose" && draft && (
        <EmailEditor
          t={draft}
          update={storeThread}
          close={save}
          finish={(sent) => {
            if (sent) {
              storeThread(sent);
              go("Sent");
              select(sent.id);
              setView("read");
              notify("Simulated send · no email delivered");
            } else {
              if (draft.messages.length) update({ ...draft, draft: undefined });
              else
                setData((prev) => ({
                  ...prev,
                  threads: prev.threads.filter((x) => x.id !== editing),
                }));
              show(undefined);
              setView("list");
              notify("Draft discarded");
            }
          }}
        />
      )}
    </main>
  );
}
