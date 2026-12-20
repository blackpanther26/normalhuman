import { useRef, useState, type FormEvent } from "react";
import { Plus, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";

export default function NewLabel({
  labels,
  createLabel,
  title = "New Gmail label",
}: {
  labels: { name: string }[];
  createLabel: (name: string) => void | Promise<void>;
  title?: string;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const trimmed = name.trim();
  const duplicate = labels.some(
    (l) => l.name.toLowerCase() === trimmed.toLowerCase(),
  );
  const problem = duplicate ? "This label already exists." : error;

  function close() {
    setOpen(false);
    setError("");
    setName("");
    requestAnimationFrame(() => trigger.current?.focus());
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!trimmed || saving || duplicate) return;
    setSaving(true);
    setError("");
    try {
      await createLabel(trimmed);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create label.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button ref={trigger} className="accent" onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Create label
      </button>
      {open && (
        <Modal
          title={title}
          description="Create a label to organize your conversations."
          className="w-[calc(100vw-2rem)] max-w-sm gap-2 rounded-2xl p-5 sm:rounded-2xl sm:p-6"
          close={() => {
            if (!saving) close();
          }}
        >
          <form onSubmit={submit} className="mt-3">
            <label
              htmlFor="new-label"
              className="mb-2 block text-sm font-medium"
            >
              Label name
            </label>
            <div className="relative">
              <Tag
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                className="field label-input"
                id="new-label"
                placeholder="e.g. Receipts"
                autoComplete="off"
                value={name}
                readOnly={saving}
                aria-invalid={duplicate}
                aria-describedby={problem ? "label-error" : undefined}
                onChange={(e) => {
                  setName(e.target.value);
                  setError("");
                }}
              />
            </div>
            {problem && (
              <p
                role="alert"
                id="label-error"
                className="mt-2 text-sm text-red-700 dark:text-red-300"
              >
                {problem}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-lg"
                disabled={saving}
                onClick={close}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="primary"
                disabled={!trimmed || duplicate || saving}
              >
                {saving ? "Creating…" : "Create label"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
