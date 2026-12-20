import {
  useMessageEditor,
  MessageEditor,
  appendSuggestion,
} from "@/app/mail/message-editor";
import { useRecipientFields } from "./use-recipient-fields";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Send, Sparkles } from "lucide-react";
import { contacts, send, type Draft, type Thread } from "@/lib/mail";
import { demoResult, template, type Result } from "@/lib/assist";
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

  const [suggestion, setSuggestion] = useState<Result>();
  function edit(patch: Partial<Draft>, subject = t.subject) {
    setError("");
    update({ ...t, subject, draft: { ...d, ...patch, at: Date.now() } });
  }
  const { fields, validate } = useRecipientFields(
    d,
    (field, value) => edit({ [field]: value }),
    "contacts",
  );
  const editor = useMessageEditor(d, edit);
  function suggest(complete: boolean) {
    setSuggestion(demoResult(template(t, purpose, complete)));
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
      title={t.messages.length ? "Reply" : "New message"}
      description={
        "From " +
        t.account +
        " · Guest draft saved locally when possible. No email leaves this browser."
      }
    >
      <div
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
            e.preventDefault();
            suggest(true);
          }
        }}
      >
        <datalist id="contacts">
          {Object.entries(contacts).map(([address, person]) => (
            <option key={address} value={address}>
              {person}
            </option>
          ))}
        </datalist>
        <div className="space-y-4">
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
        </div>
        <div className="my-4 space-y-2">
          <input
            className="field"
            aria-label="Writing instructions"
            placeholder="What should the message say?"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => suggest(false)}>
              <Sparkles />
              Suggest draft
            </Button>
            <Button
              variant="outline"
              size="sm"
              title="Ctrl or Cmd + J"
              onClick={() => suggest(true)}
            >
              Autocomplete
            </Button>
          </div>
          {suggestion && (
            <div className="answer">
              <strong>{suggestion.source}</strong>
              <p>{suggestion.text}</p>
              <Button
                size="sm"
                disabled={!editor}
                onClick={() => {
                  if (!editor) return;
                  appendSuggestion(editor, suggestion.text);
                  setSuggestion(undefined);
                }}
              >
                Insert at end
              </Button>
            </div>
          )}
        </div>
        {error && (
          <p role="alert" className="compose-error mb-2">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-between gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              if (confirm("Discard this local draft?")) finish(null);
            }}
          >
            Discard
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={close}>
              Save draft
            </Button>
            <Button className="primary" onClick={deliver}>
              <Send />
              Simulate send
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
