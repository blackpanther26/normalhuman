import { addressParser } from "postal-mime";
import type { Letter } from "./types";
import { createMimeMessage } from "mimetext/browser";
export const empty = (): Letter => ({
  to: "",
  cc: "",
  bcc: "",
  subject: "",
  text: "",
  html: "",
  files: [],
});
export function recipients(line: string) {
  if (/[\r\n]/.test(line)) throw Error("Invalid address.");
  const list = addressParser(line, { flatten: true }).map(
    (m) => m.address || "",
  );
  if (
    (line.trim() && !list.length) ||
    list.some((a) => !/^\S+@[^\s@]+\.[^\s@]+$/.test(a))
  )
    throw Error("Check recipient addresses.");
  return list;
}
export async function raw(from: string, d: Letter) {
  if (
    [
      d.subject,
      d.references,
      d.inReplyTo,
      ...d.files.map((f) => f.name + f.type),
    ].some((s) => s && /[\r\n]/.test(s))
  )
    throw Error("Invalid message header.");
  if (d.files.reduce((n, f) => n + f.size, 0) > 15 * 1024 * 1024)
    throw Error("Attachments must total 15 MB or less.");
  const mime = createMimeMessage();
  mime.setSender(from);
  if (d.to.trim()) mime.setTo(recipients(d.to));
  if (d.cc.trim()) mime.setCc(recipients(d.cc));
  if (d.bcc.trim()) mime.setBcc(recipients(d.bcc));
  mime.setSubject(d.subject);
  if (d.inReplyTo) mime.setHeader("In-Reply-To", d.inReplyTo);
  if (d.references) mime.setHeader("References", d.references);
  mime.addMessage({ contentType: "text/plain", data: d.text || " " });
  if (d.html) mime.addMessage({ contentType: "text/html", data: d.html });
  for (const f of d.files) {
    const data = new Uint8Array(await f.arrayBuffer());
    let s = "";
    for (let i = 0; i < data.length; i += 8192)
      s += String.fromCharCode(...data.subarray(i, i + 8192));
    mime.addAttachment({
      filename: f.name.replace(/["\\]/g, "_"),
      contentType: f.type || "application/octet-stream",
      encoding: "base64",
      data: btoa(s),
    });
  }
  return { raw: mime.asEncoded(), threadId: d.threadId };
}
