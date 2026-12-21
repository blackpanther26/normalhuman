import type { Thread } from "@/lib/mail";
import { Formatted } from "../gmail/reader/message-body";
import { clean } from "./common";

const files: never[] = [];

function escapeText(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function sampleHtml(subject: string, text: string) {
  return `<div style="margin:28px auto 12px;max-width:620px;text-align:center">
    <div style="padding:32px 20px;border:1px solid #dce0e5;border-radius:10px">
      <img width="42" height="42" alt="" />
      <div style="font-size:15px;color:#6241bc;font-weight:bold">NormalHuman</div>
      <div style="font-size:24px;line-height:1.3;margin:8px auto 24px">${escapeText(subject)}</div>
      <div style="padding-top:20px;border-top:1px solid #dce0e5;white-space:pre-wrap">${escapeText(text)}</div>
    </div>
    <p style="font-size:12px;color:#5d5e70">Sample message · NormalHuman guest mode</p>
  </div>`;
}

export default function SampleMessage({
  message,
  subject,
  showImages,
  setShowImages,
}: {
  message: Thread["messages"][number];
  subject: string;
  showImages: boolean;
  setShowImages: (value: boolean) => void;
}) {
  return (
    <Formatted
      html={
        message.html ? clean(message.html) : sampleHtml(subject, message.text)
      }
      mail={{ text: message.text, files }}
      showImages={showImages}
      setShowImages={setShowImages}
    />
  );
}
