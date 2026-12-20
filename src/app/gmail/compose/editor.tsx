import { useMessageEditor, MessageEditor } from "@/app/mail/message-editor";
import { Attachments } from "./attachments";
import { Button } from "@/components/ui/button";
import type { RequestAI } from "../ai/job";
import { WritingTools, autocompleteShortcut } from "@/app/mail/writing-tools";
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
  const writing = useSuggestions(letter, context, request, busy);

  const editor = useMessageEditor(letter, (body) => {
    writing.clear();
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
        onKeyDown={autocompleteShortcut(writing.suggest)}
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
        <Attachments
          files={letter.files}
          change={(files) => change({ ...letter, files })}
        />
        <WritingTools
          {...writing}
          editor={editor}
          busy={busy}
          reply={!!letter.inReplyTo}
          hasDraft={!!letter.text.trim()}
        />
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
