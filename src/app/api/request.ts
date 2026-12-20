export const headers = { "Cache-Control": "private, no-store" };
export const reject = (status: number) =>
  new Response(null, { status, headers });

export function requestOrigin(req: Request) {
  // Next may construct req.url with the bind address instead of the browser host.
  const url = new URL(req.url);
  const host = req.headers.get("host") || url.host;
  if (
    req.headers.get("origin") !== url.protocol + "//" + host ||
    req.headers.get("content-type")?.split(";")[0]?.trim() !==
      "application/json"
  )
    return null;
  return url.protocol + "//" + host;
}

export async function read(req: Request, limit: number) {
  if (Number(req.headers.get("content-length")) > limit) return null;
  const reader = req.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let data = "",
    size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    data += decoder.decode(value, { stream: true });
  }
  return JSON.parse(data + decoder.decode());
}
