import { describe, expect, it } from "vitest";
import { canAccessDemoRoute, demoRoleIds, getDemoRole } from "@/lib/demo-roles";
import { navigationItems } from "@/lib/grazu-navigation";

describe("demo role permissions", () => {
  it("provides the three requested roles plus the guest default", () => {
    expect(demoRoleIds).toEqual(["guest", "superadmin", "admin", "client"]);
  });
  it("defaults to the guest role", () => {
    expect(getDemoRole()).toBe("guest");
  });
  it("denies workspace and admin access to guests, including nested paths", () => {
    for (const path of [
      "/app",
      "/app/use-cases",
      "/app/use-cases/UC-001",
      "/admin",
      "/admin/users",
    ])
      expect(canAccessDemoRoute("guest", path)).toBe(false);
  });
  it.each(navigationItems.filter((i) => i.path !== "/app/organization"))(
    "allows superadmin access to $path",
    ({ path }) => {
      expect(canAccessDemoRoute("superadmin", path)).toBe(true);
    },
  );
  it("allows personal settings for every signed-in role", () => {
    for (const role of ["client", "admin", "superadmin"] as const)
      expect(canAccessDemoRoute(role, "/app/settings")).toBe(true);
    expect(canAccessDemoRoute("guest", "/app/settings")).toBe(false);
  });
  it("restricts future critical settings to superadmin", () => {
    for (const path of ["/app/settings/critical"]) {
      expect(canAccessDemoRoute("superadmin", path)).toBe(true);
      expect(canAccessDemoRoute("admin", path)).toBe(false);
      expect(canAccessDemoRoute("client", path)).toBe(false);
    }
  });
  it("limits Customer Service inbox to admin and superadmin", () => {
    expect(canAccessDemoRoute("superadmin", "/app/support/inbox")).toBe(true);
    expect(canAccessDemoRoute("admin", "/app/support/inbox")).toBe(true);
    expect(canAccessDemoRoute("client", "/app/support/inbox")).toBe(false);
    expect(canAccessDemoRoute("client", "/app/support/inbox/conversation-1")).toBe(false);
  });
  it.each([
    "/app",
    "/app/reviews",
    "/app/reports",
    "/app/risk",
    "/app/certificate",
    "/app/assistant",
  ])("allows operator workflow %s", (path) => {
    expect(canAccessDemoRoute("admin", path)).toBe(true);
  });
  it.each([
    "/app/use-cases/new",
    "/app/use-cases/UC-001",
    "/app/risk",
    "/app/ethics",
    "/app/red-teaming/runs/run-1",
    "/app/devsecops/repositories/repo-001",
    "/app/certificate",
    "/app/analytics/adoption",
    "/app/assistant",
    "/app/reports",
  ])("allows client workflow %s", (path) => {
    expect(canAccessDemoRoute("client", path)).toBe(true);
  });
  it.each(["/app/reviews", "/app/policy", "/app/analytics/geospatial", "/app/analytics/forecast"])(
    "hides platform-wide module %s from clients",
    (path) => {
      expect(canAccessDemoRoute("client", path)).toBe(false);
    },
  );
  it("keeps guest pages separate from role simulation", () => {
    for (const role of demoRoleIds) {
      for (const path of ["/", "/explore", "/knowledge", "/signin", "/signup"]) {
        expect(canAccessDemoRoute(role, path)).toBe(true);
      }
    }
  });
  it("does not grant unknown app modules access", () => {
    for (const role of demoRoleIds) expect(canAccessDemoRoute(role, "/app/unknown")).toBe(false);
  });
});
