import { useMessageEditor, MessageEditor } from "@/app/mail/message-editor";
import { useRecipientFields } from "./use-recipient-fields";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Send } from "lucide-react";
import { contacts, send, type Draft, type Thread } from "@/lib/mail";
import {
  WritingTools,
  autocompleteShortcut,
  type Suggestion,
} from "./writing-tools";
import { demoResult, template } from "@/lib/assist";
import { Modal } from "@/components/ui/dialog";
export default function EmailEditor({
  t,
  update,
  finish,
  close,
}: {
  t: Thread;
  update: (t: Thread) => void;
  finish: (t: Thread | null) => void;
  close: () => void;
}) {
  const d = t.draft!;
  const [purpose, setPurpose] = useState("");
  const [error, setError] = useState("");

  const [suggestion, setSuggestion] = useState<Suggestion>();
  function edit(patch: Partial<Draft>, subject = t.subject) {
    setError("");
    update({ ...t, subject, draft: { ...d, ...patch, at: Date.now() } });
  }
  const { fields, validate } = useRecipientFields(
    { ...d, bcc: d.bcc ?? "" },
    (field, value) => edit({ [field]: value }),
    "contacts",
  );
  const editor = useMessageEditor(d, (body) => {
    setSuggestion(undefined);
    edit(body);
  });
  function suggest(complete: boolean) {
    setSuggestion({
      ...demoResult(template(t, purpose, complete)),
      action: "insert",
    });
  }
  function deliver() {
    if (!validate(true)) return;
    if (!t.subject.trim() || !d.text.trim())
      return setError(
        "Add a subject and a message before simulating delivery.",
      );
    finish(send(t));
  }
  return (
    <Modal
      close={close}
      title={t.messages.length ? "Reply" : "Compose"}
      description={
        "From " + t.account + " · Guest mode. No email will be sent."
      }
    >
      <div
        className="composer space-y-4"
        onKeyDown={autocompleteShortcut(suggest)}
      >
        <datalist id="contacts">
          {Object.entries(contacts).map(([address, person]) => (
            <option key={address} value={address}>
              {person}
            </option>
          ))}
        </datalist>
        <div className="compose-addresses">
          {fields}
          <label>
            <span>Subject</span>
            <input
              className="min-w-0 flex-1 rounded-md px-3 py-2"
              readOnly={!!t.messages.length}
              value={t.subject}
              onChange={(e) => edit({}, e.target.value)}
            />
          </label>
        </div>
        <MessageEditor editor={editor} />
        <WritingTools
          demo
          reply={!!t.messages.length}
          editor={editor}
          instructions={purpose}
          setInstructions={setPurpose}
          suggest={suggest}
          result={suggestion}
          clear={() => setSuggestion(undefined)}
        />
        {error && (
          <p role="alert" className="compose-error mb-2">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            className="mr-auto"
            variant="ghost"
            onClick={() => {
              if (confirm("Discard this local draft?")) finish(null);
            }}
          >
            Discard
          </Button>

          <Button variant="outline" onClick={close}>
            Save draft
          </Button>
          <Button className="primary" onClick={deliver}>
            <Send />
            Simulate send
          </Button>
        </div>
      </div>
    </Modal>
  );
}
