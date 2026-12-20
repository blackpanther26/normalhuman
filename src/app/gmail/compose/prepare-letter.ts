import type { Gmail } from "@/lib/gmail/api";
import { addressParser } from "postal-mime";
import { empty } from "@/lib/gmail/compose";
import type { Letter, Conversation } from "@/lib/gmail/types";

// Incoming Gmail headers can include comments and encoded display names.
function headerAddresses(value: string) {
  return addressParser(value, { flatten: true }).map((entry) => entry.address);
}

export type LetterAction = "reply" | "forward" | "draft";
export async function prepareLetter(
  api: Gmail,
  email: string,
  current: Conversation,
  action: LetterAction,
) {
  function prepared(letter: Letter, context = "") {
    return { letter, context };
  }
  const m = current.messages.at(-1)!;
  const content = current.messages.map((x) => x.text).join("\n");
  if (action === "reply") {
    const sender = headerAddresses(m.from)[0];
    const to = headerAddresses(
      sender?.toLowerCase() === email.toLowerCase() ? m.to : m.replyTo,
    ).join(", ");
    return prepared(
      {
        ...empty(),
        to,
        subject: m.subject,
        threadId: current.id,
        inReplyTo: m.mid,
        references: [m.references, m.mid].filter(Boolean).join(" "),
      },
      content,
    );
  }
  const files = await Promise.all(m.files.map((f) => api.file(f)));
  if (action === "draft")
    return prepared({
      ...empty(),
      draftId: current.draftId,
      subject: m.subject,
      to: m.to,
      cc: m.cc,
      bcc: m.bcc,
      text: m.text,
      html: m.html,
      files,
      threadId: m.inReplyTo ? current.id : undefined,
      references: m.references,
      inReplyTo: m.inReplyTo,
    });
  return prepared(
    {
      ...empty(),
      subject: "Fwd: " + m.subject,
      text:
        "\n\n---------- Forwarded message ----------\nFrom: " +
        m.from +
        "\nDate: " +
        new Date(m.at).toLocaleString() +
        "\nSubject: " +
        m.subject +
        "\n\n" +
        m.text,
      files,
    },
    content,
  );
}
