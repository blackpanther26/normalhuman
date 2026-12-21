import { useEffect, useMemo, useState } from "react";
import { useTheme } from "next-themes";
import { FileText, ImageIcon, Palette } from "lucide-react";
import type { Gmail } from "@/lib/gmail/api";
import type { Mail } from "@/lib/gmail/types";
import { shell, useMessageFrame } from "./use-message-frame";
import { messageContent } from "@/lib/gmail/message-content";
import { prepareEmail } from "@/lib/gmail/render";

type Props = {
  mail: Mail;
  api: Gmail;
  showImages: boolean;
  setShowImages: (show: boolean) => void;
};
export function Formatted({
  mail,
  api,
  html,
  showImages,
  setShowImages,
}: Pick<Props, "showImages" | "setShowImages"> & {
  html: string;
  mail: Pick<Mail, "text" | "files">;
  api?: Gmail;
}) {
  const prepared = useMemo(() => {
    try {
      const content = prepareEmail(html, mail.files);
      if (!api && content) {
        content.images = content.images.map(() => ({ urls: ["/gold.svg"] }));
      }
      return content;
    } catch {
      return null;
    }
  }, [api, html, mail.files]);
  const [plain, setPlain] = useState(false);
  const [once, setOnce] = useState(false);
  const remote = showImages || once;
  const { resolvedTheme } = useTheme();
  const [original, setOriginal] = useState(false);
  const dark = resolvedTheme === "dark" && !original;
  const { ref, markReady, failed, setFailed, setRetry } = useMessageFrame(
    api,
    prepared,
    plain,
    remote,
    dark,
  );
  const hasRemote = prepared?.images.some((img) => img.urls.length > 0);
  if (
    !prepared ||
    (!prepared.body.textContent?.trim() && !prepared.images.length)
  )
    return <Text mail={mail} />;
  return (
    <div className="min-w-0">
      <div
        className="message-options"
        role="group"
        aria-label="Message display"
      >
        <div className="message-view">
          <button onClick={() => setPlain(!plain)}>
            <FileText aria-hidden />
            {plain ? "Show formatted email" : "Plain text"}
          </button>
          {!plain && resolvedTheme === "dark" && (
            <button onClick={() => setOriginal(!original)}>
              <Palette aria-hidden />
              {original ? "Dark email" : "Original colors"}
            </button>
          )}
        </div>
        {!plain && hasRemote && !remote && (
          <button
            className="show-images"
            onClick={() => {
              setFailed(false);
              setOnce(true);
            }}
          >
            <ImageIcon aria-hidden /> Show images
          </button>
        )}
        {!plain && hasRemote && (
          <label className="flex min-h-9 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={showImages}
              onChange={(e) => {
                setOnce(false);
                setFailed(false);
                setShowImages(e.target.checked);
              }}
            />
            Show images for this session
          </label>
        )}
        {!plain && hasRemote && !remote && (
          <span className="basis-full">
            External images can tell senders when you open mail.
          </span>
        )}
        {!plain && failed && (
          <span className="basis-full" role="status">
            Some images are unavailable.{" "}
            <button
              className="accent underline"
              onClick={() => {
                setFailed(false);
                setRetry((n) => n + 1);
              }}
            >
              Retry images
            </button>
          </span>
        )}
      </div>
      {plain ? (
        <Text mail={mail} />
      ) : (
        <iframe
          key={String(remote)}
          title="Formatted email"
          sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="no-referrer"
          className="invisible block w-full rounded-xl border bg-background"
          srcDoc={shell(remote, !api)}
          ref={ref}
          onLoad={() => markReady((v) => v + 1)}
        />
      )}
    </div>
  );
}
function Text({ mail }: { mail: Pick<Mail, "text"> }) {
  return <p className="whitespace-pre-wrap leading-relaxed">{mail.text}</p>;
}
export default function MessageBody(props: Props) {
  const { mail, api } = props;
  const [loaded, setLoaded] = useState<Mail>();
  useEffect(() => {
    if (!mail.htmlPart && !mail.textPart) return;
    let active = true;
    void messageContent(api, mail).then((full) => {
      if (active) setLoaded(full);
    });
    return () => {
      active = false;
    };
  }, [mail, api]);
  const content = loaded?.id === mail.id ? loaded : mail;
  return content.html ? (
    <Formatted {...props} mail={content} html={content.html} />
  ) : (
    <Text mail={content} />
  );
}
