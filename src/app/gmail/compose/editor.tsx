import {
  useMessageEditor,
  MessageEditor,
  appendSuggestion,
  replaceDraft,
} from "@/app/mail/message-editor";
import { Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RequestAI } from "../ai/job";
import { maxPrompt } from "@/lib/generation";
import type { Gmail } from "@/lib/gmail/api";
import type { Letter } from "@/lib/gmail/types";
import { useRecipientFields } from "@/app/mail/use-recipient-fields";
import { useDelivery, type FinishCompose } from "./use-delivery";
import { useSuggestions } from "./use-suggestions";
import { Modal } from "@/components/ui/dialog";

export default function Composer({
  api,
  email,
  letter,
  change,
  context,
  finish,
  request,
}: {
  api: Gmail;
  email: string;
  letter: Letter;
  change: (d: Letter) => void;
  context: string;
  finish: FinishCompose;
  request: RequestAI;
}) {
  const { fields, validate } = useRecipientFields(letter, (field, value) =>
    change({ ...letter, [field]: value }),
  );
  const { busy, error, submit } = useDelivery(
    api,
    email,
    letter,
    finish,
    validate,
  );
  const { instructions, setInstructions, result, setResult, suggest } =
    useSuggestions(letter, context, request, busy);

  const editor = useMessageEditor(letter, (body) => {
    setResult(undefined);
    change({ ...letter, ...body });
  });
  return (
    <Modal
      title={
        letter.draftId
          ? "Edit Gmail draft"
          : letter.inReplyTo
            ? "Reply"
            : "Compose"
      }
      description={"From " + email + " · Save a draft before leaving."}
      close={() => {
        if (!busy && confirm("Close without saving these edits?"))
          finish("cancelled");
      }}
    >
      <div
        className="composer space-y-4"
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
            e.preventDefault();
            suggest(true);
          }
        }}
      >
        <div className="compose-addresses">
          {fields}
          <label>
            <span>Subject</span>
            <input
              className="min-w-0 flex-1 rounded-md px-3 py-2"
              readOnly={!!letter.inReplyTo}
              value={letter.subject}
              onChange={(e) => change({ ...letter, subject: e.target.value })}
            />
          </label>
        </div>
        <MessageEditor editor={editor} />
        <div className="flex flex-wrap items-center gap-2">
          <label className="attachment-trigger">
            <Paperclip /> Attach files
            <input
              aria-label="Attach files"
              type="file"
              multiple
              className="sr-only"
              onChange={(e) => {
                change({
                  ...letter,
                  files: [...letter.files, ...Array.from(e.target.files || [])],
                });
                e.target.value = "";
              }}
            />
          </label>
          {letter.files.map((f, i) => (
            <button
              key={i}
              className="attachment-chip"
              aria-label={"Remove " + f.name}
              title={f.name}
              onClick={() =>
                change({
                  ...letter,
                  files: letter.files.filter((_, j) => j !== i),
                })
              }
            >
              <span className="truncate">{f.name}</span> <X />
            </button>
          ))}
        </div>
        <input
          className="field"
          aria-label="Writing instructions"
          maxLength={maxPrompt}
          placeholder={
            letter.text.trim()
              ? "Optional changes, e.g. make it warmer"
              : "What should the message say?"
          }
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => suggest(false)}
          >
            Suggest {letter.inReplyTo ? "reply" : "draft"}
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => suggest(true)}
          >
            Autocomplete
          </Button>
        </div>
        {result && (
          <div className="answer">
            <strong>{result.source}</strong>
            <p>{result.text}</p>
            <Button
              disabled={!editor}
              onClick={() => {
                if (!editor) return;
                if (result.action === "replace")
                  replaceDraft(editor, result.text);
                else
                  appendSuggestion(
                    editor,
                    result.action === "append"
                      ? "\n\n" + result.text
                      : result.text,
                  );
                setResult(undefined);
              }}
            >
              {result.action === "replace"
                ? "Replace draft"
                : result.action === "append"
                  ? "Insert at end"
                  : "Insert suggestion"}
            </Button>
          </div>
        )}
        {error && (
          <p className="compose-error" role="alert">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {busy && <p role="status">Working…</p>}
          <Button
            disabled={busy}
            variant="outline"
            onClick={() => submit(false)}
          >
            Save draft
          </Button>
          <Button
            disabled={busy}
            className="primary"
            onClick={() => submit(true)}
          >
            Send via Gmail
          </Button>
        </div>
      </div>
    </Modal>
  );
}
