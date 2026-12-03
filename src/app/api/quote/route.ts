import { createHash } from 'node:crypto';
import { quoteDelivery, validateInquiry } from '@/lib/quote';
import { siteOrigin } from '@/lib/wordpress/config';

const limit = 12_288;
const period = 10 * 60_000;
const rateLimits = new Map<string, { count: number; reset: number }>();

function respond(status: number, code: string) {
  return Response.json({ code }, { status, headers: { 'Cache-Control': 'no-store', ...(status === 429 && { 'Retry-After': '600' }) } });
}

async function readPayload(request: Request): Promise<Record<string, unknown> | null> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0, raw = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); return null; }
      raw += decoder.decode(value, { stream: true });
    }
    const data: unknown = JSON.parse(raw + decoder.decode());
    return data && typeof data === 'object' && !Array.isArray(data) ? data as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

function rateLimited(request: Request) {
  const now = Date.now();
  for (const [address, item] of rateLimits) if (item.reset <= now) rateLimits.delete(address);
  const forwarded = process.env.VERCEL ? request.headers.get('x-vercel-forwarded-for') : null;
  const address = forwarded?.split(',')[0]?.trim().slice(0, 80) || 'unidentified';
  const key = createHash('sha256').update(address).digest('base64url');
  const entry = rateLimits.get(key) ?? { count: 0, reset: now + period };
  if (rateLimits.size >= 4096 && !rateLimits.has(key)) return true;
  entry.count += 1;
  rateLimits.set(key, entry);
  return entry.count > (forwarded ? 8 : 40);
}

export async function POST(request: Request) {
  const expectedOrigin = process.env.SITE_ORIGIN ? siteOrigin() : new URL(request.url).origin;
  if (request.headers.get('origin') !== expectedOrigin || request.headers.get('sec-fetch-site') === 'cross-site') return respond(403, 'forbidden');
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return respond(415, 'unsupported_content');
  if (rateLimited(request)) return respond(429, 'rate_limited');
  const payload = await readPayload(request);
  if (!payload) return respond(400, 'invalid_fields');
  if (payload.company) return respond(202, 'accepted');
  const inquiry = validateInquiry(payload);
  if (!inquiry) return respond(400, 'invalid_fields');
  const delivery = quoteDelivery();
  if (!delivery) return respond(503, 'delivery_unavailable');

  try {
    const result = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${delivery.key}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `project-inquiry/${inquiry.id}`,
      },
      body: JSON.stringify({ from: delivery.from, to: [delivery.to], reply_to: inquiry.replyTo, subject: 'Project quote inquiry', text: inquiry.text }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (result.ok && typeof (await result.json())?.id === 'string') return respond(202, 'accepted');
    console.warn('[quote] Provider rejected the request', { status: result.status });
  } catch {
    console.warn('[quote] Provider request failed');
  }
  return respond(502, 'delivery_failed');
}
