import { siteOrigin } from "@/lib/wordpress/config";
import { endPreview, previewResponseHeaders } from "@/lib/wordpress/preview";

export async function POST(request: Request): Promise<Response> {
  const origin = process.env.SITE_ORIGIN ? siteOrigin() : new URL(request.url).origin;
  if (request.headers.get("origin") !== origin) {
    return new Response("Forbidden.", { status: 403, headers: previewResponseHeaders });
  }
  await endPreview();
  return new Response(null, { status: 303, headers: { ...previewResponseHeaders, location: "/" } });
}
