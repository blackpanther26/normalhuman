import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { closeHistory } from "@tiptap/pm/history";
import { clean } from "./common";
import EditorMenuBar from "./editor-menubar";

type Body = { html: string; text: string };

function plainDocument(text: string) {
  return {
    type: "doc",
    content: text.split(/\r?\n/).map((line) => ({
      type: "paragraph",
      content: line ? [{ type: "text", text: line }] : [],
    })),
  };
}

export function useMessageEditor(
  { html, text }: Body,
  change: (body: Body) => void,
) {
  return useEditor({
    extensions: [StarterKit],
    immediatelyRender: false,
    content: html ? clean(html) : plainDocument(text),
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-label": "Message body",
        "aria-multiline": "true",
      },
    },
    onUpdate: ({ editor }) =>
      change({
        html: clean(editor.getHTML()),
        text: editor.getText({ blockSeparator: "\n" }),
      }),
  });
}

export function MessageEditor({ editor }: { editor: Editor | null }) {
  return (
    <div className="compose-body">
      {editor && <EditorMenuBar editor={editor} />}
      <EditorContent editor={editor} className="prose-mail" />
    </div>
  );
}

// Apply generated content as literal text, including any HTML-like strings.
export function replaceDraft(editor: Editor, text: string) {
  // One Undo restores the original body, even after a fast response.
  editor.view.dispatch(closeHistory(editor.state.tr));
  editor.chain().setContent(plainDocument(text), true).focus("end").run();
}

export function appendSuggestion(editor: Editor, text: string) {
  const nodes = text
    .split("\n")
    .flatMap((line, i) => [
      ...(i ? [{ type: "hardBreak" }] : []),
      ...(line ? [{ type: "text", text: line }] : []),
    ]);
  editor.chain().focus("end").insertContent(nodes).run();
}
