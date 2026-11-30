const key = "grazu-organization-invitation-continuation";
const lifetimeMs = 24 * 60 * 60 * 1000;
const validToken = (token: string) => /^[A-Za-z0-9_-]{40,100}$/.test(token);

export function rememberOrganizationInvitation(token: string) {
  if (!validToken(token)) return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify({ token, savedAt: Date.now() }));
  } catch {
    // Session storage can be unavailable; the original link remains usable.
  }
}

export function consumeOrganizationInvitationReturn(): string | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    window.sessionStorage.removeItem(key);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    const context = value as { token?: unknown; savedAt?: unknown };
    if (
      typeof context.token !== "string" ||
      !validToken(context.token) ||
      typeof context.savedAt !== "number"
    )
      return null;
    if (Date.now() - context.savedAt > lifetimeMs || context.savedAt > Date.now()) return null;
    return `/invite/organization/${context.token}`;
  } catch {
    return null;
  }
}
