import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { clean } from "./common";
import EditorMenuBar from "./editor-menubar";

type Body = { html: string; text: string };

export function useMessageEditor(
  { html, text }: Body,
  change: (body: Body) => void,
) {
  return useEditor({
    extensions: [StarterKit],
    immediatelyRender: false,
    content: html
      ? clean(html)
      : {
          type: "doc",
          content: text.split("\n").map((line) => ({
            type: "paragraph",
            content: line ? [{ type: "text", text: line }] : [],
          })),
        },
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

// Insert generated content as literal text, including any HTML-like strings.
export function appendSuggestion(editor: Editor, text: string) {
  const nodes = text
    .split("\n")
    .flatMap((line, i) => [
      ...(i ? [{ type: "hardBreak" }] : []),
      ...(line ? [{ type: "text", text: line }] : []),
    ]);
  editor.chain().focus("end").insertContent(nodes).run();
}
