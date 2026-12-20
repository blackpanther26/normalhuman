import type { Editor } from "@tiptap/react";
import type { KeyboardEvent } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Result } from "@/lib/assist";
import { maxPrompt } from "@/lib/generation";
import { appendSuggestion, replaceDraft } from "./message-editor";

const actionLabels = {
  replace: "Replace draft",
  append: "Insert at end",
  insert: "Insert suggestion",
};

export type Suggestion = Result & { action: keyof typeof actionLabels };
type Suggest = (complete: boolean) => void;

export function autocompleteShortcut(suggest: Suggest) {
  return (event: KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "j") {
      event.preventDefault();
      suggest(true);
    }
  };
}

export function WritingTools({
  editor,
  instructions,
  setInstructions,
  suggest,
  result,
  clear,
  busy = false,
  reply = false,
  hasDraft = false,
  demo = false,
}: {
  editor: Editor | null;
  instructions: string;
  setInstructions: (value: string) => void;
  suggest: Suggest;
  result?: Suggestion;
  clear: () => void;
  busy?: boolean;
  reply?: boolean;
  hasDraft?: boolean;
  demo?: boolean;
}) {
  const size = demo ? "sm" : "default";
  function apply() {
    if (!editor || !result) return;
    const { action, text } = result;
    if (action === "replace") replaceDraft(editor, text);
    else appendSuggestion(editor, action === "append" ? "\n\n" + text : text);
    clear();
  }

  return (
    <>
      <input
        className="field"
        aria-label="Writing instructions"
        maxLength={demo ? undefined : maxPrompt}
        placeholder={
          hasDraft
            ? "Optional changes, e.g. make it warmer"
            : "What should the message say?"
        }
        value={instructions}
        onChange={(e) => setInstructions(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size={size}
          disabled={busy}
          onClick={() => suggest(false)}
        >
          {demo && <Sparkles />} Suggest {reply ? "reply" : "draft"}
        </Button>
        <Button
          variant="outline"
          size={size}
          disabled={busy}
          title="Ctrl or Cmd + J"
          onClick={() => suggest(true)}
        >
          Autocomplete
        </Button>
      </div>
      {result && (
        <div className="answer">
          <strong>{result.source}</strong>
          <p>{result.text}</p>
          <Button size={size} disabled={!editor} onClick={apply}>
            {demo ? "Insert at end" : actionLabels[result.action]}
          </Button>
        </div>
      )}
    </>
  );
}
