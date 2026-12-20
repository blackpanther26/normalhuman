import { useEffect, useMemo, useState, useRef } from "react";
import { useTheme } from "next-themes";
import { pool, type Gmail, type Mail, type FilePart } from "@/lib/gmail/api";
import { prepareEmail } from "@/lib/gmail/render";

const limit = 5 * 1024 * 1024;
function shell(remote: boolean) {
  return `<!doctype html><html><head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data: ${remote ? "https:" : ""}; form-action 'none'; base-uri 'none'">
    <meta name="referrer" content="no-referrer">
    <style>html{color-scheme:light;background:white;color:#202124;font:15px/1.5 Arial,sans-serif}
    body{display:flow-root;margin:0;padding:10px;box-sizing:border-box;overflow-wrap:anywhere}
    img,table,td,div,pre{max-width:100%!important;box-sizing:border-box}img{object-fit:contain}
    pre{white-space:pre-wrap}a{overflow-wrap:anywhere}</style></head><body></body></html>`;
}
const night = `
  html:root {color-scheme:dark;background:#1b1c24!important;color:#f0eff8!important}
  html body, html body * {color:#f0eff8!important;background-color:transparent!important;border-color:#525363!important}
  html body a[href], html body a[href] * {color:#cbbcff!important}
  html body a[data-button] {background-color:#5f40b7!important;color:white!important}
  html body a[data-button] * {color:white!important}
  html body blockquote {border-left-color:#b59aff!important}
`;
type Props = {
  mail: Mail;
  api: Gmail;
  showImages: boolean;
  setShowImages: (show: boolean) => void;
};
function Formatted({
  mail,
  api,
  html,
  showImages,
  setShowImages,
}: Props & { html: string }) {
  const prepared = useMemo(() => {
    try {
      return prepareEmail(html, mail.files);
    } catch {
      return null;
    }
  }, [html, mail.files]);
  const [plain, setPlain] = useState(false);
  const [once, setOnce] = useState(false);
  const remote = showImages || once;
  const { resolvedTheme } = useTheme();
  const [original, setOriginal] = useState(false);
  const dark = resolvedTheme === "dark" && !original;
  const ref = useRef<HTMLIFrameElement>(null);
  const [ready, markReady] = useState(0);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const frame = ref.current;
    const doc = frame?.contentDocument;
    if (
      !ready ||
      !frame ||
      !doc?.body ||
      !prepared ||
      plain ||
      !frame.isConnected ||
      !doc.querySelector("meta[http-equiv]")
    )
      return;
    let active = true;
    const style = doc.createElement("style");
    style.textContent = prepared.css;
    doc.head.append(style);
    doc.body.replaceChildren(doc.importNode(prepared.body, true));
    for (const link of Array.from(doc.links)) {
      if (link.tagName === "A") {
        const bg = doc.defaultView?.getComputedStyle(link).backgroundColor;
        if (bg && bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)")
          link.setAttribute("data-button", "");
      }
    }
    const size = () => {
      const height = Math.ceil(doc.body.getBoundingClientRect().height);
      frame.style.height = Math.min(16000, Math.max(48, height + 2)) + "px";
    };
    const observer = new ResizeObserver(size);
    observer.observe(doc.body);
    const images = Array.from(doc.images);
    let budget = 12 * 1024 * 1024;
    const files = new Map<FilePart, Promise<string>>();
    async function inline(part: FilePart) {
      if (!part || (part.size || 0) > limit || files.size >= 24 || budget <= 0)
        return "";
      const file = await api.file(part);
      if (file.size > limit || file.size > budget) return "";
      budget -= file.size;
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
    }
    void pool(Array.from(images.entries()), async ([i, img]) => {
      if (!active) return;
      const source = prepared.images[i];
      if (!source) return;
      const { inline: part, data, urls } = source;
      function placeholder() {
        const alt = img.alt.trim();
        if (alt) {
          const label = img.ownerDocument.createElement("span");
          label.textContent = alt;
          img.replaceWith(label);
        } else img.remove();
      }
      const candidates = remote ? [...urls] : [];
      if (part) {
        if (!files.has(part))
          files.set(
            part,
            inline(part).catch(() => ""),
          );
        const embedded = await files.get(part);
        if (embedded) candidates.unshift(embedded);
      } else if (data) candidates.unshift(data);
      if (!active) return;
      if (!remote && urls.length && !candidates.length) return placeholder();
      function loadNext() {
        if (!active) return;
        const url = candidates.shift();
        if (!url) {
          placeholder();
          setFailed(true);
          return;
        }
        img.onerror = loadNext;
        img.src = url;
      }
      loadNext();
    });
    size();
    return () => {
      active = false;
      observer.disconnect();
      style.remove();
    };
  }, [ready, prepared, api, plain, remote, retry]);
  // Change colors in place so switching themes never requests tracking images again.
  useEffect(() => {
    const doc = ref.current?.contentDocument;
    if (!ready || !doc?.head || !dark || plain) return;
    const style = doc.createElement("style");
    style.textContent = night;
    doc.head.append(style);
    return () => style.remove();
  }, [ready, dark, plain, remote, retry, prepared]);
  const hasRemote = prepared?.images.some((img) => img.urls.length > 0);
  if (
    !prepared ||
    (!prepared.body.textContent?.trim() && !prepared.images.length)
  )
    return <Text mail={mail} />;
  return (
    <div className="min-w-0">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <button className="underline" onClick={() => setPlain(!plain)}>
          {plain ? "Show formatted email" : "Plain text"}
        </button>
        {!plain && resolvedTheme === "dark" && (
          <button className="underline" onClick={() => setOriginal(!original)}>
            {original ? "Dark email" : "Original colors"}
          </button>
        )}
        {!plain && hasRemote && !remote && (
          <button
            className="accent font-semibold"
            onClick={() => {
              setFailed(false);
              setOnce(true);
            }}
          >
            Show images
          </button>
        )}
        {!plain && hasRemote && (
          <label className="flex cursor-pointer items-center gap-1.5">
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
          <span>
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
          className="block w-full rounded-md border bg-background"
          srcDoc={shell(remote)}
          ref={ref}
          onLoad={() => markReady((v) => v + 1)}
        />
      )}
    </div>
  );
}
function Text({ mail }: { mail: Mail }) {
  return <p className="whitespace-pre-wrap leading-relaxed">{mail.text}</p>;
}
export default function MessageBody(props: Props) {
  const { mail, api } = props;
  const [loaded, setLoaded] = useState<{ id: string; html: string }>();
  useEffect(() => {
    const part = mail.htmlPart;
    if (mail.html || !part || (part.size || 0) > limit) return;
    let active = true;
    void api
      .file(part)
      .then((f) => (f.size > limit ? "" : f.text()))
      .then((html) => {
        if (active) setLoaded({ id: mail.id, html });
      })
      .catch(() => {
        /* Keep the plain text fallback. */
      });
    return () => {
      active = false;
    };
  }, [mail, api]);
  const html = mail.html || (loaded?.id === mail.id ? loaded.html : "");
  return html ? <Formatted {...props} html={html} /> : <Text mail={mail} />;
}
