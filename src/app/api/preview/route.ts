import { getPage } from "@/lib/wordpress/content";
import { previewId, previewResponseHeaders, previewScope, previewSecret, startPreview } from "@/lib/wordpress/preview";
import { sitePath } from "@/lib/wordpress/paths";
import { hasSignature, recentTimestamp } from "@/lib/wordpress/signatures";

export const runtime = "nodejs";

export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const path = sitePath(query.get("path"));
  const id = previewId(query.get("id") ?? "");
  const revision = query.get("revision");
  const revisionId = revision === null ? undefined : previewId(revision);
  const timestamp = query.get("ts");
  const key = previewSecret();
  if (!key || !path || !id || !recentTimestamp(timestamp) || (revision !== null && revisionId === undefined) ||
    !hasSignature(key, previewScope(timestamp, id, path, revisionId), query.get("sig"))) {
    return new Response("Preview link expired or invalid.", { status: 401, headers: previewResponseHeaders });
  }

  try {
    if (!(await getPage(path, id, revisionId))) {
      return new Response("Preview unavailable for this page.", { status: 404, headers: previewResponseHeaders });
    }
    await startPreview(key, id, path, revisionId);
    return new Response(null, { status: 303, headers: { ...previewResponseHeaders, location: path } });
  } catch {
    console.error("WordPress preview check failed.");
    return new Response("Preview is temporarily unavailable.", { status: 502, headers: previewResponseHeaders });
  }
}
