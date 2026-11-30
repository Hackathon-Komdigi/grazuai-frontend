import { describe, expect, it } from "vitest";
import { navigationItems } from "@/lib/grazu-navigation";
import { accountRole, canAccessRealRoute, connectedWorkspaceRoute } from "@/lib/real-access";
import type { GrazuSession } from "@/lib/grazu-api";

describe("real identity navigation", () => {
  it("restores every existing superadmin item and protected direct destinations", () => {
    const session: GrazuSession = {
      user: { id: "actual-session" },
      roles: ["superadmin"],
      permissions: ["platform.settings.manage", "users.manage", "policy.manage"],
    };
    expect(navigationItems.some((item) => item.path === "/app/ethics")).toBe(true);
    for (const item of navigationItems) expect(canAccessRealRoute(session, item.path)).toBe(true);
    for (const path of ["/admin/ai-models", "/admin/users", "/app/policy/new"])
      expect(canAccessRealRoute(session, path)).toBe(true);
  });
  it("keeps guest, representative and historical CS privileges separate", () => {
    const client: GrazuSession = {
      user: { id: "client" },
      roles: ["client"],
      permissions: ["usecases.read", "policy.read"],
    };
    const cs: GrazuSession = {
      user: { id: "cs" },
      roles: ["human_cs"],
      permissions: ["chat.read_assigned"],
    };
    expect(accountRole(cs)).toBe("operations");
    expect(accountRole({ user: { id: "historical" }, roles: [], permissions: [] })).toBe(
      "unassigned",
    );
    for (const session of [undefined, client, cs])
      for (const path of ["/admin/users", "/admin/ai-models", "/app/policy/new"])
        expect(canAccessRealRoute(session, path)).toBe(false);
    expect(canAccessRealRoute(cs, "/app/support/inbox")).toBe(false);
    expect(canAccessRealRoute(undefined, "/app/policy")).toBe(false);
    expect(canAccessRealRoute(undefined, "/app/assistant")).toBe(false);
    expect(canAccessRealRoute(client, "/app/ethics")).toBe(true);
    expect(connectedWorkspaceRoute("/app/ethics")).toBe(true);
    expect(connectedWorkspaceRoute("/app/ethics/use-case-id")).toBe(true);
  });
  it("requires a platform Admin or Superadmin role for organization administration", () => {
    const organizationAdmin: GrazuSession = {
      user: { id: "org-admin" },
      roles: ["client"],
      permissions: ["organizations.manage"],
    };
    const platformAdmin: GrazuSession = {
      user: { id: "platform-admin" },
      roles: ["admin"],
      permissions: ["organizations.manage"],
    };
    expect(canAccessRealRoute(organizationAdmin, "/admin/organizations")).toBe(false);
    expect(canAccessRealRoute(platformAdmin, "/admin/organizations")).toBe(true);
  });
  it("requires both module and use case read permissions for Red Teaming", () => {
    const session: GrazuSession = {
      user: { id: "org-member" },
      roles: ["client"],
      permissions: ["security.findings.read"],
    };
    expect(canAccessRealRoute(session, "/app/red-teaming")).toBe(false);
    session.permissions = ["usecases.read"];
    expect(canAccessRealRoute(session, "/app/red-teaming")).toBe(false);
    session.permissions = ["security.findings.read", "usecases.read"];
    expect(canAccessRealRoute(session, "/app/red-teaming")).toBe(true);
    expect(connectedWorkspaceRoute("/app/red-teaming")).toBe(true);
  });
  it("connects the DevSecOps dashboard for organization representatives with read access", () => {
    const representative: GrazuSession = {
      user: { id: "org-member" },
      roles: ["client"],
      permissions: ["security.findings.read", "usecases.read"],
    };
    expect(canAccessRealRoute(representative, "/app/devsecops")).toBe(true);
    expect(canAccessRealRoute(representative, "/app/devsecops/repositories/use-case-id")).toBe(
      true,
    );
    expect(connectedWorkspaceRoute("/app/devsecops")).toBe(true);
    representative.permissions = ["usecases.read"];
    expect(canAccessRealRoute(representative, "/app/devsecops")).toBe(false);
  });
});
