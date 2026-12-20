import DOMPurify from "dompurify";
import type { FilePart } from "./api";

// Keep typography and table layout. Drop resource-loading and overlay properties.
const properties =
  /^(?:background-color|color|border(?:-(?:top|right|bottom|left))?(?:-(?:width|color|style|radius))?|border-(?:collapse|spacing)|padding(?:-(?:top|right|bottom|left))?|margin(?:-(?:top|right|bottom|left))?|font(?:-(?:family|size|style|weight|variant))?|text-(?:align|decoration|transform|indent)|letter-spacing|line-height|vertical-align|white-space|word-break|overflow-wrap|display|width|height|max-width|max-height|box-sizing|table-layout|list-style-type|direction)$/;
function cleanStyle(style: CSSStyleDeclaration) {
  const safe: string[] = [];
  for (const key of Array.from(style)) {
    if (!properties.test(key)) continue;
    const value = style.getPropertyValue(key);
    if (/[()]/.test(value) && !/^rgba?\([\d\s,.%/]+\)$/.test(value)) continue;
    if (/[<>\\{};]/.test(value)) continue;
    safe.push(key + ":" + value);
  }
  if (style.backgroundColor && !style.backgroundImage)
    safe.push("background-color:" + style.backgroundColor);
  return safe.join(";");
}
function styles(css: string) {
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    const safe: string[] = [];
    for (const rule of Array.from(sheet.cssRules).slice(0, 400)) {
      if (
        !(rule instanceof CSSStyleRule) ||
        !/^[\w.#*, >-]+$/.test(rule.selectorText)
      )
        continue;
      safe.push(rule.selectorText + "{" + cleanStyle(rule.style) + "}");
    }
    return safe.join("\n");
  } catch {
    return "";
  }
}
function address(input: string, link = false) {
  try {
    const url = new URL(input.startsWith("//") ? "https:" + input : input);
    if (url.username || url.password) return "";
    if (!link && url.protocol === "http:") url.protocol = "https:";
    if (
      url.protocol === "https:" ||
      (link && ["http:", "mailto:"].includes(url.protocol))
    )
      return url.href;
  } catch {
    /* Skip malformed or relative URLs. */
  }
  return "";
}
export const raster = /^image\/(?:png|jpe?g|gif|webp|avif)$/i;
type Source = { inline?: FilePart; data?: string; urls: string[] };
function imageSources(img: HTMLImageElement) {
  // Capture possible URLs while the template is inert. Never attach a raw srcset.
  const picture = img.closest("picture");
  const candidates = [
    img.getAttribute("data-src"),
    img.getAttribute("data-original"),
    img.getAttribute("data-lazy-src"),
    img.getAttribute("src"),
  ];
  for (const node of [
    img,
    ...Array.from(picture?.querySelectorAll("source") || []),
  ]) {
    const set =
      node.getAttribute("srcset") || node.getAttribute("data-srcset") || "";
    if (!/^\s*data:/i.test(set))
      for (const variant of set.split(","))
        candidates.push(variant.trim().split(/\s+/)[0] || "");
  }
  return [...new Set(candidates.map((s) => s?.trim() || "").filter(Boolean))];
}
function resolveImage(candidates: string[], files: FilePart[]): Source {
  const urls = new Set<string>();
  for (const src of candidates) {
    const isCid = /^cid:/i.test(src);
    let name = src.replace(/^cid:/i, "");
    try {
      name = decodeURIComponent(name);
    } catch {
      /* Match literal IDs. */
    }
    name = name.replace(/^<|>$/g, "");
    const part = files.find(
      (f) =>
        raster.test(f.type) &&
        (f.location === src ||
          (isCid && !!f.cid && f.cid.toLowerCase() === name.toLowerCase()) ||
          (!src.includes("/") && f.name === name)),
    );
    if (part) return { inline: part, urls: [] };
    if (
      /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(
        src,
      )
    ) {
      if (!urls.size) return { data: src, urls: [] };
      continue;
    }
    const url = address(src);
    if (url) urls.add(url);
  }
  return { urls: [...urls].slice(0, 3) };
}
export function prepareEmail(html: string, files: FilePart[]) {
  // Parse in an inert template so even discarded tags cannot issue requests.
  const template = document.createElement("template");
  template.innerHTML = html;
  const root = template.content;
  const css = styles(
    Array.from(root.querySelectorAll("style"), (s) => s.textContent)
      .join("\n")
      .slice(0, 100000),
  );
  const sources: Source[] = [];
  root.querySelectorAll("img").forEach((img) => {
    sources.push(resolveImage(imageSources(img), files));
    img.setAttribute("data-part", String(sources.length - 1));
  });
  root.querySelectorAll("[src],[srcset],[background]").forEach((n) => {
    for (const key of ["src", "srcset", "background"]) n.removeAttribute(key);
  });
  const body = DOMPurify.sanitize(root, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: [
      "a",
      "abbr",
      "article",
      "b",
      "big",
      "blockquote",
      "br",
      "caption",
      "center",
      "code",
      "col",
      "colgroup",
      "dd",
      "del",
      "div",
      "dl",
      "dt",
      "em",
      "figure",
      "figcaption",
      "font",
      "footer",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "header",
      "hr",
      "i",
      "img",
      "ins",
      "li",
      "main",
      "ol",
      "p",
      "pre",
      "s",
      "section",
      "small",
      "span",
      "strike",
      "strong",
      "sub",
      "sup",
      "table",
      "tbody",
      "td",
      "tfoot",
      "th",
      "thead",
      "tr",
      "u",
      "ul",
      "wbr",
    ],
    ALLOWED_ATTR: [
      "align",
      "alt",
      "bgcolor",
      "border",
      "cellpadding",
      "cellspacing",
      "class",
      "color",
      "colspan",
      "data-part",
      "dir",
      "face",
      "height",
      "href",
      "lang",
      "rowspan",
      "size",
      "style",
      "title",
      "valign",
      "width",
    ],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
  if (!body) return null;
  body.querySelectorAll<HTMLElement>("[style]").forEach((el) => {
    el.style.cssText = cleanStyle(el.style);
  });
  body.querySelectorAll("a").forEach((a) => {
    const href = address(a.getAttribute("href")?.trim() || "", true);
    if (!href) {
      a.removeAttribute("href");
      return;
    }
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.title = href;
  });
  const images = Array.from(body.querySelectorAll("img"), (img) => {
    const source = sources[Number(img.getAttribute("data-part") ?? -1)];
    img.removeAttribute("data-part");
    img.referrerPolicy = "no-referrer";
    return source ?? { urls: [] };
  });
  return { body, css, images };
}
