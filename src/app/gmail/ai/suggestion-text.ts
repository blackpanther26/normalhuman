import type { Job } from "./job";

function comparable(text: string) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{P}]+/gu, "");
}

// Compare both the original and the user's edited preview without sending
// unreviewed text to the server. Autocomplete may include a repeated prefix.
export function suggestionText(
  { task, draft }: Pick<Job, "task" | "draft">,
  context: string,
  text: string,
) {
  if (!draft) return text;
  const preview = context
    .split(/(?:^|\n\n)Draft: /)
    .at(-1)
    ?.trim();
  const output = text.trim().replace(/^Draft:\s*/i, "");
  for (const source of [draft, preview]) {
    if (!source) continue;
    if (comparable(output) === comparable(source)) return "";
    if (task === "complete" && output.startsWith(source))
      return output.slice(source.length).trim();
  }
  return output;
}
