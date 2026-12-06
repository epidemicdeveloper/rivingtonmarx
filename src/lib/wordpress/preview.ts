import "server-only";

import { cookies, draftMode } from "next/headers";

import { epochSeconds, hasSignature, sign, signingKey } from "./signatures";
import { sitePath } from "./paths";

export const PREVIEW_COOKIE = "rivington_preview";
const SESSION_SECONDS = 15 * 60;

export function previewSecret(): string | undefined {
  return signingKey(process.env.WORDPRESS_PREVIEW_SECRET);
}

export function previewId(value: string): number | undefined {
  if (!/^\d{1,10}$/.test(value)) return undefined;
  const id = Number(value);
  return id > 0 && id <= 2_147_483_647 ? id : undefined;
}

export function previewScope(timestamp: number | string, id: number, path: string, revisionId?: number): string {
  const scope = `${timestamp}.${id}.${path}`;
  return revisionId === undefined ? scope : `${scope}.${revisionId}`;
}

export async function startPreview(key: string, id: number, path: string, revisionId?: number): Promise<void> {
  const expires = epochSeconds() + SESSION_SECONDS;
  const scope = previewScope(expires, id, path, revisionId);
  const token = `${scope}.${sign(key, scope)}`;
  (await draftMode()).enable();
  (await cookies()).set(PREVIEW_COOKIE, token, {
    path: "/",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_SECONDS,
  });
}

export async function getDraft(requestedPath: string): Promise<{ id: number; revisionId?: number } | undefined> {
  if (!(await draftMode()).isEnabled) return undefined;

  const key = previewSecret();
  const token = (await cookies()).get(PREVIEW_COOKIE)?.value;
  if (!key || !token) return undefined;
  const parts = token.split(".");
  const [expires, rawId, path] = parts;
  const id = previewId(rawId ?? "");
  const revisionId = parts.length === 5 ? previewId(parts[3]) : undefined;
  const signature = parts.at(-1);

  if (
    (parts.length !== 4 && (parts.length !== 5 || revisionId === undefined)) ||
    !expires || !id || !path || !signature ||
    !/^\d{10}$/.test(expires) || Number(expires) <= epochSeconds() ||
    path !== sitePath(requestedPath) || !hasSignature(key, previewScope(expires, id, path, revisionId), signature)
  ) return undefined;
  return { id, revisionId };
}

export async function endPreview(): Promise<void> {
  (await draftMode()).disable();
  (await cookies()).delete(PREVIEW_COOKIE);
}

export const previewResponseHeaders = {
  "cache-control": "private, no-store",
  "referrer-policy": "no-referrer",
  "x-robots-tag": "noindex, nofollow, noarchive",
};
