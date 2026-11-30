import type { GrazuSession } from "./grazu-api";

export type AccountRole = "superadmin" | "admin" | "operations" | "client" | "guest" | "unassigned";
export const accountRoleLabels = {
  superadmin: "Superadmin",
  admin: "Admin",
  operations: "Operations",
  human_cs: "Operations",
  client: "Perwakilan Organisasi",
  guest: "Tamu",
  unassigned: "Belum memiliki peran platform",
};
export function accountRole(session?: GrazuSession): AccountRole {
  if (session?.roles?.includes("superadmin")) return "superadmin";
  if (session?.roles?.includes("admin")) return "admin";
  if (session?.roles?.includes("human_cs")) return "operations";
  if (session?.roles?.includes("client")) return "client";
  return session ? "unassigned" : "guest";
}
const routePermissions: Record<string, string[]> = {
  "/app/use-cases": ["usecases.read"],
  "/app/risk": ["usecases.read"],
  "/app/ethics": ["usecases.read"],
  "/app/red-teaming": ["security.findings.read"],
  "/app/devsecops": ["security.findings.read"],
  "/app/certificate": ["usecases.read"],
  "/app/reviews": ["usecases.review"],
  "/app/support": ["chat.read_assigned"],
  "/app/reports": ["analytics.read_own", "analytics.read_national"],
  "/app/analytics/adoption": ["analytics.read_own", "analytics.read_national"],
  "/app/analytics/geospatial": ["analytics.read_national"],
  "/app/analytics/forecast": ["analytics.read_national"],
  "/admin/ai-models": ["platform.settings.manage"],
  "/admin/assessment-modules": ["platform.settings.manage"],
  "/admin/certificate-templates": ["platform.settings.manage"],
  "/admin/users": ["users.manage"],
  "/admin/permissions": ["roles.manage"],
  "/admin/organizations": ["organizations.manage"],
};
export function requiredPermissionsForRoute(path: string): readonly string[] {
  const prefix = Object.keys(routePermissions)
    .sort((a, b) => b.length - a.length)
    .find((candidate) => path === candidate || path.startsWith(candidate + "/"));
  return prefix ? routePermissions[prefix]! : [];
}
export function readerWorkspaceRoute(path: string) {
  return (
    path === "/app/assistant" ||
    path === "/app/ai-consultation" ||
    (path.startsWith("/app/policy") && path !== "/app/policy/new" && !path.endsWith("/edit"))
  );
}
export function publicWorkspaceRoute(_path: string) {
  return false;
}
export function connectedWorkspaceRoute(path: string) {
  return (
    path.startsWith("/app/policy") ||
    path === "/app/risk" ||
    path.startsWith("/app/risk/") ||
    path === "/app/ethics" ||
    path.startsWith("/app/ethics/") ||
    path === "/app/red-teaming" ||
    path.startsWith("/app/red-teaming/") ||
    path === "/app/devsecops" ||
    path.startsWith("/app/devsecops/") ||
    path === "/app/certificate" ||
    path === "/app/use-cases" ||
    path.startsWith("/app/use-cases/") ||
    path === "/app/assistant" ||
    path === "/app/ai-consultation" ||
    path === "/admin/ai-models" ||
    path === "/admin/assessment-modules" ||
    path === "/admin/certificate-templates" ||
    path === "/admin/users" ||
    path === "/admin/organizations" ||
    path.startsWith("/admin/organizations/") ||
    path === "/admin/permissions" ||
    [
      "/app/settings",
      "/app/organization",
      "/app/onboarding",
      "/app/onboarding/organization",
    ].includes(path)
  );
}
export function canAccessRealRoute(session: GrazuSession | undefined, raw: string): boolean {
  const path = raw.replace(/\/$/, "") || "/";
  if (!session) return false;
  if (accountRole(session) === "operations" && path.startsWith("/app/support")) return false;
  if (readerWorkspaceRoute(path)) return true;
  // Module visibility never overrides API/resource authorization.
  if (accountRole(session) === "superadmin") return true;
  if (path === "/app/red-teaming" || path.startsWith("/app/red-teaming/"))
    return (
      session.permissions.includes("security.findings.read") &&
      session.permissions.includes("usecases.read")
    );
  if (path === "/app/devsecops" || path.startsWith("/app/devsecops/"))
    return (
      session.permissions.includes("security.findings.read") &&
      session.permissions.includes("usecases.read")
    );
  if (path === "/admin/assessment-modules")
    return (
      accountRole(session) === "admin" && session.permissions.includes("platform.settings.manage")
    );
  if (path === "/admin/certificate-templates")
    return (
      accountRole(session) === "admin" && session.permissions.includes("platform.settings.manage")
    );
  if (path === "/admin/organizations" || path.startsWith("/admin/organizations/"))
    return accountRole(session) === "admin" && session.permissions.includes("organizations.manage");
  if (path === "/app/policy/new" || (path.startsWith("/app/policy/") && path.endsWith("/edit")))
    return session.permissions.includes("policy.manage");
  if (
    [
      "/app",
      "/app/settings",
      "/app/organization",
      "/app/onboarding",
      "/app/onboarding/organization",
    ].includes(path)
  )
    return true;
  const required = requiredPermissionsForRoute(path);
  return required.some((permission) => session.permissions.includes(permission));
}
