export function normalizeSupportingRepository(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.search ||
      url.hash ||
      !["github.com", "gitlab.com", "bitbucket.org"].includes(url.hostname.toLowerCase())
    )
      return null;
    const parts = url.pathname.replace(/^\/+|\/+$/g, "").split("/");
    if (parts.length < 2 || parts.length > 6 || raw.length > 2048) return null;
    if (
      parts.some((part) => !/^[A-Za-z0-9_.-]{1,100}$/.test(part) || part === "." || part === "..")
    )
      return null;
    return `https://${url.hostname.toLowerCase()}/${parts.join("/")}`;
  } catch {
    return null;
  }
}
