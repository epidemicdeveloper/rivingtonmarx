import { revalidateTag } from "next/cache";

import { sitePath } from "@/lib/wordpress/paths";
import { epochSeconds, hasSignature, recentTimestamp, signingKey } from "@/lib/wordpress/signatures";
import { CONTENT_TAG, record } from "@/lib/wordpress/transport";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 8_192;
const MAX_RECENT_EVENTS = 120;
const recentEvents = new Map<string, number>();
const responseHeaders = { "cache-control": "no-store" };

function json(status: number, data: Record<string, unknown>): Response {
  return Response.json(data, { status, headers: responseHeaders });
}

async function boundedBody(request: Request): Promise<Uint8Array | null> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const buffer = new Uint8Array(MAX_BODY_BYTES);
  let length = 0;
  let timedOut = false;
  const deadline = setTimeout(() => {
    timedOut = true;
    void reader.cancel().catch(() => undefined);
  }, 5_000);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return timedOut ? null : buffer.subarray(0, length);
      if (length + value.length > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      buffer.set(value, length);
      length += value.length;
    }
  } finally {
    clearTimeout(deadline);
    reader.releaseLock();
  }
}

function eventId(payload: unknown): string | null {
  const event = record(payload);
  return (
    event && typeof event.id === "string" && /^[a-z\d_-]{1,128}$/i.test(event.id) &&
    typeof event.type === "string" && /^[a-z\d_.-]{1,64}$/i.test(event.type) &&
    (event.paths === undefined || (Array.isArray(event.paths) &&
      event.paths.length <= 20 && event.paths.every((path: unknown) => sitePath(path) !== null)))
  ) ? event.id : null;
}

export async function POST(request: Request): Promise<Response> {
  const key = signingKey(process.env.WORDPRESS_WEBHOOK_SECRET);
  if (!key) return json(503, { status: "unavailable" });

  const timestamp = request.headers.get("x-rivington-timestamp");
  const signature = request.headers.get("x-rivington-signature");
  if (!recentTimestamp(timestamp) || !signature || !/^[a-f\d]{64}$/i.test(signature)) {
    return json(401, { status: "unauthorized" });
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json(415, { status: "unsupported-content-type" });
  }
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) {
    return json(413, { status: "too-large" });
  }

  // WordPress signs the exact bytes transmitted. Decode only after verification.
  const body = await boundedBody(request).catch(() => null);
  if (body === null) return json(413, { status: "too-large" });
  const signedBytes = Buffer.concat([Buffer.from(`${timestamp}.`), body]);
  if (!recentTimestamp(timestamp) || !hasSignature(key, signedBytes, signature)) {
    return json(401, { status: "unauthorized" });
  }

  let event: unknown;
  try {
    event = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    return json(400, { status: "invalid-event" });
  }
  const id = eventId(event);
  if (!id) return json(400, { status: "invalid-event" });

  const now = epochSeconds();
  for (const [observed, expires] of recentEvents) {
    if (expires <= now) recentEvents.delete(observed);
  }
  if (recentEvents.has(id)) return json(200, { status: "duplicate" });
  if (recentEvents.size >= MAX_RECENT_EVENTS) {
    return Response.json({ status: "rate-limited" }, {
      status: 429,
      headers: { ...responseHeaders, "retry-after": "30" },
    });
  }

  try {
    revalidateTag(CONTENT_TAG, { expire: 0 });
    recentEvents.set(id, Math.max(now + 301, Number(timestamp) + 301));
    return json(200, { status: "revalidated" });
  } catch {
    console.error("WordPress cache invalidation failed.");
    return json(503, { status: "unavailable" });
  }
}
