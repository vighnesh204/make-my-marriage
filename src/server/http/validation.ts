import "server-only";

// Bound the stream itself, including requests with no Content-Length.
export async function readJson(request: Request, limit: number, allowEmpty = false): Promise<unknown> {
  const mediaType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!request.body) return allowEmpty ? {} : null;
  if (Number(request.headers.get("content-length")) > limit) return null;

  const reader = request.body.getReader();
  const bytes = new Uint8Array(limit);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.length > limit) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, length);
      length += value.length;
    }
    if (!length && allowEmpty) return {};
    if (mediaType !== "application/json") return null;
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, length)));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
