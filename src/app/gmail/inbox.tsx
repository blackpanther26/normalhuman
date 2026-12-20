"use client";
import { useState } from "react";
import type { Gmail } from "@/lib/gmail/api";
import type { Profile, Letter } from "@/lib/gmail/types";
import { empty } from "@/lib/gmail/compose";
import { useAssistant } from "./ai/assistant";
import { useMailbox } from "./mailbox/use-mailbox";
import { prepareLetter, type LetterAction } from "./compose/prepare-letter";
import { summarize } from "./ai/summarize";
import Composer from "./compose/editor";
import Folders from "./list/folders";
import ListPanel from "./list/list-panel";
import Reader from "./reader/reader";

type Props = {
  api: Gmail;
  profile: Profile;
  logout: (disconnect?: boolean) => void;
  locked: boolean;
  clientId: string;
  aiEnabled: boolean;
};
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
  const [letter, edit] = useState<Letter>(),
    [source, setSource] = useState("");

  const mailbox = useMailbox(api, profile, locked || !!letter);
  const {
    operation: { note, notice, error, busy, run },
    current,
    answer,
    setAnswer,
    index,
    go,
    view,
  } = mailbox;
  function compose() {
    edit(empty());
    setSource("");
  }
  function prepare(action: LetterAction) {
    if (!current) return;
    void run(async () => {
      const draft = await prepareLetter(api, email, current, action);
      edit(draft.letter);
      setSource(draft.context);
    });
  }
  function askInbox(question: string) {
    if (!index.hits?.length) return;
    mailbox.clearSelection();
    summarize(request, setAnswer, { hits: index.hits, question });
  }
  const summary = answer && (
    <div className="answer">
      <strong>{answer.source}</strong>
      <p>{answer.text}</p>
    </div>
  );
  if (locked) return null;
  return (
    <main className="gmail flex h-dvh flex-col text-sm">
      {(notice || error || busy) && (
        <div className="notice" role={error ? "alert" : "status"}>
          {error || (busy ? "Contacting Gmail…" : notice)}
        </div>
      )}
      <div className={`gmail-grid min-h-0 flex-1 show-${view}`}>
        <Folders
          email={email}
          logout={logout}
          back={() => mailbox.setView("list")}
          compose={compose}
          folder={mailbox.folder}
          go={go}
          labels={mailbox.labels}
          createLabel={mailbox.createLabel}
        />
        <ListPanel
          email={email}
          mailbox={mailbox}
          compose={compose}
          askInbox={askInbox}
          summary={summary}
        />
        <Reader
          api={api}
          mailbox={mailbox}
          prepare={prepare}
          summary={summary}
          summarize={() => {
            if (current) summarize(request, setAnswer, { thread: current });
          }}
        />
      </div>
      {letter && (
        <Composer
          api={api}
          email={email}
          letter={letter}
          change={edit}
          context={source}
          request={request}
          finish={(outcome) => {
            edit(undefined);
            if (outcome === "cancelled") return;
            const saved = outcome === "saved";
            note(
              saved ? "Saved in Gmail Drafts." : "Gmail accepted the message.",
            );
            go(saved ? "DRAFT" : "SENT");
          }}
        />
      )}
      {review}
    </main>
  );
}
