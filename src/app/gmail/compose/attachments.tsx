import { Paperclip, X } from "lucide-react";

export function Attachments({
  files,
  change,
}: {
  files: File[];
  change: (files: File[]) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="attachment-trigger">
        <Paperclip /> Attach files
        <input
          aria-label="Attach files"
          type="file"
          multiple
          className="sr-only"
          onChange={(e) => {
            const input = e.currentTarget;
            if (input.files?.length)
              change([...files, ...Array.from(input.files)]);
            input.value = "";
          }}
        />
      </label>
      {files.map((file, i) => (
        <button
          key={i}
          className="attachment-chip"
          aria-label={"Remove " + file.name}
          title={file.name}
          onClick={() => change(files.filter((_, j) => j !== i))}
        >
          <span className="truncate">{file.name}</span> <X />
        </button>
      ))}
    </div>
  );
}
