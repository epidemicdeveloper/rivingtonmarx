import { createHmac, timingSafeEqual } from "node:crypto";

export const SIGNATURE_WINDOW_SECONDS = 300;

export function signingKey(value: string | undefined): string | undefined {
  return value && Buffer.byteLength(value) >= 32 ? value : undefined;
}

export function epochSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

export function recentTimestamp(value: string | null): value is string {
  return value !== null && /^\d{10}$/.test(value) && Math.abs(epochSeconds() - Number(value)) <= SIGNATURE_WINDOW_SECONDS;
}

export function sign(key: string, value: string | Uint8Array): string {
  return createHmac("sha256", key).update(value).digest("hex");
}

export function hasSignature(key: string, value: string | Uint8Array, signature: string | null): boolean {
  if (!signature || !/^[a-f\d]{64}$/i.test(signature)) return false;
  return timingSafeEqual(Buffer.from(sign(key, value), "hex"), Buffer.from(signature, "hex"));
}
