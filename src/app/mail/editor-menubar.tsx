import type { Editor } from "@tiptap/react";
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  Italic,
  List,
  ListOrdered,
  Quote,
  Redo,
  Strikethrough,
  Undo,
  type LucideIcon,
} from "lucide-react";

const marks = [
  ["Bold", Bold, "bold", "toggleBold"],
  ["Italic", Italic, "italic", "toggleItalic"],
  ["Strikethrough", Strikethrough, "strike", "toggleStrike"],
  ["Code", Code, "code", "toggleCode"],
] as const;
const headings = [
  [1, Heading1],
  [2, Heading2],
  [3, Heading3],
  [4, Heading4],
  [5, Heading5],
  [6, Heading6],
] as const;
const blocks = [
  ["Bullet list", List, "bulletList", "toggleBulletList"],
  ["Numbered list", ListOrdered, "orderedList", "toggleOrderedList"],
  ["Quote", Quote, "blockquote", "toggleBlockquote"],
] as const;
const history = [
  ["Undo", Undo, "undo"],
  ["Redo", Redo, "redo"],
] as const;

type ToolProps = {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
};

function Tool({ label, icon: Icon, onClick, active, disabled }: ToolProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon className="text-primary" />
    </button>
  );
}

export default function EditorMenuBar({ editor }: { editor: Editor }) {
  return (
    <div className="tools flex flex-wrap">
      {marks.map(([label, icon, mark, command]) => (
        <Tool
          key={mark}
          label={label}
          icon={icon}
          active={editor.isActive(mark)}
          disabled={!editor.can()[command]()}
          onClick={() => editor.chain().focus()[command]().run()}
        />
      ))}
      {headings.map(([level, icon]) => (
        <Tool
          key={level}
          label={`Heading ${level}`}
          icon={icon}
          active={editor.isActive("heading", { level })}
          onClick={() => editor.chain().focus().toggleHeading({ level }).run()}
        />
      ))}
      {blocks.map(([label, icon, block, command]) => (
        <Tool
          key={block}
          label={label}
          icon={icon}
          active={editor.isActive(block)}
          onClick={() => editor.chain().focus()[command]().run()}
        />
      ))}
      {history.map(([label, icon, command]) => (
        <Tool
          key={command}
          label={label}
          icon={icon}
          disabled={!editor.can()[command]()}
          onClick={() => editor.chain().focus()[command]().run()}
        />
      ))}
    </div>
  );
}
