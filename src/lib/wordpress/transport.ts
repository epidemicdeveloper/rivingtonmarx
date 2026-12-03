import "server-only";

export const CONTENT_TAG = "rivington-wordpress";
export const CONTENT_REVALIDATE_AFTER = 60;

const REQUEST_TIMEOUT_MS = 5_000;

export class WordPressRequestError extends Error {
  constructor(readonly status: number | undefined) {
    super(status === undefined ? "WordPress is unavailable." : `WordPress returned HTTP ${status}.`);
  }
}

export async function fetchWordPressJson(url: URL, options: RequestInit = {}): Promise<unknown> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(url, {
        ...options,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      if (!attempt) continue;
      throw new WordPressRequestError(undefined);
    }

    if (!response.ok) {
      if (!attempt && [408, 502, 503, 504].includes(response.status)) {
        await response.body?.cancel();
        continue;
      }
      throw new WordPressRequestError(response.status);
    }

    try {
      return await response.json();
    } catch {
      throw new Error("WordPress returned invalid JSON.");
    }
  }

  throw new WordPressRequestError(undefined);
}

export function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}
