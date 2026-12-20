import { FileText } from "lucide-react";
import { Select } from "@/components/ui/select";

export function LabelPicker({
  labels,
  selected,
  toggle,
}: {
  labels: { id: string; name: string }[];
  selected: string[];
  toggle: (id: string) => void;
}) {
  return (
    <Select
      aria-label="Manage labels"
      value=""
      onChange={(e) => toggle(e.target.value)}
    >
      <option value="" disabled>
        Labels
      </option>
      {labels.map((l) => (
        <option key={l.id} value={l.id}>
          {selected.includes(l.id) ? "Remove " : "Add "}
          {l.name}
        </option>
      ))}
    </Select>
  );
}

export function SummaryButton({
  summarize,
  showing = false,
}: {
  summarize: () => void;
  showing?: boolean;
}) {
  const title = showing ? "Hide summary" : "Summarize";
  return (
    <button
      className="accent hover:bg-muted ml-auto inline-flex h-10 items-center justify-center gap-2 rounded-lg px-2 font-medium"
      aria-label={title}
      title={title}
      onClick={summarize}
    >
      <FileText aria-hidden />
      <span className="max-[390px]:hidden">{title}</span>
    </button>
  );
}
