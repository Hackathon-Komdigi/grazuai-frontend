export function safeAuthReturn(value: unknown): string {
  const fallback = "/app/policy";
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//"))
    return fallback;
  try {
    const decoded = decodeURIComponent(value);
    if (/[\\\u0000-\u0020\u007f]/.test(decoded)) return fallback;
    const url = new URL(value, "https://grazu.local");
    if (url.origin !== "https://grazu.local" || !/^\/(app|admin)(\/|$)/.test(url.pathname))
      return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
