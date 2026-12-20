import { name, searchable, type Thread } from "./mail";

export type Result = { source: string; text: string };
export function demoResult(text: string): Result {
  return { source: "Local rules · Demo", text };
}
export function findSources(threads: Thread[], query: string) {
  const ignore = new Set(
    "a an am are at by can did do for from have i in is it me my of on please show tell the to was what when where which who will with you about".split(
      " ",
    ),
  );
  const words =
    query
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu)
      ?.filter((w) => !ignore.has(w)) ?? [];
  return threads
    .filter((t) => t.box !== "Trash" && t.messages.length)
    .map((t) => {
      const text = searchable({ ...t, draft: undefined });
      return { t, score: words.filter((w) => text.includes(w)).length };
    })
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.t);
}
export function highlights(t: Thread) {
  return t.messages
    .slice(-3)
    .map((m) => {
      const sentences = m.text
        .split(/\n+|(?<=[.?])\s+/)
        .filter((s) => s.length > 13);
      const relevant = sentences.filter((s) =>
        /\d|\?|please|deadline|by |approved/i.test(s),
      );
      return (
        name(m.from) +
        " — " +
        (
          (relevant.length ? relevant : sentences).slice(0, 3).join(" ") ||
          m.text
        ).slice(0, 480)
      );
    })
    .join("\n\n");
}
export function template(t: Thread, purpose: string, complete: boolean) {
  const draft = t.draft!;
  const first = name(draft.to.split(",")[0]!.trim()).split(/[ @]/)[0];
  const sign = t.account === "alex@example.com" ? "Alex" : "Field Studio";
  const ending = "\n\nBest,\n" + sign;
  if (complete) {
    const partial = draft.text.trim();
    if (/(thank you|thanks) for$/i.test(partial))
      return (
        " sending the details about " +
        (t.subject || "this") +
        ". I’ll review them and follow up." +
        ending
      );
    if (/\?$/.test(partial)) return "\n\nThanks for your help." + ending;
    return (
      (/\p{L}$/u.test(partial) ? "." : "") +
      "\n\nPlease let me know if you have any questions" +
      (t.subject ? " about " + t.subject : "") +
      "." +
      ending
    );
  }
  return (
    "Hi " +
    (first || "there") +
    ",\n\n" +
    (t.messages.length ? "Thanks for the update on " + t.subject + ". " : "") +
    (purpose.trim() ||
      "Could you confirm the next steps for " +
        (t.subject || "this project") +
        "?") +
    ending
  );
}
