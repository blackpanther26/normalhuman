"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "@/components/ui/resizable";
import { Button } from "@/components/ui/button";
import { useTheme } from "next-themes";
import {
  belongs,
  blank,
  key,
  last,
  matches,
  reply,
  seed,
  workspace,
  type Thread,
  type Workspace,
} from "@/lib/mail";
import Sidebar, { folders } from "./sidebar";
import ThreadList from "./thread-list";
import ThreadDisplay from "./thread-display";
import AskAi from "./ask-ai";
import EmailEditor from "./email-editor";
import { Modal } from "./common";
const compact = () => window.matchMedia("(max-width: 960px)").matches;
function subscribe(fn: () => void) {
  window.addEventListener("resize", fn);
  return () => window.removeEventListener("resize", fn);
}
function load() {
  try {
    const raw = localStorage.getItem(key);
    return {
      data: raw === null ? seed(Date.now()) : workspace.parse(JSON.parse(raw)),
      invalid: false,
    };
  } catch {
    return { data: seed(Date.now()), invalid: true };
  }
}
function awaken(data: Workspace) {
  if (!data.threads.some((t) => t.wake && t.wake <= Date.now())) return data;
  return {
    ...data,
    threads: data.threads.map((t) =>
      t.wake && t.wake <= Date.now()
        ? { ...t, box: "Inbox" as const, wake: undefined }
        : t,
    ),
  };
}
export default function Mail() {
  const [initial] = useState(load);
  const [data, setData] = useState(() => awaken(initial.data));
  const [invalid, setInvalid] = useState(initial.invalid);
  const [failed, setFailed] = useState(false);
  const [folder, setFolder] = useState("Inbox");
  const [query, setQuery] = useState("");
  const [unread, setUnread] = useState(false);
  const [id, select] = useState<string>();
  const [view, setView] = useState<"menu" | "list" | "read">("list");
  const [dialog, show] = useState<"ask" | "compose" | "reset" | "commands">();
  const [editing, setEditing] = useState("");
  const [command, setCommand] = useState("");
  const [notice, notify] = useState("");
  const mobile = useSyncExternalStore(subscribe, compact, () => false);
  const { setTheme } = useTheme();
  const threads = data.threads.filter((t) => t.account === data.account);
  const items = threads
    .filter(
      (t) => belongs(t, folder) && matches(t, query) && (!unread || t.unread),
    )
    .sort((a, b) => last(b).at - last(a).at);
  const current = items.find((t) => t.id === id) ?? items[0];
  const draft = threads.find((t) => t.id === editing);
  useEffect(() => {
    if (invalid) return;
    try {
      localStorage.setItem(key, JSON.stringify(data));
      queueMicrotask(() => setFailed(false));
    } catch {
      queueMicrotask(() => setFailed(true));
    }
  }, [data, invalid]);
  useEffect(() => {
    const timer = setInterval(() => setData(awaken), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => notify(""), 3000);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  function go(f: string) {
    setFolder(f);
    setQuery("");
    setUnread(false);
    select(undefined);
    setView("list");
    show(undefined);
  }
  function update(t: Thread) {
    setData((prev) => ({
      ...prev,
      threads: prev.threads.some((x) => x.id === t.id)
        ? prev.threads.map((x) => (x.id === t.id ? t : x))
        : [t, ...prev.threads],
    }));
    if (!belongs(t, folder) || (unread && !t.unread)) {
      setView("list");
    }
  }
  function open(t: Thread, source = false) {
    if (source || unread) go(source ? "All mail" : folder);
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
    if (!t.draft)
      setData((prev) => ({
        ...prev,
        threads: [
          ...prev.threads.filter((x) => x.id !== t.id),
          { ...t, draft: reply(t) },
        ],
      }));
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
      !draft.draft?.cc
    ) {
      setData((d) => ({
        ...d,
        threads: d.threads.filter((t) => t.id !== editing),
      }));
    } else notify("Draft kept in this workspace");
  }
  function commands() {
    setCommand("");
    show("commands");
  }
  useEffect(() => {
    let prefix = 0;
    function keydown(e: KeyboardEvent) {
      if (dialog) return;
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        commands();
        return;
      }
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target as HTMLElement).closest(
          "input,select,textarea,[contenteditable]",
        )
      )
        return;
      if (e.key === "g") prefix = Date.now();
      else if (Date.now() - prefix < 1200) {
        const target = (
          { i: "Inbox", s: "Sent", d: "Drafts" } as Record<string, string>
        )[e.key];
        if (target) go(target);
        prefix = 0;
      }
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [dialog]);
  const actions: [string, () => void][] = [
    ...Object.keys(folders).map((f): [string, () => void] => [f, () => go(f)]),
    ["Compose", () => edit()],
    ["Ask your inbox", () => show("ask")],
    ["Dark theme", () => setTheme("dark")],
    ["Light theme", () => setTheme("light")],
  ];
  const filtered = actions.filter(([s]) =>
    s.toLowerCase().includes(command.toLowerCase()),
  );
  const sidebar = (
    <Sidebar
      account={data.account}
      switchTo={(account) => {
        setData({ ...data, account });
        go("Inbox");
      }}
      threads={threads}
      folder={folder}
      go={go}
      compose={() => edit()}
      ask={() => show("ask")}
      reset={() => show("reset")}
      commands={commands}
    />
  );
  const list = (
    <ThreadList
      items={items}
      selected={!mobile ? current?.id : undefined}
      open={open}
      folder={folder}
      query={query}
      search={setQuery}
      unread={unread}
      toggle={() => setUnread(!unread)}
      menu={() => setView("menu")}
      compose={() => edit()}
    />
  );
  const reader = (
    <ThreadDisplay
      key={current?.id}
      t={current}
      update={update}
      back={() => setView("list")}
      edit={edit}
    />
  );
  return (
    <main className="flex h-dvh flex-col overflow-hidden text-sm">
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
      <div className="min-h-0 flex-1">
        {mobile ? (
          view === "menu" ? (
            sidebar
          ) : view === "read" && current ? (
            reader
          ) : (
            list
          )
        ) : (
          <ResizablePanelGroup direction="horizontal">
            <ResizablePanel defaultSize={19} minSize={18} maxSize={25}>
              {sidebar}
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel minSize={28} defaultSize={31}>
              {list}
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel minSize={36} defaultSize={50}>
              {reader}
            </ResizablePanel>
          </ResizablePanelGroup>
        )}
      </div>
      {notice && (
        <p
          role="status"
          className="fixed bottom-5 left-1/2 z-10 -translate-x-1/2 rounded-lg bg-primary px-4 py-3 text-primary-foreground shadow-lg"
        >
          {notice}
        </p>
      )}
      {dialog === "commands" && (
        <Modal
          title="Commands"
          close={() => show(undefined)}
          description="Ctrl / ⌘ K opens commands. Press G then I, D or S for Inbox, Drafts or Sent."
        >
          <input
            className="field"
            placeholder="Find a command"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && filtered.length) {
                show(undefined);
                filtered[0]![1]();
              }
            }}
          />
          <div className="grid">
            {filtered.map(([label, action]) => (
              <Button
                key={label}
                variant="ghost"
                className="justify-start"
                onClick={() => {
                  show(undefined);
                  action();
                }}
              >
                {label}
              </Button>
            ))}
            {!filtered.length && "No matching command"}
          </div>
        </Modal>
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
          threads={threads}
          open={(t) => open(t, true)}
          close={() => show(undefined)}
        />
      )}
      {dialog === "compose" && draft && (
        <EmailEditor
          t={draft}
          update={update}
          close={save}
          finish={(sent) => {
            if (sent) {
              update(sent);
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
