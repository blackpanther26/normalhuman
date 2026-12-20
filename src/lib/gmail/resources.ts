import type { FilePart } from "./types";
export function address(input: string, link = false) {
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
const raster = /^image\/(?:png|jpe?g|gif|webp|avif)$/i;
export type Source = { inline?: FilePart; data?: string; urls: string[] };
export function imageSources(img: HTMLImageElement) {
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
export function resolveImage(candidates: string[], files: FilePart[]): Source {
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
