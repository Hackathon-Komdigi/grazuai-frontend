import { useGrazuSession } from "./grazu-api";
import { accountRole, canAccessRealRoute } from "./real-access";
import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { navigationItems } from "./grazu-navigation";
import { logAudit } from "./audit";
import { canAccessDuringOnboarding, getOnboardingState } from "./onboarding";

// Presentation permissions only: never use these rules as real authorization.
export const demoRoles = {
  guest: { label: "Tamu", initials: "TM" },
  superadmin: { label: "Superadmin", initials: "SA" },
  admin: { label: "Admin", initials: "AD" },
  operations: { label: "Operations", initials: "OP" },
  client: { label: "Perwakilan Organisasi", initials: "PO" },
} as const;
export type DemoRole = keyof typeof demoRoles;
export const demoRoleIds: DemoRole[] = ["guest", "superadmin", "admin", "client"];
/** Roles shown in the permission matrix; the guest state holds no grants. */
export const permissionRoleIds: DemoRole[] = ["superadmin", "admin", "client"];

const clientModules = new Set([
  "/app",
  "/app/use-cases",
  "/app/risk",
  "/app/ethics",
  "/app/red-teaming",
  "/app/devsecops",
  "/app/certificate",
  "/app/analytics/adoption",
  "/app/assistant",
  "/app/reports",
  "/app/organization",
]);

export function isDemoRole(value: string): value is DemoRole {
  return demoRoleIds.some((role) => role === value);
}

// ---- Demo permission matrix (presentation only; never real enforcement) ----
export const permissionGroups = [
  {
    label: "Platform",
    items: [
      "platform.settings.manage",
      "platform.settings.read",
      "users.manage",
      "roles.manage",
      "organizations.manage",
    ],
  },
  {
    label: "Use Cases",
    items: ["usecases.create", "usecases.read", "usecases.update", "usecases.review"],
  },
  {
    label: "AI Security",
    items: ["endpoints.manage", "redteam.run", "repositories.manage", "security.findings.read"],
  },
  { label: "Compliance", items: ["compliance.read", "compliance.review"] },
  {
    label: "Consultation",
    items: [
      "chat.read_own",
      "chat.read_assigned",
      "chat.takeover",
      "chat.reply_as_cs",
      "chat.close",
    ],
  },
  { label: "Analytics", items: ["analytics.read_own", "analytics.read_national", "policy.read"] },
] as const;
export type Permission = (typeof permissionGroups)[number]["items"][number];
export const allPermissions: Permission[] = permissionGroups.flatMap((g) => [...g.items]);
/** Critical permissions are locked to the superadmin and cannot be toggled. */
export const criticalPermissions = new Set<Permission>([
  "platform.settings.manage",
  "users.manage",
  "roles.manage",
  "organizations.manage",
]);
export type Grants = Record<DemoRole, ReadonlySet<Permission>>;
export const defaultGrants: Grants = {
  superadmin: new Set(allPermissions),
  admin: new Set(
    allPermissions.filter(
      (p) => !criticalPermissions.has(p) && p !== "endpoints.manage" && p !== "repositories.manage",
    ),
  ),
  client: new Set<Permission>([
    "usecases.create",
    "usecases.read",
    "usecases.update",
    "endpoints.manage",
    "redteam.run",
    "repositories.manage",
    "security.findings.read",
    "compliance.read",
    "chat.read_own",
    "analytics.read_own",
  ]),
  operations: new Set<Permission>([]),
  guest: new Set<Permission>([]),
};
/** Navigation modules gated by a permission; other modules use the fixed role rules below. */
export const modulePermissions: Record<string, Permission> = {
  "/admin/ai-models": "platform.settings.manage",
  "/admin/users": "users.manage",
  "/admin/permissions": "roles.manage",
  "/admin/organizations": "organizations.manage",
  "/app/use-cases": "usecases.read",
  "/app/reviews": "usecases.review",
  "/app/red-teaming": "security.findings.read",
  "/app/devsecops": "security.findings.read",
  "/app/certificate": "usecases.read",
  "/app/assistant": "chat.read_own",
  "/app/support/inbox": "chat.read_assigned",
  "/app/analytics/adoption": "analytics.read_own",
  "/app/analytics/geospatial": "analytics.read_national",
  "/app/analytics/forecast": "analytics.read_national",
  "/app/policy": "policy.read",
};

export function canAccessDemoRoute(
  role: DemoRole,
  pathname: string,
  grants: Grants = defaultGrants,
): boolean {
  const path = pathname.replace(/\/$/, "") || "/";
  const module = [...navigationItems]
    .sort((a, b) => b.path.length - a.path.length)
    .find(
      (item) =>
        path === item.path ||
        (item.path !== "/app" && item.path !== "/admin" && path.startsWith(item.path + "/")),
    );
  // Guests only browse public pages; the workspace and admin shell need a demo role or sign-in.
  if (role === "guest" && (path.startsWith("/app") || path.startsWith("/admin"))) return false;
  if (path === "/admin" || path.startsWith("/admin/")) {
    if (role !== "superadmin") return false;
    const perm = module && modulePermissions[module.path];
    return perm ? grants.superadmin.has(perm) : true;
  }
  if (path !== "/app" && !path.startsWith("/app/")) return true;
  if (path === "/app/ai-consultation") return true; // Compatibility redirect.
  if (path === "/app/settings") return true; // Personal settings for every signed-in demo role.
  if (path.startsWith("/app/settings/")) return role === "superadmin";
  // Client-only onboarding and organization pages (organization data belongs to the client role).
  if (path === "/app/onboarding/organization") return role === "client";
  if (path === "/app/onboarding" || path === "/app/organization") return role === "client";
  if (!module) return false;
  const perm = modulePermissions[module.path];
  if (perm) return grants[role].has(perm);
  if (role === "superadmin") return true;
  if (role === "admin") return module.path !== "/app/settings";
  return clientModules.has(module.path);
}

/**
 * Route access including the post-signup onboarding gate: a client whose organization association is
 * incomplete keeps public pages, the dashboard home and onboarding, but no organization-dependent modules.
 */
export function canAccessWithOnboarding(
  role: DemoRole,
  pathname: string,
  grants: Grants,
  onboardingRestricted: boolean,
): boolean {
  if (!canAccessDemoRoute(role, pathname, grants)) return false;
  const path = pathname.replace(/\/$/, "") || "/";
  if (!onboardingRestricted || role !== "client") return true;
  if (path !== "/app" && !path.startsWith("/app/")) return true;
  return canAccessDuringOnboarding(path);
}

let currentGrants: Grants = defaultGrants;
const grantListeners = new Set<() => void>();
const emitGrants = (g: Grants) => {
  currentGrants = g;
  grantListeners.forEach((l) => l());
};
export const getGrants = () => currentGrants;
export const grantActions = {
  /** Critical permissions and the superadmin column are never editable. */
  toggle(role: DemoRole, perm: Permission) {
    if (role === "superadmin" || criticalPermissions.has(perm)) return;
    const next = new Set(currentGrants[role]);
    if (next.has(perm)) next.delete(perm);
    else next.add(perm);
    emitGrants({ ...currentGrants, [role]: next });
    logAudit({
      action: next.has(perm) ? "Memberikan izin peran" : "Mencabut izin peran",
      target: `${role === "admin" ? "Admin / CS" : "Client"} · ${perm}`,
      category: "Izin",
    });
  },
  reset() {
    emitGrants(defaultGrants);
    logAudit({ action: "Mereset izin ke default", target: "Semua peran", category: "Izin" });
  },
};
export const useGrants = () =>
  useSyncExternalStore(
    (l) => (grantListeners.add(l), () => grantListeners.delete(l)),
    () => currentGrants,
    () => defaultGrants,
  );

type DemoRoleCtx = { role: DemoRole; setRole: (role: DemoRole) => void } | null;
// Keep one context instance across hot reloads so providers and consumers always match.
const ctxStore = globalThis as { __grazuDemoRoleContext?: React.Context<DemoRoleCtx> };
const DemoRoleContext = (ctxStore.__grazuDemoRoleContext ??= createContext<DemoRoleCtx>(null));

let currentRole: DemoRole = "guest";
const roleListeners = new Set<() => void>();
export const setDemoRole = (r: DemoRole) => setRole(r);
export const getDemoRole = () => currentRole;
let roleChosen = false;
let roleChangeGuard: (() => boolean) | null = null;
export const registerRoleChangeGuard = (guard: (() => boolean) | null) => {
  roleChangeGuard = guard;
};
const setRole = (r: DemoRole) => {
  if (r !== currentRole && roleChangeGuard && !roleChangeGuard()) return;
  roleChosen = true;
  currentRole = r;
  roleListeners.forEach((l) => l());
};

export function DemoRoleProvider({ children }: { children: ReactNode }) {
  // Module-level so the chosen role survives moving between the /app and /admin shells.
  const role = useSyncExternalStore(
    (l) => (roleListeners.add(l), () => roleListeners.delete(l)),
    () => currentRole,
    () => "guest" as DemoRole,
  );
  // A persisted mock-signup session reopens as the client it signed up as, until a role is chosen.
  useEffect(() => {
    if (!roleChosen && getOnboardingState().user) setRole("client");
  }, []);
  return <DemoRoleContext.Provider value={{ role, setRole }}>{children}</DemoRoleContext.Provider>;
}

export function useDemoRole() {
  const session = useGrazuSession();
  const resolvedRole = accountRole(session.isSuccess ? session.data : undefined);
  const context = useContext(DemoRoleContext);
  if (!context) throw new Error("Pilihan peran demo tidak tersedia.");
  return {
    ...context,
    role: resolvedRole === "unassigned" ? ("guest" as const) : resolvedRole,
    setRole: () => undefined,
    onboardingRestricted:
      session.isSuccess &&
      accountRole(session.data) === "client" &&
      !session.data.organizations?.length,
    can: (path: string) => canAccessRealRoute(session.isSuccess ? session.data : undefined, path),
  };
}
