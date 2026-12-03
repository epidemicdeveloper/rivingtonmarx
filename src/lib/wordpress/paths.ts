export function sitePath(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 1024 || !value.startsWith("/") || value.startsWith("//")) {
    return null;
  }

  const normalized = value.replace(/\/$/, "").replace(/%[a-f\d]{2}/gi, (escape) => escape.toLowerCase()) || "/";
  if (normalized === "/") return normalized;

  const segments = normalized.slice(1).split("/");
  if (
    ["api", "_next", "assets"].includes(segments[0]) ||
    segments.some((segment) => !/^(?:[a-z\d_-]|%[a-f\d]{2})+$/.test(segment) || /%(?:2e|2f|5c|00)/.test(segment))
  ) {
    return null;
  }
  return normalized;
}
