import type { Gmail } from "./api";
import { htmlText } from "./decode";
import type { FilePart, Mail } from "./types";

export const maxPartBytes = 5 * 1024 * 1024;
const pending = new WeakMap<FilePart, Promise<string>>();

function load(api: Gmail, part: FilePart) {
  const existing = pending.get(part);
  if (existing) return existing;
  if ((part.size ?? 0) > maxPartBytes) return;
  const request = api
    .file(part)
    .then((file) => (file.size <= maxPartBytes ? file.text() : ""))
    .catch(() => "")
    .finally(() => pending.delete(part));
  pending.set(part, request);
  return request;
}

export async function messageContent(api: Gmail, mail: Mail): Promise<Mail> {
  if (!mail.htmlPart && !mail.textPart) return mail;
  const [html, text] = await Promise.all([
    mail.htmlPart && load(api, mail.htmlPart),
    mail.textPart && load(api, mail.textPart),
  ]);
  return {
    ...mail,
    html: html || mail.html,
    text: text || (!mail.hasPlainBody && html && htmlText(html)) || mail.text,
    htmlPart: html ? undefined : mail.htmlPart,
    textPart: text ? undefined : mail.textPart,
  };
}
