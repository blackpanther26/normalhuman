import { useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RequestAI } from "./assistant";
import { maxPrompt } from "@/lib/generation";
import { type Result } from "@/lib/assist";
import { recipients, type Gmail, type Letter } from "@/lib/gmail/api";
import TipTapMenuBar from "../mail/editor-menubar";
import { Modal, clean } from "../mail/common";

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
  finish: (status: string) => void;
  request: RequestAI;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [instructions, setInstructions] = useState("");
  const [result, setResult] = useState<Result>();

  const editor = useEditor({
    extensions: [StarterKit],
    immediatelyRender: false,
    content: letter.html
      ? clean(letter.html)
      : {
          type: "doc",
          content: letter.text.split("\n").map((text) => ({
            type: "paragraph",
            content: text ? [{ type: "text", text }] : [],
          })),
        },
    editorProps: {
      attributes: { role: "textbox", "aria-label": "Message body" },
    },
    onUpdate: ({ editor }) =>
      change({
        ...letter,
        text: editor.getText({ blockSeparator: "\n" }),
        html: clean(editor.getHTML()),
      }),
  });
  function suggest(complete: boolean) {
    if (busy) return;
    const fallback = complete
      ? letter.text.endsWith("?")
        ? "\n\nThank you for your help."
        : "\n\nPlease let me know if you have any questions."
      : "Hello,\n\n" +
        (letter.inReplyTo ? "Thanks for your message. " : "") +
        (instructions ||
          "Could you confirm the next steps regarding " +
            letter.subject +
            "?") +
        "\n\nBest,";
    const excerpts = [
      letter.subject && "Subject: " + letter.subject.slice(0, 200),
      !complete &&
        letter.inReplyTo &&
        context &&
        "Thread: " + context.slice(-1700),
      letter.text && "Draft: " + letter.text.slice(-2000),
    ]
      .filter(Boolean)
      .join("\n\n");
    request({
      task: complete ? "complete" : letter.inReplyTo ? "reply" : "draft",
      prompt: instructions,
      context: excerpts,
      fallback,
      done: (result) => {
        if (
          complete &&
          letter.text &&
          !/\s$/.test(letter.text) &&
          /^[\p{L}\p{N}]/u.test(result.text)
        )
          result = { ...result, text: " " + result.text };
        setResult(result);
      },
    });
  }
  async function submit(send: boolean) {
    if (busy) return;
    if (send) {
      try {
        const addresses = [
          ...recipients(letter.to),
          ...recipients(letter.cc),
          ...recipients(letter.bcc),
        ];
        if (!letter.to.trim() || !letter.text.trim())
          return setError("Add a recipient and message text.");
        if (
          !confirm(
            "Send a real email from " +
              email +
              " to " +
              addresses.join(", ") +
              "?",
          )
        )
          return;
      } catch {
        return setError("Check recipient addresses.");
      }
    }
    setBusy(true);
    setError("");
    try {
      if (send) {
        await api.send(email, letter);
        finish("Gmail accepted the message.");
      } else {
        await api.save(email, letter);
        finish("Saved in Gmail Drafts.");
      }
    } catch (e) {
      setError(
        (e instanceof Error ? e.message : "Operation failed.") +
          (send
            ? " Delivery unconfirmed. Check Gmail Sent before retrying."
            : " Check Drafts before retrying."),
      );
      setBusy(false);
    }
  }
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
        if (!busy && confirm("Close without saving these edits?")) finish("");
      }}
    >
      <div
        className="composer space-y-4"
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
            e.preventDefault();
            void suggest(true);
          }
        }}
      >
        <div className="compose-addresses">
          {(["to", "cc", "bcc", "subject"] as const).map((k) => (
            <label key={k}>
              <span>{k[0]!.toUpperCase() + k.slice(1)}</span>
              <input
                className="min-w-0 flex-1 rounded-md px-3 py-2"
                readOnly={k === "subject" && !!letter.inReplyTo}
                value={letter[k]}
                onChange={(e) => change({ ...letter, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <div className="compose-body">
          {editor && <TipTapMenuBar editor={editor} />}
          <EditorContent editor={editor} className="prose-mail" />
        </div>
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
          placeholder="What should the message say?"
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
              onClick={() => {
                editor
                  ?.chain()
                  .focus("end")
                  .insertContent(
                    result.text
                      .split("\n")
                      .flatMap((text, i) => [
                        ...(i ? [{ type: "hardBreak" }] : []),
                        ...(text ? [{ type: "text", text }] : []),
                      ]),
                  )
                  .run();
                setResult(undefined);
              }}
            >
              Insert suggestion
            </Button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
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
